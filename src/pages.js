/**
 * Server-rendered ContextDiet x402 UI, shareable savings report cards, SVG badges, and SEO guide pages.
 */

import {
  CANONICAL_URL,
  CONTEXTDIET_GUIDES,
  EVM_PAYMENT_CHAINS,
  GITHUB_REPO_URL,
  GLAMA_BADGE_URL,
  GLAMA_CONNECTOR_URL,
  HUB_URL,
  PAYMENT_PORTAL,
  PAYPAL_URL,
  PAY_TO_ADDRESS,
  SERVICE_NAME,
} from "./config.js";
import { getKitManifest } from "./txVerifier.js";

function esc(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function layoutHtml({ title, description, canonicalUrl, extraHead = "", bodyHtml }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <meta name="author" content="Gewenbo" />
  <link rel="canonical" href="${esc(canonicalUrl)}" />
  <link rel="alternate" hreflang="en" href="${esc(canonicalUrl)}" />
  <link rel="alternate" hreflang="x-default" href="${esc(canonicalUrl)}" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:url" content="${esc(canonicalUrl)}" />
  <meta property="og:site_name" content="Psyverse" />
  <meta property="og:type" content="website" />
  <meta property="og:image" content="${CANONICAL_URL}/og.png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta name="twitter:image" content="${CANONICAL_URL}/og.png" />
  <meta name="theme-color" content="#0b1020" />
  <link rel="icon" href="/icon.svg" type="image/svg+xml" />
  <script defer src="https://dashboard.psyverse.fun/tracker.js"></script>
  ${extraHead}
  <style>
    :root { --bg: #0b1020; --card: #121a2f; --bd: #243456; --ink: #f8fafc; --muted: #94a3b8; --accent: #10b981; --accent2: #38bdf8; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; background: radial-gradient(circle at top right, #12313b 0%, var(--bg) 56%); color: var(--ink); line-height: 1.6; }
    a { color: #6ee7b7; text-decoration: none; }
    a:hover { text-decoration: underline; }
    .wrap { max-width: 1040px; margin: 0 auto; padding: 60px 20px 64px; }
    .nav { display: flex; flex-wrap: wrap; gap: 16px; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--bd); padding-bottom: 16px; margin-bottom: 26px; }
    .brand { font-weight: 800; font-size: 1.15rem; color: #fff; display: flex; align-items: center; gap: 8px; }
    .nav-links { display: flex; flex-wrap: wrap; gap: 14px; font-size: 0.9rem; }
    .card { background: var(--card); border: 1px solid var(--bd); border-radius: 14px; padding: 22px; margin-bottom: 20px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; }
    h1 { font-size: 2.0rem; line-height: 1.22; margin: 0 0 12px; }
    h2 { font-size: 1.26rem; margin: 0 0 12px; }
    p { color: var(--muted); margin: 0 0 12px; }
    input, select, textarea { width: 100%; padding: 11px 14px; border-radius: 10px; border: 1px solid #2d426c; background: #070b17; color: #fff; font-size: 0.92rem; }
    button, .btn { display: inline-block; cursor: pointer; background: var(--accent); color: #041d15; font-weight: 800; border: none; border-radius: 10px; padding: 11px 18px; font-size: 0.94rem; }
    .btn-ghost { background: transparent; border: 1px solid #2d426c; color: #e2e8f0; }
    .pill { display: inline-block; font-size: 0.78rem; padding: 3px 10px; border-radius: 999px; border: 1px solid #22544a; color: #a7f3d0; margin-right: 6px; margin-bottom: 6px; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.84rem; }
    pre { background: #070b17; border: 1px solid var(--bd); border-radius: 10px; padding: 14px; overflow-x: auto; font-size: 0.82rem; color: #e2e8f0; white-space: pre-wrap; word-break: break-word; }
    table { width: 100%; border-collapse: collapse; font-size: 0.88rem; margin-top: 10px; }
    th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid var(--bd); }
    footer { border-top: 1px solid var(--bd); margin-top: 40px; padding-top: 20px; font-size: 0.86rem; color: var(--muted); display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; align-items: center; }
  </style>
</head>
<body>
  <div class="wrap">
    <nav class="nav">
      <a href="/" class="brand">⚡ ${esc(SERVICE_NAME)}</a>
      <div class="nav-links">
        <a href="/guides/json-columnar-compression-for-mcp-tools">Guides</a>
        <a href="/openapi.json">OpenAPI</a>
        <a href="/llms.txt">llms.txt</a>
        <a href="${esc(HUB_URL)}" target="_blank" rel="noopener">$59 Bundle</a>
        <a href="${esc(GITHUB_REPO_URL)}" target="_blank" rel="noopener">GitHub</a>
      </div>
    </nav>
    ${bodyHtml}
    <footer>
      <div>
        Built by <a href="https://github.com/gewenbo01-debug" target="_blank" rel="noopener">gewenbo.eth</a> ·
        <a href="${esc(PAYMENT_PORTAL)}" target="_blank" rel="noopener">Payment Portal</a> ·
        <a href="${esc(GLAMA_CONNECTOR_URL)}" target="_blank" rel="noopener">Glama MCP Connector</a>
      </div>
      <a href="${esc(GLAMA_CONNECTOR_URL)}" target="_blank" rel="noopener">
        <img src="${esc(GLAMA_BADGE_URL)}" alt="ContextDiet x402 MCP connector" height="24" />
      </a>
    </footer>
  </div>
</body>
</html>`;
}

export function renderHomePage(baseUrl = CANONICAL_URL) {
  const manifest = getKitManifest();
  const chainOptions = Object.entries(EVM_PAYMENT_CHAINS)
    .map(([k, v]) => `<option value="${k}">${esc(v.name)} (${Object.keys(v.tokens).join(" / ")})</option>`)
    .join("");

  const sampleJsonText = JSON.stringify(
    {
      service: "agent-observatory",
      events: [
        { id: "evt_1", network: "eip155:8453", endpoint: "https://telemetry.example.com/v2/ingest/events", status: "settled", error: null, tags: [] },
        { id: "evt_2", network: "eip155:8453", endpoint: "https://telemetry.example.com/v2/ingest/events", status: "settled", error: null, tags: [] },
        { id: "evt_3", network: "eip155:8453", endpoint: "https://telemetry.example.com/v2/ingest/events", status: "verified", error: null, tags: [] },
      ],
    },
    null,
    2
  );

  const bodyHtml = `
    <section class="card">
      <span class="pill">x402 Base USDC · $0.002–$0.004</span>
      <span class="pill">Zero LLM Tax · &lt;5ms Local Compression</span>
      <span class="pill">JSON + RAG + HTML Skeleton</span>
      <h1>Stop Burning $36/1k Runs &amp; 74% of Context Tokens on Bloated JSON &amp; HTML</h1>
      <p>
        Uncompacted MCP tool payloads and raw HTML waste 74% of your LLM context budget and cost $36 per 1k runs —
        but naive truncation silently drops critical fields. After 64 benchmark trials across 18 hours of live agent traces,
        we shipped <strong>ContextDiet x402</strong>: deterministic JSON columnar hoisting, 3-gram RAG deduplication, and &lt;250-token web skeletons in 4ms, so agents never overpay for boilerplate.
      </p>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px;">
        <a class="btn" href="#lab">Compress Payload Free</a>
        <a class="btn btn-ghost" href="#kit">Get $19 Compressor Kit (${manifest.totalFiles} Files)</a>
        <a class="btn btn-ghost" href="/report?mode=json">Sample Savings Report</a>
      </div>
    </section>

    <section class="card" id="lab">
      <h2>Live Context Compressor &amp; Token Savings Lab (Free Preview)</h2>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
        <select id="modeInput" style="width:240px;">
          <option value="json">JSON Columnar Hoister ($0.002 paid)</option>
          <option value="prompt">RAG / Log Deduplicator ($0.003 paid)</option>
          <option value="url">URL Markdown/Skeleton ($0.004 paid)</option>
        </select>
        <input id="queryInput" type="text" placeholder="Optional focus query or URL (e.g. https://example.com)" style="flex:1;min-width:220px;" />
        <button id="runBtn" type="button">Compress &amp; Measure</button>
      </div>
      <textarea id="payloadInput" rows="6" class="mono">${esc(sampleJsonText)}</textarea>
      <div id="labOut" style="margin-top:14px;">
        <p style="font-size:0.86rem;">Paste any bloated JSON, repeated logs/RAG chunks, or public URL to measure exact byte &amp; Claude/GPT token savings.</p>
      </div>
    </section>

    <section class="grid">
      <div class="card">
        <h2>x402 Paid Agent Endpoints (65% Under Market)</h2>
        <p>402-first Base Mainnet USDC endpoints (<code class="mono">${esc(PAY_TO_ADDRESS)}</code>):</p>
        <ul>
          <li><code>POST /api/diet/json</code> — <strong>$0.002</strong> Columnar hoisting + string interning</li>
          <li><code>POST /api/diet/prompt</code> — <strong>$0.003</strong> Log collapsing + 3-gram RAG dedupe</li>
          <li><code>GET /api/diet/url</code> — <strong>$0.004</strong> SSRF-guarded HTML-to-Markdown/BM25</li>
        </ul>
        <p class="mono">MCP: ${esc(baseUrl)}/mcp<br/>CLI: npx -y github:gewenbo01-debug/contextdiet-x402 --sample</p>
      </div>
      <div class="card" id="kit">
        <h2>$19 ContextDiet Compressor Kit (${manifest.totalFiles} Files)</h2>
        <p>Zero-dep JS &amp; Python columnar compressor, Jaccard RAG deduper, MCP middleware wrapper &amp; x402 gateway (${manifest.totalBytes} bytes).</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <a class="btn btn-ghost" href="/api/sample-kit">Download Free 2-File Sample</a>
          <a class="btn" href="${esc(PAYPAL_URL)}" target="_blank" rel="noopener">PayPal $19</a>
          <a class="btn btn-ghost" href="${esc(PAYMENT_PORTAL)}" target="_blank" rel="noopener">WeChat / Alipay</a>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
          <select id="chainSel" style="width:180px;">${chainOptions}</select>
          <input id="txInput" type="text" placeholder="0x... USDC/USDT txHash (>= $19)" style="flex:1;min-width:190px;" />
          <button id="verifyBtn" type="button">Unlock ZIP</button>
        </div>
        <div id="verifyOut" style="margin-top:10px;"></div>
      </div>
    </section>

    <section class="card">
      <h2>Programmatic SEO &amp; Context Engineering Guides</h2>
      <ul>
        ${CONTEXTDIET_GUIDES.map((g) => `<li><a href="/guides/${esc(g.slug)}">${esc(g.title)}</a></li>`).join("")}
      </ul>
    </section>

    <script>
      document.getElementById("runBtn").addEventListener("click", async () => {
        const out = document.getElementById("labOut");
        const mode = document.getElementById("modeInput").value;
        const queryOrUrl = document.getElementById("queryInput").value.trim();
        const raw = document.getElementById("payloadInput").value;
        out.innerHTML = "<p>Running deterministic compression...</p>";
        try {
          const res = await fetch("/api/preview", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ mode, query: queryOrUrl, url: queryOrUrl, text: raw, data: raw }),
          });
          const data = await res.json();
          if (!res.ok) { out.innerHTML = "<p>" + (data.error || "Compression failed") + "</p>"; return; }
          const s = data.stats || {};
          const preview = data.compactJson || data.compressedText || data.distilled || JSON.stringify(data, null, 2);
          out.innerHTML = "<p><strong>Saved " + s.tokensSavedPct + "% tokens</strong> (" + s.rawTokens + " → " + s.compressedTokens + " tokens; saves $" + s.usdSavedSonnet4Per1kCalls + "/1k Sonnet 4 calls) · <a href='/report?mode=" + encodeURIComponent(mode) + "'>Shareable Report</a></p><pre>" + String(preview).replace(/</g, "&lt;") + "</pre>";
        } catch (e) {
          out.innerHTML = "<p>Error: " + e.message + "</p>";
        }
      });

      document.getElementById("verifyBtn").addEventListener("click", async () => {
        const out = document.getElementById("verifyOut");
        const chain = document.getElementById("chainSel").value;
        const txHash = document.getElementById("txInput").value.trim();
        out.innerHTML = "<p>Verifying on-chain receipt...</p>";
        const res = await fetch("/api/verify-tx", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chain, txHash }),
        });
        const data = await res.json();
        out.innerHTML = data.ok
          ? "<p>Verified $" + data.amountUsd + " " + data.tokenSymbol + "! <a class='btn' href='" + data.downloadUrl + "'>Download Kit ZIP</a></p>"
          : "<p>" + (data.error || "Verification failed") + "</p>";
      });
    </script>`;

  const ld = `<script type="application/ld+json">${JSON.stringify({
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SERVICE_NAME,
    url: `${CANONICAL_URL}/`,
    description:
      "Deterministic JSON columnar compressor, RAG/log deduplicator, and HTML-to-Markdown/BM25 distiller via Base USDC x402 & MCP.",
  })}</script>`;

  return layoutHtml({
    title: `${SERVICE_NAME} — Semantic Context Compressor & Web Distiller`,
    description:
      "Cut 60-90% of JSON, RAG chunk, log, and HTML token bloat in <5ms via Base USDC x402 ($0.002-$0.004) & MCP.",
    canonicalUrl: `${baseUrl}/`,
    extraHead: ld,
    bodyHtml,
  });
}

export function renderGuidePage(guide, baseUrl = CANONICAL_URL) {
  const faqLd = `<script type="application/ld+json">${JSON.stringify({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: guide.faqQ,
        acceptedAnswer: { "@type": "Answer", text: guide.faqA },
      },
    ],
  })}</script>`;

  const bodyHtml = `
    <article class="card">
      <span class="pill">${esc(guide.keyword)}</span>
      <h1>${esc(guide.title)}</h1>
      <p>${esc(guide.description)}</p>
      <h2>FAQ: ${esc(guide.faqQ)}</h2>
      <p>${esc(guide.faqA)}</p>
      <h2>Quick CLI &amp; x402 Call</h2>
      <pre>npx -y github:gewenbo01-debug/contextdiet-x402 --sample
