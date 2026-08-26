/**
 * DIPR Real Wallet Implementation - EIP-1193 / MetaMask
 * No demo wallets, no private keys in storage
 * Fixed: multiple fallback RPCs, better error handling for RPC connectivity
 */
import { ethers } from "ethers";
import { CHAIN_CONFIG, getAllRpcUrls } from "./constants";

export class WalletError extends Error {
  constructor(message, code) {
    super(message);
    this.code = code;
  }
}

export function isWalletAvailable() {
  return typeof window !== "undefined" && !!window.ethereum;
}

export function getProvider() {
  if (!isWalletAvailable()) {
    throw new WalletError("MetaMask or injected wallet not found. Please install MetaMask.", "WALLET_NOT_FOUND");
  }
  return new ethers.BrowserProvider(window.ethereum);
}

export async function connectWallet() {
  if (!isWalletAvailable()) {
    throw new WalletError("Wallet not available", "WALLET_NOT_FOUND");
  }
  const provider = getProvider();
  const accounts = await provider.send("eth_requestAccounts", []);
  if (!accounts || accounts.length === 0) {
    throw new WalletError("No accounts returned", "NO_ACCOUNTS");
  }
  const signer = await provider.getSigner();
  const address = await signer.getAddress();
  const network = await provider.getNetwork();
  
  return {
    provider,
    signer,
    address,
    chainId: Number(network.chainId),
    network
  };
}

export async function getConnectedAccounts() {
  if (!isWalletAvailable()) return [];
  try {
    const provider = getProvider();
    const accounts = await provider.send("eth_accounts", []);
    return accounts;
  } catch {
    return [];
  }
}

export async function getCurrentNetwork() {
  if (!isWalletAvailable()) return null;
  const provider = getProvider();
  const network = await provider.getNetwork();
  return {
    chainId: Number(network.chainId),
    name: network.name
  };
}

export async function switchToAmoy() {
  if (!isWalletAvailable()) throw new WalletError("Wallet not found", "WALLET_NOT_FOUND");
  
  const chainIdHex = `0x${CHAIN_CONFIG.id.toString(16)}`;
  const allRpcs = getAllRpcUrls();
  
  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: chainIdHex }]
    });
  } catch (switchError) {
    // Chain not added
    if (switchError.code === 4902 || switchError.message?.includes("not been added") || switchError.message?.includes("Unrecognized chain ID")) {
      try {
        console.log("Adding Amoy network with fallback RPCs:", allRpcs);
        await window.ethereum.request({
          method: "wallet_addEthereumChain",
          params: [{
            chainId: chainIdHex,
            chainName: CHAIN_CONFIG.name,
            rpcUrls: allRpcs, // Provide all fallback RPCs, MetaMask will try them
            nativeCurrency: {
              name: "POL",
              symbol: "POL",
              decimals: 18
            },
            blockExplorerUrls: [CHAIN_CONFIG.explorerUrl]
          }]
        });
      } catch (addError) {
        // If adding with multiple RPCs fails, try with just primary
        try {
          await window.ethereum.request({
            method: "wallet_addEthereumChain",
            params: [{
              chainId: chainIdHex,
              chainName: CHAIN_CONFIG.name,
              rpcUrls: [CHAIN_CONFIG.rpcUrl],
              nativeCurrency: {
                name: "POL",
                symbol: "POL",
                decimals: 18
              },
              blockExplorerUrls: [CHAIN_CONFIG.explorerUrl]
            }]
          });
        } catch (e2) {
          throw new WalletError(`Failed to add network: ${addError.message}. Try manual add with RPC: ${allRpcs[0]}`, "ADD_CHAIN_FAILED");
        }
      }
    } else if (switchError.message?.includes("Unable to connect") || switchError.message?.includes("Could not fetch chain ID")) {
      // RPC connectivity issue - suggest fallback RPCs
      throw new WalletError(
        `Unable to connect to ${CHAIN_CONFIG.name}. RPC ${CHAIN_CONFIG.rpcUrl} may be down. Try these fallback RPCs in MetaMask Edit Network:\n` +
        allRpcs.map((rpc, i) => `${i+1}. ${rpc}`).join("\n") +
        `\n\nGo to MetaMask → Settings → Networks → ${CHAIN_CONFIG.name} → Edit → Replace RPC URL with a fallback.`,
        "RPC_CONNECTION_FAILED"
      );
    } else {
      throw new WalletError(`Failed to switch network: ${switchError.message}`, "SWITCH_CHAIN_FAILED");
    }
  }
}

