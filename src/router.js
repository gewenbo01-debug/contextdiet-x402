/**
 * Shared HTTP router for Vercel Serverless (api/index.js) and local Node server (server.js).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  CANONICAL_URL,
  CONTEXTDIET_GUIDES,
  PAY_TO_ADDRESS,
  PRICING,
  SERVICE_ID,
  SERVICE_NAME,
  SERVICE_VERSION,
} from "./config.js";
import {
  compressJsonPayload,
  compressPromptContext,
  distillUrlContext,
  getSampleJsonDiet,
  getSamplePromptDiet,
  getSampleUrlDiet,
  validateJsonParams,
  validatePromptParams,
  validateUrlParams,
} from "./dietEngine.js";
import { buildLlmsTxt, buildOpenApiSpec, buildX402Catalog } from "./discovery.js";
import { MCP_TOOLS, handleMcpRequest } from "./mcp.js";
import { renderBadgeSvg, renderGuidePage, renderHomePage, renderReportPage } from "./pages.js";
import { assertSafePublicUrl } from "./ssrf.js";
import {
  buildSampleZipBuffer,
  buildZipBuffer,
  getKitManifest,
  verifyKitToken,
  verifyOnChainStablecoinOrder,
} from "./txVerifier.js";
import {
  buildCompactPaymentHeader,
  buildPaymentRequiredBody,
  encodeBase64Json,
  extractPaymentHeader,
  verifyAndSettleX402,
} from "./x402.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, "..", "public");

function corsHeaders(extra = {}) {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, HEAD, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, PAYMENT-SIGNATURE, X-PAYMENT, Authorization",
    "Access-Control-Expose-Headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-PAYMENT-RESPONSE",
    ...extra,
  };
}

function sendRaw(req, res, statusCode, body, headers = {}) {
  res.writeHead(statusCode, corsHeaders(headers));
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  res.end(body);
}

function sendJson(req, res, statusCode, data, extraHeaders = {}) {
  sendRaw(req, res, statusCode, JSON.stringify(data, null, 2), {
    "Content-Type": "application/json; charset=utf-8",
    ...extraHeaders,
  });
}

function sendHtml(req, res, statusCode, html) {
  sendRaw(req, res, statusCode, html, {
    "Content-Type": "text/html; charset=utf-8",
  });
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

function getBaseUrl(req) {
  const host = req.headers["x-forwarded-host"] || req.headers.host || "";
  if (host.includes("diet.psyverse.fun")) return CANONICAL_URL;
  if (!host) return CANONICAL_URL;
  const proto =
    req.headers["x-forwarded-proto"] ||
    (host.startsWith("127.0.0.1") || host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

async function handlePaidX402Route({
  req,
  res,
  baseUrl,
  amountAtomic,
  description,
  bazaarMeta,
  validateInput,
  preVerifyFn = null,
  runner,
}) {
  const resourceUrl = `${baseUrl}${new URL(req.url, baseUrl).pathname}`;
  const paymentPayload = extractPaymentHeader(req.headers);

  if (!paymentPayload) {
    const body = buildPaymentRequiredBody({ amountAtomic, resourceUrl, description, bazaarMeta });
    const encoded = encodeBase64Json(body);
    return sendJson(req, res, 402, body, {
      "PAYMENT-REQUIRED": encoded.length <= 8192 ? encoded : buildCompactPaymentHeader({ amountAtomic, resourceUrl, description }),
    });
  }

  const inputError = validateInput ? validateInput() : null;
  if (inputError) {
    return sendJson(req, res, 400, { error: inputError });
  }

  let settled;
  try {
    settled = await verifyAndSettleX402({
      paymentPayload,
      amountAtomic,
      resourceUrl,
      description,
      preVerifyFn,
    });
  } catch (err) {
    return sendJson(req, res, 400, { error: err?.message || "Invalid request parameters" });
  }

  if (!settled.ok) {
    const body = {
      ...buildPaymentRequiredBody({ amountAtomic, resourceUrl, description, bazaarMeta }),
      verificationFailedReason: settled.reason,
    };
    const encoded = encodeBase64Json(body);
    return sendJson(req, res, 402, body, {
      "PAYMENT-REQUIRED": encoded.length <= 8192 ? encoded : buildCompactPaymentHeader({ amountAtomic, resourceUrl, description }),
    });
  }

  const result = await runner();
  const receiptHeader = encodeBase64Json({
    success: true,
    payer: settled.payer,
    settlement: settled.settlement,
  });
  return sendJson(
    req,
    res,
    200,
    { ...result, x402_settlement: settled.settlement },
    { "PAYMENT-RESPONSE": receiptHeader, "X-PAYMENT-RESPONSE": receiptHeader }
  );
}

export async function routeRequest(req, res) {
  if (req.method === "OPTIONS") {
    res.writeHead(204, corsHeaders());
    res.end();
    return;
  }

  const baseUrl = getBaseUrl(req);
  const parsedUrl = new URL(req.url, baseUrl);
  const pathname = parsedUrl.pathname;

  try {
    if (pathname === "/" && (req.method === "GET" || req.method === "HEAD")) {
      return sendHtml(req, res, 200, renderHomePage(baseUrl));
    }

    if (pathname.startsWith("/guides/") && (req.method === "GET" || req.method === "HEAD")) {
      const slug = pathname.replace("/guides/", "").replace(/\/$/, "");
      const guide = CONTEXTDIET_GUIDES.find((g) => g.slug === slug);
      if (!guide) return sendJson(req, res, 404, { error: "Guide not found" });
      return sendHtml(req, res, 200, renderGuidePage(guide, baseUrl));
    }

    if (pathname === "/report" && (req.method === "GET" || req.method === "HEAD")) {
      const mode = parsedUrl.searchParams.get("mode") || "json";
      const sample =
        mode === "prompt"
          ? getSamplePromptDiet()
          : mode === "url"
            ? getSampleUrlDiet("markdown")
            : getSampleJsonDiet();
      return sendHtml(req, res, 200, renderReportPage(sample, baseUrl));
    }

    if (pathname === "/badge.svg" && (req.method === "GET" || req.method === "HEAD")) {
      const mode = parsedUrl.searchParams.get("mode") || "json";
      const sample = mode === "prompt" ? getSamplePromptDiet() : getSampleJsonDiet();
      const pct = `${sample.stats?.tokensSavedPct ?? 70}%`;
      return sendRaw(req, res, 200, renderBadgeSvg({ label: "ContextDiet", savedPct: pct }), {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "public, max-age=300",
      });
    }

    if (pathname === "/icon.svg" && (req.method === "GET" || req.method === "HEAD")) {
      const buf = fs.readFileSync(path.join(PUBLIC_DIR, "icon.svg"));
      return sendRaw(req, res, 200, buf, { "Content-Type": "image/svg+xml; charset=utf-8" });
    }

    if (pathname === "/og.png" && (req.method === "GET" || req.method === "HEAD")) {
      const ogPath = path.join(PUBLIC_DIR, "og.png");
      if (fs.existsSync(ogPath)) {
        return sendRaw(req, res, 200, fs.readFileSync(ogPath), { "Content-Type": "image/png" });
      }
      return sendJson(req, res, 404, { error: "og.png not generated yet" });
    }

    if (pathname === "/robots.txt" && (req.method === "GET" || req.method === "HEAD")) {
      return sendRaw(req, res, 200, `User-agent: *\nAllow: /\nSitemap: ${baseUrl}/sitemap.xml\n`, {
        "Content-Type": "text/plain; charset=utf-8",
      });
    }

    if (pathname === "/sitemap.xml" && (req.method === "GET" || req.method === "HEAD")) {
      const urls = [
        `${baseUrl}/`,
        `${baseUrl}/report`,
        ...CONTEXTDIET_GUIDES.map((g) => `${baseUrl}/guides/${g.slug}`),
      ];
      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
        .map((u) => `  <url><loc>${u}</loc></url>`)
        .join("\n")}\n</urlset>\n`;
      return sendRaw(req, res, 200, xml, { "Content-Type": "application/xml; charset=utf-8" });
    }

    if (pathname === "/llms.txt" && (req.method === "GET" || req.method === "HEAD")) {
      return sendRaw(req, res, 200, buildLlmsTxt(baseUrl), { "Content-Type": "text/plain; charset=utf-8" });
    }

    if (pathname === "/openapi.json" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, buildOpenApiSpec(baseUrl));
    }

    if (
      (pathname === "/.well-known/x402" ||
        pathname === "/.well-known/x402.json" ||
        pathname === "/api/x402/catalog") &&
      (req.method === "GET" || req.method === "HEAD")
    ) {
      return sendJson(req, res, 200, buildX402Catalog(baseUrl));
    }

    if (pathname === "/.well-known/mcp.json" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, {
        $schema: "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json",
        name: "io.github.gewenbo01-debug/contextdiet-x402",
        title: SERVICE_NAME,
        version: SERVICE_VERSION,
        description: "Cut 60-90% of JSON, RAG log, and HTML token bloat via x402 Base USDC & MCP.",
        url: baseUrl,
        remotes: [{ type: "streamable-http", url: `${baseUrl}/mcp` }],
      });
    }

    if (pathname === "/api/health" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, {
        status: "ok",
        service: SERVICE_ID,
        version: SERVICE_VERSION,
        payTo: PAY_TO_ADDRESS,
        ens: "gewenbo.eth",
        network: "eip155:8453",
        timestamp: new Date().toISOString(),
      });
    }

    if (pathname === "/api/sample/json" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, getSampleJsonDiet());
    }

    if (pathname === "/api/sample/prompt" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, getSamplePromptDiet());
    }

    if (pathname === "/api/sample/url" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, getSampleUrlDiet("markdown"));
    }

    if (pathname === "/api/kit-manifest" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, getKitManifest());
    }

    if (pathname === "/api/sample-kit" && (req.method === "GET" || req.method === "HEAD")) {
      const zip = buildSampleZipBuffer();
      return sendRaw(req, res, 200, zip, {
        "Content-Type": "application/zip",
        "Content-Disposition": 'attachment; filename="contextdiet-sample-kit.zip"',
        "Content-Length": String(zip.length),
      });
    }

    if (pathname === "/api/preview" && (req.method === "GET" || req.method === "POST")) {
      const body = req.method === "POST" ? await readJsonBody(req).catch(() => ({})) : {};
      const mode = parsedUrl.searchParams.get("mode") || body.mode || "json";
      if (mode === "prompt") {
        const text = parsedUrl.searchParams.get("text") || body.text || "";
        if (!text.trim() && !Array.isArray(body.chunks)) return sendJson(req, res, 200, getSamplePromptDiet());
        return sendJson(req, res, 200, compressPromptContext({ text, chunks: body.chunks, query: body.query || "" }));
      }
      if (mode === "url") {
        const url = parsedUrl.searchParams.get("url") || body.url || "";
        if (!url.trim() || !url.includes(".")) return sendJson(req, res, 200, getSampleUrlDiet("markdown"));
        const resUrl = await distillUrlContext({ url, mode: "markdown", query: body.query || "" }).catch((e) => ({
          error: e.message,
        }));
        if (resUrl.error) return sendJson(req, res, 400, resUrl);
        return sendJson(req, res, 200, resUrl);
      }
      const rawData = body.data ?? parsedUrl.searchParams.get("data");
      if (!rawData) return sendJson(req, res, 200, getSampleJsonDiet());
      const err = validateJsonParams({ data: rawData });
      if (err) return sendJson(req, res, 400, { error: err });
      return sendJson(req, res, 200, compressJsonPayload({ data: rawData }));
    }

    if (pathname === "/api/verify-tx" && req.method === "POST") {
      const body = await readJsonBody(req);
      const result = await verifyOnChainStablecoinOrder({
        chain: body.chain || "base",
        txHash: body.txHash || "",
      });
      return sendJson(req, res, result.status, result);
    }

    if (pathname === "/api/download-kit" && (req.method === "GET" || req.method === "HEAD")) {
      const token = parsedUrl.searchParams.get("token") || "";
      const check = verifyKitToken(token);
      if (!check.valid) return sendJson(req, res, 401, { error: check.reason });
      const zip = buildZipBuffer();
      return sendRaw(req, res, 200, zip, {
        "Content-Type": "application/zip",
        "Content-Disposition": 'attachment; filename="contextdiet-compressor-kit-v1.0.zip"',
        "Content-Length": String(zip.length),
      });
    }

    if (pathname === "/api/diet/json" && (req.method === "GET" || req.method === "POST" || req.method === "HEAD")) {
      const body = req.method === "POST" ? await readJsonBody(req).catch(() => ({})) : {};
      const data = body.data !== undefined ? body.data : parsedUrl.searchParams.get("data");
      const hoistTables = body.hoistTables !== false;
      const internStrings = body.internStrings !== false;
      const dropEmpty = body.dropEmpty !== false;
      const maxTokens = Number(parsedUrl.searchParams.get("maxTokens") || body.maxTokens || 4000);
      return handlePaidX402Route({
        req,
        res,
        baseUrl,
        amountAtomic: PRICING.jsonAtomic,
        description: "JSON columnar schema hoisting, empty pruning & string interning ($0.002 Base USDC)",
        bazaarMeta: {
          method: "POST",
          bodyParams: {
            data: { events: [{ id: "evt_1", status: "settled", error: null }] },
            hoistTables: true,
            internStrings: true,
            dropEmpty: true,
          },
          outputExample: getSampleJsonDiet(),
        },
        validateInput: () => validateJsonParams({ data }),
        runner: () => compressJsonPayload({ data, hoistTables, internStrings, dropEmpty, maxTokens }),
      });
    }

    if (pathname === "/api/diet/prompt" && (req.method === "GET" || req.method === "POST" || req.method === "HEAD")) {
      const body = req.method === "POST" ? await readJsonBody(req).catch(() => ({})) : {};
      const text = parsedUrl.searchParams.get("text") || body.text || "";
      const chunks = Array.isArray(body.chunks) ? body.chunks : null;
      const query = parsedUrl.searchParams.get("query") || body.query || "";
      const maxTokens = Number(parsedUrl.searchParams.get("maxTokens") || body.maxTokens || 1200);
      const dedupeThreshold = Number(body.dedupeThreshold || 0.78);
      const collapseLogs = body.collapseLogs !== false;
      return handlePaidX402Route({
        req,
        res,
        baseUrl,
        amountAtomic: PRICING.promptAtomic,
        description: "Deterministic log collapsing, 3-gram Jaccard chunk deduplication & token budget packing ($0.003 Base USDC)",
        bazaarMeta: {
          method: "POST",
          bodyParams: {
            text: "Repeated logs or RAG chunks...",
            query: "rate limit",
            maxTokens: 1200,
          },
          outputExample: getSamplePromptDiet(),
        },
        validateInput: () => validatePromptParams({ text, chunks }),
        runner: () =>
          compressPromptContext({ text, chunks, query, maxTokens, dedupeThreshold, collapseLogs }),
      });
    }

    if (pathname === "/api/diet/url" && (req.method === "GET" || req.method === "POST" || req.method === "HEAD")) {
      const body = req.method === "POST" ? await readJsonBody(req).catch(() => ({})) : {};
      const url = parsedUrl.searchParams.get("url") || body.url || "";
      const mode = parsedUrl.searchParams.get("mode") || body.mode || "markdown";
      const maxTokens = Number(parsedUrl.searchParams.get("maxTokens") || body.maxTokens || 1200);
      const query = parsedUrl.searchParams.get("query") || body.query || "";
      const sample = parsedUrl.searchParams.get("sample") === "1" || body.sample === true;
      return handlePaidX402Route({
        req,
        res,
        baseUrl,
        amountAtomic: PRICING.urlAtomic,
        description: "SSRF-guarded webpage-to-Markdown, <250-token skeleton & BM25 excerpt distiller ($0.004 Base USDC)",
        bazaarMeta: {
          method: "GET",
          queryParams: { url: "https://example.com", mode: "markdown", maxTokens: 1200 },
          outputExample: getSampleUrlDiet("markdown"),
        },
        validateInput: () => validateUrlParams({ url: sample ? "sample" : url, mode }),
        preVerifyFn: async () => {
          if (!sample && url && url !== "sample") await assertSafePublicUrl(url);
        },
        runner: () => distillUrlContext({ url, mode, maxTokens, query, sample }),
      });
    }

    if (pathname === "/mcp") {
      if (req.method === "GET" || req.method === "HEAD") {
        return sendJson(req, res, 200, {
          name: SERVICE_ID,
          version: SERVICE_VERSION,
          transport: "streamable-http",
          tools: MCP_TOOLS,
        });
      }
      if (req.method === "POST") {
        const rpc = await readJsonBody(req);
        if (Array.isArray(rpc)) {
          const replies = [];
          for (const item of rpc) {
            const r = await handleMcpRequest(item, { baseUrl, headers: req.headers });
            if (r !== null) replies.push(r);
          }
          return sendJson(req, res, 200, replies);
        }
        const reply = await handleMcpRequest(rpc, { baseUrl, headers: req.headers });
        if (reply === null) {
          res.writeHead(202, corsHeaders());
          res.end();
          return;
        }
        return sendJson(req, res, 200, reply);
      }
    }

    return sendJson(req, res, 404, { error: "Not found", path: pathname });
  } catch (err) {
    return sendJson(req, res, 500, { error: err?.message || "Internal server error" });
  }
}
