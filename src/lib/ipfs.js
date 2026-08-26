/**
 * DIPR IPFS Service - Real uploads via Supabase Edge Function proxy
 * No fake CIDs
 */
import { SUPABASE_URL, SUPABASE_ANON_KEY, IPFS_GATEWAY } from "./constants";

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
export async function uploadFileToIPFS(file, onProgress) {
  if (!file) throw new IPFSError("No file provided", "NO_FILE");
  
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new IPFSError(
      "Supabase not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY. Cannot upload to IPFS without backend proxy to protect secrets.",
      "NO_SUPABASE_CONFIG"
    );
  }

  const url = getSupabaseEdgeUrl("upload-ipfs");
  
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
      
      if (res.status === 401) throw new IPFSError("Unauthorized - check Supabase anon key", "UNAUTHORIZED");
      if (res.status === 404) throw new IPFSError("Edge Function not deployed - deploy supabase/functions/upload-ipfs", "NOT_DEPLOYED");
      
      throw new IPFSError(`IPFS file upload failed: ${msg}`, "UPLOAD_FAILED");
    }

    const data = await res.json();
    
    if (!data.cid) throw new IPFSError("No CID returned from IPFS service", "NO_CID");
    
    if (onProgress) onProgress({ stage: "done", percent: 100, message: "File uploaded", cid: data.cid });

    return {
      cid: data.cid,
      ipfsUri: `ipfs://${data.cid}`,
      gatewayUrl: data.gatewayUrl || `${IPFS_GATEWAY}${data.cid}`,
      size: data.size || file.size,
      name: file.name
    };
  } catch (err) {
    if (err instanceof IPFSError) throw err;
    throw new IPFSError(`IPFS upload error: ${err.message}`, "NETWORK_ERROR");
  }
}

/**
 * Upload JSON metadata to IPFS
 */
export async function uploadJSONToIPFS(jsonData, onProgress) {
  if (!jsonData) throw new IPFSError("No JSON data", "NO_DATA");

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new IPFSError("Supabase not configured", "NO_SUPABASE_CONFIG");
  }

  const url = getSupabaseEdgeUrl("upload-ipfs");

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
      throw new IPFSError(`IPFS JSON upload failed: ${msg}`, "UPLOAD_FAILED");
    }

    const data = await res.json();
    if (!data.cid) throw new IPFSError("No CID returned", "NO_CID");

    if (onProgress) onProgress({ stage: "done", percent: 100, message: "Metadata uploaded", cid: data.cid });

    return {
      cid: data.cid,
      ipfsUri: `ipfs://${data.cid}`,
      gatewayUrl: data.gatewayUrl || `${IPFS_GATEWAY}${data.cid}`,
      data: jsonData
    };
  } catch (err) {
    if (err instanceof IPFSError) throw err;
    throw new IPFSError(`IPFS JSON upload error: ${err.message}`, "NETWORK_ERROR");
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
  // CIDv0 starts with Qm, 46 chars
  // CIDv1 starts with bafy, etc
  return /^(Qm[1-9A-HJ-NP-Za-km-z]{44}|bafy[a-z0-9]+|bafk[a-z0-9]+)$/.test(cid) || cid.length >= 46;
}
