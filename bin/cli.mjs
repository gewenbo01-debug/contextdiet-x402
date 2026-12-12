#!/usr/bin/env node
/**
 * ContextDiet x402 CLI & local stdio MCP Server.
 * Usage:
 *   npx -y github:gewenbo01-debug/contextdiet-x402 --sample
 *   npx -y github:gewenbo01-debug/contextdiet-x402 --json ./payload.json
 *   npx -y github:gewenbo01-debug/contextdiet-x402 --prompt ./logs.txt --max-tokens 600
 *   npx -y github:gewenbo01-debug/contextdiet-x402 --url https://example.com --mode skeleton
 *   npx -y github:gewenbo01-debug/contextdiet-x402 --stdio
 */

import fs from "node:fs";
import readline from "node:readline";
import { handleMcpRequest } from "../src/mcp.js";
import {
  compressJsonPayload,
  compressPromptContext,
  distillUrlContext,
  getSampleJsonDiet,
} from "../src/dietEngine.js";

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--stdio") out.stdio = true;
    else if (a === "--sample") out.sample = true;
    else if (a === "--json" && argv[i + 1]) out.json = argv[++i];
    else if (a === "--prompt" && argv[i + 1]) out.prompt = argv[++i];
    else if (a === "--url" && argv[i + 1]) out.url = argv[++i];
    else if (a === "--mode" && argv[i + 1]) out.mode = argv[++i];
    else if (a === "--query" && argv[i + 1]) out.query = argv[++i];
    else if (a === "--max-tokens" && argv[i + 1]) out.maxTokens = Number(argv[++i]);
    else if (a === "--help" || a === "-h") out.help = true;
  }
  return out;
}

async function runStdio() {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  for await (const line of rl) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const req = JSON.parse(trimmed);
      const isNotification = req.id === undefined || req.id === null;
      const res = await handleMcpRequest(req);
      if (!isNotification && res !== null) {
        process.stdout.write(`${JSON.stringify(res)}\n`);
      }
    } catch (err) {
      process.stdout.write(
        `${JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: err.message } })}\n`
      );
    }
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.stdio) {
    await runStdio();
    return;
  }
  if (args.help) {
    console.log(
      "ContextDiet x402 CLI — --json <file|json>, --prompt <file|text>, --url <url>, --mode markdown|skeleton|bm25, --sample, --stdio"
    );
    return;
  }
  if (args.json) {
    const raw = fs.existsSync(args.json) ? fs.readFileSync(args.json, "utf8") : args.json;
    console.log(JSON.stringify(compressJsonPayload({ data: raw, maxTokens: args.maxTokens || 4000 }), null, 2));
    return;
  }
  if (args.prompt) {
    const raw = fs.existsSync(args.prompt) ? fs.readFileSync(args.prompt, "utf8") : args.prompt;
    console.log(
      JSON.stringify(
        compressPromptContext({ text: raw, query: args.query || "", maxTokens: args.maxTokens || 1200 }),
        null,
        2
      )
    );
    return;
  }
  if (args.url) {
    console.log(
      JSON.stringify(
        await distillUrlContext({
          url: args.url,
          mode: args.mode || "markdown",
          query: args.query || "",
          maxTokens: args.maxTokens || 1200,
        }),
        null,
        2
      )
    );
    return;
  }
  console.log(JSON.stringify(getSampleJsonDiet(), null, 2));
}

main().catch((err) => {
  console.error(JSON.stringify({ error: err.message }));
  process.exit(1);
});
