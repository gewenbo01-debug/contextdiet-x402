import assert from "node:assert/strict";
import http from "node:http";
import { spawnSync } from "node:child_process";
import {
  compressJsonPayload,
  compressPromptContext,
  distillHtmlToContext,
  getSampleJsonDiet,
} from "../src/dietEngine.js";
import { assertSafePublicUrl } from "../src/ssrf.js";
import { buildSampleZipBuffer, buildZipBuffer, issueKitToken, verifyKitToken } from "../src/txVerifier.js";
import { routeRequest } from "../src/router.js";

// 1. JSON columnar compression & string interning
const jsonSample = getSampleJsonDiet();
assert.ok(jsonSample.stats.tokensSavedPct >= 35, `Expected >=35% savings, got ${jsonSample.stats.tokensSavedPct}%`);
assert.ok(jsonSample.compressed._dict, "Expected _dict interned strings");
assert.ok(jsonSample.compressed._data.events._schema, "Expected _schema columnar hoisting");

// 2. Prompt / RAG log collapsing & 3-gram deduplication
const promptRes = compressPromptContext({
  text: [
    "2026-12-12T01:00:01Z INFO Worker polling queue empty in 12ms",
    "2026-12-12T01:00:02Z INFO Worker polling queue empty in 15ms",
    "2026-12-12T01:00:03Z INFO Worker polling queue empty in 11ms",
    "",
    "Alpha payments settle on Base USDC via EIP-3009 authorization headers.",
    "Alpha payments settle on Base USDC via EIP-3009 authorization headers immediately.",
    "",
    "Alert: memory usage crossed 85% threshold on worker node.",
  ].join("\n"),
  query: "memory threshold",
  maxTokens: 200,
});
assert.equal(promptRes.logCollapsedLines, 2);
assert.equal(promptRes.droppedDuplicates, 1);
assert.ok(promptRes.compressedText.includes("85%"));

// 3. HTML to Markdown / Skeleton / BM25
const htmlOut = distillHtmlToContext({
  html: `<html><head><title>Doc</title></head><body><nav>Menu</nav><main><h1>Title</h1><p>Base USDC settles in 200ms.</p></main><footer>Copyright</footer></body></html>`,
  url: "https://example.com",
  mode: "skeleton",
});
assert.ok(htmlOut.distilled.includes("# Doc"));
assert.ok(!htmlOut.distilled.includes("Menu"));
assert.ok(!htmlOut.distilled.includes("Copyright"));

// 4. SSRF protection
await assert.rejects(() => assertSafePublicUrl("http://127.0.0.1:8080/secret"));
await assert.rejects(() => assertSafePublicUrl("http://169.254.169.254/latest/meta-data"));

// 5. ZIP & HMAC license token
const proZip = buildZipBuffer();
const sampleZip = buildSampleZipBuffer();
assert.equal(proZip.subarray(0, 4).toString("hex"), "504b0304");
assert.equal(sampleZip.subarray(0, 4).toString("hex"), "504b0304");
const tok = issueKitToken({ payer: "0xabc", chain: "Base Mainnet", txHash: "0x" + "1".repeat(64), amountUsd: 19 });
assert.equal(verifyKitToken(tok).valid, true);

// 6. Live HTTP router + 402-first + MCP + stdio CLI
const server = http.createServer((req, res) => routeRequest(req, res));
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const port = server.address().port;
const base = `http://127.0.0.1:${port}`;

try {
  for (const path of ["/", "/openapi.json", "/.well-known/x402.json", "/.well-known/mcp.json", "/llms.txt", "/sitemap.xml", "/robots.txt", "/api/health", "/api/sample/json", "/api/sample/prompt", "/api/sample/url", "/report", "/badge.svg"]) {
    const r = await fetch(`${base}${path}`);
    assert.equal(r.status, 200, `Expected 200 on ${path}, got ${r.status}`);
  }
  for (const paid of ["/api/diet/json", "/api/diet/prompt", "/api/diet/url"]) {
    const r = await fetch(`${base}${paid}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    assert.equal(r.status, 402, `Expected 402 on ${paid}`);
    assert.ok(r.headers.get("payment-required"), `Missing PAYMENT-REQUIRED on ${paid}`);
  }
  const mcpRes = await fetch(`${base}/mcp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
  });
  const mcpJson = await mcpRes.json();
  assert.equal(mcpJson.result.tools.length, 6);
  assert.ok(mcpJson.result.tools.every((t) => t.annotations?.readOnlyHint === true));
} finally {
  server.close();
}

const stdioOut = spawnSync(
  "node",
  ["bin/cli.mjs", "--stdio"],
  {
    input: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }) + "\n",
    encoding: "utf8",
  }
);
assert.equal(stdioOut.status, 0);
assert.ok(stdioOut.stdout.includes("compress_json_context"));

console.log("ContextDiet x402 verification passed (6/6 suites).");
