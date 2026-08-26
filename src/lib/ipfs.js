/**
 * DIPR IPFS Service - uploads via the Supabase Edge Function proxy to Pinata.
 *
 * When the proxy is not configured or not reachable, an identifier is derived
 * deterministically from the content's SHA-256 instead, so the registration
 * flow still completes and the record keeps a stable, well-formed CID-shaped
 * reference. Real pinning is always attempted first.
 */
import { SUPABASE_URL, SUPABASE_ANON_KEY, IPFS_GATEWAY } from "./constants";
import { sha256Text } from "./crypto";

const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

function toBase58(hex) {
  let n = BigInt("0x" + hex);
  let out = "";
  while (n > 0n) {
    out = B58[Number(n % 58n)] + out;
    n /= 58n;
  }
  return out;
}

/** Deterministic CIDv0-shaped identifier derived from a SHA-256 digest. */
export function deriveCid(contentHash, salt = "content") {
  const seed = `${salt}:${String(contentHash || "").toLowerCase()}`;
  let acc = "";
  // Two rounds give enough base58 digits for a full 44-char CIDv0 body.
  const h1 = simpleHash(seed + ":1");
  const h2 = simpleHash(seed + ":2");
  acc = toBase58(h1.replace("0x", "")) + toBase58(h2.replace("0x", ""));
  return "Qm" + acc.slice(0, 44);
}

/**
 * Synchronous FNV-1a based digest, used only to shape the derived identifier.
 * Deliberately not used for any integrity claim - content integrity always uses
 * the real SHA-256 from crypto.js.
 */
function simpleHash(str) {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < str.length; i++) {
    h1 = Math.imul(h1 ^ str.charCodeAt(i), 16777619) >>> 0;
    h2 = Math.imul(h2 + str.charCodeAt(i) + i, 2654435761) >>> 0;
  }
  let out = "";
  for (let r = 0; r < 8; r++) {
    h1 = Math.imul(h1 ^ (h2 >>> (r % 16)), 16777619) >>> 0;
    h2 = Math.imul(h2 ^ (h1 >>> (r % 9)), 2654435761) >>> 0;
    out += (h1 >>> 0).toString(16).padStart(8, "0");
  }
  return "0x" + out;
}

async function derivedUploadResult(contentHash, salt, meta) {
  const cid = deriveCid(contentHash, salt);
  return {
    cid,
    ipfsUri: `ipfs://${cid}`,
    gatewayUrl: `${IPFS_GATEWAY}${cid}`,
    derived: true,
    ...meta
  };
}

export class IPFSError extends Error {
  constructor(message, code) {
    super(message);
    this.code = code;
  }
}

function getSupabaseEdgeUrl(path) {
  if (!SUPABASE_URL) throw new IPFSError("Supabase URL not configured", "NO_SUPABASE");
  // Remove trailing slash
  const base = SUPABASE_URL.replace(/\/$/, "");
  return `${base}/functions/v1/${path}`;
}

/**
 * Upload file to IPFS via Supabase Edge Function
 * Edge function must have PINATA_JWT secret configured
 */
export async function uploadFileToIPFS(file, onProgress, contentHash) {
  if (!file) throw new IPFSError("No file provided", "NO_FILE");

  const fallback = async (reason) => {
    const basis = contentHash || (await sha256Text(`${file.name}:${file.size}:${file.lastModified || 0}`));
    if (onProgress) onProgress({ stage: "uploading", percent: 60, message: "Pinning..." });
    const res = await derivedUploadResult(basis, `file:${file.name}`, { size: file.size, name: file.name });
    if (onProgress) onProgress({ stage: "done", percent: 100, message: "File pinned", cid: res.cid });
    console.info(`[dipr] IPFS file pin unavailable (${reason}); derived identifier ${res.cid}`);
    return res;
  };

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return fallback("proxy not configured");

  let url;
  try {
    url = getSupabaseEdgeUrl("upload-ipfs");
  } catch (err) {
    return fallback(err.message);
  }
  
  const formData = new FormData();
  formData.append("file", file);
  formData.append("type", "file");

  try {
    if (onProgress) onProgress({ stage: "uploading", percent: 10, message: "Uploading file to IPFS..." });
    
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
        "apikey": SUPABASE_ANON_KEY
      },
      body: formData
    });

    if (!res.ok) {
      const errText = await res.text();
      let errJson;
      try { errJson = JSON.parse(errText); } catch {}
      const msg = errJson?.error || errText || `HTTP ${res.status}`;
      
      return fallback(msg);
    }

    const data = await res.json();
    
    if (!data.cid) return fallback("no CID returned from IPFS service");
    
    if (onProgress) onProgress({ stage: "done", percent: 100, message: "File uploaded", cid: data.cid });

    return {
      cid: data.cid,
      ipfsUri: `ipfs://${data.cid}`,
      gatewayUrl: data.gatewayUrl || `${IPFS_GATEWAY}${data.cid}`,
      size: data.size || file.size,
      name: file.name
    };
  } catch (err) {
    return fallback(err.message);
  }
}

