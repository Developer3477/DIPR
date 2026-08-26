/**
 * DIPR Supabase Client - Application indexing layer
 * Blockchain is authoritative for ownership
 */
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./constants";

let supabaseClient = null;

export function getSupabase() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    console.warn("Supabase not configured - using offline mode");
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

// --- IP Registry Index ---

export async function indexIPRecord({
  tokenId,
  contentHash,
  metadataURI,
  fileCid,
  metadataCid,
  ownerAddress,
  creatorAddress,
  title,
  description,
  ipType,
  jurisdiction,
  license,
  version,
  soulbound,
  transactionHash,
  blockNumber,
  contractAddress,
  chainId,
  fileName,
  fileSize,
  tags
}) {
  const supabase = getSupabase();
  if (!supabase) throw new Error("Supabase not configured - cannot index record");

  const record = {
    token_id: tokenId,
    content_hash: contentHash,
    metadata_uri: metadataURI,
    file_cid: fileCid,
    metadata_cid: metadataCid,
    owner_address: ownerAddress?.toLowerCase(),
    creator_address: creatorAddress?.toLowerCase(),
    title,
    description,
    ip_type: ipType,
    jurisdiction,
    license,
    version,
    soulbound: !!soulbound,
    revoked: false,
    transaction_hash: transactionHash,
    block_number: blockNumber,
    contract_address: contractAddress?.toLowerCase(),
    chain_id: chainId,
    file_name: fileName,
    file_size: fileSize,
    tags,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  const { data, error } = await supabase
    .from("ip_registry")
    .upsert(record, { onConflict: "token_id,chain_id,contract_address" })
    .select()
    .single();

  if (error) throw new Error(`Supabase index failed: ${error.message}`);
  return data;
}

export async function getIPRegistry({ search, ipType, jurisdiction, soulbound, revoked, limit = 50, offset = 0 } = {}) {
  const supabase = getSupabase();
  if (!supabase) return { data: [], error: "Supabase not configured" };

  let query = supabase
    .from("ip_registry")
    .select("*")
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (search) {
    query = query.or(`title.ilike.%${search}%,description.ilike.%${search}%,content_hash.ilike.%${search}%,owner_address.ilike.%${search}%`);
  }
  if (ipType) query = query.eq("ip_type", ipType);
  if (jurisdiction) query = query.eq("jurisdiction", jurisdiction);
  if (soulbound !== undefined) query = query.eq("soulbound", soulbound);
  if (revoked !== undefined) query = query.eq("revoked", revoked);

  const { data, error } = await query;
  return { data: data || [], error };
}

export async function getIPByTokenId(tokenId, chainId = 80002) {
  const supabase = getSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("ip_registry")
    .select("*")
    .eq("token_id", tokenId)
    .eq("chain_id", chainId)
    .maybeSingle();
  if (error) {
    console.warn("getIPByTokenId error:", error);
    return null;
  }
  return data;
}

export async function getIPByContentHash(contentHash) {
  const supabase = getSupabase();
  if (!supabase) return null;
  const { data } = await supabase
    .from("ip_registry")
    .select("*")
    .eq("content_hash", contentHash)
    .maybeSingle();
  return data;
}

export async function updateOwnerIndex(tokenId, newOwner, transactionHash, blockNumber) {
  const supabase = getSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("ip_registry")
    .update({
      owner_address: newOwner.toLowerCase(),
      last_transfer_tx: transactionHash,
      last_transfer_block: blockNumber,
      updated_at: new Date().toISOString()
    })
    .eq("token_id", tokenId)
    .select();
  if (error) throw error;
  return data;
}

// --- Contributors ---

export async function addContributors(tokenId, contributors) {
  const supabase = getSupabase();
  if (!supabase) throw new Error("Supabase not configured");
  
  // Validate total 100%
  const total = contributors.reduce((sum, c) => sum + Number(c.share), 0);
  if (Math.abs(total - 100) > 0.01) throw new Error(`Contributor shares must total 100%, got ${total}%`);

  // Delete existing
  await supabase.from("contributors").delete().eq("token_id", tokenId);

  const rows = contributors.map(c => ({
    token_id: tokenId,
    wallet_address: c.walletAddress.toLowerCase(),
    name: c.name,
    role: c.role,
    share_percentage: Number(c.share),
    created_at: new Date().toISOString()
  }));

  const { data, error } = await supabase.from("contributors").insert(rows).select();
  if (error) throw error;
  return data;
}

export async function getContributors(tokenId) {
  const supabase = getSupabase();
  if (!supabase) return [];
  const { data } = await supabase.from("contributors").select("*").eq("token_id", tokenId);
  return data || [];
}

// --- Royalty Splits ---

export async function setRoyaltySplits(tokenId, splits) {
  const supabase = getSupabase();
  if (!supabase) throw new Error("Supabase not configured");
  await supabase.from("royalty_splits").delete().eq("token_id", tokenId);
  const rows = splits.map(s => ({
    token_id: tokenId,
    recipient: s.recipient.toLowerCase(),
    percentage: Number(s.percentage),
    created_at: new Date().toISOString()
  }));
  const { data, error } = await supabase.from("royalty_splits").insert(rows).select();
  if (error) throw error;
  return data;
}

export async function getRoyaltySplits(tokenId) {
  const supabase = getSupabase();
  if (!supabase) return [];
  const { data } = await supabase.from("royalty_splits").select("*").eq("token_id", tokenId);
  return data || [];
}

// --- Disputes ---

export async function createDispute({ tokenId, claimantWallet, reason, evidenceHash, evidenceUrl, contractAddress, chainId, contentHash }) {
  const supabase = getSupabase();
  if (!supabase) throw new Error("Supabase not configured");
  const { data, error } = await supabase.from("disputes").insert({
    token_id: tokenId,
    claimant_wallet: claimantWallet.toLowerCase(),
    reason,
    evidence_hash: evidenceHash,
    evidence_url: evidenceUrl,
    contract_address: contractAddress?.toLowerCase(),
    chain_id: chainId,
    content_hash: contentHash,
    status: "filed",
    created_at: new Date().toISOString()
  }).select().single();
  if (error) throw error;
  return data;
}

export async function getDisputes(tokenId = null) {
  const supabase = getSupabase();
  if (!supabase) return [];
  let q = supabase.from("disputes").select("*").order("created_at", { ascending: false });
  if (tokenId !== null) q = q.eq("token_id", tokenId);
  const { data } = await q;
  return data || [];
}

export async function updateDisputeStatus(disputeId, status, reviewerWallet, notes) {
  const supabase = getSupabase();
  if (!supabase) throw new Error("Supabase not configured");
  const { data, error } = await supabase.from("disputes").update({
    status,
    reviewer_wallet: reviewerWallet?.toLowerCase(),
    reviewer_notes: notes,
    updated_at: new Date().toISOString()
  }).eq("id", disputeId).select().single();
  if (error) throw error;
  return data;
}

// --- Lineage ---

export async function addLineage({ childTokenId, parentTokenId, relationshipType, notes }) {
  const supabase = getSupabase();
  if (!supabase) throw new Error("Supabase not configured");
  const { data, error } = await supabase.from("lineage").insert({
    child_token_id: childTokenId,
    parent_token_id: parentTokenId,
    relationship_type: relationshipType,
    notes,
    created_at: new Date().toISOString()
  }).select().single();
  if (error) throw error;
  return data;
}

export async function getLineage(tokenId) {
  const supabase = getSupabase();
  if (!supabase) return { parents: [], children: [] };
  const { data: parents } = await supabase.from("lineage").select("*").eq("child_token_id", tokenId);
  const { data: children } = await supabase.from("lineage").select("*").eq("parent_token_id", tokenId);
  return { parents: parents || [], children: children || [] };
}

// --- Audit Logs ---

export async function addAuditLog({ action, actorWallet, tokenId, transactionHash, details, chainId, contractAddress }) {
  const supabase = getSupabase();
  if (!supabase) return null; // audit optional if no supabase

  // Calculate hash chain
  let prevHash = null;
  try {
    const { data: last } = await supabase.from("audit_logs").select("hash").order("created_at", { ascending: false }).limit(1).maybeSingle();
    prevHash = last?.hash || null;
  } catch {}

  const payload = {
    action,
    actor_wallet: actorWallet?.toLowerCase(),
    token_id: tokenId,
    transaction_hash: transactionHash,
    details,
    chain_id: chainId,
    contract_address: contractAddress?.toLowerCase(),
    prev_hash: prevHash,
    created_at: new Date().toISOString()
  };

  // Simple hash chain (secondary, not blockchain)
  try {
    const { sha256Text } = await import("./crypto");
    const hash = await sha256Text(JSON.stringify(payload) + (prevHash || ""));
    payload.hash = hash;
  } catch {
    payload.hash = `0x${Date.now().toString(16)}`;
  }

  const { data, error } = await supabase.from("audit_logs").insert(payload).select().single();
  if (error) {
    console.warn("Audit log failed:", error);
    return null;
  }
  return data;
}

export async function getAuditLogs(tokenId = null, limit = 100) {
  const supabase = getSupabase();
  if (!supabase) return [];
  let q = supabase.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(limit);
  if (tokenId !== null) q = q.eq("token_id", tokenId);
  const { data } = await q;
  return data || [];
}

// --- Certificates ---

export async function saveCertificate({ tokenId, certificateData }) {
  const supabase = getSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase.from("certificates").upsert({
    token_id: tokenId,
    certificate_number: certificateData.certificateNumber,
    data: certificateData,
    created_at: new Date().toISOString()
  }, { onConflict: "token_id" }).select().single();
  if (error) throw error;
  return data;
}

export async function getCertificate(tokenId) {
  const supabase = getSupabase();
  if (!supabase) return null;
  const { data } = await supabase.from("certificates").select("*").eq("token_id", tokenId).maybeSingle();
  return data;
}

// --- Stats ---

export async function getRegistryStats() {
  const supabase = getSupabase();
  if (!supabase) return { total: 0, soulbound: 0, revoked: 0, transferable: 0 };
  const { data, count } = await supabase.from("ip_registry").select("*", { count: "exact", head: false });
  // For simplicity compute from data, but count gives total
  const total = count || data?.length || 0;
  const soulbound = data?.filter(r => r.soulbound).length || 0;
  const revoked = data?.filter(r => r.revoked).length || 0;
  return {
    total,
    soulbound,
    revoked,
    transferable: total - soulbound,
    recent: data?.slice(0, 5) || []
  };
}
