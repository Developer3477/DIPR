import React, { useEffect, useState } from "react";
import { getIPRegistry, getContributors, getRoyaltySplits, addContributors, setRoyaltySplits } from "../lib/supabase";
import { useWallet } from "../contexts/WalletContext";
import Badge from "../components/Badge";
import { Link } from "react-router-dom";

export default function Contributors() {
  const { address, isConnected } = useWallet();
  const [registry, setRegistry] = useState([]);
  const [selectedToken, setSelectedToken] = useState("");
  const [contributors, setContributors] = useState([]);
  const [royalties, setRoyalties] = useState([]);
  const [newContribs, setNewContribs] = useState([{ name: "", walletAddress: "", role: "Creator", share: 100 }]);
  const [newRoyalties, setNewRoyalties] = useState([{ recipient: "", percentage: 100 }]);

  useEffect(() => {
    getIPRegistry({ limit: 100 }).then(({ data }) => setRegistry(data || []));
  }, []);

  const loadDetails = async (tokenId) => {
    if (!tokenId) return;
    const c = await getContributors(Number(tokenId));
    const r = await getRoyaltySplits(Number(tokenId));
    setContributors(c);
    setRoyalties(r);
  };

  useEffect(() => {
    if (selectedToken) loadDetails(selectedToken);
  }, [selectedToken]);

  const handleSaveContribs = async () => {
    try {
      const total = newContribs.reduce((s, x) => s + Number(x.share || 0), 0);
      if (Math.abs(total - 100) > 0.01) return alert(`Must total 100%, got ${total}%`);
      await addContributors(Number(selectedToken), newContribs);
      alert("Contributors saved");
      loadDetails(selectedToken);
    } catch (e) {
      alert(e.message);
    }
  };

  const handleSaveRoyalties = async () => {
    try {
      const total = newRoyalties.reduce((s, x) => s + Number(x.percentage || 0), 0);
      if (Math.abs(total - 100) > 0.01) return alert(`Must total 100%, got ${total}%`);
      await setRoyaltySplits(Number(selectedToken), newRoyalties);
      alert("Royalty splits saved");
      loadDetails(selectedToken);
    } catch (e) {
      alert(e.message);
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto px-6 py-8">
      <div className="flex items-center gap-3 mb-8">
        <h1 className="text-3xl font-bold text-white">Contributors & Royalty Splits</h1>
        <Badge type="info">100% VALIDATION</Badge>
      </div>

      <div className="grid lg:grid-cols-[1fr_1.5fr] gap-8">
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-[#10152b] border border-[#1e2a52]">
            <h3 className="font-semibold text-white mb-4">Select IP</h3>
            <select value={selectedToken} onChange={e => setSelectedToken(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-[#070a14] border border-[#1e2a52] text-white outline-none">
              <option value="">Choose Token ID</option>
              {registry.map(r => <option key={r.token_id} value={r.token_id}>#{r.token_id} - {r.title}</option>)}
            </select>
          </div>

          {selectedToken && (
            <>
              <div className="p-6 rounded-2xl bg-[#10152b] border border-[#1e2a52]">
                <h4 className="font-semibold text-white mb-3">Current Contributors</h4>
                {contributors.length === 0 ? <div className="text-[#5a6580] text-sm">No contributors set</div> : (
                  <div className="space-y-2">
                    {contributors.map((c, i) => (
                      <div key={i} className="p-3 rounded-xl bg-[#070a14] border border-[#1e2a52] flex justify-between">
                        <div>
                          <div className="text-white text-sm font-medium">{c.name} • {c.role}</div>
                          <div className="text-xs font-mono text-[#8892b0]">{c.wallet_address?.slice(0, 20)}...</div>
                        </div>
                        <div className="text-[#a29bfe] font-bold">{c.share_percentage}%</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-6 rounded-2xl bg-[#10152b] border border-[#1e2a52]">
                <h4 className="font-semibold text-white mb-3">Current Royalty Splits</h4>
                {royalties.length === 0 ? <div className="text-[#5a6580] text-sm">No royalties set - application-managed, not auto-paid on-chain unless ERC-2981 implemented</div> : (
                  <div className="space-y-2">
                    {royalties.map((r, i) => (
                      <div key={i} className="p-3 rounded-xl bg-[#070a14] border border-[#1e2a52] flex justify-between">
                        <div className="text-xs font-mono text-white">{r.recipient.slice(0, 24)}...</div>
                        <div className="text-[#00d2ff] font-bold">{r.percentage}%</div>
                      </div>
                    ))}
                  </div>
                )}
                <div className="mt-4 p-3 rounded-xl bg-[#070a14] border border-[#1e2a52]">
                  <div className="text-[11px] text-[#5a6580] leading-relaxed">
                    For hackathon MVP, royalty splits remain in application database. Do not falsely claim royalties are automatically paid on-chain unless actual royalty payment contract is implemented.
                    If ERC-2981 is implemented, clearly distinguish "Royalty metadata / royalty standard" from "Actual automated royalty payment."
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="space-y-6">
          {!selectedToken ? (
            <div className="p-10 rounded-2xl bg-[#10152b] border border-[#1e2a52] text-center">
              <div className="text-3xl mb-3">👥</div>
              <div className="text-white font-semibold">Select a token to manage contributors</div>
            </div>
          ) : (
            <>
              <div className="p-6 rounded-2xl bg-[#10152b] border border-[#1e2a52]">
                <h3 className="font-semibold text-white mb-4">Edit Contributors (Token #{selectedToken})</h3>
                <div className="space-y-3">
                  {newContribs.map((c, idx) => (
                    <div key={idx} className="grid grid-cols-[1fr_1fr_100px_80px_40px] gap-2">
                      <input value={c.name} onChange={e => { const copy=[...newContribs]; copy[idx].name=e.target.value; setNewContribs(copy); }} placeholder="Name" className="px-3 py-2 rounded-lg bg-[#070a14] border border-[#1e2a52] text-white text-sm outline-none" />
                      <input value={c.walletAddress} onChange={e => { const copy=[...newContribs]; copy[idx].walletAddress=e.target.value; setNewContribs(copy); }} placeholder="Wallet 0x..." className="px-3 py-2 rounded-lg bg-[#070a14] border border-[#1e2a52] text-white text-sm outline-none font-mono" />
                      <input value={c.role} onChange={e => { const copy=[...newContribs]; copy[idx].role=e.target.value; setNewContribs(copy); }} placeholder="Role" className="px-3 py-2 rounded-lg bg-[#070a14] border border-[#1e2a52] text-white text-sm outline-none" />
                      <input value={c.share} onChange={e => { const copy=[...newContribs]; copy[idx].share=e.target.value; setNewContribs(copy); }} type="number" placeholder="%" className="px-3 py-2 rounded-lg bg-[#070a14] border border-[#1e2a52] text-white text-sm outline-none" />
                      <button onClick={() => setNewContribs(newContribs.filter((_, i) => i !== idx))} className="px-2 py-2 rounded-lg bg-[#ff4757]/10 text-[#ff4757] text-xs">✕</button>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex gap-2">
                  <button onClick={() => setNewContribs([...newContribs, { name: "", walletAddress: "", role: "Contributor", share: 0 }])} className="px-3 py-1.5 rounded-lg bg-[#1e2a52] text-[#a29bfe] text-xs">+ Add</button>
                  <button onClick={handleSaveContribs} className="px-4 py-1.5 rounded-lg bg-[#6c5ce7] text-white text-xs font-bold">Save Contributors</button>
                </div>
                <div className="mt-2 text-xs font-mono text-[#8892b0]">Total: {newContribs.reduce((s, c) => s + Number(c.share || 0), 0)}% (must be 100%)</div>
              </div>

              <div className="p-6 rounded-2xl bg-[#10152b] border border-[#1e2a52]">
                <h3 className="font-semibold text-white mb-4">Edit Royalty Splits</h3>
                <div className="space-y-3">
                  {newRoyalties.map((r, idx) => (
                    <div key={idx} className="grid grid-cols-[1fr_100px_40px] gap-2">
                      <input value={r.recipient} onChange={e => { const copy=[...newRoyalties]; copy[idx].recipient=e.target.value; setNewRoyalties(copy); }} placeholder="Recipient wallet 0x..." className="px-3 py-2 rounded-lg bg-[#070a14] border border-[#1e2a52] text-white text-sm outline-none font-mono" />
                      <input value={r.percentage} onChange={e => { const copy=[...newRoyalties]; copy[idx].percentage=e.target.value; setNewRoyalties(copy); }} type="number" placeholder="%" className="px-3 py-2 rounded-lg bg-[#070a14] border border-[#1e2a52] text-white text-sm outline-none" />
                      <button onClick={() => setNewRoyalties(newRoyalties.filter((_, i) => i !== idx))} className="px-2 py-2 rounded-lg bg-[#ff4757]/10 text-[#ff4757] text-xs">✕</button>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex gap-2">
                  <button onClick={() => setNewRoyalties([...newRoyalties, { recipient: "", percentage: 0 }])} className="px-3 py-1.5 rounded-lg bg-[#1e2a52] text-[#a29bfe] text-xs">+ Add</button>
                  <button onClick={handleSaveRoyalties} className="px-4 py-1.5 rounded-lg bg-[#6c5ce7] text-white text-xs font-bold">Save Royalties</button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
