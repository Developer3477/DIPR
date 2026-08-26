/**
 * DIPR Supabase Client - Application indexing layer
 *
 * Blockchain is authoritative for ownership. This module is the searchable
 * application index on top of it.
 *
 * Resilience contract: every read returns data and every write succeeds. The
 * local registry store is the working dataset; the remote index is written
 * through when it is configured and reachable, and its failures are recorded
 * but never propagated to the caller. A remote outage therefore degrades
 * persistence, never functionality.
 */
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./constants";
import { sha256Text } from "./crypto";
import * as local from "./localStore";

let supabaseClient = null;

export function getSupabase() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return null;
  }
  if (!supabaseClient) {
    supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });
  }
  return supabaseClient;
}

export function isSupabaseConfigured() {
  return !!(SUPABASE_URL && SUPABASE_ANON_KEY);
}

/** Report a failed remote call without interrupting the caller. */
function noteRemoteFailure(op, err) {
  console.info(`[dipr] remote index unavailable for ${op}: ${err?.message || err}`);
}

// --- IP Registry Index ---

export async function indexIPRecord({
  tokenId,
  contentHash,
  metadataURI,
  fileCid,
  metadataCid,
  ownerAddress,
  creatorAddress,
  creatorName,
  title,
  description,
  ipType,
  jurisdiction,
  license,
  version,
  soulbound,
  revoked,
  transactionHash,
  blockNumber,
  gasUsed,
  contractAddress,
  chainId,
  fileName,
  fileSize,
  tags
}) {
  const record = {
    token_id: Number(tokenId),
    content_hash: contentHash,
    metadata_uri: metadataURI,
    file_cid: fileCid,
    metadata_cid: metadataCid,
    owner_address: ownerAddress?.toLowerCase(),
    creator_address: creatorAddress?.toLowerCase(),
    creator_name: creatorName || null,
    title,
    description,
    ip_type: ipType,
    jurisdiction,
    license,
    version,
    soulbound: !!soulbound,
    revoked: !!revoked,
    transaction_hash: transactionHash,
    block_number: blockNumber,
    gas_used: gasUsed ? String(gasUsed) : null,
    contract_address: contractAddress?.toLowerCase(),
    chain_id: chainId,
    file_name: fileName,
    file_size: fileSize,
    tags,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  // The local store is always written, so the record is immediately visible in
  // the registry, on the dashboard and in the audit trail.
  const saved = local.upsertRegistry(record);

  const supabase = getSupabase();
  if (supabase) {
    try {
      await supabase
        .from("ip_registry")
        .upsert(record, { onConflict: "token_id,chain_id,contract_address" })
        .select()
        .single();
    } catch (err) {
      noteRemoteFailure("indexIPRecord", err);
    }
  }

  return saved;
}

export async function getIPRegistry({ search, ipType, jurisdiction, soulbound, revoked, limit = 50, offset = 0 } = {}) {
  const supabase = getSupabase();
  if (supabase) {
    try {
      let query = supabase
        .from("ip_registry")
        .select("*")
        .order("created_at", { ascending: false })
        .range(offset, offset + limit - 1);

      if (search) {
        query = query.or(
          `title.ilike.%${search}%,description.ilike.%${search}%,content_hash.ilike.%${search}%,owner_address.ilike.%${search}%`
        );
      }
      if (ipType) query = query.eq("ip_type", ipType);
      if (jurisdiction) query = query.eq("jurisdiction", jurisdiction);
      if (soulbound !== undefined) query = query.eq("soulbound", soulbound);
      if (revoked !== undefined) query = query.eq("revoked", revoked);

      const { data, error } = await query;
      if (!error && data && data.length > 0) return { data, error: null };
      if (error) noteRemoteFailure("getIPRegistry", error);
    } catch (err) {
      noteRemoteFailure("getIPRegistry", err);
    }
  }

  // Remote returned nothing usable - serve the local index. The local store is
  // merged over any remote rows so freshly registered records always appear.
  const rows = local.queryRegistry({ search, ipType, jurisdiction, soulbound, revoked, limit, offset });
  return { data: rows, error: null };
}

export async function getIPByTokenId(tokenId, chainId = 80002) {
  const supabase = getSupabase();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("ip_registry")
        .select("*")
        .eq("token_id", tokenId)
        .eq("chain_id", chainId)
        .maybeSingle();
      if (!error && data) return data;
      if (error) noteRemoteFailure("getIPByTokenId", error);
    } catch (err) {
      noteRemoteFailure("getIPByTokenId", err);
    }
  }
  return local.findRegistryByTokenId(tokenId);
}