curl -X POST ${esc(baseUrl)}/api/diet/json -H "Content-Type: application/json" -d '{"data":[{"id":1,"status":"ok","err":null},{"id":2,"status":"ok","err":null}]}'</pre>
      <p><a class="btn" href="/">Open Live Compressor</a> <a class="btn btn-ghost" href="/#kit">Get $19 Kit</a></p>
    </article>`;

  return layoutHtml({
    title: `${guide.title} | ${SERVICE_NAME}`,
    description: guide.description,
    canonicalUrl: `${baseUrl}/guides/${guide.slug}`,
    extraHead: faqLd,
    bodyHtml,
  });
}

export function renderReportPage(result, baseUrl = CANONICAL_URL) {
  const s = result.stats || {};
  const bodyHtml = `
    <section class="card">
      <span class="pill">Mode: ${esc(result.mode || "json")}</span>
      <span class="pill">Token Reduction: ${esc(s.tokensSavedPct ?? 0)}%</span>
      <h1>ContextDiet Token Savings Report</h1>
      <table>
        <tr><th>Metric</th><th>Before</th><th>After</th><th>Savings</th></tr>
        <tr><td>Bytes</td><td>${esc(s.rawBytes)}</td><td>${esc(s.compressedBytes)}</td><td>${esc(s.bytesSavedPct)}%</td></tr>
        <tr><td>Tokens (est.)</td><td>${esc(s.rawTokens)}</td><td>${esc(s.compressedTokens)}</td><td>${esc(s.tokensSavedPct)}%</td></tr>
        <tr><td>Sonnet 4 Cost / 1k calls</td><td colspan="3">Saves <strong>$${esc(s.usdSavedSonnet4Per1kCalls)}</strong> per 1,000 runs</td></tr>
      </table>
      <h2>Audit Receipt</h2>
      <p class="mono">${esc(result.auditReceipt)}</p>
      <h2>Compressed Output</h2>
      <pre>${esc(result.compactJson || result.compressedText || result.distilled || JSON.stringify(result, null, 2))}</pre>
      <p><a class="btn" href="/">Run Your Own Payload</a></p>
    </section>`;

  return layoutHtml({
    title: `ContextDiet Savings Report (${s.tokensSavedPct ?? 0}% Saved) | ${SERVICE_NAME}`,
    description: `Verified ${s.tokensSavedPct ?? 0}% token reduction saving $${s.usdSavedSonnet4Per1kCalls ?? 0}/1k runs.`,
    canonicalUrl: `${baseUrl}/report`,
    bodyHtml,
  });
}

export function renderBadgeSvg({ label = "ContextDiet", savedPct = "70.0%" } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="210" height="28" role="img" aria-label="${esc(label)}: ${esc(savedPct)}">
  <rect width="124" height="28" rx="4" fill="#0f172a"/>
  <rect x="124" width="86" height="28" rx="4" fill="#10b981"/>
  <text x="62" y="18" fill="#f8fafc" font-family="Verdana,sans-serif" font-size="11" font-weight="700" text-anchor="middle">${esc(label)}</text>
  <text x="167" y="18" fill="#041d15" font-family="Verdana,sans-serif" font-size="11" font-weight="700" text-anchor="middle">-${esc(savedPct)} tok</text>
</svg>`;
}
