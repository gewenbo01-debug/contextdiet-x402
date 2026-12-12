/**
 * Streamable HTTP & stdio MCP Server for ContextDiet x402.
 */

import { PRICING, SERVICE_ID, SERVICE_NAME, SERVICE_VERSION } from "./config.js";
import {
  compressJsonPayload,
  compressPromptContext,
  distillUrlContext,
  validateJsonParams,
  validatePromptParams,
  validateUrlParams,
} from "./dietEngine.js";
import { assertSafePublicUrl } from "./ssrf.js";
import { buildPaymentRequiredBody, extractPaymentHeader, verifyAndSettleX402 } from "./x402.js";

const TOOL_LIST = [
  {
    name: "compress_json_context",
    description:
      "Compress bloated JSON/MCP tool responses using columnar schema hoisting, empty-field pruning, repeated string interning, and token-budget trimming.",
    annotations: {
      title: "JSON Columnar Context Compressor",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["data"],
      properties: {
        data: { description: "JSON object, array, or JSON string to compress" },
        hoistTables: { type: "boolean", description: "Convert homogeneous object arrays into _schema/_rows tables" },
        internStrings: { type: "boolean", description: "Intern repeated strings >= 24 chars into _dict" },
        dropEmpty: { type: "boolean", description: "Prune null, empty strings, and empty containers" },
        maxTokens: { type: "integer", minimum: 60, maximum: 20000, description: "Optional max token budget" },
      },
    },
  },
  {
    name: "dedupe_prompt_rag_context",
    description:
      "Collapse repetitive CI/server log lines, deduplicate near-duplicate RAG chunks via 3-gram Jaccard filtering, and pack chunks within maxTokens.",
    annotations: {
      title: "RAG & Log Context Deduplicator",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        text: { type: "string", maxLength: 200000, description: "Raw prompt, logs, or retrieved context text" },
        chunks: { type: "array", items: { type: "string" }, description: "Optional array of RAG chunk strings" },
        query: { type: "string", maxLength: 500, description: "Optional query to prioritize relevant chunks" },
        maxTokens: { type: "integer", minimum: 80, maximum: 16000, description: "Target max output tokens" },
        dedupeThreshold: { type: "number", minimum: 0.3, maximum: 0.99, description: "3-gram Jaccard threshold" },
        collapseLogs: { type: "boolean", description: "Collapse repeated timestamped log lines" },
      },
    },
  },
  {
    name: "distill_web_page",
    description:
      "Fetch a public URL with SSRF protection and distill HTML into compact Markdown, a <250-token structural skeleton, or query-ranked BM25 excerpts.",
    annotations: {
      title: "Webpage-to-Markdown & BM25 Distiller",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["url"],
      properties: {
        url: { type: "string", format: "uri", maxLength: 500, description: "Public http/https URL (or 'sample')" },
        mode: { type: "string", enum: ["markdown", "skeleton", "bm25"], description: "Output density mode" },
        maxTokens: { type: "integer", minimum: 100, maximum: 6000, description: "Target token cap" },
        query: { type: "string", maxLength: 300, description: "Query used when mode=bm25" },
      },
    },
  },
  {
    name: "compress_json_context_paid",
    description:
      "Paid x402 endpoint ($0.002 Base USDC): JSON columnar compression, string interning, USD savings metrics & SHA-256 auditReceipt.",
    annotations: {
      title: "Paid JSON Context Compressor (x402)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["data"],
      properties: {
        data: { description: "JSON object, array, or JSON string to compress" },
        hoistTables: { type: "boolean" },
        internStrings: { type: "boolean" },
        dropEmpty: { type: "boolean" },
        maxTokens: { type: "integer", minimum: 60, maximum: 20000 },
      },
    },
  },
  {
    name: "dedupe_prompt_rag_context_paid",
    description:
      "Paid x402 endpoint ($0.003 Base USDC): log collapsing, 3-gram RAG deduplication, token-budget packing & SHA-256 auditReceipt.",
    annotations: {
      title: "Paid RAG Context Deduplicator (x402)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        text: { type: "string", maxLength: 200000 },
        chunks: { type: "array", items: { type: "string" } },
        query: { type: "string", maxLength: 500 },
        maxTokens: { type: "integer", minimum: 80, maximum: 16000 },
        dedupeThreshold: { type: "number", minimum: 0.3, maximum: 0.99 },
        collapseLogs: { type: "boolean" },
      },
    },
  },
  {
    name: "distill_web_page_paid",
    description:
      "Paid x402 endpoint ($0.004 Base USDC): SSRF-guarded webpage-to-Markdown, skeleton & BM25 distiller with SHA-256 auditReceipt.",
    annotations: {
      title: "Paid Webpage Distiller (x402)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["url"],
      properties: {
        url: { type: "string", format: "uri", maxLength: 500 },
        mode: { type: "string", enum: ["markdown", "skeleton", "bm25"] },
        maxTokens: { type: "integer", minimum: 100, maximum: 6000 },
        query: { type: "string", maxLength: 300 },
      },
    },
  },
];

