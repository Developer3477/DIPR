import React, { useEffect, useState } from "react";
import { getAuditLogs } from "../lib/supabase";
import Badge from "../components/Badge";
import { getExplorerLink } from "../lib/blockchain";

export default function Audit() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tokenFilter, setTokenFilter] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const data = await getAuditLogs(tokenFilter ? Number(tokenFilter) : null, 200);
      setLogs(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  return (
    <div className="max-w-[1200px] mx-auto px-6 py-8">
      <div className="flex items-center gap-3 mb-8">
        <h1 className="text-3xl font-bold text-white">Audit Trail</h1>
        <Badge type="info">APPEND-ONLY</Badge>
        <Badge type="onchain">HASH-CHAIN</Badge>
      </div>

      <div className="grid lg:grid-cols-[1fr_2fr] gap-8">
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-[#10152b] border border-[#1e2a52]">
            <h3 className="font-semibold text-white mb-4">Filter</h3>
            <div className="flex gap-2">
              <input value={tokenFilter} onChange={e => setTokenFilter(e.target.value)} placeholder="Token ID (optional)" type="number" className="flex-1 px-4 py-3 rounded-xl bg-[#070a14] border border-[#1e2a52] text-white outline-none" />
              <button onClick={load} className="px-6 py-3 rounded-xl bg-[#6c5ce7] text-white font-bold">Filter</button>
            </div>
            <button onClick={() => { setTokenFilter(""); load(); }} className="mt-2 text-xs text-[#8892b0] hover:text-white">Clear filter</button>
          </div>

          <div className="p-6 rounded-2xl bg-[#070a14] border border-[#1e2a52]">
            <h4 className="text-xs font-mono tracking-widest text-[#8892b0] mb-3">AUDIT vs BLOCKCHAIN</h4>
            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-[#10152b] border border-[#1e2a52]">
                <div className="font-bold text-[#a29bfe]">Application Audit Hash Chain</div>
                <div className="text-[#8892b0] mt-1">Secondary audit mechanism, hash-linked logs for UI. NOT described as blockchain.</div>
              </div>
              <div className="p-3 rounded-xl bg-[#10152b] border border-[#6c5ce7]/30">
                <div className="font-bold text-[#6c5ce7]">On-chain Immutable Registry</div>
                <div className="text-[#8892b0] mt-1">Actual blockchain registration is authoritative for ownership, content hash, timestamp, revocation.</div>
              </div>
            </div>
            <div className="mt-4 text-[11px] text-[#5a6580] leading-relaxed">
              Audit logs kept for: registration, verification, dispute filed/reviewed/resolved/dismissed, license creation, contributor changes, ownership transfer detected, revocation.
              Include action, actor wallet, timestamp, token, transaction hash when applicable. Append-only.
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <h3 className="font-semibold text-white">Logs ({logs.length})</h3>
            <button onClick={load} className="px-3 py-1 rounded-lg bg-[#1e2a52] text-[#8892b0] text-xs">Refresh</button>
          </div>

          {loading ? (
            <div className="text-center py-10 text-[#8892b0]">Loading audit trail...</div>
          ) : logs.length === 0 ? (
            <div className="p-10 rounded-2xl bg-[#10152b] border border-[#1e2a52] text-center">
              <div className="text-white font-semibold">No audit logs</div>
              <div className="text-xs text-[#8892b0] mt-1">Actions will appear here as you register, verify, dispute, etc.</div>
            </div>
          ) : (
            <div className="space-y-2 max-h-[800px] overflow-auto pr-1">
              {logs.map((log, idx) => (
                <div key={log.id || idx} className="p-4 rounded-xl bg-[#10152b] border border-[#1e2a52] hover:border-[#2a3a6a] transition">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge type={
                          log.action === "registration" ? "verified" :
                          log.action.includes("dispute") ? "warning" :
                          log.action.includes("revocation") ? "danger" :
                          "info"
                        }>{log.action.toUpperCase()}</Badge>
                        {log.token_id && <span className="text-white font-bold text-sm">Token #{log.token_id}</span>}
                      </div>
                      <div className="text-xs font-mono text-[#8892b0] mt-2 space-y-1">
                        <div>Actor: {log.actor_wallet?.slice(0, 24)}...</div>
                        <div>Time: {new Date(log.created_at).toLocaleString()}</div>
                        {log.transaction_hash && (
                          <div>
                            Tx: <a href={getExplorerLink("tx", log.transaction_hash)} target="_blank" rel="noreferrer" className="text-[#00d2ff] hover:underline">{log.transaction_hash.slice(0, 24)}...</a>
                          </div>
                        )}
                        {log.hash && <div className="text-[10px] text-[#5a6580]">Hash: {log.hash.slice(0, 32)}... | Prev: {log.prev_hash?.slice(0, 16)}...</div>}
                        {log.details && <div className="mt-2 p-2 rounded-lg bg-[#070a14] border border-[#1e2a52] text-[11px] text-[#8892b0] max-w-[400px] overflow-auto">{JSON.stringify(log.details).slice(0, 200)}</div>}
                      </div>
                    </div>
                    <div className="text-[10px] font-mono text-[#5a6580]">{new Date(log.created_at).toLocaleDateString()}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
