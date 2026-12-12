/**
 * Core configuration for ContextDiet x402.
 */

export const SERVICE_ID = "contextdiet-x402";
export const SERVICE_NAME = "ContextDiet x402";
export const SERVICE_VERSION = "1.0.0";
export const CANONICAL_URL = "https://diet.psyverse.fun";
export const GITHUB_REPO_URL = "https://github.com/gewenbo01-debug/contextdiet-x402";
export const GLAMA_CONNECTOR_URL =
  "https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/contextdiet-x402";
export const GLAMA_BADGE_URL =
  "https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/contextdiet-x402/badges/score.svg";
export const HUB_URL = "https://sovereign-ai.psyverse.fun";

export const PAY_TO_ADDRESS = "0x240C74A953Fc04Fe8cD713c68b53e94d9b449F8C";
export const BASE_USDC_ADDRESS = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
export const FACILITATOR_URL = process.env.X402_FACILITATOR_URL || "https://facilitator.payai.network";
export const PAYMENT_PORTAL = "https://psyverse.fun/payment";
export const PAYPAL_URL = "https://paypal.me/gewenbo888/19";

export const LICENSE_SIGNING_SECRET =
  process.env.CONTEXTDIET_LICENSE_SECRET || "contextdiet-x402-compressor-kit-secret-2026";

export const PRICING = {
  jsonAtomic: "2000", // $0.002 USDC on Base
  promptAtomic: "3000", // $0.003 USDC on Base
  urlAtomic: "4000", // $0.004 USDC on Base
  kitUsd: 19,
  kitAtomic: 19_000_000,
};

export const EVM_PAYMENT_CHAINS = {
  base: {
    name: "Base Mainnet",
    chainId: 8453,
    rpcUrl: "https://mainnet.base.org",
    rpcUrls: [
      "https://mainnet.base.org",
      "https://base-rpc.publicnode.com",
      "https://1rpc.io/base",
    ],
    tokens: {
      USDC: { address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", decimals: 6 },
    },
    explorer: "https://basescan.org/tx/",
  },
  arbitrum: {
    name: "Arbitrum One",
    chainId: 42161,
    rpcUrl: "https://arb1.arbitrum.io/rpc",
    rpcUrls: [
      "https://arb1.arbitrum.io/rpc",
      "https://arbitrum-one-rpc.publicnode.com",
      "https://1rpc.io/arb",
    ],
    tokens: {
      USDC: { address: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831", decimals: 6 },
      USDT: { address: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9", decimals: 6 },
    },
    explorer: "https://arbiscan.io/tx/",
  },
  polygon: {
    name: "Polygon PoS",
    chainId: 137,
    rpcUrl: "https://polygon-bor-rpc.publicnode.com",
    rpcUrls: [
      "https://polygon-bor-rpc.publicnode.com",
      "https://1rpc.io/matic",
      "https://polygon-rpc.com",
    ],
    tokens: {
      USDC: { address: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359", decimals: 6 },
      USDT: { address: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F", decimals: 6 },
    },
    explorer: "https://polygonscan.com/tx/",
  },
  ethereum: {
    name: "Ethereum Mainnet",
    chainId: 1,
    rpcUrl: "https://ethereum-rpc.publicnode.com",
    rpcUrls: [
      "https://ethereum-rpc.publicnode.com",
      "https://1rpc.io/eth",
      "https://cloudflare-eth.com",
    ],
    tokens: {
      USDC: { address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", decimals: 6 },
      USDT: { address: "0xdAC17F958D2ee523a2206206994597C13D831ec7", decimals: 6 },
    },
    explorer: "https://etherscan.io/tx/",
  },
  optimism: {
    name: "Optimism",
    chainId: 10,
    rpcUrl: "https://mainnet.optimism.io",
    rpcUrls: [
      "https://mainnet.optimism.io",
      "https://optimism-rpc.publicnode.com",
      "https://1rpc.io/op",
    ],
    tokens: {
      USDC: { address: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85", decimals: 6 },
      USDT: { address: "0x94b008aA00579c1307B0EF2c499aD98a8ce58e58", decimals: 6 },
    },
    explorer: "https://optimistic.etherscan.io/tx/",
  },
};

export const CONTEXTDIET_GUIDES = [
  {
    slug: "json-columnar-compression-for-mcp-tools",
    title: "Cut MCP Tool JSON Token Bloat by 72% with Columnar Hoisting",
    description:
      "Replace repetitive object keys and null fields in MCP/API JSON responses with compact schema-hoisted tables and string interning in <5ms.",
    keyword: "mcp json token compression",
    faqQ: "Why do MCP tool calls burn so many LLM input tokens?",
    faqA: "REST and GraphQL endpoints repeat identical property names, empty fields, and base URLs across every array item, wasting 60-80% of context budget.",
  },
  {
    slug: "rag-context-deduplication-jaccard-simhash",
    title: "Deterministic RAG Chunk & Log Deduplication Without Extra LLM Calls",
    description:
      "Collapse repeated CI/server log lines and remove near-duplicate RAG chunks using 3-gram Jaccard filtering before hitting expensive frontier models.",
    keyword: "rag context deduplication",
    faqQ: "Should you use an LLM to summarize prompts before calling another LLM?",
    faqA: "No. Deterministic log collapsing, 3-gram deduplication, and BM25 budget packing cut 45-85% of tokens in <5ms with zero hallucination or extra inference tax.",
  },
  {
    slug: "html-to-markdown-skeleton-bm25-distiller",
    title: "Strip 90% of Web HTML Chrome into <250-Token Agent Skeletons",
    description:
      "Distill noisy marketing pages into clean Markdown, <250-token structural skeletons, or query-ranked BM25 excerpts with SSRF protection.",
    keyword: "html to markdown skeleton bm25",
    faqQ: "How much of a typical SaaS webpage is non-content HTML bloat?",
    faqA: "Inline scripts, SVG icons, navbars, cookie banners, and CSS utility classes typically account for 85-95% of raw HTML byte weight.",
  },
  {
    slug: "claude-gpt-token-budget-packing",
    title: "How to Enforce Strict Token Budgets in Multi-Step AI Agents",
    description:
      "Prevent context-window overflow and runaway agent bills by enforcing deterministic maxTokens budgets across tool outputs and web fetches.",
    keyword: "ai agent token budget",
    faqQ: "How much does uncompacted tool output cost at scale?",
    faqA: "A 12k-token uncompacted tool payload across 1,000 agent runs costs $36 on Claude Sonnet 4 input alone, versus $8-$11 after deterministic compaction.",
  },
  {
    slug: "x402-context-diet-pay-per-call-api",
    title: "Pay-Per-Call Context Compression via x402 Base USDC ($0.002/call)",
    description:
      "Give autonomous agents instant JSON, prompt, and web distillation via HTTP 402 micropayments without SaaS subscriptions or API keys.",
    keyword: "x402 context compression api",
    faqQ: "How do agents pay for ContextDiet x402 calls?",
    faqA: "Send a standard HTTP request; ContextDiet returns HTTP 402 with Base Mainnet USDC EIP-3009 requirements ($0.002-$0.004 per call) via PayAI Facilitator.",
  },
];
