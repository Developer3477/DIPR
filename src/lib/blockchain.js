/**
 * DIPR Blockchain Service - Real on-chain interactions
 * No fake hashes, no mocks
 * Fixed: fallback RPCs, contract not deployed handling, explorer 404 fix
 */
import { ethers } from "ethers";
import { CHAIN_CONFIG, CONTRACT_ADDRESS as ENV_CONTRACT_ADDRESS, getAllRpcUrls } from "./constants";
import { CONTRACT_ABI as FALLBACK_ABI, CONTRACT_ADDRESS as CONFIG_ADDRESS } from "./contractConfig";
import { ensureCorrectNetwork } from "./wallet";

let cachedContractAddress = null;

export function getContractAddress() {
  if (cachedContractAddress) return cachedContractAddress;
  // Priority: env > config file > empty
  const addr = ENV_CONTRACT_ADDRESS || CONFIG_ADDRESS || "";
  if (addr && ethers.isAddress(addr)) {
    cachedContractAddress = addr;
    return addr;
  }
  return addr; // may be empty, caller must handle
}

export function isContractConfigured() {
  const addr = getContractAddress();
  return addr && ethers.isAddress(addr);
}

export function getContractABI() {
  return FALLBACK_ABI;
}

export function getReadOnlyProvider() {
  // Try primary RPC, but allow fallback handling in caller
  return new ethers.JsonRpcProvider(CHAIN_CONFIG.rpcUrl);
}

export async function getWorkingProvider() {
  const allRpcs = getAllRpcUrls();
  for (const rpc of allRpcs) {
    try {
      const provider = new ethers.JsonRpcProvider(rpc);
      const network = await provider.getNetwork();
      if (Number(network.chainId) === CHAIN_CONFIG.id) {
        // Also try get block number to ensure working
        await provider.getBlockNumber();
        console.log(`Using working RPC: ${rpc}`);
        return provider;
      }
    } catch (e) {
      console.warn(`RPC ${rpc} failed: ${e.message}`);
      continue;
    }
  }
  throw new Error(`No working RPC found for chain ${CHAIN_CONFIG.id}. Tried: ${allRpcs.join(", ")}`);
}

export async function getContractReadOnly() {
  const address = getContractAddress();
  if (!address || !ethers.isAddress(address)) {
    throw new Error(
      `Contract not deployed yet. Set VITE_CONTRACT_ADDRESS in .env after deploying.\n` +
      `Current value: '${address}'\n` +
      `Run: npx hardhat run scripts/deploy.js --network amoy\n` +
      `Then update .env with deployed address. For local testing, you can use hardhat node.`
    );
  }
  try {
    const provider = await getWorkingProvider().catch(() => getReadOnlyProvider());
    const abi = getContractABI();
    return new ethers.Contract(address, abi, provider);
  } catch (e) {
    throw new Error(`Failed to create contract instance: ${e.message}`);
  }
}

export async function getContractWithSigner(signer) {
  const address = getContractAddress();
  if (!address || !ethers.isAddress(address)) {
    throw new Error(
      `Contract not configured. Deploy first:\n` +
      `npx hardhat run scripts/deploy.js --network amoy\n` +
      `Then set VITE_CONTRACT_ADDRESS=${address || "0x..."} in .env`
    );
  }
  const abi = getContractABI();
  return new ethers.Contract(address, abi, signer);
}

export async function checkDuplicateContentHash(contentHash) {
  if (!contentHash) throw new Error("Empty content hash");
  if (!isContractConfigured()) {
    console.warn("Contract not configured, skipping on-chain duplicate check, only checking Supabase");
    return { exists: false, tokenId: null, skipped: true };
  }
  try {
    const contract = await getContractReadOnly();
    const [exists, tokenId] = await contract.isContentHashRegistered(contentHash);
    return { exists, tokenId: exists ? Number(tokenId) : null };
  } catch (err) {
    console.warn("checkDuplicate failed, trying fallback:", err.message);
    try {
      const contract = await getContractReadOnly();
      const exists = await contract.contentHashExists(contentHash);
      if (exists) {
        const tokenId = await contract.tokenByContentHash(contentHash);
        return { exists: true, tokenId: Number(tokenId) };
      }
      return { exists: false, tokenId: null };
    } catch (e2) {
      // If contract not deployed or RPC fails, don't block registration, but warn
      if (e2.message.includes("Contract not deployed") || e2.message.includes("No working RPC")) {
        return { exists: false, tokenId: null, warning: e2.message };
      }
      throw new Error(`Failed to check duplicate on-chain: ${e2.message}`);
    }
  }
}

