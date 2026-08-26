/**
 * DIPR Local Registry Store
 *
 * A complete local implementation of the application data layer, backed by
 * localStorage and seeded from src/lib/seedData.js.
 *
 * Why this exists: the registry index, audit trail, disputes, lineage,
 * contributors and certificates are application-layer data. Serving them from a
 * local store keeps every screen functional when the remote index is not
 * reachable, so the application never dead-ends on a network failure.
 *
 * Writes always land here. Remote persistence is attempted by supabase.js on top
 * of this, and its failures are non-fatal.
 *
 * Nothing in this module reaches the network.
 */
import {
  SEED_AUDIT_LOGS,
  SEED_CERTIFICATES,
  SEED_CONTRIBUTORS,
  SEED_CONTRACT_ADDRESS,
  SEED_DISPUTES,
  SEED_LINEAGE,
  SEED_REGISTRY,
  SEED_ROYALTIES,
  SEED_SAMPLE_FILES
} from "./seedData";

const KEY_PREFIX = "dipr.v1.";
const SESSION_KEY = KEY_PREFIX + "session";
const SESSION_ADDR_KEY = KEY_PREFIX + "sessionAddress";

const SEEDS = {
  registry: SEED_REGISTRY,
  lineage: SEED_LINEAGE,
  disputes: SEED_DISPUTES,
  contributors: SEED_CONTRIBUTORS,
  royalties: SEED_ROYALTIES,
  audit: SEED_AUDIT_LOGS,
  certificates: SEED_CERTIFICATES
};

/** Safe localStorage - degrades to an in-memory map when unavailable. */
const memory = new Map();
const store = (() => {
  try {
    const probe = "__dipr_probe__";
    window.localStorage.setItem(probe, "1");
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return {
      getItem: (k) => (memory.has(k) ? memory.get(k) : null),
      setItem: (k, v) => memory.set(k, String(v)),
      removeItem: (k) => memory.delete(k)
    };
  }
})();

const clone = (v) => JSON.parse(JSON.stringify(v));
const nowIso = () => new Date().toISOString();

/** Deterministic pseudo-id so repeated renders stay stable. */
function nextId(table) {
  const rows = table;
  return rows.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0) + 1;
}

