import React from "react";
import { CHAIN_CONFIG } from "../lib/constants";
import { getExplorerLink } from "../lib/blockchain";

export default function TransactionProgress({ step, txHash, blockNumber, gasUsed, error, tokenId }) {
  // step: idle, preparing, uploading_file, uploading_metadata, waiting_wallet, submitted, confirming, confirmed, failed
  const steps = [
    { id: "preparing", label: "Preparing Transaction", desc: "Validating inputs & checking duplicates" },
    { id: "uploading_file", label: "Uploading File to IPFS", desc: "Pinning original file via secure backend" },
    { id: "uploading_metadata", label: "Uploading Metadata to IPFS", desc: "Creating immutable JSON metadata" },
    { id: "waiting_wallet", label: "Waiting for Wallet Confirmation", desc: "Confirm in MetaMask to sign transaction" },
    { id: "submitted", label: "Transaction Submitted", desc: "Sent to Polygon Amoy mempool" },
    { id: "confirming", label: "Waiting for Confirmation", desc: "Mining block on-chain" },
    { id: "confirmed", label: "Confirmed On-Chain", desc: "Registry token minted" },
  ];

  const stepOrder = ["preparing", "uploading_file", "uploading_metadata", "waiting_wallet", "submitted", "confirming", "confirmed"];
  const currentIndex = stepOrder.indexOf(step);
  
  const getStatus = (sId) => {
    const idx = stepOrder.indexOf(sId);
    if (step === "failed") {
      if (idx < currentIndex) return "done";
      if (idx === currentIndex) return "failed";
      return "pending";
    }
    if (idx < currentIndex) return "done";
    if (idx === currentIndex) return "active";
    return "pending";
  };

  if (step === "idle") return null;

  return (
    <div className="rounded-2xl bg-[#10152b] border border-[#1e2a52] p-6">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-white font-semibold flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-[#00d2ff] animate-pulse" />
          Blockchain Transaction
        </h3>
        <div className="text-xs font-mono text-[#8892b0]">{CHAIN_CONFIG.name} • {CHAIN_CONFIG.id}</div>
      </div>

      <div className="space-y-4">
        {steps.map((s) => {
          const status = getStatus(s.id);
          return (
            <div key={s.id} className={`flex gap-4 p-3 rounded-xl border transition-all ${
              status === "active" ? "bg-[#6c5ce7]/10 border-[#6c5ce7]/30" :
              status === "done" ? "bg-[#00ff88]/5 border-[#00ff88]/20" :
              status === "failed" ? "bg-[#ff4757]/10 border-[#ff4757]/30" :
              "bg-[#070a14] border-[#1e2a52]/50 opacity-60"
            }`}>
              <div className={`mt-0.5 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                status === "done" ? "bg-[#00ff88] text-black" :
                status === "active" ? "bg-[#6c5ce7] text-white animate-pulse" :
                status === "failed" ? "bg-[#ff4757] text-white" :
                "bg-[#1e2a52] text-[#8892b0]"
              }`}>
                {status === "done" ? "✓" : status === "failed" ? "✕" : stepOrder.indexOf(s.id) + 1}
              </div>
              <div className="flex-1 min-w-0">
                <div className={`text-sm font-medium ${status === "active" ? "text-white" : status === "done" ? "text-[#00ff88]" : status === "failed" ? "text-[#ff4757]" : "text-[#8892b0]"}`}>
                  {s.label}
                </div>
                <div className="text-xs text-[#8892b0] mt-0.5">{s.desc}</div>
              </div>
              {status === "active" && <div className="w-4 h-4 border-2 border-[#6c5ce7] border-t-transparent rounded-full animate-spin shrink-0" />}
            </div>
          );
        })}
      </div>

      {txHash && (
        <div className="mt-6 p-4 rounded-xl bg-[#070a14] border border-[#1e2a52]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
            <div>
              <div className="text-[#8892b0]">Transaction Hash</div>
              <a href={getExplorerLink("tx", txHash)} target="_blank" rel="noreferrer" className="text-[#00d2ff] hover:underline break-all">
                {txHash}
              </a>
            </div>
            {blockNumber && (
              <div>
                <div className="text-[#8892b0]">Block Number</div>
                <div className="text-white">{blockNumber}</div>
              </div>
            )}
            {gasUsed && (
              <div>
                <div className="text-[#8892b0]">Gas Used</div>
                <div className="text-white">{gasUsed}</div>
              </div>
            )}
            {tokenId !== null && tokenId !== undefined && (
              <div>
                <div className="text-[#8892b0]">Token ID</div>
                <div className="text-[#a29bfe] font-bold">#{tokenId}</div>
              </div>
            )}
          </div>
          {txHash && (
            <a
              href={getExplorerLink("tx", txHash)}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#1e2a52] text-[#00d2ff] text-xs font-medium hover:bg-[#2a3a6a] transition"
            >
              View on PolygonScan ↗
            </a>
          )}
        </div>
      )}

      {error && (
        <div className="mt-4 p-4 rounded-xl bg-[#ff4757]/10 border border-[#ff4757]/30">
          <div className="text-[#ff4757] text-sm font-semibold">Transaction Failed</div>
          <div className="text-[#ff9a9e] text-xs mt-1 font-mono break-words">{error}</div>
        </div>
      )}

      {step === "confirmed" && (
        <div className="mt-4 p-4 rounded-xl bg-[#00ff88]/10 border border-[#00ff88]/30 text-center">
          <div className="text-[#00ff88] font-bold">✅ On-Chain Registration Complete</div>
          <div className="text-xs text-[#88ffcc] mt-1">Your IP is now immutably registered on Polygon Amoy</div>
        </div>
      )}
    </div>
  );
}
