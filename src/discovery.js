/**
 * Discovery descriptors for ContextDiet x402: /.well-known/x402.json, /openapi.json, /llms.txt
 */

import {
  BASE_USDC_ADDRESS,
  CANONICAL_URL,
  GITHUB_REPO_URL,
  HUB_URL,
  PAYMENT_PORTAL,
  PAY_TO_ADDRESS,
  PRICING,
  SERVICE_NAME,
  SERVICE_VERSION,
} from "./config.js";
import { getSampleJsonDiet, getSamplePromptDiet, getSampleUrlDiet } from "./dietEngine.js";

function buildAccept(amountAtomic, description, resourceUrl) {
  return [
    {
      scheme: "exact",
      network: "eip155:8453",
      amount: String(amountAtomic),
      asset: BASE_USDC_ADDRESS,
      payTo: PAY_TO_ADDRESS,
      maxTimeoutSeconds: 120,
      extra: {
        name: "USD Coin",
        version: "2",
        resource: resourceUrl,
        description,
      },
    },
  ];
}

export function buildX402Catalog(baseUrl = CANONICAL_URL) {
  const endpoints = [
    {
      method: "GET",
      url: `${baseUrl}/api/diet/url`,
      pricing: "$0.004 USDC (Base)",
      description: "SSRF-guarded live webpage-to-Markdown, <250-token skeleton, or BM25 excerpt distiller",
      accepts: buildAccept(
        PRICING.urlAtomic,
        "Webpage-to-Markdown, skeleton & BM25 context distillation ($0.004 Base USDC)",
        `${baseUrl}/api/diet/url`
      ),
    },
    {
      method: "POST",
      url: `${baseUrl}/api/diet/json`,
      pricing: "$0.002 USDC (Base)",
      description: "Columnar schema hoisting, empty pruning & string interning for bloated JSON/MCP outputs",
      accepts: buildAccept(
        PRICING.jsonAtomic,
        "JSON columnar context compression & token savings proof ($0.002 Base USDC)",
        `${baseUrl}/api/diet/json`
      ),
    },
    {
      method: "POST",
      url: `${baseUrl}/api/diet/prompt`,
      pricing: "$0.003 USDC (Base)",
      description: "Log-line collapsing, 3-gram Jaccard chunk deduplication & maxTokens budget packing",
      accepts: buildAccept(
        PRICING.promptAtomic,
        "Prompt, RAG chunk & log context deduplication ($0.003 Base USDC)",
        `${baseUrl}/api/diet/prompt`
      ),
    },
    {
      method: "GET",
      url: `${baseUrl}/api/sample/json`,
      pricing: "FREE",
      description: "Deterministic JSON columnar compression & string-interning sample",
    },
    {
      method: "GET",
      url: `${baseUrl}/api/sample/prompt`,
      pricing: "FREE",
      description: "Deterministic RAG chunk & log deduplication sample",
    },
    {
      method: "GET",
      url: `${baseUrl}/api/sample/url`,
      pricing: "FREE",
      description: "Deterministic HTML-to-Markdown / skeleton distillation sample",
    },
  ];

  return {
    version: "x402/2",
    x402Version: 2,
    service: `${SERVICE_NAME} — Semantic Context Compressor, JSON Columnar Hoister & Web Distiller`,
    payTo: PAY_TO_ADDRESS,
    network: "eip155:8453",
    sampleUrl: `${baseUrl}/api/sample/url`,
    resources: [
      `${baseUrl}/api/diet/url`,
      `${baseUrl}/api/diet/json`,
      `${baseUrl}/api/diet/prompt`,
    ],
    accepts: endpoints[0].accepts,
    provider: {
      name: SERVICE_NAME,
      description:
        "Deterministic JSON columnar hoisting, RAG chunk & log deduplication, and SSRF-guarded webpage-to-Markdown/BM25 distillation via Base USDC (x402) or MCP.",
      ens: "gewenbo.eth",
      wallet: PAY_TO_ADDRESS,
      url: baseUrl,
      github: GITHUB_REPO_URL,
      paymentPortal: PAYMENT_PORTAL,
      bundleHub: HUB_URL,
    },
    mcp: {
      transport: "streamable-http",
      url: `${baseUrl}/mcp`,
      tools: [
        "compress_json_context",
        "dedupe_prompt_rag_context",
        "distill_web_page",
        "compress_json_context_paid",
        "dedupe_prompt_rag_context_paid",
        "distill_web_page_paid",
      ],
    },
    endpoints,
  };
}

