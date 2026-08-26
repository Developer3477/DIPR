import React from "react";

export default function Badge({ type, children, className = "" }) {
  const styles = {
    onchain: "bg-[#6c5ce7]/15 border-[#6c5ce7]/40 text-[#a29bfe]",
    ipfs: "bg-[#00d2ff]/10 border-[#00d2ff]/30 text-[#00d2ff]",
    verified: "bg-[#00ff88]/10 border-[#00ff88]/30 text-[#00ff88]",
    soulbound: "bg-[#ffcc02]/10 border-[#ffcc02]/30 text-[#ffcc02]",
    transferable: "bg-[#00d2ff]/10 border-[#00d2ff]/30 text-[#00d2ff]",
    revoked: "bg-[#ff4757]/10 border-[#ff4757]/30 text-[#ff4757]",
    pending: "bg-[#8892b0]/10 border-[#8892b0]/30 text-[#8892b0]",
    active: "bg-[#00ff88]/10 border-[#00ff88]/30 text-[#00ff88]",
    warning: "bg-[#ffcc02]/10 border-[#ffcc02]/30 text-[#ffcc02]",
    danger: "bg-[#ff4757]/10 border-[#ff4757]/30 text-[#ff4757]",
    info: "bg-[#1e2a52] border-[#2a3a6a] text-[#8892b0]",
  };

  const s = styles[type] || styles.info;

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider border ${s} ${className}`}>
      {children}
    </span>
  );
}