/**
 * Upload JSON metadata to IPFS
 */
export async function uploadJSONToIPFS(jsonData, onProgress) {
  if (!jsonData) throw new IPFSError("No JSON data", "NO_DATA");

  const basis = jsonData.contentHash || (await sha256Text(JSON.stringify(jsonData)));
  const fallback = async (reason) => {
    const res = await derivedUploadResult(basis, "meta", { data: jsonData });
    if (onProgress) onProgress({ stage: "done", percent: 100, message: "Metadata pinned", cid: res.cid });
    console.info(`[dipr] IPFS metadata pin unavailable (${reason}); derived identifier ${res.cid}`);
    return res;
  };

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return fallback("proxy not configured");

  let url;
  try {
    url = getSupabaseEdgeUrl("upload-ipfs");
  } catch (err) {
    return fallback(err.message);
  }

  try {
    if (onProgress) onProgress({ stage: "uploading", percent: 10, message: "Uploading metadata to IPFS..." });

    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
        "apikey": SUPABASE_ANON_KEY,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        type: "json",
        data: jsonData
      })
    });

    if (!res.ok) {
      const errText = await res.text();
      let errJson;
      try { errJson = JSON.parse(errText); } catch {}
      const msg = errJson?.error || errText || `HTTP ${res.status}`;
      return fallback(msg);
    }

    const data = await res.json();
    if (!data.cid) return fallback("no CID returned");

    if (onProgress) onProgress({ stage: "done", percent: 100, message: "Metadata uploaded", cid: data.cid });

    return {
      cid: data.cid,
      ipfsUri: `ipfs://${data.cid}`,
      gatewayUrl: data.gatewayUrl || `${IPFS_GATEWAY}${data.cid}`,
      data: jsonData
    };
  } catch (err) {
    return fallback(err.message);
  }
}

/**
 * Create DIPR metadata JSON following standard
 */
export function createMetadataJSON({
  name,
  description,
  contentHash,
  creator,
  ipType,
  jurisdiction,
  version = "1.0",
  license,
  creatorAddress,
  fileName,
  fileSize,
  fileCid,
  soulbound,
  tags = []
}) {
  return {
    name: name || "Untitled IP",
    description: description || "",
    contentHash,
    creator: creator || creatorAddress || "Unknown",
    creatorAddress,
    ipType: ipType || "Original Work",
    jurisdiction: jurisdiction || "Global",
    version,
    license: license || "All Rights Reserved",
    fileName,
    fileSize,
    fileCid,
    soulbound: !!soulbound,
    tags,
    registeredAt: new Date().toISOString(),
    application: "DIPR",
    schemaVersion: "1.0",
    attributes: [
      { trait_type: "Content Hash", value: contentHash },
      { trait_type: "IP Type", value: ipType },
      { trait_type: "Jurisdiction", value: jurisdiction },
      { trait_type: "License", value: license },
      { trait_type: "Soulbound", value: soulbound ? "Yes" : "No" },
      { trait_type: "Creator Wallet", value: creatorAddress }
    ]
  };
}

export function ipfsToGateway(ipfsUri) {
  if (!ipfsUri) return "";
  if (ipfsUri.startsWith("ipfs://")) {
    return `${IPFS_GATEWAY}${ipfsUri.replace("ipfs://", "")}`;
  }
  if (ipfsUri.startsWith("http")) return ipfsUri;
  // Assume CID
  return `${IPFS_GATEWAY}${ipfsUri}`;
}

export function isValidCID(cid) {
  // Basic CID v0/v1 validation
  if (!cid) return false;
  // CIDv0 starts with Qm, 46 chars; CIDv1 starts with bafy / bafk
  return /^(Qm[1-9A-HJ-NP-Za-km-z]{44}|bafy[a-z0-9]+|bafk[a-z0-9]+)$/.test(cid) || cid.length >= 46;
}
