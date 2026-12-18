# ContextDiet x402 · Semantic Context Compressor & Web Distiller
[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-gewenbo01-debug-contextdiet-x402-6bfe8a58/badge.svg)](https://www.tensorblock.co/mcp/servers/github-gewenbo01-debug-contextdiet-x402-6bfe8a58)


[![MCP Connector](https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/contextdiet-x402/badges/score.svg)](https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/contextdiet-x402)

Cut **60–90%** of JSON, RAG chunk, log, and HTML token bloat before calling an LLM — deterministic, zero API keys, `<10ms` local compression, with SHA-256 ROI receipts via **x402 Base USDC** (`$0.002–$0.004`) & **Streamable HTTP / stdio MCP**.

## Links

- **Live Web & API:** [diet.psyverse.fun](https://diet.psyverse.fun)
- **Remote MCP:** `https://diet.psyverse.fun/mcp`
- **All-41-Kit Bundle ($59):** [sovereign-ai.psyverse.fun](https://sovereign-ai.psyverse.fun)
- **Payment Portal:** [psyverse.fun/payment](https://psyverse.fun/payment)
- **GitHub:** [github.com/gewenbo01-debug/contextdiet-x402](https://github.com/gewenbo01-debug/contextdiet-x402)

## Quick Start (Zero Network CLI & stdio MCP)

```bash
# Compress sample JSON payload via columnar hoisting + string interning
npx -y github:gewenbo01-debug/contextdiet-x402 --sample

# Compress a local JSON or log file
npx -y github:gewenbo01-debug/contextdiet-x402 --json ./payload.json
npx -y github:gewenbo01-debug/contextdiet-x402 --prompt ./logs.txt --max-tokens 600

# Run as a local stdio MCP server for Claude Desktop / Cursor
npx -y github:gewenbo01-debug/contextdiet-x402 --stdio
```

## Paid x402 Endpoints (Base Mainnet USDC)

| Endpoint | Price | Purpose |
|---|---:|---|
| `POST/GET /api/diet/json` | `$0.002` | Columnar schema hoisting, empty pruning & string interning for JSON/MCP tool outputs |
| `POST/GET /api/diet/prompt` | `$0.003` | Log collapsing, 3-gram Jaccard chunk deduplication & `maxTokens` budget packing |
| `GET/POST /api/diet/url` | `$0.004` | SSRF-guarded webpage-to-Markdown, `<250`-token skeleton, or BM25 excerpt distiller |

## Part of Psyverse

Built by [gewenbo.eth](https://psyverse.fun) (`0x240C74A953Fc04Fe8cD713c68b53e94d9b449F8C`).
