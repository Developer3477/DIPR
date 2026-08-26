import React, { useEffect, useState } from "react";
import { useWallet } from "../contexts/WalletContext";
import { getIPRegistry, getRegistryStats } from "../lib/supabase";
import { getRecordOnChain, getExplorerLink, getContractAddress } from "../lib/blockchain";
import { Link } from "react-router-dom";
import Badge from "../components/Badge";
import { CHAIN_CONFIG } from "../lib/constants";

export default function Dashboard() {
  const { address, isConnected, connect } = useWallet();
  const [myRecords, setMyRecords] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [onChainOwners, setOnChainOwners] = useState({});

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const s = await getRegistryStats();
        setStats(s);
        
        if (address) {
          const { data } = await getIPRegistry({ limit: 100 });
          const mine = data.filter(r => r.owner_address?.toLowerCase() === address.toLowerCase() || r.creator_address?.toLowerCase() === address.toLowerCase());
          setMyRecords(mine);

          // Verify on-chain ownership
          const owners = {};
          for (const rec of mine.slice(0, 10)) {
            try {
              const chainRec = await getRecordOnChain(rec.token_id);
              owners[rec.token_id] = chainRec.owner;
            } catch {}
          }
          setOnChainOwners(owners);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [address]);

  if (!isConnected) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-20 text-center">
        <div className="p-10 rounded-[24px] bg-[#10152b] border border-[#1e2a52]">
          <h2 className="text-2xl font-bold text-white">Connect Wallet for Dashboard</h2>
          <button onClick={connect} className="mt-6 px-8 py-3 rounded-xl bg-[#6c5ce7] text-white font-bold">Connect MetaMask</button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1600px] mx-auto px-6 py-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-white">Dashboard</h1>
          <p className="text-sm text-[#8892b0] font-mono mt-1">{address}</p>
        </div>
        <div className="flex gap-2">
          <Badge type="onchain">POLYGON AMOY</Badge>
          <Badge type="verified">{CHAIN_CONFIG.id}</Badge>
        </div>
      </div>

      <div className="grid md:grid-cols-4 gap-4 mb-8">
        <div className="p-5 rounded-2xl bg-[#10152b] border border-[#1e2a52]">
          <div className="text-xs text-[#8892b0] tracking-widest">YOUR IPs</div>
          <div className="text-3xl font-bold text-white mt-2">{myRecords.length}</div>
          <div className="text-xs text-[#5a6580] mt-1">Owned / Created</div>
        </div>
        <div className="p-5 rounded-2xl bg-[#10152b] border border-[#1e2a52]">
          <div className="text-xs text-[#8892b0] tracking-widest">TOTAL REGISTRY</div>
          <div className="text-3xl font-bold text-[#a29bfe] mt-2">{stats?.total ?? "—"}</div>
          <div className="text-xs text-[#5a6580] mt-1">All users</div>
        </div>
        <div className="p-5 rounded-2xl bg-[#10152b] border border-[#00ff88]/20">
          <div className="text-xs text-[#00ff88] tracking-widest">SOULBOUND</div>
          <div className="text-3xl font-bold text-[#00ff88] mt-2">{myRecords.filter(r => r.soulbound).length}</div>
          <div className="text-xs text-[#5a6580] mt-1">Non-transferable</div>
        </div>
        <div className="p-5 rounded-2xl bg-[#10152b] border border-[#1e2a52]">
          <div className="text-xs text-[#8892b0] tracking-widest">CONTRACT</div>
          <div className="text-xs font-mono text-white mt-2 break-all">{getContractAddress()?.slice(0, 20)}...</div>
          <a href={getExplorerLink("address", getContractAddress())} target="_blank" rel="noreferrer" className="text-xs text-[#00d2ff] mt-1 inline-block">View ↗</a>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-10 text-[#8892b0]">Loading...</div>
      ) : myRecords.length === 0 ? (
        <div className="p-10 rounded-2xl bg-[#10152b] border border-[#1e2a52] text-center">
          <div className="text-4xl mb-4">📦</div>
          <div className="text-white font-semibold">No IPs yet</div>
          <div className="text-[#8892b0] text-sm mt-1">Register your first intellectual property on-chain</div>
          <Link to="/register" className="mt-4 inline-block px-6 py-2 rounded-xl bg-[#6c5ce7] text-white font-bold">Register IP</Link>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
          {myRecords.map(rec => {
            const chainOwner = onChainOwners[rec.token_id];
            const ownerMatches = chainOwner ? chainOwner.toLowerCase() === address.toLowerCase() : null;
            return (
              <div key={rec.token_id} className="p-5 rounded-2xl bg-[#10152b] border border-[#1e2a52] hover:border-[#2a3a6a] transition">
                <div className="flex justify-between items-start">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xl font-bold text-white">#{rec.token_id}</span>
                      {rec.soulbound ? <Badge type="soulbound">SOULBOUND</Badge> : <Badge type="transferable">TRANSFERABLE</Badge>}
                      {rec.revoked && <Badge type="revoked">REVOKED</Badge>}
                    </div>
                    <div className="text-white font-semibold mt-2">{rec.title}</div>
                    <div className="text-xs text-[#8892b0] mt-1">{rec.ip_type} • {rec.jurisdiction}</div>
                  </div>
                  <div className={`w-2 h-2 rounded-full ${ownerMatches === false ? "bg-[#ff4757]" : "bg-[#00ff88]"} animate-pulse`} title={ownerMatches === false ? "Owner mismatch - chain authoritative" : "Verified"} />
                </div>

                <div className="mt-4 p-3 rounded-xl bg-[#070a14] border border-[#1e2a52] text-[11px] font-mono">
                  <div className="text-[#5a6580]">ON-CHAIN OWNER CHECK</div>
                  <div className="text-white mt-1 break-all">{chainOwner || "Checking..."}</div>
                  {chainOwner && (
                    <div className={`mt-2 px-2 py-1 rounded-lg text-[10px] font-bold border ${ownerMatches ? "bg-[#00ff88]/10 border-[#00ff88]/20 text-[#00ff88]" : "bg-[#ff4757]/10 border-[#ff4757]/20 text-[#ff4757]"}`}>
                      {ownerMatches ? "✓ You own this on-chain" : "⚠️ Ownership changed on-chain - chain is authoritative"}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex gap-2">
                  <Link to={`/verify?tokenId=${rec.token_id}`} className="flex-1 text-center px-3 py-2 rounded-xl bg-[#6c5ce7]/15 border border-[#6c5ce7]/30 text-[#a29bfe] text-xs font-bold">Verify</Link>
                  <Link to={`/certificate/${rec.token_id}`} className="flex-1 text-center px-3 py-2 rounded-xl bg-[#1e2a52] text-white text-xs">Certificate</Link>
                  {rec.transaction_hash && <a href={getExplorerLink("tx", rec.transaction_hash)} target="_blank" rel="noreferrer" className="px-3 py-2 rounded-xl bg-[#070a14] border border-[#1e2a52] text-[#00d2ff] text-xs">Scan ↗</a>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-12 p-6 rounded-2xl bg-[#070a14] border border-[#1e2a52]">
        <h3 className="text-sm font-bold text-white mb-3">Ownership Authority</h3>
        <p className="text-xs text-[#8892b0] leading-relaxed">
          Blockchain is authoritative for current token ownership via <code className="px-1.5 py-0.5 rounded bg-[#1e2a52] text-[#a29bfe]">ownerOf(tokenId)</code>. 
          Supabase is only an application index/cache for search and richer metadata. Where blockchain and Supabase disagree, blockchain value is shown as authoritative and inconsistency is surfaced.
          For transferable tokens, we detect ERC-721 Transfer events. For soulbound tokens, transfers revert in contract _update override.
        </p>
      </div>
    </div>
  );
}