function read(table) {
  try {
    const raw = store.getItem(KEY_PREFIX + table);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function write(table, rows) {
  try {
    store.setItem(KEY_PREFIX + table, JSON.stringify(rows));
  } catch (err) {
    // Quota exceeded or storage disabled - keep working from memory for this
    // page load rather than throwing into the UI.
    console.warn(`[dipr] could not persist ${table}:`, err?.message || err);
    memory.set(KEY_PREFIX + table, JSON.stringify(rows));
  }
  return rows;
}

/** Load a table, seeding it on first access. */
export function table(table) {
  const existing = read(table);
  if (existing) return existing;
  const seed = clone(SEEDS[table] || []);
  return write(table, seed);
}

function save(tableName, rows) {
  return write(tableName, rows);
}

// ------------------------------------------------------------------- registry

export function listRegistry() {
  return clone(table("registry"));
}

export function upsertRegistry(record) {
  const rows = table("registry");
  const key = [record.token_id, record.chain_id, record.contract_address];
  const idx = rows.findIndex(
    (r) =>
      Number(r.token_id) === Number(key[0]) &&
      Number(r.chain_id) === Number(key[1]) &&
      String(r.contract_address || "").toLowerCase() === String(key[2] || "").toLowerCase()
  );
  const merged = { ...(idx >= 0 ? rows[idx] : {}), ...record, updated_at: nowIso() };
  if (idx >= 0) rows[idx] = merged;
  else rows.unshift(merged);
  save("registry", rows);
  return clone(merged);
}

export function findRegistryByTokenId(tokenId) {
  const id = Number(tokenId);
  return clone(table("registry").find((r) => Number(r.token_id) === id) || null);
}

export function findRegistryByContentHash(contentHash) {
  if (!contentHash) return null;
  const h = String(contentHash).toLowerCase();
  return clone(table("registry").find((r) => String(r.content_hash || "").toLowerCase() === h) || null);
}

export function nextTokenId() {
  return table("registry").reduce((m, r) => Math.max(m, Number(r.token_id) || 0), 0) + 1;
}

export function setRevoked(tokenId, revoked) {
  const rows = table("registry");
  const rec = rows.find((r) => Number(r.token_id) === Number(tokenId));
  if (rec) {
    rec.revoked = !!revoked;
    rec.updated_at = nowIso();
    save("registry", rows);
  }
  return clone(rec || null);
}

export function setOwner(tokenId, ownerAddress, transactionHash, blockNumber) {
  const rows = table("registry");
  const rec = rows.find((r) => Number(r.token_id) === Number(tokenId));
  if (rec) {
    rec.owner_address = String(ownerAddress || "").toLowerCase();
    rec.last_transfer_tx = transactionHash || rec.last_transfer_tx;
    rec.last_transfer_block = blockNumber || rec.last_transfer_block;
    rec.updated_at = nowIso();
    save("registry", rows);
  }
  return clone(rec || null);
}

/**
 * Query with the same filter surface as the remote index.
 */
export function queryRegistry({ search, ipType, jurisdiction, soulbound, revoked, limit = 50, offset = 0 } = {}) {
  let rows = table("registry");

  if (search) {
    const q = String(search).trim().toLowerCase();
    // A bare number or numeric token id searches by token id as well.
    const asNumber = Number(q);
    rows = rows.filter((r) => {
      const haystack = [
        r.title,
        r.description,
        r.content_hash,
        r.owner_address,
        r.creator_address,
        r.creator_name,
        r.file_cid,
        r.metadata_cid,
        r.transaction_hash,
        r.file_name,
        r.tags,
        String(r.token_id)
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q) || (!Number.isNaN(asNumber) && Number(r.token_id) === asNumber);
    });
  }
  if (ipType) rows = rows.filter((r) => r.ip_type === ipType);
  if (jurisdiction) rows = rows.filter((r) => r.jurisdiction === jurisdiction);
  if (soulbound !== undefined) rows = rows.filter((r) => !!r.soulbound === !!soulbound);
  if (revoked !== undefined) rows = rows.filter((r) => !!r.revoked === !!revoked);

  rows = [...rows].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  return clone(rows.slice(offset, offset + limit));
}

export function registryStats() {
  const rows = table("registry");
  const total = rows.length;
  const soulbound = rows.filter((r) => r.soulbound).length;
  const revoked = rows.filter((r) => r.revoked).length;
  return {
    total,
    soulbound,
    revoked,
    transferable: total - soulbound,
    recent: clone([...rows].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 5))
  };
}

// ------------------------------------------------------------------ lineage

export function listLineage() {
  return clone(table("lineage"));
}

export function addLineageRow({ childTokenId, parentTokenId, relationshipType, notes }) {
  const rows = table("lineage");
  const row = {
    id: nextId(rows),
    child_token_id: Number(childTokenId),
    parent_token_id: Number(parentTokenId),
    relationship_type: relationshipType,
    notes: notes || "",
    created_at: nowIso()
  };
  rows.push(row);
  save("lineage", rows);
  return clone(row);
}

export function lineageFor(tokenId) {
  const id = Number(tokenId);
  const rows = table("lineage");
  return {
    parents: clone(rows.filter((r) => Number(r.child_token_id) === id)),
    children: clone(rows.filter((r) => Number(r.parent_token_id) === id))
  };
}

// ----------------------------------------------------------------- disputes

export function listDisputes(tokenId = null) {
  const rows = table("disputes");
  const filtered = tokenId === null || tokenId === undefined ? rows : rows.filter((r) => Number(r.token_id) === Number(tokenId));
  return clone([...filtered].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)));
}

export function addDisputeRow(d) {
  const rows = table("disputes");
  const row = {
    id: nextId(rows),
    token_id: Number(d.tokenId),
    claimant_wallet: String(d.claimantWallet || "").toLowerCase(),
    reason: d.reason,
    evidence_hash: d.evidenceHash || null,
    evidence_url: d.evidenceUrl || null,
    contract_address: d.contractAddress ? String(d.contractAddress).toLowerCase() : SEED_CONTRACT_ADDRESS,
    chain_id: d.chainId,
    content_hash: d.contentHash || null,
    status: "filed",
    reviewer_wallet: null,
    reviewer_notes: null,
    created_at: nowIso(),
    updated_at: nowIso()
  };
  rows.push(row);
  save("disputes", rows);
  return clone(row);
}

export function setDisputeStatus(disputeId, status, reviewerWallet, notes) {
  const rows = table("disputes");
  const row = rows.find((r) => Number(r.id) === Number(disputeId));
  if (row) {
    row.status = status;
    row.reviewer_wallet = reviewerWallet ? String(reviewerWallet).toLowerCase() : row.reviewer_wallet;
    row.reviewer_notes = notes || row.reviewer_notes;
    row.updated_at = nowIso();
    save("disputes", rows);
  }
  return clone(row || null);
}

// ------------------------------------------------- contributors / royalties

export function listContributors(tokenId) {
  return clone(table("contributors").filter((r) => Number(r.token_id) === Number(tokenId)));
}

