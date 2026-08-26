export const CHAIN_CONFIG = {
  id: parseInt(import.meta.env.VITE_CHAIN_ID || "80002"),
  name: "Polygon Amoy",
  rpcUrl: import.meta.env.VITE_RPC_URL || "https://rpc-amoy.polygon.technology",
  // Fallback RPCs - more reliable in case primary fails
  fallbackRpcs: [
    "https://rpc-amoy.polygon.technology",
    "https://polygon-amoy-bor-rpc.publicnode.com",
    "https://rpc.ankr.com/polygon_amoy",
    "https://polygon-amoy.drpc.org",
    "https://polygon-amoy.blockpi.network/v1/rpc/public",
    "https://1rpc.io/polygon/amoy"
  ],
  explorerUrl: import.meta.env.VITE_BLOCK_EXPLORER_URL || "https://amoy.polygonscan.com",
  currency: "POL",
  testnet: true
};

export const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS || "";

export const IPFS_GATEWAY = import.meta.env.VITE_IPFS_GATEWAY || "https://gateway.pinata.cloud/ipfs/";

export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "";
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

export const IP_TYPES = [
  "Original Work",
  "Derivative Work",
  "Remix",
  "Adaptation",
  "Translation",
  "Compilation",
  "Software",
  "Artwork",
  "Music",
  "Literature",
  "Research",
  "Patent Disclosure",
  "Other"
];

export const LICENSES = [
  "All Rights Reserved",
  "MIT",
  "Apache-2.0",
  "GPL-3.0",
  "CC-BY-4.0",
  "CC-BY-SA-4.0",
  "CC-BY-NC-4.0",
  "CC0-1.0",
  "Proprietary",
  "Custom"
];

export const JURISDICTIONS = [
  "IN - India",
  "US - United States",
  "GB - United Kingdom",
  "EU - European Union",
  "JP - Japan",
  "SG - Singapore",
  "AE - UAE",
  "Global",
  "Other"
];

export const LINEAGE_TYPES = [
  "parent",
  "derivative",
  "remix",
  "adaptation",
  "translation",
  "sequel",
  "compilation",
  "sample"
];

// Helper to get all RPCs to try
export function getAllRpcUrls() {
  const primary = CHAIN_CONFIG.rpcUrl;
  const fallbacks = CHAIN_CONFIG.fallbackRpcs || [];
  // Deduplicate, primary first
  const all = [primary, ...fallbacks].filter((v, i, a) => v && a.indexOf(v) === i);
  return all;
}
