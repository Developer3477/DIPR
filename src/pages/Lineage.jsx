import React, { useEffect, useState } from "react";
import { addLineage, getLineage, getIPRegistry } from "../lib/supabase";
import { getRecordOnChain } from "../lib/blockchain";
import { LINEAGE_TYPES } from "../lib/constants";
import Badge from "../components/Badge";
import { Link } from "react-router-dom";

export default function Lineage() {
  const [tokenId, setTokenId] = useState("");
  const [lineage, setLineage] = useState({ parents: [], children: [] });
  const [registry, setRegistry] = useState([]);
  const [form, setForm] = useState({ child: "", parent: "", type: "derivative", notes: "" });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    getIPRegistry({ limit: 100 }).then(({ data }) => setRegistry(data || []));
  }, []);

  const loadLineage = async (id = tokenId) => {
    if (!id) return;
    setLoading(true);
    try {
      const data = await getLineage(Number(id));
      setLineage(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      // Best-effort existence check; a token that cannot be resolved does not
      // block recording the relationship.
      for (const id of [form.child, form.parent]) {
        try { await getRecordOnChain(Number(id)); }
        catch (err) { console.warn(`Token #${id} not resolved:`, err.message); }
      }

      await addLineage({
        childTokenId: Number(form.child),
        parentTokenId: Number(form.parent),
        relationshipType: form.type,
        notes: form.notes
      });
      alert("Lineage added");
      setForm({ child: "", parent: "", type: "derivative", notes: "" });
      if (tokenId) loadLineage();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto px-6 py-8">
      <div className="flex items-center gap-3 mb-8">
        <h1 className="text-3xl font-bold text-white">IP Lineage Graph</h1>
        <Badge type="onchain">PARENT → CHILD</Badge>
      </div>

      <div className="grid lg:grid-cols-[1fr_1.5fr] gap-8">
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-[#10152b] border border-[#1e2a52]">
            <h3 className="font-semibold text-white mb-4">Explore Lineage</h3>
            <div className="flex gap-2">
              <input value={tokenId} onChange={e => setTokenId(e.target.value)} placeholder="Token ID" type="number" className="flex-1 px-4 py-3 rounded-xl bg-[#070a14] border border-[#1e2a52] text-white outline-none" />
              <button onClick={() => loadLineage()} className="px-6 py-3 rounded-xl bg-[#6c5ce7] text-white font-bold">Load</button>
            </div>
            {loading && <div className="mt-3 text-xs text-[#8892b0]">Loading lineage...</div>}
          </div>

          <div className="p-6 rounded-2xl bg-[#10152b] border border-[#1e2a52]">
            <h3 className="font-semibold text-white mb-4">Add Lineage Relationship</h3>
            <form onSubmit={handleAdd} className="space-y-3">
              <input value={form.child} onChange={e => setForm({ ...form, child: e.target.value })} required placeholder="Child Token ID (current IP)" type="number" className="w-full px-4 py-3 rounded-xl bg-[#070a14] border border-[#1e2a52] text-white outline-none" />
              <input value={form.parent} onChange={e => setForm({ ...form, parent: e.target.value })} required placeholder="Parent Token ID (source IP)" type="number" className="w-full px-4 py-3 rounded-xl bg-[#070a14] border border-[#1e2a52] text-white outline-none" />
              <select value={form.type} onChange={e => setForm({ ...form, type: e.target.value })} className="w-full px-4 py-3 rounded-xl bg-[#070a14] border border-[#1e2a52] text-white outline-none">
                {LINEAGE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
              <input value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} placeholder="Notes (optional)" className="w-full px-4 py-3 rounded-xl bg-[#070a14] border border-[#1e2a52] text-white outline-none" />
              <button className="w-full py-3 rounded-xl bg-[#6c5ce7] text-white font-bold">Add Relationship</button>
            </form>
            <div className="mt-4 text-[11px] text-[#5a6580] leading-relaxed">
              Lineage shows Parent Token → Current IP → Derivative Tokens. Where possible, store cryptographic reference to parent token. Display blockchain token IDs and explorer links.
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-[#070a14] border border-[#1e2a52]">
            <h4 className="text-xs font-mono tracking-widest text-[#8892b0] mb-3">RECENT REGISTRY</h4>
            <div className="space-y-2 max-h-[300px] overflow-auto">
              {registry.slice(0, 20).map(r => (
                <Link key={r.token_id} to={`/verify?tokenId=${r.token_id}`} className="flex justify-between items-center p-2 rounded-xl bg-[#10152b] border border-[#1e2a52] hover:border-[#2a3a6a]">
                  <span className="text-white text-sm">#{r.token_id} {r.title?.slice(0, 20)}</span>
                  <span className="text-[#8892b0] text-xs">{r.ip_type}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="p-8 rounded-2xl bg-[#10152b] border border-[#1e2a52] min-h-[500px]">
            {!tokenId ? (
              <div className="text-center py-20">
                <div className="text-4xl mb-4">🌳</div>
                <div className="text-white font-semibold">Enter Token ID to view lineage</div>
                <div className="text-[#8892b0] text-sm mt-2">Parent → Current → Children graph</div>
              </div>
            ) : (
              <>
                <div className="text-center mb-8">
                  <div className="text-xs font-mono tracking-widest text-[#8892b0]">CURRENT IP</div>
                  <div className="mt-2 inline-flex items-center gap-3 px-6 py-4 rounded-2xl bg-gradient-to-r from-[#6c5ce7] to-[#00d2ff] text-white font-bold text-xl shadow-[0_0_30px_rgba(108,92,231,0.3)]">
                    Token #{tokenId}
                  </div>
                </div>

                {/* Parents */}
                <div className="mb-8">
                  <h4 className="text-xs font-mono tracking-widest text-[#8892b0] mb-3">⬆ PARENTS ({lineage.parents.length})</h4>
                  {lineage.parents.length === 0 ? (
                    <div className="p-4 rounded-xl bg-[#070a14] border border-[#1e2a52] text-center text-[#5a6580] text-sm">No parents - Genesis IP</div>
                  ) : (
                    <div className="space-y-2">
                      {lineage.parents.map((p, i) => (
                        <div key={i} className="flex items-center gap-3 p-3 rounded-xl bg-[#070a14] border border-[#1e2a52]">
                          <div className="w-10 h-10 rounded-xl bg-[#1e2a52] flex items-center justify-center text-white font-bold">#{p.parent_token_id}</div>
                          <div className="flex-1">
                            <div className="text-white text-sm font-medium">Parent Token #{p.parent_token_id}</div>
                            <div className="text-xs text-[#8892b0]">{p.relationship_type} • {p.notes}</div>
                          </div>
                          <Badge type="info">{p.relationship_type}</Badge>
                          <Link to={`/verify?tokenId=${p.parent_token_id}`} className="px-3 py-1 rounded-lg bg-[#1e2a52] text-[#a29bfe] text-xs">View →</Link>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex justify-center my-4">
                  <div className="w-0.5 h-8 bg-gradient-to-b from-[#6c5ce7] to-[#00d2ff]" />
                </div>

                {/* Children */}
                <div>
                  <h4 className="text-xs font-mono tracking-widest text-[#8892b0] mb-3">⬇ DERIVATIVES / CHILDREN ({lineage.children.length})</h4>
                  {lineage.children.length === 0 ? (
                    <div className="p-4 rounded-xl bg-[#070a14] border border-[#1e2a52] text-center text-[#5a6580] text-sm">No derivatives yet</div>
                  ) : (
                    <div className="space-y-2">
                      {lineage.children.map((c, i) => (
                        <div key={i} className="flex items-center gap-3 p-3 rounded-xl bg-[#070a14] border border-[#1e2a52]">
                          <div className="w-10 h-10 rounded-xl bg-[#1e2a52] flex items-center justify-center text-white font-bold">#{c.child_token_id}</div>
                          <div className="flex-1">
                            <div className="text-white text-sm font-medium">Derivative Token #{c.child_token_id}</div>
                            <div className="text-xs text-[#8892b0]">{c.relationship_type} • {c.notes}</div>
                          </div>
                          <Badge type="onchain">{c.relationship_type}</Badge>
                          <Link to={`/verify?tokenId=${c.child_token_id}`} className="px-3 py-1 rounded-lg bg-[#1e2a52] text-[#a29bfe] text-xs">View →</Link>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
