/**
 * 5-Chain EVM USDC/USDT Transfer Verifier + HMAC-SHA256 Kit Token + Pure-Node ZIP Builder.
 */

import crypto from "node:crypto";
import { EVM_PAYMENT_CHAINS, LICENSE_SIGNING_SECRET, PAY_TO_ADDRESS, PRICING } from "./config.js";
import { buildContextDietKitFiles, buildSampleKitFiles } from "./kitFiles.js";

const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function buildZipBuffer(files = buildContextDietKitFiles(), rootDir = "contextdiet-compressor-kit/") {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const file of files) {
    const nameBuf = Buffer.from(`${rootDir}${file.name}`, "utf8");
    const dataBuf = Buffer.from(file.content, "utf8");
    const crc = crc32(dataBuf);

    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0x5421, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(dataBuf.length, 18);
    local.writeUInt32LE(dataBuf.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    nameBuf.copy(local, 30);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0x5421, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(dataBuf.length, 20);
    central.writeUInt32LE(dataBuf.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);

    localParts.push(local, dataBuf);
    centralParts.push(central);
    offset += local.length + dataBuf.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, eocd]);
}

export function buildSampleZipBuffer() {
  return buildZipBuffer(buildSampleKitFiles(), "contextdiet-sample-kit/");
}

export function getKitManifest() {
  const files = buildContextDietKitFiles();
  return {
    sku: "CONTEXTDIET-KIT-V1",
    priceUsd: PRICING.kitUsd,
    totalFiles: files.length,
    totalBytes: files.reduce((acc, f) => acc + Buffer.byteLength(f.content, "utf8"), 0),
    files: files.map((f) => ({
      path: f.name,
      bytes: Buffer.byteLength(f.content, "utf8"),
      lines: f.content.split("\n").length,
    })),
  };
}

export function isValidTxHash(hash) {
  return typeof hash === "string" && /^0x[0-9a-fA-F]{64}$/.test(hash.trim());
}

export function issueKitToken({ payer, chain, tokenSymbol = "USDC", txHash, amountUsd }) {
  const payload = {
    sku: "CONTEXTDIET-KIT-V1",
    payer,
    chain,
    tokenSymbol,
    txHash,
    amountUsd,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 365,
  };
  const data = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", LICENSE_SIGNING_SECRET).update(data).digest("base64url");
  return `${data}.${sig}`;
}

export function verifyKitToken(token) {
  if (!token || typeof token !== "string" || !token.includes(".")) {
    return { valid: false, reason: "Missing or malformed token" };
  }
  const [data, sig] = token.split(".");
  const expected = crypto.createHmac("sha256", LICENSE_SIGNING_SECRET).update(data).digest("base64url");
  const sigBuf = Buffer.from(sig || "", "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { valid: false, reason: "Invalid signature" };
  }
  const payload = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
  if (payload.exp < Math.floor(Date.now() / 1000)) {
    return { valid: false, reason: "Token expired" };
  }
  return { valid: true, payload };
}

async function callChainRpc(chainCfg, method, params) {
  const urls = chainCfg.rpcUrls || [chainCfg.rpcUrl];
  let lastErr;
  for (const rpcUrl of urls) {
    try {
      const res = await fetch(rpcUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json", "User-Agent": "ContextDiet/1.0" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      });
      if (!res.ok) throw new Error(`RPC HTTP ${res.status}`);
      const json = await res.json();
      if (json.error) throw new Error(json.error.message || "RPC error");
      return json.result;
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error("All RPC endpoints failed");
}

export async function verifyOnChainStablecoinOrder({ chain = "base", txHash }) {
  const chainCfg = EVM_PAYMENT_CHAINS[chain];
  if (!chainCfg) {
    return { status: 400, ok: false, error: `Unsupported chain: ${chain}` };
  }
  if (!isValidTxHash(txHash)) {
    return { status: 400, ok: false, error: "Invalid 0x txHash format" };
  }

  const receipt = await callChainRpc(chainCfg, "eth_getTransactionReceipt", [txHash.trim()]);
  if (!receipt || receipt.status !== "0x1") {
    return { status: 404, ok: false, error: "Transaction not found or failed on-chain" };
  }

  const targetAddr = PAY_TO_ADDRESS.toLowerCase();
  let matchedUsd = 0;
  let matchedSymbol = "USDC";
  let matchedFrom = receipt.from;

  for (const log of receipt.logs || []) {
    const addr = String(log.address || "").toLowerCase();
    const tokenEntry = Object.entries(chainCfg.tokens).find(([, t]) => t.address.toLowerCase() === addr);
    if (!tokenEntry) continue;
    const topics = log.topics || [];
    if (String(topics[0] || "").toLowerCase() !== TRANSFER_TOPIC) continue;
    const toAddr = `0x${String(topics[2] || "").slice(-40)}`.toLowerCase();
    if (toAddr !== targetAddr) continue;

    const [sym, tokenCfg] = tokenEntry;
    const val = Number(BigInt(log.data || "0x0")) / 10 ** tokenCfg.decimals;
    if (val > matchedUsd) {
      matchedUsd = val;
      matchedSymbol = sym;
      matchedFrom = `0x${String(topics[1] || "").slice(-40)}`;
    }
  }

  if (matchedUsd < PRICING.kitUsd) {
    return {
      status: 402,
      ok: false,
      error: `Found $${matchedUsd.toFixed(2)} ${matchedSymbol} to ${PAY_TO_ADDRESS}, requires >= $${PRICING.kitUsd}.00`,
    };
  }

  const token = issueKitToken({
    payer: matchedFrom,
    chain: chainCfg.name,
    tokenSymbol: matchedSymbol,
    txHash: txHash.trim(),
    amountUsd: matchedUsd,
  });

  return {
    status: 200,
    ok: true,
    chain: chainCfg.name,
    tokenSymbol: matchedSymbol,
    amountUsd: matchedUsd,
    downloadUrl: `/api/download-kit?token=${encodeURIComponent(token)}`,
  };
}
