import React, { useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { getRecordOnChain, getExplorerLink, getContractAddress, fetchMetadataFromIPFS } from "../lib/blockchain";
import { sha256File, compareHashes } from "../lib/crypto";
import { useWallet } from "../contexts/WalletContext";
import Badge from "../components/Badge";
import FileDrop from "../components/FileDrop";
import { CHAIN_CONFIG } from "../lib/constants";

export default function Verify() {
  const [searchParams] = useSearchParams();
  const initialTokenId = searchParams.get("tokenId") || "";

  const [tokenId, setTokenId] = useState(initialTokenId);
  const [chainRecord, setChainRecord] = useState(null);
  const [metadata, setMetadata] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [file, setFile] = useState(null);
  const [fileHash, setFileHash] = useState(null);
  const [hashMatch, setHashMatch] = useState(null);

  const { address, isConnected } = useWallet();

  const handleVerifyOwnership = async (e) => {
    e.preventDefault();
    if (!tokenId) return;
    setLoading(true);
    setError(null);
    setChainRecord(null);
    setMetadata(null);
    setHashMatch(null);

    try {
      const rec = await getRecordOnChain(Number(tokenId));
      setChainRecord(rec);
      
      // Fetch metadata
      try {
        const meta = await fetchMetadataFromIPFS(rec.metadataURI);
        setMetadata(meta);
      } catch {}

      // If file already selected, check hash match
      if (fileHash && rec.contentHash) {
        setHashMatch(compareHashes(fileHash.hex, rec.contentHash));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleFileSelect = async (f) => {
    setFile(f);
    try {
      const h = await sha256File(f);
      setFileHash(h);
      if (chainRecord) {
        setHashMatch(compareHashes(h.hex, chainRecord.contentHash));
      }
    } catch (e) {
      console.error(e);
    }
  };

  const isOwner = chainRecord && address && chainRecord.owner.toLowerCase() === address.toLowerCase();

  return (
    <div className="max-w-[1200px] mx-auto px-6 py-8">
      <div className="flex items-center gap-3 mb-8">
        <h1 className="text-3xl font-bold text-white">Verify Ownership & Authenticity</h1>
        <Badge type="onchain">BLOCKCHAIN</Badge>
        <Badge type="verified">REAL VERIFICATION</Badge>
      </div>

      <div className="grid lg:grid-cols-2 gap-8">
        {/* Left: Token verification */}
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-[#10152b] border border-[#1e2a52]">
            <h3 className="font-semibold text-white mb-4">A. Blockchain Ownership Verification</h3>
            <form onSubmit={handleVerifyOwnership} className="flex gap-3">
              <input
                value={tokenId}
                onChange={e => setTokenId(e.target.value)}
                placeholder="Enter Token ID (e.g. 1)"
                type="number"
                min="1"
                className="flex-1 px-4 py-3 rounded-xl bg-[#070a14] border border-[#1e2a52] text-white outline-none focus:border-[#6c5ce7]"
              />
              <button type="submit" disabled={loading} className="px-6 py-3 rounded-xl bg-[#6c5ce7] text-white font-bold disabled:opacity-50">
                {loading ? "..." : "Verify"}
              </button>
            </form>

            {error && (
              <div className="mt-4 p-4 rounded-xl bg-[#ff4757]/10 border border-[#ff4757]/20 text-sm text-[#ff9a9e]">
                {error}
              </div>
            )}

            {chainRecord && (
              <div className="mt-6 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-[#070a14] border border-[#1e2a52]">
                    <div className="text-[10px] text-[#8892b0] tracking-widest">TOKEN ID</div>
                    <div className="text-lg font-bold text-white">#{chainRecord.tokenId}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#070a14] border border-[#1e2a52]">
                    <div className="text-[10px] text-[#8892b0] tracking-widest">CONTRACT</div>
                    <div className="text-xs font-mono text-[#a29bfe] truncate">{getContractAddress()}</div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#070a14] border border-[#1e2a52] space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-[#8892b0]">BLOCKCHAIN OWNER</span>
                    <Badge type={isOwner ? "verified" : "info"}>{isOwner ? "YOU OWN THIS" : "NOT YOURS"}</Badge>
                  </div>
                  <div className="font-mono text-sm text-white break-all">{chainRecord.owner}</div>
                  
                  <div className="pt-2 border-t border-[#1e2a52]">
                    <div className="text-xs text-[#8892b0]">CONNECTED WALLET</div>
                    <div className="font-mono text-sm text-white break-all mt-1">{address || "Not connected"}</div>
                    {isConnected && (
                      <div className={`mt-2 px-3 py-2 rounded-xl text-xs font-bold border ${isOwner ? "bg-[#00ff88]/10 border-[#00ff88]/30 text-[#00ff88]" : "bg-[#ff4757]/10 border-[#ff4757]/30 text-[#ff4757]"}`}>
                        {isOwner ? "✓ MATCH - You are the on-chain owner" : "✕ MISMATCH - Connected wallet is NOT the owner"}
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-[#070a14] border border-[#1e2a52]">
                    <div className="text-[#5a6580]">CONTENT HASH</div>
                    <div className="font-mono text-[#00ff88] break-all mt-1">{chainRecord.contentHash}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#070a14] border border-[#1e2a52]">
                    <div className="text-[#5a6580]">JURISDICTION</div>
                    <div className="text-white mt-1">{chainRecord.jurisdiction}</div>
                    <div className="mt-2 flex gap-1">
                      {chainRecord.soulbound ? <Badge type="soulbound">SOULBOUND</Badge> : <Badge type="transferable">TRANSFERABLE</Badge>}
                      {chainRecord.revoked ? <Badge type="revoked">REVOKED</Badge> : <Badge type="active">ACTIVE</Badge>}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#070a14] border border-[#1e2a52] col-span-2">
                    <div className="text-[#5a6580]">METADATA URI</div>
                    <div className="font-mono text-[#00d2ff] break-all mt-1">{chainRecord.metadataURI}</div>
                    <div className="text-[#5a6580] mt-2">REGISTERED AT</div>
                    <div className="text-white">{new Date(chainRecord.registeredAt * 1000).toLocaleString()}</div>
                  </div>
                </div>

                <div className="flex gap-2">
                  <a href={getExplorerLink("address", getContractAddress())} target="_blank" rel="noreferrer" className="px-4 py-2 rounded-xl bg-[#1e2a52] text-[#00d2ff] text-xs font-medium">View Contract on PolygonScan ↗</a>
                  <Link to={`/certificate/${chainRecord.tokenId}`} className="px-4 py-2 rounded-xl bg-[#6c5ce7] text-white text-xs font-bold">Certificate →</Link>
                </div>

                {metadata && (
                  <div className="p-4 rounded-xl bg-[#10152b] border border-[#1e2a52]">
                    <div className="text-xs font-bold text-[#a29bfe] mb-2">IPFS METADATA</div>
                    <pre className="text-[11px] font-mono text-[#8892b0] overflow-auto max-h-[200px] bg-[#070a14] p-3 rounded-xl">{JSON.stringify(metadata, null, 2)}</pre>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="p-6 rounded-2xl bg-[#070a14] border border-[#1e2a52]">
            <h4 className="text-xs font-mono tracking-widest text-[#8892b0] mb-3">VERIFICATION RESULT LEGEND</h4>
            <div className="space-y-2 text-xs">
              <div className="flex gap-2"><Badge type="verified">VERIFIED</Badge><span className="text-[#8892b0]">OwnerOf matches and hash matches</span></div>
              <div className="flex gap-2"><Badge type="revoked">REVOKED</Badge><span className="text-[#8892b0]">Token revoked by admin, still visible but marked</span></div>
              <div className="flex gap-2"><Badge type="soulbound">SOULBOUND</Badge><span className="text-[#8892b0]">Non-transferable, enforced in _update override</span></div>
            </div>
          </div>
        </div>

        {/* Right: File authenticity */}
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-[#10152b] border border-[#1e2a52]">
            <h3 className="font-semibold text-white mb-4">B. File Authenticity Check</h3>
            <p className="text-xs text-[#8892b0] mb-4">Upload a file to compare its SHA-256 against the on-chain content hash. Proves bytes correspond to registered IP.</p>
            
            <FileDrop onFileSelected={handleFileSelect} file={file} hashInfo={fileHash} />

            {fileHash && (
              <div className="mt-4 p-4 rounded-xl bg-[#070a14] border border-[#1e2a52]">
                <div className="text-[10px] text-[#8892b0] tracking-widest">CALCULATED SHA-256</div>
                <div className="font-mono text-xs text-[#00ff88] break-all mt-1">{fileHash.hex}</div>
                <div className="text-[10px] text-[#5a6580] mt-1">{file.name} • {file.size} bytes</div>
              </div>
            )}

            {chainRecord && fileHash && (
              <div className="mt-4">
                {hashMatch ? (
                  <div className="p-4 rounded-xl bg-[#00ff88]/10 border border-[#00ff88]/30 text-center">
                    <div className="text-2xl">✅</div>
                    <div className="text-[#00ff88] font-bold mt-2">MATCH - File Authentic</div>
                    <div className="text-xs text-[#88ffcc] mt-1">Uploaded file SHA-256 matches on-chain content hash for token #{chainRecord.tokenId}</div>
                    <div className="mt-2 font-mono text-[10px] text-[#00ff88] break-all">{chainRecord.contentHash}</div>
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-[#ff4757]/10 border border-[#ff4757]/30 text-center">
                    <div className="text-2xl">❌</div>
                    <div className="text-[#ff4757] font-bold mt-2">DOES NOT MATCH</div>
                    <div className="text-xs text-[#ff9a9e] mt-1">File hash does NOT correspond to registered content hash. File may be modified or different.</div>
                    <div className="mt-3 grid grid-cols-1 gap-2 text-left">
                      <div className="p-2 rounded-lg bg-[#070a14] border border-[#1e2a52]">
                        <div className="text-[10px] text-[#8892b0]">EXPECTED (on-chain)</div>
                        <div className="font-mono text-[10px] text-[#00ff88] break-all">{chainRecord.contentHash}</div>
                      </div>
                      <div className="p-2 rounded-lg bg-[#070a14] border border-[#ff4757]/20">
                        <div className="text-[10px] text-[#8892b0]">GOT (uploaded file)</div>
                        <div className="font-mono text-[10px] text-[#ff4757] break-all">{fileHash.hex}</div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {!chainRecord && fileHash && (
              <div className="mt-4 p-3 rounded-xl bg-[#ffcc02]/10 border border-[#ffcc02]/20 text-xs text-[#ffcc02]">
                Enter a Token ID on the left first to compare against on-chain hash.
              </div>
            )}
          </div>

          <div className="p-6 rounded-2xl bg-[#10152b] border border-[#1e2a52]">
            <h3 className="font-semibold text-white mb-3">How Verification Works</h3>
            <div className="space-y-3 text-xs text-[#8892b0] leading-relaxed">
              <div><strong className="text-white">Blockchain Ownership:</strong> We call ownerOf(tokenId) directly on Polygon Amoy via JsonRpcProvider. No Supabase override. If chain and DB disagree, chain is authoritative.</div>
              <div><strong className="text-white">File Authenticity:</strong> SHA-256 calculated in browser using SubtleCrypto. Never sent to server until IPFS upload. Compared with bytes32 stored on-chain.</div>
              <div><strong className="text-white">Soulbound:</strong> Contract overrides _update to revert transfers when soulbound=true. Locked event emitted (EIP-5192).</div>
              <div><strong className="text-white">Revocation:</strong> Admin can set revoked=true. Token remains queryable, marked REVOKED, cannot be transferred.</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
