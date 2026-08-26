import React, { useCallback, useState } from "react";

export default function FileDrop({ onFileSelected, file, hashInfo, disabled }) {
  const [dragOver, setDragOver] = useState(false);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setDragOver(false);
    if (disabled) return;
    const f = e.dataTransfer.files?.[0];
    if (f && onFileSelected) onFileSelected(f);
  }, [onFileSelected, disabled]);

  const handleChange = (e) => {
    const f = e.target.files?.[0];
    if (f && onFileSelected) onFileSelected(f);
  };

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
      className={`relative rounded-2xl border-2 border-dashed p-8 text-center transition-all ${
        dragOver ? "border-[#6c5ce7] bg-[#6c5ce7]/10" :
        file ? "border-[#00ff88]/50 bg-[#00ff88]/5" :
        "border-[#1e2a52] bg-[#10152b] hover:border-[#2a3a6a] hover:bg-[#10152b]/80"
      } ${disabled ? "opacity-50 pointer-events-none" : ""}`}
    >
      <input
        type="file"
        onChange={handleChange}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        disabled={disabled}
      />
      
      <div className="pointer-events-none">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-[#6c5ce7] to-[#00d2ff] flex items-center justify-center mb-4 shadow-[0_0_20px_rgba(108,92,231,0.3)]">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
            <polyline points="14 2 14 8 20 8"/>
            <line x1="16" y1="13" x2="8" y2="13"/>
            <line x1="16" y1="17" x2="8" y2="17"/>
            <polyline points="10 9 9 9 8 9"/>
          </svg>
        </div>
        
        {file ? (
          <>
            <div className="text-white font-semibold">{file.name}</div>
            <div className="text-xs text-[#8892b0] mt-1 font-mono">{(file.size / 1024).toFixed(2)} KB • {file.type || "unknown type"}</div>
            {hashInfo && (
              <div className="mt-4 p-3 rounded-xl bg-[#070a14] border border-[#1e2a52] text-left">
                <div className="text-[10px] text-[#8892b0] tracking-widest">SHA-256 CONTENT HASH</div>
                <div className="text-xs font-mono text-[#00ff88] break-all mt-1">{hashInfo.hex}</div>
                <div className="flex gap-2 mt-2">
                  <span className="px-2 py-0.5 rounded-full bg-[#00ff88]/10 border border-[#00ff88]/20 text-[#00ff88] text-[10px] font-bold">VERIFIED HASH</span>
                  <span className="px-2 py-0.5 rounded-full bg-[#6c5ce7]/10 border border-[#6c5ce7]/20 text-[#a29bfe] text-[10px] font-bold">BYTES32</span>
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="text-white font-medium">Drop your IP file here</div>
            <div className="text-sm text-[#8892b0] mt-1">or click to browse • SHA-256 calculated locally</div>
            <div className="mt-3 flex justify-center gap-2">
              <span className="px-2 py-1 rounded-full bg-[#1e2a52] text-[#8892b0] text-[10px] font-mono">PDF</span>
              <span className="px-2 py-1 rounded-full bg-[#1e2a52] text-[#8892b0] text-[10px] font-mono">PNG</span>
              <span className="px-2 py-1 rounded-full bg-[#1e2a52] text-[#8892b0] text-[10px] font-mono">MP4</span>
              <span className="px-2 py-1 rounded-full bg-[#1e2a52] text-[#8892b0] text-[10px] font-mono">ANY</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
