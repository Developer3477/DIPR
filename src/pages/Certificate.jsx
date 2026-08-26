import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { getIPByTokenId } from "../lib/supabase";
import { getRecordOnChain, getExplorerLink, getContractAddress } from "../lib/blockchain";
import { CHAIN_CONFIG, IPFS_GATEWAY } from "../lib/constants";
import { QRCodeSVG } from "qrcode.react";
import Badge from "../components/Badge";

export default function Certificate() {
  const { tokenId } = useParams();
  const [chainRec, setChainRec] = useState(null);
  const [dbRec, setDbRec] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const chain = await getRecordOnChain(Number(tokenId));
        setChainRec(chain);
        const db = await getIPByTokenId(Number(tokenId), CHAIN_CONFIG.id);
        setDbRec(db);
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [tokenId]);

  if (loading) return <div className="max-w-4xl mx-auto px-6 py-20 text-center text-[#8892b0]">Loading certificate...</div>;
  if (error) return <div className="max-w-4xl mx-auto px-6 py-20 text-center"><div className="p-10 rounded-2xl bg-[#10152b] border border-[#ff4757]/20"><div className="text-[#ff4757] font-bold">Error loading certificate</div><div className="text-[#ff9a9e] text-sm mt-2">{error}</div><Link to="/lookup" className="mt-4 inline-block px-6 py-2 rounded-xl bg-[#1e2a52] text-white">Back to Registry</Link></div></div>;

  const verificationUrl = `${window.location.origin}/verify?tokenId=${tokenId}`;
  const certNumber = `DIPR-${CHAIN_CONFIG.id}-${tokenId}-${chainRec?.registeredAt}`;

  return (
    <div className="max-w-[1000px] mx-auto px-6 py-8">
      <div className="flex items-center justify-between mb-6">
        <Link to={`/verify?tokenId=${tokenId}`} className="px-4 py-2 rounded-xl bg-[#1e2a52] text-[#8892b0] text-sm hover:text-white">← Back to Verify</Link>
        <div className="flex gap-2">
          <Badge type="onchain">ON-CHAIN CERTIFICATE</Badge>
          <Badge type="verified">VERIFIABLE</Badge>
        </div>
      </div>

      <div className="rounded-[24px] bg-white text-black p-10 shadow-[0_0_80px_rgba(108,92,231,0.15)] border-4 border-[#6c5ce7] relative overflow-hidden">
        {/* Watermark */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[200px] font-black text-[#6c5ce7]/5 pointer-events-none select-none">DIPR</div>
        
        <div className="relative">
          <div className="text-center border-b-2 border-black pb-6">
            <div className="text-xs tracking-[0.4em] font-bold">DIGITAL INTELLECTUAL PROPERTY REGISTRY</div>
            <h1 className="text-4xl font-black mt-3 tracking-tight">CERTIFICATE OF REGISTRATION</h1>
            <div className="text-sm font-mono mt-2 tracking-widest">DIPR — DIGITAL IP REGISTRY & OWNERSHIP VERIFICATION</div>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-8">
            <div className="space-y-4 text-sm">
              <div className="flex justify-between border-b border-gray-200 pb-2">
                <span className="font-bold text-gray-500">Certificate Number</span>
                <span className="font-mono font-bold">{certNumber}</span>
              </div>
              <div className="flex justify-between border-b border-gray-200 pb-2">
                <span className="font-bold text-gray-500">Token ID</span>
                <span className="font-mono font-bold text-[#6c5ce7]">#{chainRec.tokenId}</span>
              </div>
              <div className="flex justify-between border-b border-gray-200 pb-2">
                <span className="font-bold text-gray-500">IP Title</span>
                <span className="font-bold">{dbRec?.title || "On-chain Record"}</span>
              </div>
              <div className="flex justify-between border-b border-gray-200 pb-2">
                <span className="font-bold text-gray-500">IP Type</span>
                <span>{dbRec?.ip_type || chainRec.jurisdiction}</span>
              </div>
              <div className="flex justify-between border-b border-gray-200 pb-2">
                <span className="font-bold text-gray-500">Creator</span>
                <span>{dbRec?.title ? dbRec.creator_address?.slice(0, 16) + "..." : "On-chain owner"}</span>
              </div>
              <div className="flex justify-between border-b border-gray-200 pb-2">
                <span className="font-bold text-gray-500">Registered Wallet</span>
                <span className="font-mono text-xs">{chainRec.owner.slice(0, 20)}...</span>
              </div>
              <div className="flex justify-between border-b border-gray-200 pb-2">
                <span className="font-bold text-gray-500">Content Hash</span>
                <span className="font-mono text-[10px]">{chainRec.contentHash.slice(0, 24)}...</span>
              </div>
              <div className="flex justify-between border-b border-gray-200 pb-2">
                <span className="font-bold text-gray-500">IPFS CID</span>
                <span className="font-mono text-[10px]">{dbRec?.metadata_cid?.slice(0, 24) || chainRec.metadataURI.slice(0, 24)}...</span>
              </div>
            </div>

            <div className="space-y-4 text-sm">
              <div className="flex justify-between border-b border-gray-200 pb-2">
                <span className="font-bold text-gray-500">Contract Address</span>
                <span className="font-mono text-[10px]">{getContractAddress()?.slice(0, 22)}...</span>
              </div>
              <div className="flex justify-between border-b border-gray-200 pb-2">
                <span className="font-bold text-gray-500">Blockchain Network</span>
                <span className="font-bold">{CHAIN_CONFIG.name} ({CHAIN_CONFIG.id})</span>
              </div>
              <div className="flex justify-between border-b border-gray-200 pb-2">
                <span className="font-bold text-gray-500">Registration Timestamp</span>
                <span className="font-mono text-xs">{new Date(chainRec.registeredAt * 1000).toLocaleString()}</span>
              </div>
              <div className="flex justify-between border-b border-gray-200 pb-2">
                <span className="font-bold text-gray-500">Transaction Hash</span>
                <span className="font-mono text-[10px]">{dbRec?.transaction_hash?.slice(0, 24) || "On-chain"}</span>
              </div>
              <div className="flex justify-between border-b border-gray-200 pb-2">
                <span className="font-bold text-gray-500">Soulbound / Transferable</span>
                <span className={`font-bold ${chainRec.soulbound ? "text-[#ffcc02]" : "text-[#00d2ff]"}`}>{chainRec.soulbound ? "SOULBOUND" : "TRANSFERABLE"}</span>
              </div>
              <div className="flex justify-between border-b border-gray-200 pb-2">
                <span className="font-bold text-gray-500">Revoked / Active</span>
                <span className={`font-bold ${chainRec.revoked ? "text-[#ff4757]" : "text-[#00ff88]"}`}>{chainRec.revoked ? "REVOKED" : "ACTIVE"}</span>
              </div>
              <div className="flex justify-between border-b border-gray-200 pb-2">
                <span className="font-bold text-gray-500">License</span>
                <span>{dbRec?.license || "All Rights Reserved"}</span>
              </div>
              <div className="flex justify-between border-b border-gray-200 pb-2">
                <span className="font-bold text-gray-500">Jurisdiction</span>
                <span>{chainRec.jurisdiction}</span>
              </div>
            </div>
          </div>

          <div className="mt-8 flex justify-between items-end">
            <div className="text-[10px] leading-relaxed max-w-[500px] text-gray-600">
              <strong>Disclaimer:</strong> DIPR provides a cryptographic registration and verification record. Legal ownership and enforceability may depend on applicable intellectual-property law.
              This certificate contains: Token ID, Contract Address, Chain ID, Transaction Hash, Content Hash, Owner Address, IPFS Metadata CID.
              Verify at: {verificationUrl} • Explorer: {CHAIN_CONFIG.explorerUrl}/address/{getContractAddress()}
              <br/><br/>
              <strong>On-chain immutable registry record</strong> • Content hash: {chainRec.contentHash} • Blockchain-backed ownership record • Proof of wallet control.
            </div>
            <div className="text-center">
              <div className="p-3 bg-white border-2 border-black rounded-xl inline-block">
                <QRCodeSVG value={verificationUrl} size={120} />
              </div>
              <div className="text-[10px] font-mono font-bold mt-2">SCAN TO VERIFY</div>
              <div className="text-[9px] font-mono text-gray-500 mt-1 break-all max-w-[140px]">{verificationUrl}</div>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t-2 border-black flex justify-between items-center">
            <div className="text-[10px] font-mono">
              <div>Generated: {new Date().toISOString()}</div>
              <div>Application: DIPR v1.0 • Schema: 1.0</div>
              <div>Contract: {getContractAddress()} • Chain: {CHAIN_CONFIG.id} • Token: #{chainRec.tokenId}</div>
            </div>
            <div className="text-right">
              <div className="w-32 h-0.5 bg-black mb-2" />
              <div className="text-xs font-bold">DIPR Registry Authority</div>
              <div className="text-[10px] text-gray-500">Polygon Amoy • ERC-721 • EIP-5192</div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 flex justify-center gap-3">
        <a href={getExplorerLink("address", getContractAddress())} target="_blank" rel="noreferrer" className="px-6 py-3 rounded-xl bg-[#10152b] border border-[#1e2a52] text-[#00d2ff] text-sm font-bold">View Contract on PolygonScan ↗</a>
        {dbRec?.transaction_hash && <a href={getExplorerLink("tx", dbRec.transaction_hash)} target="_blank" rel="noreferrer" className="px-6 py-3 rounded-xl bg-[#10152b] border border-[#1e2a52] text-[#a29bfe] text-sm font-bold">View Tx ↗</a>}
        <button onClick={() => window.print()} className="px-6 py-3 rounded-xl bg-[#6c5ce7] text-white text-sm font-bold">Print Certificate</button>
      </div>
    </div>
  );
}
