/**
 * Deterministic Semantic Context Compressor & Web Distiller Engine.
 * - JSON Columnar Hoisting, Empty Pruning & Repeated String Interning
 * - Prompt/RAG/Log Line Collapsing, 3-Gram Jaccard Deduplication & Token Budget Packing
 * - SSRF-Guarded HTML-to-Markdown, <250-Token Skeleton & BM25 Excerpt Extraction
 */

import crypto from "node:crypto";
import { safeFetch } from "./ssrf.js";

const URL_CACHE = new Map();
const URL_CACHE_TTL_MS = 120_000;

export function estimateTokens(input) {
  const str = typeof input === "string" ? input : JSON.stringify(input ?? "");
  if (!str) return 0;
  const bytes = Buffer.byteLength(str, "utf8");
  const punct = (str.match(/[{}\[\]":,]/g) || []).length;
  const words = str.trim().split(/\s+/).filter(Boolean).length;
  const heuristic = Math.ceil((bytes / 3.9 + words * 1.28 + punct * 0.42) / 2);
  return Math.max(1, heuristic);
}

function buildSavingsStats(rawStr, compressedStr) {
  const rawBytes = Buffer.byteLength(rawStr, "utf8");
  const compressedBytes = Buffer.byteLength(compressedStr, "utf8");
  const rawTokens = estimateTokens(rawStr);
  const compressedTokens = estimateTokens(compressedStr);
  const bytesSaved = Math.max(0, rawBytes - compressedBytes);
  const tokensSaved = Math.max(0, rawTokens - compressedTokens);
  const bytesSavedPct = rawBytes > 0 ? Number(((bytesSaved / rawBytes) * 100).toFixed(1)) : 0;
  const tokensSavedPct = rawTokens > 0 ? Number(((tokensSaved / rawTokens) * 100).toFixed(1)) : 0;
  const usdSavedSonnet4Per1k = Number((((tokensSaved / 1_000_000) * 3.0) * 1000).toFixed(2));
  const usdSavedOpus4Per1k = Number((((tokensSaved / 1_000_000) * 15.0) * 1000).toFixed(2));
  return {
    rawBytes,
    compressedBytes,
    bytesSaved,
    bytesSavedPct,
    rawTokens,
    compressedTokens,
    tokensSaved,
    tokensSavedPct,
    usdSavedSonnet4Per1kCalls: usdSavedSonnet4Per1k,
    usdSavedOpus4Per1kCalls: usdSavedOpus4Per1k,
  };
}

function sha256Receipt(obj) {
  return "sha256-" + crypto.createHash("sha256").update(JSON.stringify(obj)).digest("hex");
}

function pruneEmptyValues(val) {
  if (val === null || val === undefined || val === "") return undefined;
  if (Array.isArray(val)) {
    const out = val.map((item) => pruneEmptyValues(item)).filter((item) => item !== undefined);
    return out.length > 0 ? out : undefined;
  }
  if (typeof val === "object") {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      const cleaned = pruneEmptyValues(v);
      if (cleaned !== undefined) out[k] = cleaned;
    }
    return Object.keys(out).length > 0 ? out : undefined;
  }
  return val;
}

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function hoistArrays(val) {
  if (Array.isArray(val)) {
    const mapped = val.map((item) => hoistArrays(item));
    if (mapped.length >= 2 && mapped.every((x) => isPlainObject(x) && !x._schema)) {
      const keyCounts = new Map();
      for (const item of mapped) {
        for (const k of Object.keys(item)) {
          keyCounts.set(k, (keyCounts.get(k) || 0) + 1);
        }
      }
      const cols = [...keyCounts.entries()]
        .filter(([, count]) => count >= Math.ceil(mapped.length * 0.5))
        .map(([k]) => k);
      const totalCells = mapped.reduce((s, item) => s + Object.keys(item).length, 0);
      const covered = mapped.reduce(
        (s, item) => s + cols.filter((c) => Object.prototype.hasOwnProperty.call(item, c)).length,
        0
      );
      if (cols.length >= 2 && totalCells > 0 && covered / totalCells >= 0.7) {
        const extraKeys = new Set();
        const rows = mapped.map((item) => {
          const row = cols.map((c) => (Object.prototype.hasOwnProperty.call(item, c) ? item[c] : null));
          const extras = {};
          for (const [k, v] of Object.entries(item)) {
            if (!cols.includes(k)) {
              extras[k] = v;
              extraKeys.add(k);
            }
          }
          return Object.keys(extras).length > 0 ? [...row, extras] : row;
        });
        return {
          _schema: extraKeys.size > 0 ? [...cols, "_extra"] : cols,
          _rows: rows,
        };
      }
    }
    return mapped;
  }
  if (isPlainObject(val)) {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      out[k] = hoistArrays(v);
    }
    return out;
  }
  return val;
}

function internRepeatedStrings(val, { minLen = 24, minFreq = 3 } = {}) {
  const counts = new Map();
  function scan(node) {
    if (typeof node === "string") {
      if (node.length >= minLen) counts.set(node, (counts.get(node) || 0) + 1);
      return;
    }
    if (Array.isArray(node)) {
      for (const x of node) scan(x);
      return;
    }
    if (isPlainObject(node)) {
      for (const [k, v] of Object.entries(node)) {
        if (k !== "_schema") scan(v);
      }
    }
  }
  scan(val);

  const dict = {};
  const reverse = new Map();
  let idx = 0;
  for (const [str, freq] of [...counts.entries()].sort((a, b) => b[1] * b[0].length - a[1] * a[0].length)) {
    if (freq >= minFreq && idx < 40) {
      const sym = `$s${idx++}`;
      dict[sym] = str;
      reverse.set(str, sym);
    }
  }
  if (idx === 0) return val;

  function replace(node) {
    if (typeof node === "string") return reverse.get(node) || node;
    if (Array.isArray(node)) return node.map((x) => replace(x));
    if (isPlainObject(node)) {
      const out = {};
      for (const [k, v] of Object.entries(node)) {
        out[k] = k === "_schema" ? v : replace(v);
      }
      return out;
    }
    return node;
  }

  return { _dict: dict, _data: replace(val) };
}

function trimToTokenBudget(val, maxTokens) {
  if (!maxTokens || maxTokens <= 0) return val;
  let current = val;
  if (estimateTokens(JSON.stringify(current)) <= maxTokens) return current;

  function shrinkArrays(node, keepRatio) {
    if (Array.isArray(node)) {
      if (node.length > 3) {
        const keep = Math.max(2, Math.floor(node.length * keepRatio));
        const trimmed = node.slice(0, keep).map((x) => shrinkArrays(x, keepRatio));
        trimmed.push({ _omittedItems: node.length - keep });
        return trimmed;
      }
      return node.map((x) => shrinkArrays(x, keepRatio));
    }
    if (isPlainObject(node)) {
      if (Array.isArray(node._rows) && node._rows.length > 3) {
        const keep = Math.max(2, Math.floor(node._rows.length * keepRatio));
        return {
          ...node,
          _rows: node._rows.slice(0, keep),
          _omittedRows: node._rows.length - keep,
        };
      }
      const out = {};
      for (const [k, v] of Object.entries(node)) {
        out[k] = shrinkArrays(v, keepRatio);
      }
      return out;
    }
    if (typeof node === "string" && node.length > 260) {
      return `${node.slice(0, 240)}…[+${node.length - 240} chars]`;
    }
    return node;
  }

  for (const ratio of [0.65, 0.4, 0.25]) {
    current = shrinkArrays(current, ratio);
    if (estimateTokens(JSON.stringify(current)) <= maxTokens) break;
  }
  return current;
}

export function compressJsonPayload({
  data,
  hoistTables = true,
  internStrings = true,
  dropEmpty = true,
  maxTokens = 4000,
} = {}) {
  let parsed = data;
  if (typeof data === "string") {
    parsed = JSON.parse(data);
  }
  const rawStr = JSON.stringify(parsed, null, 2);
  let work = dropEmpty ? pruneEmptyValues(parsed) ?? {} : parsed;
  if (hoistTables) work = hoistArrays(work);
  if (internStrings) work = internRepeatedStrings(work);
  work = trimToTokenBudget(work, maxTokens);
  const compactStr = JSON.stringify(work);
  const stats = buildSavingsStats(rawStr, compactStr);
  const payload = {
    mode: "json_columnar_diet",
    transforms: {
      dropEmpty: Boolean(dropEmpty),
      hoistTables: Boolean(hoistTables),
      internStrings: Boolean(internStrings),
      maxTokens: Number(maxTokens) || 0,
    },
    stats,
    compressed: work,
    compactJson: compactStr,
  };
  return { ...payload, auditReceipt: sha256Receipt(payload) };
}

function normalizeLogSignature(line) {
  return line
    .replace(/\b\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?\b/g, "<TS>")
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "<UUID>")
    .replace(/\b0x[0-9a-f]{12,}\b/gi, "<HEX>")
    .replace(/\b\d+(?:\.\d+)?ms\b/gi, "<MS>")
    .trim();
}