// Try to update RPC URL in MetaMask if existing network has failing RPC
export async function updateAmoyRpc(newRpcUrl) {
  if (!isWalletAvailable()) throw new WalletError("Wallet not found", "WALLET_NOT_FOUND");
  const chainIdHex = `0x${CHAIN_CONFIG.id.toString(16)}`;
  try {
    await window.ethereum.request({
      method: "wallet_addEthereumChain",
      params: [{
        chainId: chainIdHex,
        chainName: CHAIN_CONFIG.name,
        rpcUrls: [newRpcUrl],
        nativeCurrency: { name: "POL", symbol: "POL", decimals: 18 },
        blockExplorerUrls: [CHAIN_CONFIG.explorerUrl]
      }]
    });
  } catch (e) {
    throw new WalletError(`Failed to update RPC: ${e.message}`, "UPDATE_RPC_FAILED");
  }
}

export async function ensureCorrectNetwork() {
  const net = await getCurrentNetwork();
  if (!net) throw new WalletError("Cannot detect network", "NETWORK_UNKNOWN");
  if (net.chainId !== CHAIN_CONFIG.id) {
    throw new WalletError(
      `Wrong network. Expected ${CHAIN_CONFIG.name} (${CHAIN_CONFIG.id}), got chainId ${net.chainId}. Please switch network.`,
      "WRONG_NETWORK"
    );
  }
  return net;
}

export async function signMessage(message, signer) {
  if (!signer) {
    const provider = getProvider();
    const s = await provider.getSigner();
    return await s.signMessage(message);
  }
  return await signer.signMessage(message);
}

export function formatAddress(addr) {
  if (!addr) return "";
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

export function isValidAddress(addr) {
  return ethers.isAddress(addr);
}

export function setupWalletListeners({ onAccountsChanged, onChainChanged, onDisconnect }) {
  if (!isWalletAvailable()) return () => {};
  
  const handleAccountsChanged = (accounts) => {
    if (onAccountsChanged) onAccountsChanged(accounts);
  };
  
  const handleChainChanged = (chainIdHex) => {
    const chainId = parseInt(chainIdHex, 16);
    if (onChainChanged) onChainChanged(chainId);
  };

  const handleDisconnect = (error) => {
    if (onDisconnect) onDisconnect(error);
  };

  window.ethereum.on("accountsChanged", handleAccountsChanged);
  window.ethereum.on("chainChanged", handleChainChanged);
  window.ethereum.on("disconnect", handleDisconnect);

  return () => {
    if (window.ethereum.removeListener) {
      window.ethereum.removeListener("accountsChanged", handleAccountsChanged);
      window.ethereum.removeListener("chainChanged", handleChainChanged);
      window.ethereum.removeListener("disconnect", handleDisconnect);
    }
  };
}

// Test RPC connectivity
export async function testRpcConnectivity(rpcUrl = null) {
  const url = rpcUrl || CHAIN_CONFIG.rpcUrl;
  try {
    const provider = new ethers.JsonRpcProvider(url);
    const network = await provider.getNetwork();
    const blockNumber = await provider.getBlockNumber();
    return { success: true, chainId: Number(network.chainId), blockNumber, rpcUrl: url };
  } catch (e) {
    return { success: false, error: e.message, rpcUrl: url };
  }
}

export async function findWorkingRpc() {
  const allRpcs = getAllRpcUrls();
  for (const rpc of allRpcs) {
    const result = await testRpcConnectivity(rpc);
    if (result.success && result.chainId === CHAIN_CONFIG.id) {
      return result;
    }
  }
  return { success: false, error: "No working RPC found" };
}
