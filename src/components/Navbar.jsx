import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useWallet } from "../contexts/WalletContext";
import { CHAIN_CONFIG } from "../lib/constants";

export default function Navbar() {
  const { isConnected, formattedAddress, address, isCorrectNetwork, connect, disconnect, switchNetwork, loading, isWalletInstalled, chainId } = useWallet();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const links = [
    { to: "/", label: "Home" },
    { to: "/register", label: "Register IP" },
    { to: "/lookup", label: "Registry" },
    { to: "/verify", label: "Verify" },
    { to: "/dashboard", label: "Dashboard" },
    { to: "/lineage", label: "Lineage" },
    { to: "/disputes", label: "Disputes" },
    { to: "/audit", label: "Audit" },
  ];

  const isActive = (path) => location.pathname === path;

  return (
    <nav className="sticky top-0 z-50 backdrop-blur-xl bg-[#070a14]/80 border-b border-[#1e2a52]">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-[64px]">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#6c5ce7] to-[#00d2ff] flex items-center justify-center font-bold text-white shadow-[0_0_20px_rgba(108,92,231,0.4)]">
              D
            </div>
            <div>
              <div className="font-bold text-white tracking-wider text-[16px] leading-none">DIPR</div>
              <div className="text-[10px] text-[#a29bfe] tracking-[0.2em] font-mono leading-none mt-0.5">REGISTRY v1.0</div>
            </div>
          </Link>

          {/* Desktop Links */}
          <div className="hidden lg:flex items-center gap-1">
            {links.map(l => (
              <Link
                key={l.to}
                to={l.to}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                  isActive(l.to)
                    ? "bg-[#1e2a52] text-white shadow-inner"
                    : "text-[#8892b0] hover:text-white hover:bg-[#10152b]"
                }`}
              >
                {l.label}
              </Link>
            ))}
          </div>

          {/* Wallet Section */}
          <div className="flex items-center gap-2">
            {/* Network indicator */}
            {isConnected && (
              <div className={`hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-mono border ${
                isCorrectNetwork
                  ? "bg-[#00ff88]/10 border-[#00ff88]/30 text-[#00ff88]"
                  : "bg-[#ff4757]/10 border-[#ff4757]/30 text-[#ff4757]"
              }`}>
                <div className={`w-2 h-2 rounded-full ${isCorrectNetwork ? "bg-[#00ff88] animate-pulse" : "bg-[#ff4757]"}`} />
                {isCorrectNetwork ? CHAIN_CONFIG.name : `Wrong Network (${chainId})`}
              </div>
            )}

            {!isConnected ? (
              <button
                onClick={connect}
                disabled={loading}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#6c5ce7] to-[#00d2ff] text-white font-semibold text-sm shadow-[0_0_20px_rgba(108,92,231,0.3)] hover:shadow-[0_0_30px_rgba(108,92,231,0.5)] transition-all disabled:opacity-50"
              >
                {loading ? "Connecting..." : isWalletInstalled ? "Connect Wallet" : "Install MetaMask"}
              </button>
            ) : (
              <div className="flex items-center gap-2">
                {!isCorrectNetwork && (
                  <button
                    onClick={switchNetwork}
                    className="px-3 py-2 rounded-xl bg-[#ffcc02]/10 border border-[#ffcc02]/30 text-[#ffcc02] text-xs font-bold hover:bg-[#ffcc02]/20 transition"
                  >
                    Switch to Amoy
                  </button>
                )}
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#10152b] border border-[#1e2a52]">
                  <div className="w-6 h-6 rounded-full bg-gradient-to-br from-[#6c5ce7] to-[#00d2ff]" />
                  <span className="text-sm font-mono text-white hidden sm:inline">{formattedAddress}</span>
                  <span className="text-sm font-mono text-white sm:hidden">{address?.slice(0,6)}...</span>
                </div>
                <button
                  onClick={disconnect}
                  className="p-2 rounded-xl bg-[#1e2a52] text-[#8892b0] hover:text-white transition"
                  title="Disconnect"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
                </button>
              </div>
            )}

            {/* Mobile toggle */}
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden p-2 rounded-xl bg-[#10152b] border border-[#1e2a52] text-white"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                {mobileOpen ? <><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></> : <><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></>}
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {mobileOpen && (
          <div className="lg:hidden py-4 border-t border-[#1e2a52] grid grid-cols-2 gap-2">
            {links.map(l => (
              <Link
                key={l.to}
                to={l.to}
                onClick={() => setMobileOpen(false)}
                className={`px-3 py-3 rounded-xl text-sm font-medium text-center ${
                  isActive(l.to) ? "bg-[#6c5ce7] text-white" : "bg-[#10152b] text-[#8892b0] border border-[#1e2a52]"
                }`}
              >
                {l.label}
              </Link>
            ))}
          </div>
        )}
      </div>
    </nav>
  );
}
