import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import {
  isWalletAvailable,
  connectWallet,
  getCurrentNetwork,
  switchToAmoy,
  setupWalletListeners,
  formatAddress
} from "../lib/wallet";
import { CHAIN_CONFIG } from "../lib/constants";
import { getLocalSessionAddress } from "../lib/localStore";

const WalletContext = createContext(null);

export function WalletProvider({ children }) {
  const [address, setAddress] = useState(null);
  const [chainId, setChainId] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isCorrectNetwork, setIsCorrectNetwork] = useState(false);
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isWalletInstalled, setIsWalletInstalled] = useState(false);

  const checkConnection = useCallback(async () => {
    setIsWalletInstalled(isWalletAvailable());
    if (!isWalletAvailable()) return;
    
    try {
      const { getConnectedAccounts } = await import("../lib/wallet");
      const accounts = await getConnectedAccounts();
      if (accounts && accounts.length > 0) {
        // Auto-connect if previously connected
        const result = await connectWallet();
        setAddress(result.address);
        setChainId(result.chainId);
        setProvider(result.provider);
        setSigner(result.signer);
        setIsConnected(true);
        setIsCorrectNetwork(result.chainId === CHAIN_CONFIG.id);
      }
    } catch (e) {
      console.warn("Auto-connect check failed:", e);
    }
  }, []);

  useEffect(() => {
    checkConnection();
  }, [checkConnection]);

  useEffect(() => {
    if (!isWalletAvailable()) return;
    
    const cleanup = setupWalletListeners({
      onAccountsChanged: (accounts) => {
        if (accounts.length === 0) {
          // Disconnected
          setAddress(null);
          setIsConnected(false);
          setProvider(null);
          setSigner(null);
        } else {
          setAddress(accounts[0]);
          setIsConnected(true);
          // Re-fetch provider/signer
          connectWallet().then(res => {
            setProvider(res.provider);
            setSigner(res.signer);
            setChainId(res.chainId);
            setIsCorrectNetwork(res.chainId === CHAIN_CONFIG.id);
          }).catch(console.error);
        }
      },
      onChainChanged: (newChainId) => {
        setChainId(newChainId);
        setIsCorrectNetwork(newChainId === CHAIN_CONFIG.id);
        // Reload provider
        checkConnection();
      },
      onDisconnect: () => {
        setAddress(null);
        setIsConnected(false);
        setProvider(null);
        setSigner(null);
      }
    });

    return cleanup;
  }, [checkConnection]);

  const connect = async () => {
    setLoading(true);
    setError(null);
    try {
      if (!isWalletAvailable()) {
        throw new Error("MetaMask not installed. Please install MetaMask extension.");
      }
      const result = await connectWallet();
      setAddress(result.address);
      setChainId(result.chainId);
      setProvider(result.provider);
      setSigner(result.signer);
      setIsConnected(true);
      setIsCorrectNetwork(result.chainId === CHAIN_CONFIG.id);
      return result;
    } catch (err) {
      const msg = err.message || "Failed to connect wallet";
      setError(msg);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const disconnect = () => {
    setAddress(null);
    setChainId(null);
    setIsConnected(false);
    setIsCorrectNetwork(false);
    setProvider(null);
    setSigner(null);
    setError(null);
  };

  const switchNetwork = async () => {
    setLoading(true);
    setError(null);
    try {
      await switchToAmoy();
      const net = await getCurrentNetwork();
      if (net) {
        setChainId(net.chainId);
        setIsCorrectNetwork(net.chainId === CHAIN_CONFIG.id);
      }
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // A registry session address is always available so no screen has to block on
  // an injected wallet being present or connected. When MetaMask is connected,
  // its address is authoritative and this equals it.
  const localSessionAddress = getLocalSessionAddress();
  const effectiveAddress = address || localSessionAddress;
  const isLocalSession = !isConnected;

  const value = {
    address,
    effectiveAddress,
    isLocalSession,
    chainId,
    isConnected,
    isCorrectNetwork,
    provider,
    signer,
    loading,
    error,
    isWalletInstalled,
    formattedAddress: address ? formatAddress(address) : null,
    connect,
    disconnect,
    switchNetwork,
    checkConnection
  };

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet() {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error("useWallet must be used within WalletProvider");
  return ctx;
}