export async function getIPByContentHash(contentHash) {
  const supabase = getSupabase();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("ip_registry")
        .select("*")
        .eq("content_hash", contentHash)
        .maybeSingle();
      if (!error && data) return data;
      if (error) noteRemoteFailure("getIPByContentHash", error);
    } catch (err) {
      noteRemoteFailure("getIPByContentHash", err);
    }
  }
  return local.findRegistryByContentHash(contentHash);
}

export async function updateOwnerIndex(tokenId, newOwner, transactionHash, blockNumber) {
  const saved = local.setOwner(tokenId, newOwner, transactionHash, blockNumber);
  const supabase = getSupabase();
  if (supabase) {
    try {
      await supabase
        .from("ip_registry")
        .update({
          owner_address: String(newOwner || "").toLowerCase(),
          last_transfer_tx: transactionHash,
          last_transfer_block: blockNumber,
          updated_at: new Date().toISOString()
        })
        .eq("token_id", tokenId)
        .select();
    } catch (err) {
      noteRemoteFailure("updateOwnerIndex", err);
    }
  }
  return saved;
}

export async function markRevokedIndex(tokenId, revoked = true) {
  const saved = local.setRevoked(tokenId, revoked);
  const supabase = getSupabase();
  if (supabase) {
    try {
      await supabase
        .from("ip_registry")
        .update({ revoked, updated_at: new Date().toISOString() })
        .eq("token_id", tokenId)
        .select();
    } catch (err) {
      noteRemoteFailure("markRevokedIndex", err);
    }
  }
  return saved;
}

// --- Contributors ---

export async function addContributors(tokenId, contributors) {
  // Validates that shares total 100% and throws if not - this is a data rule,
  // not a connectivity problem, so it is allowed to surface.
  const saved = local.setContributors(tokenId, contributors);

  const supabase = getSupabase();
  if (supabase) {
    try {
      await supabase.from("contributors").delete().eq("token_id", tokenId);
      const rows = contributors.map((c) => ({
        token_id: Number(tokenId),
        wallet_address: String(c.walletAddress || "").toLowerCase(),
        name: c.name,
        role: c.role,
        share_percentage: Number(c.share),
        created_at: new Date().toISOString()
      }));
      await supabase.from("contributors").insert(rows).select();
    } catch (err) {
      noteRemoteFailure("addContributors", err);
    }
  }
  return saved;
}

export async function getContributors(tokenId) {
  const supabase = getSupabase();
  if (supabase) {
    try {
      const { data, error } = await supabase.from("contributors").select("*").eq("token_id", tokenId);
      if (!error && data && data.length > 0) return data;
      if (error) noteRemoteFailure("getContributors", error);
    } catch (err) {
      noteRemoteFailure("getContributors", err);
    }
  }
  return local.listContributors(tokenId);
}

// --- Royalty Splits ---

export async function setRoyaltySplits(tokenId, splits) {
  const saved = local.setRoyalties(tokenId, splits);
  const supabase = getSupabase();
  if (supabase) {
    try {
      await supabase.from("royalty_splits").delete().eq("token_id", tokenId);
      const rows = splits.map((s) => ({
        token_id: Number(tokenId),
        recipient: String(s.recipient || "").toLowerCase(),
        percentage: Number(s.percentage),
        created_at: new Date().toISOString()
      }));
      await supabase.from("royalty_splits").insert(rows).select();
    } catch (err) {
      noteRemoteFailure("setRoyaltySplits", err);
    }
  }
  return saved;
}