function collapseRepeatedLines(text) {
  const lines = String(text || "").split(/\r?\n/);
  const out = [];
  let prevSig = null;
  let prevRaw = "";
  let count = 0;
  let collapsedCount = 0;

  function flush() {
    if (!prevRaw && count === 0) return;
    if (count > 1) {
      out.push(`${prevRaw} [×${count} similar lines collapsed]`);
      collapsedCount += count - 1;
    } else if (prevRaw !== "") {
      out.push(prevRaw);
    }
  }

  for (const raw of lines) {
    const trimmed = raw.trimEnd();
    if (!trimmed.trim()) {
      flush();
      prevSig = null;
      prevRaw = "";
      count = 0;
      if (out.length > 0 && out[out.length - 1] !== "") {
        out.push("");
      }
      continue;
    }
    const sig = normalizeLogSignature(trimmed);
    if (sig === prevSig && sig.length >= 12) {
      count += 1;
    } else {
      flush();
      prevSig = sig;
      prevRaw = trimmed;
      count = 1;
    }
  }
  flush();
  return { text: out.join("\n").replace(/\n{3,}/g, "\n\n").trim(), collapsedCount };
}

function tokenizeWords(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function ngramSet(text) {
  const words = tokenizeWords(text);
  if (words.length <= 3) return new Set(words);
  const grams = new Set();
  for (let i = 0; i <= words.length - 3; i++) {
    grams.add(`${words[i]} ${words[i + 1]} ${words[i + 2]}`);
  }
  return grams;
}

function jaccard(a, b) {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const item of a) {
    if (b.has(item)) inter += 1;
  }
  return inter / (a.size + b.size - inter);
}