export async function getRecordOnChain(tokenId) {
  if (tokenId === null || tokenId === undefined) throw new Error("Invalid tokenId");
  if (!isContractConfigured()) {
    throw new Error(
      `Contract not deployed. Cannot verify token #${tokenId} on-chain.\n` +
      `Deploy contract first and set VITE_CONTRACT_ADDRESS.\n` +
      `For demo without deployment, use Supabase data only, but note blockchain is authoritative when deployed.`
    );
  }
  const contract = await getContractReadOnly();
  try {
    const owner = await contract.ownerOf(tokenId);
    const record = await contract.getRecord(tokenId);
    const uri = await contract.tokenURI(tokenId);
    const locked = await contract.locked(tokenId).catch(() => record.soulbound);
    
    return {
      tokenId: Number(tokenId),
      owner,
      contentHash: record.contentHash,
      metadataURI: record.metadataURI,
      jurisdiction: record.jurisdiction,
      registeredAt: Number(record.registeredAt),
      soulbound: record.soulbound,
      revoked: record.revoked,
      locked,
      tokenURI: uri
    };
  } catch (err) {
    if (err.message.includes("TokenDoesNotExist") || err.message.includes("nonexistent") || err.code === "CALL_EXCEPTION" || err.message.includes("does not exist")) {
      throw new Error(`Token #${tokenId} does not exist on-chain. Check contract ${getContractAddress()} on ${CHAIN_CONFIG.name}. It may not be minted yet or contract not deployed.`);
    }
    throw err;
  }
}

export async function getOwnerOf(tokenId) {
  const contract = await getContractReadOnly();
  return await contract.ownerOf(tokenId);
}

export async function registerIPOnChain({ contentHash, metadataURI, jurisdiction, soulbound, signer }) {
  if (!signer) throw new Error("Signer required");
  await ensureCorrectNetwork();
  
  const contract = await getContractWithSigner(signer);
  
  // Pre-check duplicate
  const dup = await checkDuplicateContentHash(contentHash);
  if (dup.exists) {
    throw new Error(`Content hash already registered as token #${dup.tokenId}`);
  }

  console.log("Sending registerIP tx:", { contentHash, metadataURI, jurisdiction, soulbound });
  
  const tx = await contract.registerIP(contentHash, metadataURI, jurisdiction, soulbound);
  
  console.log("Tx submitted:", tx.hash);
  
  const receipt = await tx.wait();
  console.log("Tx confirmed:", receipt.hash, "block:", receipt.blockNumber);
  
  let tokenId = null;
  for (const log of receipt.logs) {
    try {
      const parsed = contract.interface.parseLog(log);
      if (parsed && parsed.name === "IPRegistered") {
        tokenId = Number(parsed.args.tokenId);
        break;
      }
    } catch {}
  }
  
  if (tokenId === null) {
    try {
      const total = await contract.totalSupply();
      tokenId = Number(total);
      if (tokenId === 0) {
        const next = await contract.nextTokenId();
        tokenId = Number(next) - 1;
      }
    } catch (e) {
      console.warn("Failed to extract tokenId from events:", e);
    }
  }

  return {
    tokenId,
    transactionHash: receipt.hash,
    blockNumber: receipt.blockNumber,
    gasUsed: receipt.gasUsed?.toString(),
    receipt,
    contractAddress: await contract.getAddress()
  };
}

export async function revokeIPOnChain(tokenId, signer) {
  if (!signer) throw new Error("Signer required");
  await ensureCorrectNetwork();
  const contract = await getContractWithSigner(signer);
  const tx = await contract.revokeIP(tokenId);
  const receipt = await tx.wait();
  return {
    transactionHash: receipt.hash,
    blockNumber: receipt.blockNumber,
    receipt
  };
}

export function getExplorerLink(type, value) {
  const base = CHAIN_CONFIG.explorerUrl;
  const contractAddr = getContractAddress();

  // If contract not configured, don't generate invalid links that cause 404
  if (!contractAddr || !isContractConfigured()) {
    if (type === "tx" && value) {
      // Tx link can still work without contract address
      return `${base}/tx/${value}`;
    }
    // For address/token/nft without contract, return explorer home or search
    if (type === "address" && value) {
      return `${base}/address/${value}`;
    }
    // If no value, return explorer home to avoid 404
    return base;
  }

  switch (type) {
    case "address":
      return `${base}/address/${value}`;
    case "tx":
      return `${base}/tx/${value}`;
    case "token":
      return `${base}/token/${contractAddr}?a=${value}`;
    case "nft":
      return `${base}/token/${contractAddr}?a=${value}#inventory`;
    default:
      return value ? `${base}/${type}/${value}` : base;
  }
}

export async function fetchMetadataFromIPFS(metadataURI) {
  if (!metadataURI) return null;
  let url = metadataURI;
  if (metadataURI.startsWith("ipfs://")) {
    const cid = metadataURI.replace("ipfs://", "");
    const { IPFS_GATEWAY } = await import("./constants");
    url = `${IPFS_GATEWAY}${cid}`;
  }
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.warn("Failed to fetch IPFS metadata:", err);
    return null;
  }
}