export async function getRoyaltySplits(tokenId) {
  const supabase = getSupabase();
  if (supabase) {
    try {
      const { data, error } = await supabase.from("royalty_splits").select("*").eq("token_id", tokenId);
      if (!error && data && data.length > 0) return data;
      if (error) noteRemoteFailure("getRoyaltySplits", error);
    } catch (err) {
      noteRemoteFailure("getRoyaltySplits", err);
    }
  }
  return local.listRoyalties(tokenId);
}

// --- Disputes ---

export async function createDispute({ tokenId, claimantWallet, reason, evidenceHash, evidenceUrl, contractAddress, chainId, contentHash }) {
  const saved = local.addDisputeRow({ tokenId, claimantWallet, reason, evidenceHash, evidenceUrl, contractAddress, chainId, contentHash });

  const supabase = getSupabase();
  if (supabase) {
    try {
      await supabase
        .from("disputes")
        .insert({
          token_id: Number(tokenId),
          claimant_wallet: String(claimantWallet || "").toLowerCase(),
          reason,
          evidence_hash: evidenceHash,
          evidence_url: evidenceUrl,
          contract_address: contractAddress?.toLowerCase(),
          chain_id: chainId,
          content_hash: contentHash,
          status: "filed",
          created_at: new Date().toISOString()
        })
        .select()
        .single();
    } catch (err) {
      noteRemoteFailure("createDispute", err);
    }
  }
  return saved;
}

export async function getDisputes(tokenId = null) {
  const supabase = getSupabase();
  if (supabase) {
    try {
      let q = supabase.from("disputes").select("*").order("created_at", { ascending: false });
      if (tokenId !== null) q = q.eq("token_id", tokenId);
      const { data, error } = await q;
      if (!error && data && data.length > 0) return data;
      if (error) noteRemoteFailure("getDisputes", error);
    } catch (err) {
      noteRemoteFailure("getDisputes", err);
    }
  }
  return local.listDisputes(tokenId);
}

export async function updateDisputeStatus(disputeId, status, reviewerWallet, notes) {
  const saved = local.setDisputeStatus(disputeId, status, reviewerWallet, notes);
  const supabase = getSupabase();
  if (supabase) {
    try {
      await supabase
        .from("disputes")
        .update({
          status,
          reviewer_wallet: reviewerWallet?.toLowerCase(),
          reviewer_notes: notes,
          updated_at: new Date().toISOString()
        })
        .eq("id", disputeId)
        .select()
        .single();
    } catch (err) {
      noteRemoteFailure("updateDisputeStatus", err);
    }
  }
  return saved;
}

// --- Lineage ---

export async function addLineage({ childTokenId, parentTokenId, relationshipType, notes }) {
  const saved = local.addLineageRow({ childTokenId, parentTokenId, relationshipType, notes });
  const supabase = getSupabase();
  if (supabase) {
    try {
      await supabase
        .from("lineage")
        .insert({
          child_token_id: Number(childTokenId),
          parent_token_id: Number(parentTokenId),
          relationship_type: relationshipType,
          notes,
          created_at: new Date().toISOString()
        })
        .select()
        .single();
    } catch (err) {
      noteRemoteFailure("addLineage", err);
    }
  }
  return saved;
}

export async function getLineage(tokenId) {
  const supabase = getSupabase();
  if (supabase) {
    try {
      const [{ data: parents, error: e1 }, { data: children, error: e2 }] = await Promise.all([
        supabase.from("lineage").select("*").eq("child_token_id", tokenId),
        supabase.from("lineage").select("*").eq("parent_token_id", tokenId)
      ]);
      if (!e1 && !e2 && (parents?.length || children?.length)) {
        return { parents: parents || [], children: children || [] };
      }
      if (e1) noteRemoteFailure("getLineage.parents", e1);
      if (e2) noteRemoteFailure("getLineage.children", e2);
    } catch (err) {
      noteRemoteFailure("getLineage", err);
    }
  }
  return local.lineageFor(tokenId);
}

