import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { getIPRegistry, getIPByTokenId } from "../lib/supabase";
import { getRecordOnChain, getExplorerLink, getContractAddress } from "../lib/blockchain";
import { ipfsToGateway } from "../lib/ipfs";
import Badge from "../components/Badge";
import { CHAIN_CONFIG, IP_TYPES, JURISDICTIONS } from "../lib/constants";

export default function Lookup() {
  const [searchParams] = useSearchParams();
  const initialTokenId = searchParams.get("tokenId");

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(initialTokenId || "");
  const [filterType, setFilterType] = useState("");
  const [filterJurisdiction, setFilterJurisdiction] = useState("");
  const [filterSoulbound, setFilterSoulbound] = useState("");
  const [chainMismatch, setChainMismatch] = useState({});

  const loadRecords = async () => {
    setLoading(true);
    try {
      const { data } = await getIPRegistry({
        search: search || undefined,
        ipType: filterType || undefined,
        jurisdiction: filterJurisdiction || undefined,
        soulbound: filterSoulbound === "" ? undefined : filterSoulbound === "true",
        limit: 100
      });
      setRecords(data || []);

      // Check on-chain ownership for each (authoritative)
      const mismatches = {};
      for (const rec of data?.slice(0, 20) || []) {
        try {
          const chainRec = await getRecordOnChain(rec.token_id);
          if (chainRec.owner.toLowerCase() !== rec.owner_address?.toLowerCase()) {
            mismatches[rec.token_id] = { db: rec.owner_address, chain: chainRec.owner };
          }
          // Also check revoked
          if (chainRec.revoked !== rec.revoked) {
            mismatches[rec.token_id] = { ...mismatches[rec.token_id], revokedMismatch: true, chainRevoked: chainRec.revoked };
          }
        } catch (e) {
          // token may not exist on-chain if contract not deployed
          console.warn(`Chain check failed for ${rec.token_id}:`, e.message);
        }
      }
      setChainMismatch(mismatches);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRecords();
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    loadRecords();
  };

  return (
    <div className="max-w-[1600px] mx-auto px-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-3">
          <h1 className="text-3xl font-bold text-white">Registry Lookup</h1>
          <Badge type="onchain">ON-CHAIN AUTHORITATIVE</Badge>
        </div>
        <div className="text-xs font-mono text-[#8892b0]">Contract: {getContractAddress() || "Not configured"} • Chain: {CHAIN_CONFIG.id}</div>
      </div>

      <div className="p-6 rounded-2xl bg-[#10152b] border border-[#1e2a52] mb-8">
        <form onSubmit={handleSearch} className="grid lg:grid-cols-[1.5fr_1fr_1fr_1fr_auto] gap-3">
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search title, hash, owner, token ID..." className="px-4 py-3 rounded-xl bg-[#070a14] border border-[#1e2a52] text-white outline-none focus:border-[#6c5ce7]" />
          <select value={filterType} onChange={e => setFilterType(e.target.value)} className="px-4 py-3 rounded-xl bg-[#070a14] border border-[#1e2a52] text-white outline-none">
            <option value="">All IP Types</option>
            {IP_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          <select value={filterJurisdiction} onChange={e => setFilterJurisdiction(e.target.value)} className="px-4 py-3 rounded-xl bg-[#070a14] border border-[#1e2a52] text-white outline-none">
            <option value="">All Jurisdictions</option>
            {JURISDICTIONS.map(j => <option key={j} value={j}>{j}</option>)}
          </select>
          <select value={filterSoulbound} onChange={e => setFilterSoulbound(e.target.value)} className="px-4 py-3 rounded-xl bg-[#070a14] border border-[#1e2a52] text-white outline-none">
            <option value="">All Tokens</option>
            <option value="true">Soulbound Only</option>
            <option value="false">Transferable Only</option>
          </select>
          <button type="submit" className="px-6 py-3 rounded-xl bg-[#6c5ce7] text-white font-bold">Search</button>
        </form>
      </div>

      {loading ? (
        <div className="text-center py-20 text-[#8892b0]">Loading registry...</div>
      ) : records.length === 0 ? (
        <div className="text-center py-20">
          <div className="text-4xl mb-4">📭</div>
          <div className="text-white font-semibold">No records found</div>
          <div className="text-[#8892b0] text-sm mt-1">Try adjusting search or register your first IP</div>
          <Link to="/register" className="mt-4 inline-block px-6 py-2 rounded-xl bg-[#6c5ce7] text-white text-sm font-bold">Register IP</Link>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
          {records.map((rec) => {
            const mismatch = chainMismatch[rec.token_id];
            return (
              <div key={`${rec.token_id}-${rec.chain_id}`} className="group p-5 rounded-2xl bg-[#10152b] border border-[#1e2a52] hover:border-[#2a3a6a] hover:bg-[#151d36] transition-all">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xl font-bold text-white">#{rec.token_id}</span>
                      {rec.soulbound ? <Badge type="soulbound">SOULBOUND</Badge> : <Badge type="transferable">TRANSFERABLE</Badge>}
                      {rec.revoked ? <Badge type="revoked">REVOKED</Badge> : <Badge type="active">ACTIVE</Badge>}
                    </div>
                    <div className="text-white font-semibold mt-2 line-clamp-1">{rec.title}</div>
                    <div className="text-xs text-[#8892b0] mt-1 line-clamp-2">{rec.description}</div>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#6c5ce7] to-[#00d2ff] flex items-center justify-center text-white font-bold shrink-0">
                    {rec.title?.[0] || "I"}
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 text-[11px] font-mono">
                  <div className="p-2 rounded-lg bg-[#070a14] border border-[#1e2a52]">
                    <div className="text-[#5a6580]">CONTENT HASH</div>
                    <div className="text-[#00ff88] truncate">{rec.content_hash?.slice(0, 18)}...</div>
                  </div>
                  <div className="p-2 rounded-lg bg-[#070a14] border border-[#1e2a52]">
                    <div className="text-[#5a6580]">OWNER</div>
                    <div className="text-[#a29bfe] truncate">{rec.owner_address?.slice(0, 12)}...</div>
                  </div>
                </div>

                {mismatch && (
                  <div className="mt-3 p-2 rounded-xl bg-[#ffcc02]/10 border border-[#ffcc02]/20">
                    <div className="text-[10px] font-bold text-[#ffcc02]">⚠️ CHAIN MISMATCH - BLOCKCHAIN AUTHORITATIVE</div>
                    {mismatch.chain && <div className="text-[10px] font-mono text-[#ffcc02]">Chain owner: {mismatch.chain.slice(0, 16)}... | DB: {mismatch.db?.slice(0, 16)}...</div>}
                    {mismatch.revokedMismatch && <div className="text-[10px] text-[#ff4757]">Revoked on-chain: {String(mismatch.chainRevoked)}</div>}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap gap-1.5">
                  <Badge type="info">{rec.ip_type}</Badge>
                  <Badge type="info">{rec.jurisdiction?.split(" ")[0]}</Badge>
                  <Badge type="info">{rec.license}</Badge>
                  {rec.file_cid && <Badge type="ipfs">IPFS</Badge>}
                </div>

                <div className="mt-4 flex gap-2">
                  <Link to={`/verify?tokenId=${rec.token_id}`} className="flex-1 text-center px-3 py-2 rounded-xl bg-[#6c5ce7]/15 border border-[#6c5ce7]/30 text-[#a29bfe] text-xs font-bold hover:bg-[#6c5ce7]/25 transition">Verify →</Link>
                  <Link to={`/certificate/${rec.token_id}`} className="flex-1 text-center px-3 py-2 rounded-xl bg-[#1e2a52] text-[#8892b0] text-xs font-medium hover:text-white transition">Certificate</Link>
                  {rec.transaction_hash && (
                    <a href={getExplorerLink("tx", rec.transaction_hash)} target="_blank" rel="noreferrer" className="px-3 py-2 rounded-xl bg-[#070a14] border border-[#1e2a52] text-[#00d2ff] text-xs">Scan ↗</a>
                  )}
                </div>

                <div className="mt-3 flex items-center justify-between text-[10px] font-mono text-[#5a6580]">
                  <span>{new Date(rec.created_at).toLocaleDateString()}</span>
                  <span className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#00ff88] animate-pulse" />
                    ON-CHAIN
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