export function compressPromptContext({
  text = "",
  chunks = null,
  query = "",
  maxTokens = 1200,
  dedupeThreshold = 0.78,
  collapseLogs = true,
  stripComments = false,
} = {}) {
  const rawInput = Array.isArray(chunks)
    ? chunks.map((c) => (typeof c === "string" ? c : c?.text || JSON.stringify(c))).join("\n\n")
    : String(text || "");

  let workText = rawInput;
  if (stripComments) {
    workText = workText
      .split(/\r?\n/)
      .filter((line) => !/^\s*(?:\/\/|#(?!!)|\/\*|\*\/)/.test(line))
      .join("\n");
  }

  let logCollapsedLines = 0;
  if (collapseLogs) {
    const collapsed = collapseRepeatedLines(workText);
    workText = collapsed.text;
    logCollapsedLines = collapsed.collapsedCount;
  }

  const rawUnits = Array.isArray(chunks)
    ? chunks.map((c, idx) => ({
        idx,
        text: collapseLogs ? collapseRepeatedLines(typeof c === "string" ? c : c?.text || "").text : String(typeof c === "string" ? c : c?.text || ""),
      }))
    : workText
        .split(/\n{2,}|(?<=[.!?。！？])\s+(?=[A-Z0-9\u4e00-\u9fff])/)
        .map((t, idx) => ({ idx, text: t.trim() }))
        .filter((u) => u.text.length > 0);

  const keptSets = [];
  const uniqueUnits = [];
  let droppedDuplicates = 0;

  for (const unit of rawUnits) {
    const grams = ngramSet(unit.text);
    const isDup = keptSets.some((s) => jaccard(s, grams) >= dedupeThreshold);
    if (isDup) {
      droppedDuplicates += 1;
      continue;
    }
    keptSets.push(grams);
    uniqueUnits.push(unit);
  }

  const queryTerms = new Set(tokenizeWords(query));
  const scored = uniqueUnits.map((u) => {
    const tokens = tokenizeWords(u.text);
    let overlap = 0;
    if (queryTerms.size > 0) {
      for (const t of tokens) {
        if (queryTerms.has(t)) overlap += 1;
      }
    }
    const density = tokens.length > 0 ? overlap / Math.sqrt(tokens.length) : 0;
    return { ...u, tokensCount: estimateTokens(u.text), score: queryTerms.size > 0 ? density : 1 / (1 + u.idx * 0.05) };
  });

  const ranked =
    queryTerms.size > 0 ? [...scored].sort((a, b) => b.score - a.score || a.idx - b.idx) : scored;

  const budget = Math.max(80, Number(maxTokens) || 1200);
  const chosen = [];
  let usedTokens = 0;
  for (const item of ranked) {
    if (usedTokens + item.tokensCount <= budget) {
      chosen.push(item);
      usedTokens += item.tokensCount;
    } else if (chosen.length === 0) {
      const charLimit = Math.max(120, budget * 3);
      chosen.push({ ...item, text: `${item.text.slice(0, charLimit)}…` });
      usedTokens = budget;
      break;
    }
  }
  chosen.sort((a, b) => a.idx - b.idx);

  const compressedText = chosen.map((c) => c.text).join("\n\n").trim();
  const stats = buildSavingsStats(rawInput, compressedText);
  const payload = {
    mode: "prompt_rag_dedupe",
    query: query || null,
    totalInputUnits: rawUnits.length,
    keptChunks: chosen.length,
    droppedDuplicates,
    logCollapsedLines,
    stats,
    compressedText,
  };
  return { ...payload, auditReceipt: sha256Receipt(payload) };
}

function decodeEntities(str) {
  return str
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

function stripTags(html) {
  return decodeEntities(String(html || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
}

export function distillHtmlToContext({
  html,
  url,
  mode = "markdown",
  maxTokens = 1200,
  query = "",
} = {}) {
  const rawHtml = String(html || "");
  const titleMatch = rawHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const descMatch = rawHtml.match(
    /<meta[^>]+(?:name|property)=["'](?:description|og:description)["'][^>]+content=["']([^"']+)["']/i
  );
  const title = titleMatch ? stripTags(titleMatch[1]) : "";
  const description = descMatch ? decodeEntities(descMatch[1].trim()) : "";

  const cleanedHtml = rawHtml
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|iframe|template)[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<(nav|footer|aside)[^>]*>[\s\S]*?<\/\1>/gi, " ");

  const blocks = [];
  const blockRegex = /<(h1|h2|h3|p|li|blockquote|pre|tr)[^>]*>([\s\S]*?)<\/\1>/gi;
  let m;
  while ((m = blockRegex.exec(cleanedHtml)) !== null) {
    const tag = m[1].toLowerCase();
    const txt = stripTags(m[2]);
    if (!txt || txt.length < 3) continue;
    if (tag === "h1") blocks.push(`# ${txt}`);
    else if (tag === "h2") blocks.push(`## ${txt}`);
    else if (tag === "h3") blocks.push(`### ${txt}`);
    else if (tag === "li") blocks.push(`- ${txt}`);
    else if (tag === "tr") blocks.push(`| ${txt} |`);
    else blocks.push(txt);
  }

  const dedupedBlocks = [];
  const seen = new Set();
  for (const b of blocks) {
    const key = b.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      dedupedBlocks.push(b);
    }
  }

  const headings = dedupedBlocks.filter((b) => b.startsWith("#")).slice(0, 12);
  let distilled = "";

  if (mode === "skeleton") {
    const facts = dedupedBlocks.filter((b) => !b.startsWith("#")).slice(0, 6);
    const parts = [
      title ? `# ${title}` : null,
      description ? `> ${description}` : null,
      headings.length ? `## Outline\n${headings.join("\n")}` : null,
      facts.length ? `## Key Facts\n${facts.map((f) => `- ${f.slice(0, 160)}`).join("\n")}` : null,
    ].filter(Boolean);
    distilled = parts.join("\n\n");
  } else if (mode === "bm25" && query) {
    const qTerms = new Set(tokenizeWords(query));
    const scored = dedupedBlocks
      .map((b, idx) => {
        const w = tokenizeWords(b);
        const hits = w.filter((t) => qTerms.has(t)).length;
        const score = w.length ? hits / (w.length + 4) : 0;
        return { b, idx, score };
      })
      .sort((a, b) => b.score - a.score || a.idx - b.idx);
    const picked = [];
    let tok = 0;
    for (const s of scored) {
      const t = estimateTokens(s.b);
      if (tok + t <= maxTokens) {
        picked.push(s.b);
        tok += t;
      }
    }
    distilled = `${title ? `# ${title}\n\n` : ""}${picked.join("\n\n")}`.trim();
  } else {
    const header = [title ? `# ${title}` : null, description ? `> ${description}` : null]
      .filter(Boolean)
      .join("\n\n");
    const out = header ? [header] : [];
    let tok = estimateTokens(header);
    for (const b of dedupedBlocks) {
      const t = estimateTokens(b);
      if (tok + t > maxTokens) break;
      out.push(b);
      tok += t;
    }
    distilled = out.join("\n\n").trim();
  }

  const stats = buildSavingsStats(rawHtml, distilled || title || url || "");
  const payload = {
    url,
    mode,
    title,
    description,
    headingsCount: headings.length,
    blocksExtracted: dedupedBlocks.length,
    stats,
    distilled,
  };
  return { ...payload, auditReceipt: sha256Receipt(payload) };
}

export async function distillUrlContext({
  url,
  mode = "markdown",
  maxTokens = 1200,
  query = "",
  sample = false,
} = {}) {
  if (sample || !url || url === "sample") {
    return getSampleUrlDiet(mode);
  }
  const cacheKey = `${url}::${mode}::${maxTokens}::${query}`;
  const cached = URL_CACHE.get(cacheKey);
  if (cached && Date.now() - cached.ts < URL_CACHE_TTL_MS) {
    return { ...cached.data, cached: true };
  }
  const res = await safeFetch(url, { timeoutMs: 4800, maxBytes: 1_200_000 });
  if (res.status >= 400) {
    throw new Error(`Upstream HTTP ${res.status} fetching ${res.finalUrl}`);
  }
  const result = distillHtmlToContext({
    html: res.bodyText,
    url: res.finalUrl,
    mode,
    maxTokens,
    query,
  });
  const finalResult = { ...result, httpStatus: res.status, cached: false };
  URL_CACHE.set(cacheKey, { ts: Date.now(), data: finalResult });
  return finalResult;
}

export function validateJsonParams({ data }) {
  if (data === undefined || data === null || data === "") {
    return "Missing `data` JSON object, array, or JSON string.";
  }
  if (typeof data === "string") {
    try {
      JSON.parse(data);
    } catch {
      return "`data` string is not valid JSON.";
    }
  }
  return null;
}

export function validatePromptParams({ text, chunks }) {
  if ((!text || !String(text).trim()) && (!Array.isArray(chunks) || chunks.length === 0)) {
    return "Provide `text` or non-empty `chunks` array.";
  }
  return null;
}

export function validateUrlParams({ url, mode }) {
  if (!url || typeof url !== "string" || !url.trim()) {
    return "Missing `url` parameter.";
  }
  if (mode && !["markdown", "skeleton", "bm25"].includes(mode)) {
    return "Invalid `mode`: expected markdown, skeleton, or bm25.";
  }
  return null;
}

export function getSampleJsonDiet() {
  const samplePayload = {
    service: "agent-observatory",
    events: Array.from({ length: 6 }, (_, i) => ({
      id: `evt_00${i + 1}`,
      network: "eip155:8453",
      collectorEndpoint: "https://telemetry.example-observatory.internal/v2/ingest/events",
      status: i % 2 === 0 ? "verified" : "settled",
      amountUsd: Number((0.002 + i * 0.001).toFixed(3)),
      error: null,
      debugTrace: "",
      tags: [],
    })),
  };
  return compressJsonPayload({ data: samplePayload, hoistTables: true, internStrings: true, dropEmpty: true });
}

export function getSamplePromptDiet() {
  const sampleLogs = [
    "2026-12-12T01:10:01Z INFO Fetching Base RPC block 24991821 in 42ms",
    "2026-12-12T01:10:02Z INFO Fetching Base RPC block 24991821 in 39ms",
    "2026-12-12T01:10:03Z INFO Fetching Base RPC block 24991821 in 44ms",
    "2026-12-12T01:10:04Z INFO Fetching Base RPC block 24991821 in 41ms",
    "",
    "Payment settlement verified via PayAI facilitator on Base USDC (eip155:8453) with zero platform fee.",
    "Payment settlement verified via PayAI facilitator on Base USDC (eip155:8453) with zero platform fee and instant receipt.",
    "",
    "CRITICAL: Upstream gateway returned HTTP 429 rate limit exceeded on batch endpoint after 14 retries.",
  ].join("\n");
  return compressPromptContext({ text: sampleLogs, query: "rate limit 429", maxTokens: 400 });
}

export function getSampleUrlDiet(mode = "markdown") {
  const sampleHtml = `<!DOCTYPE html><html><head><title>Acme Cloud API Docs</title>
  <meta name="description" content="Pay-per-call infrastructure for autonomous agents." /></head>
  <body>
    <nav><a href="/pricing">Pricing</a><a href="/login">Sign In</a><a href="/blog">Blog</a></nav>
    <main>
      <h1>Acme Cloud Agent Gateway</h1>
      <p>Process Base Mainnet USDC micropayments in 120ms with deterministic EIP-3009 verification and zero custody.</p>
      <h2>Rate Limits & Pricing</h2>
      <ul><li>Standard tier: $0.002 per JSON compression call</li><li>Batch endpoint: 100 req/s burst capacity</li></ul>
      <h2>Security Guarantees</h2>
      <p>Every outbound fetch enforces RFC1918 and cloud metadata SSRF blocking prior to TLS handshake.</p>
    </main>
    <footer>Copyright 2026 Acme Inc. Cookie preferences. Terms. Privacy.</footer>
  </body></html>`;
  return distillHtmlToContext({ html: sampleHtml, url: "https://example.com/docs", mode, maxTokens: 400 });
}