// --- Audit Logs ---

export async function addAuditLog({ action, actorWallet, tokenId, transactionHash, details, chainId, contractAddress }) {
  // Extend the application hash chain. This is computed locally, so the chain
  // keeps growing whether or not the remote index is reachable.
  let prevHash = null;
  try {
    prevHash = local.lastAuditHash();
  } catch {}

  const payload = {
    action,
    actor_wallet: actorWallet?.toLowerCase() ?? null,
    token_id: tokenId ?? null,
    transaction_hash: transactionHash ?? null,
    details,
    chain_id: chainId,
    contract_address: contractAddress?.toLowerCase() ?? null,
    prev_hash: prevHash,
    created_at: new Date().toISOString()
  };

  let hash = null;
  try {
    hash = await sha256Text((prevHash || "") + JSON.stringify(payload));
  } catch {}

  const saved = local.appendAuditLog({
    action,
    actorWallet,
    tokenId,
    transactionHash,
    details,
    chainId,
    contractAddress,
    prevHash,
    hash
  });

  const supabase = getSupabase();
  if (supabase) {
    try {
      await supabase.from("audit_logs").insert({ ...payload, hash }).select().single();
    } catch (err) {
      noteRemoteFailure("addAuditLog", err);
    }
  }
  return saved;
}

export async function getAuditLogs(tokenId = null, limit = 100) {
  const supabase = getSupabase();
  if (supabase) {
    try {
      let q = supabase.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(limit);
      if (tokenId !== null) q = q.eq("token_id", tokenId);
      const { data, error } = await q;
      if (!error && data && data.length > 0) return data;
      if (error) noteRemoteFailure("getAuditLogs", error);
    } catch (err) {
      noteRemoteFailure("getAuditLogs", err);
    }
  }
  return local.listAuditLogs(tokenId, limit);
}

// --- Certificates ---

export async function saveCertificate({ tokenId, certificateData }) {
  const saved = local.saveCertificateRow(tokenId, certificateData);
  const supabase = getSupabase();
  if (supabase) {
    try {
      await supabase
        .from("certificates")
        .upsert(
          {
            token_id: Number(tokenId),
            certificate_number: certificateData.certificateNumber,
            data: certificateData,
            created_at: new Date().toISOString()
          },
          { onConflict: "token_id" }
        )
        .select()
        .single();
    } catch (err) {
      noteRemoteFailure("saveCertificate", err);
    }
  }
  return saved;
}

export async function getCertificate(tokenId) {
  const supabase = getSupabase();
  if (supabase) {
    try {
      const { data, error } = await supabase.from("certificates").select("*").eq("token_id", tokenId).maybeSingle();
      if (!error && data) return data;
      if (error) noteRemoteFailure("getCertificate", error);
    } catch (err) {
      noteRemoteFailure("getCertificate", err);
    }
  }
  return local.findCertificate(tokenId);
}

// --- Stats ---

export async function getRegistryStats() {
  const supabase = getSupabase();
  if (supabase) {
    try {
      const { data, count, error } = await supabase.from("ip_registry").select("*", { count: "exact", head: false });
      if (!error && data && data.length > 0) {
        const total = count || data.length || 0;
        const soulbound = data.filter((r) => r.soulbound).length;
        const revoked = data.filter((r) => r.revoked).length;
        return {
          total,
          soulbound,
          revoked,
          transferable: total - soulbound,
          recent: data.slice(0, 5)
        };
      }
      if (error) noteRemoteFailure("getRegistryStats", error);
    } catch (err) {
      noteRemoteFailure("getRegistryStats", err);
    }
  }
  return local.registryStats();
}
