import React, { useEffect, useState } from "react";
import { useWallet } from "../contexts/WalletContext";
import { createDispute, getDisputes, updateDisputeStatus } from "../lib/supabase";
import { sha256Text } from "../lib/crypto";
import { getRecordOnChain, getContractAddress } from "../lib/blockchain";
import { CHAIN_CONFIG } from "../lib/constants";
import Badge from "../components/Badge";

export default function Disputes() {
  const { address, isConnected, connect } = useWallet();
  const [disputes, setDisputes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ tokenId: "", reason: "", evidence: "" });
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const data = await getDisputes();
      setDisputes(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isConnected) return alert("Connect wallet");
    setSubmitting(true);
    try {
      const tokenId = Number(form.tokenId);
      // Fetch on-chain record for anchoring
      let chainRec = null;
      try {
        chainRec = await getRecordOnChain(tokenId);
      } catch (err) {
        alert(`Token #${tokenId} not found on-chain: ${err.message}`);
        setSubmitting(false);
        return;
      }

      // Hash evidence (do NOT put private legal evidence directly on public blockchain)
      const evidenceHash = form.evidence ? await sha256Text(form.evidence) : null;

      await createDispute({
        tokenId,
        claimantWallet: address,
        reason: form.reason,
        evidenceHash,
        evidenceUrl: null, // Could store encrypted in private storage
        contractAddress: getContractAddress(),
        chainId: CHAIN_CONFIG.id,
        contentHash: chainRec.contentHash
      });

      setForm({ tokenId: "", reason: "", evidence: "" });
      await load();
      alert("Dispute filed - evidence hash anchored");
    } catch (err) {
      alert(`Failed: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusUpdate = async (id, status) => {
    try {
      await updateDisputeStatus(id, status, address, `Updated to ${status} by ${address}`);
      await load();
    } catch (e) {
      alert(e.message);
    }
  };

  if (!isConnected) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-20 text-center">
        <div className="p-10 rounded-[24px] bg-[#10152b] border border-[#1e2a52]">
          <h2 className="text-2xl font-bold text-white">Connect Wallet for Disputes</h2>
          <button onClick={connect} className="mt-6 px-8 py-3 rounded-xl bg-[#6c5ce7] text-white font-bold">Connect</button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto px-6 py-8">
      <div className="flex items-center gap-3 mb-8">
        <h1 className="text-3xl font-bold text-white">Disputes & Claims</h1>
        <Badge type="info">APPLICATION-MANAGED</Badge>
        <Badge type="onchain">EVIDENCE HASH ANCHORED</Badge>
      </div>

      <div className="grid lg:grid-cols-[1fr_1.5fr] gap-8">
        <div className="p-6 rounded-2xl bg-[#10152b] border border-[#1e2a52] h-fit">
          <h3 className="font-semibold text-white mb-4">File a Dispute</h3>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-xs font-mono tracking-widest text-[#8892b0]">TOKEN ID *</label>
              <input value={form.tokenId} onChange={e => setForm({ ...form, tokenId: e.target.value })} required type="number" min="1" className="mt-1 w-full px-4 py-3 rounded-xl bg-[#070a14] border border-[#1e2a52] text-white outline-none" placeholder="e.g. 1" />
            </div>
            <div>
              <label className="text-xs font-mono tracking-widest text-[#8892b0]">REASON *</label>
              <textarea value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} required rows={3} className="mt-1 w-full px-4 py-3 rounded-xl bg-[#070a14] border border-[#1e2a52] text-white outline-none" placeholder="Describe the dispute, infringement, or claim..." />
            </div>
            <div>
              <label className="text-xs font-mono tracking-widest text-[#8892b0]">EVIDENCE (private, will be hashed)</label>
              <textarea value={form.evidence} onChange={e => setForm({ ...form, evidence: e.target.value })} rows={3} className="mt-1 w-full px-4 py-3 rounded-xl bg-[#070a14] border border-[#1e2a52] text-white outline-none font-mono text-xs" placeholder="Evidence text - will be hashed, not stored on public blockchain. Hash anchored for audit." />
              <div className="text-[10px] text-[#5a6580] mt-1">Evidence hash will be stored, not raw evidence on-chain. Store evidence securely off-chain.</div>
            </div>
            <button disabled={submitting} className="w-full py-3 rounded-xl bg-[#6c5ce7] text-white font-bold disabled:opacity-50">
              {submitting ? "Filing..." : "File Dispute →"}
            </button>
          </form>

          <div className="mt-6 p-4 rounded-xl bg-[#070a14] border border-[#1e2a52]">
            <div className="text-xs font-bold text-[#a29bfe]">HOW DISPUTES WORK</div>
            <div className="text-xs text-[#8892b0] mt-2 leading-relaxed">
              Disputes reference tokenId, contract, owner, claimant wallet, content hash, evidence hash, timestamp.
              Evidence files stored privately or in controlled storage. We hash evidence and anchor hash, preserving audit history without exposing private legal evidence on public blockchain.
              Status workflow: filed → reviewed → resolved / dismissed.
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-white">All Disputes ({disputes.length})</h3>
            <button onClick={load} className="px-3 py-1 rounded-lg bg-[#1e2a52] text-[#8892b0] text-xs">Refresh</button>
          </div>

          {loading ? (
            <div className="text-center py-10 text-[#8892b0]">Loading disputes...</div>
          ) : disputes.length === 0 ? (
            <div className="p-10 rounded-2xl bg-[#10152b] border border-[#1e2a52] text-center">
              <div className="text-3xl mb-2">⚖️</div>
              <div className="text-white font-semibold">No disputes</div>
              <div className="text-xs text-[#8892b0] mt-1">Dispute workflow is application-managed, blockchain anchors evidence hash</div>
            </div>
          ) : (
            disputes.map(d => (
              <div key={d.id} className="p-5 rounded-2xl bg-[#10152b] border border-[#1e2a52]">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white">Token #{d.token_id}</span>
                      <Badge type={d.status === "filed" ? "warning" : d.status === "resolved" ? "verified" : d.status === "dismissed" ? "danger" : "info"}>{d.status.toUpperCase()}</Badge>
                    </div>
                    <div className="text-sm text-white mt-2">{d.reason}</div>
                    <div className="text-xs font-mono text-[#8892b0] mt-2 space-y-1">
                      <div>Claimant: {d.claimant_wallet?.slice(0, 20)}...</div>
                      <div>Content Hash: {d.content_hash?.slice(0, 20)}...</div>
                      {d.evidence_hash && <div>Evidence Hash: {d.evidence_hash.slice(0, 30)}... (anchored)</div>}
                      <div>Contract: {d.contract_address?.slice(0, 20)}... • Chain: {d.chain_id}</div>
                      <div>{new Date(d.created_at).toLocaleString()}</div>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1">
                    <button onClick={() => handleStatusUpdate(d.id, "reviewed")} className="px-3 py-1 rounded-lg bg-[#1e2a52] text-[#a29bfe] text-xs">Mark Reviewed</button>
                    <button onClick={() => handleStatusUpdate(d.id, "resolved")} className="px-3 py-1 rounded-lg bg-[#00ff88]/10 border border-[#00ff88]/20 text-[#00ff88] text-xs">Resolve</button>
                    <button onClick={() => handleStatusUpdate(d.id, "dismissed")} className="px-3 py-1 rounded-lg bg-[#ff4757]/10 border border-[#ff4757]/20 text-[#ff4757] text-xs">Dismiss</button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