export const MCP_TOOLS = TOOL_LIST;

function jsonRpcResult(id, result) {
  return { jsonrpc: "2.0", id, result };
}

function jsonRpcError(id, code, message, data = undefined) {
  return { jsonrpc: "2.0", id, error: data ? { code, message, data } : { code, message } };
}

function textResult(obj, isError = false) {
  return {
    content: [{ type: "text", text: JSON.stringify(obj, null, 2) }],
    isError,
  };
}

export async function handleMcpRequest(rpc, { baseUrl = "https://diet.psyverse.fun", headers = {} } = {}) {
  if (!rpc || rpc.jsonrpc !== "2.0" || typeof rpc.method !== "string") {
    return jsonRpcError(rpc?.id ?? null, -32600, "Invalid JSON-RPC 2.0 request");
  }

  const { id, method, params } = rpc;
  const isNotification = id === undefined || id === null;

  if (method === "notifications/initialized" || method === "notifications/cancelled") {
    return null;
  }

  if (method === "initialize") {
    return jsonRpcResult(id, {
      protocolVersion: "2024-11-05",
      capabilities: { tools: {} },
      serverInfo: { name: SERVICE_ID, title: SERVICE_NAME, version: SERVICE_VERSION },
    });
  }

  if (method === "ping") {
    return jsonRpcResult(id, {});
  }

  if (method === "tools/list") {
    return jsonRpcResult(id, { tools: TOOL_LIST });
  }

  if (method === "tools/call") {
    const toolName = params?.name;
    const args = params?.arguments || {};
    const meta = params?._meta || null;

    if (toolName === "compress_json_context") {
      const err = validateJsonParams(args);
      if (err) return jsonRpcResult(id, textResult({ error: err }, true));
      return jsonRpcResult(id, textResult(compressJsonPayload(args)));
    }

    if (toolName === "dedupe_prompt_rag_context") {
      const err = validatePromptParams(args);
      if (err) return jsonRpcResult(id, textResult({ error: err }, true));
      return jsonRpcResult(id, textResult(compressPromptContext(args)));
    }

    if (toolName === "distill_web_page") {
      const err = validateUrlParams(args);
      if (err) return jsonRpcResult(id, textResult({ error: err }, true));
      try {
        const res = await distillUrlContext(args);
        return jsonRpcResult(id, textResult(res));
      } catch (e) {
        return jsonRpcResult(id, textResult({ error: e.message }, true));
      }
    }

    const paidSpecs = {
      compress_json_context_paid: {
        amountAtomic: PRICING.jsonAtomic,
        resourceUrl: `${baseUrl}/api/diet/json`,
        description: "JSON columnar context compression ($0.002 Base USDC)",
        validate: () => validateJsonParams(args),
        run: () => compressJsonPayload(args),
      },
      dedupe_prompt_rag_context_paid: {
        amountAtomic: PRICING.promptAtomic,
        resourceUrl: `${baseUrl}/api/diet/prompt`,
        description: "Prompt & RAG chunk deduplication ($0.003 Base USDC)",
        validate: () => validatePromptParams(args),
        run: () => compressPromptContext(args),
      },
      distill_web_page_paid: {
        amountAtomic: PRICING.urlAtomic,
        resourceUrl: `${baseUrl}/api/diet/url`,
        description: "Webpage-to-Markdown/BM25 distillation ($0.004 Base USDC)",
        validate: () => validateUrlParams(args),
        preVerify: async () => {
          if (args.url && args.url !== "sample") await assertSafePublicUrl(args.url);
        },
        run: () => distillUrlContext(args),
      },
    };

    const spec = paidSpecs[toolName];
    if (!spec) {
      return isNotification ? null : jsonRpcError(id, -32601, `Unknown tool: ${toolName}`);
    }

    const paymentPayload = extractPaymentHeader(headers, meta);
    if (!paymentPayload) {
      const body = buildPaymentRequiredBody({
        amountAtomic: spec.amountAtomic,
        resourceUrl: spec.resourceUrl,
        description: spec.description,
      });
      return jsonRpcResult(id, textResult(body, true));
    }

    const err = spec.validate();
    if (err) return jsonRpcResult(id, textResult({ error: err }, true));

    const settled = await verifyAndSettleX402({
      paymentPayload,
      amountAtomic: spec.amountAtomic,
      resourceUrl: spec.resourceUrl,
      description: spec.description,
      preVerifyFn: spec.preVerify,
    });
    if (!settled.ok) {
      return jsonRpcResult(id, textResult({ error: settled.reason, stage: settled.stage }, true));
    }

    const out = await spec.run();
    return jsonRpcResult(id, textResult({ ...out, x402_settlement: settled.settlement }));
  }

  return isNotification ? null : jsonRpcError(id, -32601, `Method not found: ${method}`);
}