export function buildOpenApiSpec(baseUrl = CANONICAL_URL) {
  return {
    openapi: "3.1.0",
    info: {
      title: `${SERVICE_NAME} API`,
      version: SERVICE_VERSION,
      description:
        "Deterministic JSON columnar compressor, RAG/log deduplicator, and SSRF-guarded HTML-to-Markdown/BM25 distiller via Base USDC x402 or MCP.",
      "x-guidance":
        "Use FREE /api/sample/json, /api/sample/prompt, /api/sample/url for previews. Use PAID /api/diet/json ($0.002), /api/diet/prompt ($0.003), or /api/diet/url ($0.004) via Base USDC x402.",
      contact: { name: "Gewenbo", url: PAYMENT_PORTAL },
    },
    servers: [{ url: baseUrl }],
    paths: {
      "/api/health": {
        get: {
          operationId: "healthCheck",
          summary: "Service health & payment config",
          security: [],
          responses: { "200": { description: "Healthy service status" } },
        },
      },
      "/api/sample/json": {
        get: {
          operationId: "sampleJsonDiet",
          summary: "Free deterministic JSON columnar compression sample",
          security: [],
          responses: {
            "200": { description: "Sample compressed JSON", content: { "application/json": { example: getSampleJsonDiet() } } },
          },
        },
      },
      "/api/sample/prompt": {
        get: {
          operationId: "samplePromptDiet",
          summary: "Free deterministic prompt & log deduplication sample",
          security: [],
          responses: {
            "200": { description: "Sample deduplicated prompt", content: { "application/json": { example: getSamplePromptDiet() } } },
          },
        },
      },
      "/api/sample/url": {
        get: {
          operationId: "sampleUrlDiet",
          summary: "Free deterministic webpage distillation sample",
          security: [],
          responses: {
            "200": { description: "Sample distilled Markdown", content: { "application/json": { example: getSampleUrlDiet() } } },
          },
        },
      },
      "/api/diet/json": {
        post: {
          operationId: "compressJsonContextX402",
          summary: "Compress bloated JSON/MCP payload via columnar hoisting & string interning ($0.002 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.002", currency: "USD" },
          },
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    data: { description: "Arbitrary JSON object, array, or JSON string" },
                    hoistTables: { type: "boolean", default: true },
                    internStrings: { type: "boolean", default: true },
                    dropEmpty: { type: "boolean", default: true },
                    maxTokens: { type: "integer", default: 4000 },
                  },
                },
              },
            },
          },
          responses: {
            "200": { description: "Compressed JSON & SHA-256 ROI receipt" },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
      },
      "/api/diet/prompt": {
        post: {
          operationId: "compressPromptContextX402",
          summary: "Collapse logs, deduplicate RAG chunks via 3-gram Jaccard & pack to token budget ($0.003 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.003", currency: "USD" },
          },
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    text: { type: "string" },
                    chunks: { type: "array", items: { type: "string" } },
                    query: { type: "string" },
                    maxTokens: { type: "integer", default: 1200 },
                    dedupeThreshold: { type: "number", default: 0.78 },
                    collapseLogs: { type: "boolean", default: true },
                  },
                },
              },
            },
          },
          responses: {
            "200": { description: "Deduplicated context & token savings stats" },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
      },
      "/api/diet/url": {
        get: {
          operationId: "distillUrlContextX402",
          summary: "Distill webpage HTML into dense Markdown, <250-token skeleton, or BM25 excerpts ($0.004 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.004", currency: "USD" },
          },
          parameters: [
            { name: "url", in: "query", required: true, schema: { type: "string", default: "https://example.com" } },
            { name: "mode", in: "query", schema: { type: "string", enum: ["markdown", "skeleton", "bm25"], default: "markdown" } },
            { name: "maxTokens", in: "query", schema: { type: "integer", default: 1200, minimum: 100, maximum: 6000 } },
            { name: "query", in: "query", schema: { type: "string" } },
          ],
          responses: {
            "200": { description: "Distilled webpage Markdown & token savings receipt" },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
      },
    },
  };
}

export function buildLlmsTxt(baseUrl = CANONICAL_URL) {
  return `# ${SERVICE_NAME}
> Deterministic JSON columnar compressor, RAG chunk & log deduplicator, and SSRF-guarded HTML-to-Markdown/BM25 distiller for AI agents and developers.

## Endpoints
- Live Web Compressor & Savings Calculator: ${baseUrl}/
- Shareable SSR Savings Report: ${baseUrl}/report?mode=json
- Dynamic README Badge: ${baseUrl}/badge.svg?mode=json
- Free Samples:
  - GET ${baseUrl}/api/sample/json
  - GET ${baseUrl}/api/sample/prompt
  - GET ${baseUrl}/api/sample/url
- Paid x402 Endpoints (Base Mainnet USDC eip155:8453 -> ${PAY_TO_ADDRESS}):
  - POST ${baseUrl}/api/diet/json ($0.002)
  - POST ${baseUrl}/api/diet/prompt ($0.003)
  - GET ${baseUrl}/api/diet/url?url=https://example.com&mode=markdown ($0.004)
- Remote MCP (Streamable HTTP): ${baseUrl}/mcp
- Local stdio CLI: npx -y github:gewenbo01-debug/contextdiet-x402 --stdio
- Discovery: ${baseUrl}/.well-known/x402.json | ${baseUrl}/.well-known/mcp.json | ${baseUrl}/openapi.json

## Pro Kit ($19 One-Time)
- 8-file ContextDiet Compressor Kit ZIP via 5-chain USDC/USDT (/api/verify-tx) or PayPal/WeChat/Alipay (${PAYMENT_PORTAL})
- Included in the $59 Sovereign AI Builder Bundle: ${HUB_URL}
`;
}
