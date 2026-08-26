/**
 * DIPR Crypto Utilities - Real SHA-256 using Web Crypto API
 * No mocks, no fake hashes
 */

export async function sha256File(file) {
  if (!file) throw new Error("No file provided");
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  return {
    hex: "0x" + hashHex,
    rawHex: hashHex,
    bytes32: "0x" + hashHex,
    buffer: hashBuffer,
    size: file.size,
    name: file.name
  };
}

export async function sha256Text(text) {
  const encoder = new TextEncoder();
  const data = encoder.encode(text);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  return "0x" + hashHex;
}

export async function sha256Bytes(bytes) {
  const hashBuffer = await crypto.subtle.digest("SHA-256", bytes);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return "0x" + hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

export function isValidBytes32(hex) {
  return /^0x[a-fA-F0-9]{64}$/.test(hex);
}

export function compareHashes(a, b) {
  if (!a || !b) return false;
  return a.toLowerCase() === b.toLowerCase();
}

export function hashToChainFormat(hex) {
  // Ensure 0x prefixed bytes32
  if (!hex) throw new Error("Empty hash");
  let h = hex.toLowerCase();
  if (!h.startsWith("0x")) h = "0x" + h;
  if (h.length !== 66) throw new Error(`Invalid bytes32 length: ${h.length}`);
  return h;
}

// For audit chain (secondary)
export async function createAuditHash(prevHash, data) {
  const text = (prevHash || "") + JSON.stringify(data) + Date.now();
  return await sha256Text(text);
}