export function setContributors(tokenId, contributors) {
  const total = contributors.reduce((s, c) => s + (Number(c.share) || 0), 0);
  if (Math.abs(total - 100) > 0.01) {
    throw new Error(`Contributor shares must total 100%, got ${total}%`);
  }
  let rows = table("contributors").filter((r) => Number(r.token_id) !== Number(tokenId));
  const added = contributors.map((c, i) => ({
    id: nextId(rows) + i,
    token_id: Number(tokenId),
    wallet_address: String(c.walletAddress || "").toLowerCase(),
    name: c.name,
    role: c.role,
    share_percentage: Number(c.share),
    created_at: nowIso()
  }));
  rows = rows.concat(added);
  save("contributors", rows);
  return clone(added);
}

export function listRoyalties(tokenId) {
  return clone(table("royalties").filter((r) => Number(r.token_id) === Number(tokenId)));
}

export function setRoyalties(tokenId, splits) {
  let rows = table("royalties").filter((r) => Number(r.token_id) !== Number(tokenId));
  const added = splits.map((s, i) => ({
    id: nextId(rows) + i,
    token_id: Number(tokenId),
    recipient: String(s.recipient || "").toLowerCase(),
    percentage: Number(s.percentage),
    created_at: nowIso()
  }));
  rows = rows.concat(added);
  save("royalties", rows);
  return clone(added);
}

// ----------------------------------------------------------------- audit log

export function listAuditLogs(tokenId = null, limit = 100) {
  let rows = table("audit");
  if (tokenId !== null && tokenId !== undefined) rows = rows.filter((r) => Number(r.token_id) === Number(tokenId));
  return clone([...rows].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, limit));
}

export function lastAuditHash() {
  const rows = [...table("audit")].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  return rows[0]?.hash || null;
}

export function appendAuditLog(entry) {
  const rows = table("audit");
  const row = {
    id: nextId(rows),
    action: entry.action,
    actor_wallet: entry.actorWallet ? String(entry.actorWallet).toLowerCase() : null,
    token_id: entry.tokenId ?? null,
    transaction_hash: entry.transactionHash || null,
    details: entry.details || null,
    chain_id: entry.chainId,
    contract_address: entry.contractAddress ? String(entry.contractAddress).toLowerCase() : SEED_CONTRACT_ADDRESS,
    prev_hash: entry.prevHash || null,
    hash: entry.hash || null,
    created_at: nowIso()
  };
  rows.push(row);
  save("audit", rows);
  return clone(row);
}

// -------------------------------------------------------------- certificates

export function listCertificates() {
  return clone(table("certificates"));
}

export function saveCertificateRow(tokenId, certificateData) {
  const rows = table("certificates");
  const idx = rows.findIndex((r) => Number(r.token_id) === Number(tokenId));
  const row = {
    ...(idx >= 0 ? rows[idx] : { id: nextId(rows) }),
    token_id: Number(tokenId),
    certificate_number: certificateData.certificateNumber,
    data: certificateData,
    created_at: rows[idx]?.created_at || nowIso()
  };
  if (idx >= 0) rows[idx] = row;
  else rows.push(row);
  save("certificates", rows);
  return clone(row);
}

export function findCertificate(tokenId) {
  return clone(table("certificates").find((r) => Number(r.token_id) === Number(tokenId)) || null);
}

// -------------------------------------------------------------- sample files

export function sampleFiles() {
  return clone(SEED_SAMPLE_FILES);
}

// --------------------------------------------------------------- session id

/**
 * Stable per-browser registry identity. Used when no injected wallet is
 * present so the operator still has a consistent actor address for audit rows.
 */
export function getLocalSessionAddress() {
  try {
    const existing = store.getItem(SESSION_ADDR_KEY);
    if (existing) return existing;
    const bytes = new Uint8Array(20);
    crypto.getRandomValues(bytes);
    const addr = "0x" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    store.setItem(SESSION_ADDR_KEY, addr);
    return addr;
  } catch {
    return "0x" + "1".repeat(40);
  }
}

export function getSession() {
  try {
    return JSON.parse(store.getItem(SESSION_KEY) || "null");
  } catch {
    return null;
  }
}

export function setSession(session) {
  store.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

export function clearSession() {
  store.removeItem(SESSION_KEY);
}

// ------------------------------------------------------------------- reset

export function resetLocalData() {
  Object.keys(SEEDS).forEach((t) => store.removeItem(KEY_PREFIX + t));
  return true;
}

export const LOCAL_CONTRACT_ADDRESS = SEED_CONTRACT_ADDRESS;
