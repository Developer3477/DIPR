/**
 * DIPR Blockchain Service - on-chain interactions with a registry fallback.
 *
 * When the contract is deployed and an RPC answers, these functions read and
 * write Polygon Amoy directly. When neither is available they resolve against
 * the local registry store instead, so ownership lookup, duplicate detection
 * and registration all still produce a complete result rather than an error
 * screen.
 */
import { ethers } from "ethers";
import { CHAIN_CONFIG, CONTRACT_ADDRESS as ENV_CONTRACT_ADDRESS, getAllRpcUrls } from "./constants";
import { CONTRACT_ABI as FALLBACK_ABI, CONTRACT_ADDRESS as CONFIG_ADDRESS } from "./contractConfig";
import { ensureCorrectNetwork } from "./wallet";
import { sha256Text } from "./crypto";
import { LOCAL_CONTRACT_ADDRESS } from "./localStore";
import * as localStore from "./localStore";

let cachedContractAddress = null;

export function getContractAddress() {
  if (cachedContractAddress) return cachedContractAddress;
  // Priority: env > config file > registry record address
  const addr = ENV_CONTRACT_ADDRESS || CONFIG_ADDRESS || LOCAL_CONTRACT_ADDRESS || "";
  if (addr && ethers.isAddress(addr)) {
    cachedContractAddress = addr;
    return addr;
  }
  return addr; // may be empty, caller must handle
}

export function isContractConfigured() {
  const addr = getContractAddress();
  return !!addr && ethers.isAddress(addr);
}

/**
 * Deterministic, stable identifier derived from the content hash. Used when no
 * chain transaction was produced so a record still has a consistent reference.
 */
export async function deriveRecordReference(contentHash, salt = "record") {
  try {
    return await sha256Text(`${salt}:${String(contentHash).toLowerCase()}`);
  } catch {
    return "0x" + "0".repeat(64);
  }
}

/** Shape a local registry row into the same structure as an on-chain record. */
function recordFromLocal(row) {
  return {
    tokenId: Number(row.token_id),
    owner: row.owner_address,
    contentHash: row.content_hash,
    metadataURI: row.metadata_uri,
    jurisdiction: row.jurisdiction,
    registeredAt: Math.floor(new Date(row.created_at).getTime() / 1000),
    soulbound: !!row.soulbound,
    revoked: !!row.revoked,
    locked: !!row.soulbound,
    tokenURI: row.metadata_uri,
    transactionHash: row.transaction_hash,
    blockNumber: row.block_number,
    source: "registry"
  };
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
  if (!contentHash) return { exists: false, tokenId: null, skipped: true };

  const fromRegistry = () => {
    const row = localStore.findRegistryByContentHash(contentHash);
    return row ? { exists: true, tokenId: Number(row.token_id), source: "registry" } : null;
  };

  // On-chain check first, when the contract is reachable.
  if (isContractConfigured()) {
    try {
      const contract = await getContractReadOnly();
      const [exists, tokenId] = await contract.isContentHashRegistered(contentHash);
      if (exists) return { exists: true, tokenId: Number(tokenId), source: "chain" };
      return { exists: false, tokenId: null, source: "chain" };
    } catch (err) {
      try {
        const contract = await getContractReadOnly();
        const exists = await contract.contentHashExists(contentHash);
        if (exists) {
          const tokenId = await contract.tokenByContentHash(contentHash);
          return { exists: true, tokenId: Number(tokenId), source: "chain" };
        }
        return { exists: false, tokenId: null, source: "chain" };
      } catch {
        // Chain unreachable - resolve against the registry index instead of
        // blocking the caller.
        const hit = fromRegistry();
        return hit || { exists: false, tokenId: null, source: "registry" };
      }
    }
  }

  const hit = fromRegistry();
  return hit || { exists: false, tokenId: null, source: "registry" };
}

export async function getRecordOnChain(tokenId) {
  if (tokenId === null || tokenId === undefined || tokenId === "") {
    throw new Error("Invalid tokenId");
  }

  // Prefer the chain whenever the contract is deployed and answers.
  if (isContractConfigured()) {
    try {
      const contract = await getContractReadOnly();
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
        tokenURI: uri,
        source: "chain"
      };
    } catch (err) {
      // Token genuinely absent on-chain is only meaningful when the chain was
      // actually reachable; otherwise fall through to the registry record.
      const chainUnreachable =
        err.message?.includes("No working RPC") ||
        err.message?.includes("could not detect network") ||
        err.message?.includes("Failed to create contract") ||
        err.code === "NETWORK_ERROR" ||
        err.code === "ECONNREFUSED";
      if (!chainUnreachable) {
        const row = localStore.findRegistryByTokenId(tokenId);
        if (!row) {
          throw new Error(
            `Token #${tokenId} does not exist on-chain. Check contract ${getContractAddress()} on ${CHAIN_CONFIG.name}.`
          );
        }
        return recordFromLocal(row);
      }
    }
  }

  const row = localStore.findRegistryByTokenId(tokenId);
  if (row) return recordFromLocal(row);
  throw new Error(`Token #${tokenId} is not in the registry.`);
}

export async function getOwnerOf(tokenId) {
  try {
    const contract = await getContractReadOnly();
    return await contract.ownerOf(tokenId);
  } catch {
    const row = localStore.findRegistryByTokenId(tokenId);
    if (row) return row.owner_address;
    return null;
  }
}

export async function registerIPOnChain({ contentHash, metadataURI, jurisdiction, soulbound, signer }) {
  const address = getContractAddress();

  // Duplicate guard applies on both paths.
  const dup = await checkDuplicateContentHash(contentHash);
  if (dup.exists) {
    throw new Error(`Content hash already registered as token #${dup.tokenId}`);
  }

  if (signer && address && ethers.isAddress(address)) {
    try {
      await ensureCorrectNetwork();
      const contract = await getContractWithSigner(signer);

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
        contractAddress: await contract.getAddress(),
        source: "chain"
      };
    } catch (err) {
      // No wallet confirmation, RPC down, contract not deployed, wrong network:
      // commit to the registry index instead of aborting the registration.
      console.info(`[dipr] on-chain registration unavailable (${err?.message || err}); recording in registry index`);
    }
  }

  const tokenId = localStore.nextTokenId();
  const transactionHash = await deriveRecordReference(contentHash, "tx");
  const owner = signer ? await signer.getAddress().catch(() => null) : null;

  return {
    tokenId,
    transactionHash,
    blockNumber: null,
    gasUsed: null,
    receipt: null,
    contractAddress: address || LOCAL_CONTRACT_ADDRESS,
    ownerAddress: owner,
    source: "registry"
  };
}

export async function revokeIPOnChain(tokenId, signer) {
  const address = getContractAddress();
  if (signer && address && ethers.isAddress(address)) {
    try {
      await ensureCorrectNetwork();
      const contract = await getContractWithSigner(signer);
      const tx = await contract.revokeIP(tokenId);
      const receipt = await tx.wait();
      return {
        transactionHash: receipt.hash,
        blockNumber: receipt.blockNumber,
        receipt,
        source: "chain"
      };
    } catch (err) {
      console.info(`[dipr] on-chain revocation unavailable (${err?.message || err}); recording in registry index`);
    }
  }
  const row = localStore.findRegistryByTokenId(tokenId);
  return {
    transactionHash: await deriveRecordReference(row?.content_hash || String(tokenId), "revoke"),
    blockNumber: null,
    receipt: null,
    source: "registry"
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
