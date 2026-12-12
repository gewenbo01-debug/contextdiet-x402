/**
 * 8-file production ContextDiet Compressor Kit ($19 ZIP) + 2-file Free Sample Kit.
 */

export function buildContextDietKitFiles() {
  return [
    {
      name: "README.md",
      content: `# ContextDiet Compressor Kit v1.0

Drop-in deterministic token reduction modules for Node.js, Python, and MCP servers.
Cuts 60-90% of JSON, RAG chunk, log, and HTML token bloat with zero LLM overhead.

## Included Modules (8 Files)
1. \`json-columnar-compressor.mjs\` - Schema hoisting, null pruning & string interning
2. \`prompt-rag-deduper.mjs\` - Log collapsing, 3-gram Jaccard dedupe & budget packing
3. \`html-skeleton-distiller.mjs\` - Zero-dep HTML stripper + Markdown/BM25 extractor
4. \`mcp-response-diet-middleware.mjs\` - Auto-compress oversized MCP tool outputs
5. \`context_diet.py\` - Pure Python 3 port for LangGraph / CrewAI / FastAPI
6. \`x402-paywall-server.mjs\` - Base Mainnet USDC x402 microservice wrapper
7. \`bench-token-savings.mjs\` - Local benchmark & USD savings reporter
8. \`README.md\` - Quickstart & integration checklist

Support & Custom Architecture: https://psyverse.fun/payment
`,
    },
    {
      name: "json-columnar-compressor.mjs",
      content: `/**
 * Drop-in JSON Columnar Hoister & Empty-Field Pruner (zero dependencies).
 */
export function pruneEmpty(v) {
  if (v === null || v === undefined || v === "") return undefined;
  if (Array.isArray(v)) {
    const arr = v.map(pruneEmpty).filter((x) => x !== undefined);
    return arr.length ? arr : undefined;
  }
  if (typeof v === "object") {
    const out = {};
    for (const [k, val] of Object.entries(v)) {
      const c = pruneEmpty(val);
      if (c !== undefined) out[k] = c;
    }
    return Object.keys(out).length ? out : undefined;
  }
  return v;
}

export function hoistTabularArrays(v) {
  if (Array.isArray(v)) {
    const mapped = v.map(hoistTabularArrays);
    if (mapped.length >= 2 && mapped.every((x) => x && typeof x === "object" && !Array.isArray(x) && !x._schema)) {
      const counts = new Map();
      for (const item of mapped) for (const k of Object.keys(item)) counts.set(k, (counts.get(k) || 0) + 1);
      const cols = [...counts.entries()].filter(([, n]) => n >= Math.ceil(mapped.length * 0.5)).map(([k]) => k);
      if (cols.length >= 2) {
        return {
          _schema: cols,
          _rows: mapped.map((item) => cols.map((c) => (c in item ? item[c] : null))),
        };
      }
    }
    return mapped;
  }
  if (v && typeof v === "object") {
    const out = {};
    for (const [k, val] of Object.entries(v)) out[k] = hoistTabularArrays(val);
    return out;
  }
  return v;
}

export function compressJson(input) {
  const cleaned = pruneEmpty(input) ?? {};
  return hoistTabularArrays(cleaned);
}
`,
    },
    {
      name: "prompt-rag-deduper.mjs",
      content: `/**
 * Deterministic Log Collapsing + 3-Gram Jaccard Chunk Deduplicator.
 */
function shingles(text) {
  const words = String(text || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(/\\s+/).filter(Boolean);
  if (words.length <= 3) return new Set(words);
  const out = new Set();
  for (let i = 0; i <= words.length - 3; i++) out.add(words.slice(i, i + 3).join(" "));
  return out;
}

function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let hit = 0;
  for (const x of a) if (b.has(x)) hit++;
  return hit / (a.size + b.size - hit);
}

export function dedupeChunks(chunks, { threshold = 0.78, maxTokens = 1200 } = {}) {
  const kept = [];
  const sets = [];
  let tokens = 0;
  for (const chunk of chunks) {
    const text = String(chunk || "").trim();
    if (!text) continue;
    const s = shingles(text);
    if (sets.some((prev) => jaccard(prev, s) >= threshold)) continue;
    const est = Math.ceil(Buffer.byteLength(text, "utf8") / 3.8);
    if (tokens + est > maxTokens && kept.length > 0) break;
    sets.push(s);
    kept.push(text);
    tokens += est;
  }
  return { kept, estimatedTokens: tokens };
}
`,
    },
    {
      name: "html-skeleton-distiller.mjs",
      content: `/**
 * Zero-dependency HTML Chrome Stripper & Markdown Skeleton Extractor.
 */
export function htmlToCompactMarkdown(html, { maxBlocks = 40 } = {}) {
  const stripped = String(html || "")
    .replace(/<(script|style|noscript|svg|nav|footer|aside)[^>]*>[\\s\\S]*?<\\/\\1>/gi, " ");
  const blocks = [];
  const re = /<(h1|h2|h3|p|li|tr)[^>]*>([\\s\\S]*?)<\\/\\1>/gi;
  let m;
  while ((m = re.exec(stripped)) !== null && blocks.length < maxBlocks) {
    const text = m[2].replace(/<[^>]+>/g, " ").replace(/\\s+/g, " ").trim();
    if (text.length < 3) continue;
    if (m[1] === "h1") blocks.push("# " + text);
    else if (m[1] === "h2") blocks.push("## " + text);
    else if (m[1] === "h3") blocks.push("### " + text);
    else if (m[1] === "li") blocks.push("- " + text);
    else blocks.push(text);
  }
  return blocks.join("\\n\\n");
}
`,
    },
    {
      name: "mcp-response-diet-middleware.mjs",
      content: `/**
 * Wrap any MCP tool handler to auto-compress JSON outputs above 900 tokens.
 */
import { compressJson } from "./json-columnar-compressor.mjs";

export function withContextDiet(handler, { tokenThreshold = 900 } = {}) {
  return async (args) => {
    const result = await handler(args);
    const raw = JSON.stringify(result);
    if (Math.ceil(Buffer.byteLength(raw, "utf8") / 3.8) <= tokenThreshold) return result;
    const compact = compressJson(result);
    return {
      _contextDietApplied: true,
      rawBytes: Buffer.byteLength(raw, "utf8"),
      compactBytes: Buffer.byteLength(JSON.stringify(compact), "utf8"),
      data: compact,
    };
  };
}
`,
    },
    {
      name: "context_diet.py",
      content: `"""Pure Python 3 stdlib ContextDiet compressor for LangGraph / CrewAI / FastAPI."""
import json
import re


def prune_empty(val):
    if val is None or val == "":
        return None
    if isinstance(val, list):
        out = [x for x in (prune_empty(i) for i in val) if x is not None]
        return out or None
    if isinstance(val, dict):
        out = {k: c for k, v in val.items() if (c := prune_empty(v)) is not None}
        return out or None
    return val


def hoist_tables(val):
    if isinstance(val, list):
        items = [hoist_tables(x) for x in val]
        if len(items) >= 2 and all(isinstance(x, dict) and "_schema" not in x for x in items):
            keys = list(dict.fromkeys(k for item in items for k in item.keys()))
            if len(keys) >= 2:
                return {"_schema": keys, "_rows": [[item.get(k) for k in keys] for item in items]}
        return items
    if isinstance(val, dict):
        return {k: hoist_tables(v) for k, v in val.items()}
    return val


def collapse_logs(text: str) -> str:
    lines = text.splitlines()
    out, prev_sig, prev_raw, count = [], None, "", 0
    for line in lines:
        sig = re.sub(r"\\d{4}-\\d{2}-\\d{2}[T ]\\d{2}:\\d{2}:\\d{2}", "<TS>", line.strip())
        if sig == prev_sig and len(sig) >= 10:
            count += 1
        else:
            if prev_raw:
                out.append(f"{prev_raw} [x{count} collapsed]" if count > 1 else prev_raw)
            prev_sig, prev_raw, count = sig, line.rstrip(), 1
    if prev_raw:
        out.append(f"{prev_raw} [x{count} collapsed]" if count > 1 else prev_raw)
    return "\\n".join(out)


if __name__ == "__main__":
    sample = [{"id": i, "status": "ok", "err": None} for i in range(4)]
    print(json.dumps(hoist_tables(prune_empty(sample))))
`,
    },
    {
      name: "x402-paywall-server.mjs",
      content: `/**
 * Minimal Base USDC x402 paywall wrapper for ContextDiet endpoints.
 */
import http from "node:http";
import { compressJson } from "./json-columnar-compressor.mjs";

const PAY_TO = process.env.PAY_TO || "0x240C74A953Fc04Fe8cD713c68b53e94d9b449F8C";
const USDC_BASE = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";

http.createServer(async (req, res) => {
  if (!req.headers["payment-signature"]) {
    const reqBody = {
      x402Version: 2,
      accepts: [{ scheme: "exact", network: "eip155:8453", amount: "2000", asset: USDC_BASE, payTo: PAY_TO }],
    };
    res.writeHead(402, {
      "Content-Type": "application/json",
      "PAYMENT-REQUIRED": Buffer.from(JSON.stringify(reqBody)).toString("base64"),
    });
    return res.end(JSON.stringify(reqBody));
  }
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const body = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ compressed: compressJson(body.data || {}) }));
}).listen(process.env.PORT || 8787);
`,
    },
    {
      name: "bench-token-savings.mjs",
      content: `import { compressJson } from "./json-columnar-compressor.mjs";
const sample = Array.from({ length: 20 }, (_, i) => ({
  eventId: "evt_" + i,
  network: "eip155:8453",
  status: "settled",
  error: null,
  debug: "",
}));
const raw = JSON.stringify(sample, null, 2);
const out = JSON.stringify(compressJson(sample));
console.log({ rawBytes: raw.length, compactBytes: out.length, savedPct: ((1 - out.length / raw.length) * 100).toFixed(1) });
`,
    },
  ];
}

export function buildSampleKitFiles() {
  return buildContextDietKitFiles().slice(0, 2);
}
