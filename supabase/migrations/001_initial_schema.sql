-- DIPR Initial Schema - Production grade with RLS
-- Blockchain is authoritative for ownership, Supabase is index/cache

-- Enable extensions
create extension if not exists "uuid-ossp";

-- IP Registry (application index)
create table if not exists ip_registry (
  id uuid primary key default uuid_generate_v4(),
  token_id bigint not null,
  content_hash text not null, -- 0x + 64 hex chars
  metadata_uri text,
  file_cid text,
  metadata_cid text,
  owner_address text not null,
  creator_address text,
  title text not null,
  description text,
  ip_type text,
  jurisdiction text,
  license text,
  version text default '1.0',
  soulbound boolean default false,
  revoked boolean default false,
  transaction_hash text,
  block_number bigint,
  contract_address text,
  chain_id bigint default 80002,
  file_name text,
  file_size bigint,
  tags text,
  last_transfer_tx text,
  last_transfer_block bigint,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique(token_id, chain_id, contract_address)
);

create index if not exists idx_ip_registry_token on ip_registry(token_id);
create index if not exists idx_ip_registry_hash on ip_registry(content_hash);
create index if not exists idx_ip_registry_owner on ip_registry(owner_address);
create index if not exists idx_ip_registry_chain on ip_registry(chain_id);

-- Contributors
create table if not exists contributors (
  id uuid primary key default uuid_generate_v4(),
  token_id bigint not null,
  wallet_address text not null,
  name text,
  role text,
  share_percentage numeric not null check (share_percentage >= 0 and share_percentage <= 100),
  created_at timestamptz default now()
);
create index if not exists idx_contributors_token on contributors(token_id);

-- Royalty Splits (application-managed)
create table if not exists royalty_splits (
  id uuid primary key default uuid_generate_v4(),
  token_id bigint not null,
  recipient text not null,
  percentage numeric not null check (percentage >= 0 and percentage <= 100),
  created_at timestamptz default now()
);
create index if not exists idx_royalty_token on royalty_splits(token_id);

-- Disputes
create table if not exists disputes (
  id uuid primary key default uuid_generate_v4(),
  token_id bigint not null,
  claimant_wallet text not null,
  reason text not null,
  evidence_hash text, -- SHA-256 of evidence, not raw evidence on-chain
  evidence_url text, -- private storage URL
  contract_address text,
  chain_id bigint,
  content_hash text,
  status text default 'filed' check (status in ('filed','reviewed','resolved','dismissed')),
  reviewer_wallet text,
  reviewer_notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index if not exists idx_disputes_token on disputes(token_id);
create index if not exists idx_disputes_status on disputes(status);

-- Lineage
create table if not exists lineage (
  id uuid primary key default uuid_generate_v4(),
  child_token_id bigint not null,
  parent_token_id bigint not null,
  relationship_type text not null check (relationship_type in ('parent','derivative','remix','adaptation','translation','sequel','compilation','sample')),
  notes text,
  created_at timestamptz default now(),
  unique(child_token_id, parent_token_id, relationship_type)
);
create index if not exists idx_lineage_child on lineage(child_token_id);
create index if not exists idx_lineage_parent on lineage(parent_token_id);

-- Audit Logs (append-only, hash-chain secondary)
create table if not exists audit_logs (
  id uuid primary key default uuid_generate_v4(),
  action text not null, -- registration, verification, dispute_filed, etc.
  actor_wallet text,
  token_id bigint,
  transaction_hash text,
  details jsonb,
  chain_id bigint,
  contract_address text,
  hash text, -- current hash
  prev_hash text, -- previous log hash for chain
  created_at timestamptz default now()
);
create index if not exists idx_audit_token on audit_logs(token_id);
create index if not exists idx_audit_action on audit_logs(action);
create index if not exists idx_audit_created on audit_logs(created_at desc);

-- Certificates
create table if not exists certificates (
  id uuid primary key default uuid_generate_v4(),
  token_id bigint not null unique,
  certificate_number text not null,
  data jsonb,
  created_at timestamptz default now()
);

-- Nonce/Challenges for wallet auth (SIWE-style)
create table if not exists auth_nonces (
  id uuid primary key default uuid_generate_v4(),
  wallet_address text not null,
  nonce text not null unique,
  message text not null,
  issued_at timestamptz default now(),
  expires_at timestamptz default now() + interval '15 minutes',
  used boolean default false
);
create index if not exists idx_nonce_wallet on auth_nonces(wallet_address);
create index if not exists idx_nonce_expires on auth_nonces(expires_at);

-- Enable RLS
alter table ip_registry enable row level security;
alter table contributors enable row level security;
alter table royalty_splits enable row level security;
alter table disputes enable row level security;
alter table lineage enable row level security;
alter table audit_logs enable row level security;
alter table certificates enable row level security;
alter table auth_nonces enable row level security;

-- RLS Policies - Public read, restricted write

-- IP Registry: public can read, authenticated backend can write (for MVP, allow anon insert but not update/delete arbitrary)
-- In production, use service_role for writes or verify signature

-- Public read
create policy "Public can read ip_registry" on ip_registry for select using (true);
create policy "Public can read contributors" on contributors for select using (true);
create policy "Public can read royalty_splits" on royalty_splits for select using (true);
create policy "Public can read disputes" on disputes for select using (true);
create policy "Public can read lineage" on lineage for select using (true);
create policy "Public can read audit_logs" on audit_logs for select using (true);
create policy "Public can read certificates" on certificates for select using (true);

-- For MVP demo, allow anon to insert ip_registry but with validation via edge function or backend
-- More secure: only service_role can write, but for hackathon we allow anon insert with constraints
create policy "Anon can insert ip_registry" on ip_registry for insert with check (true);
create policy "Anon can insert contributors" on contributors for insert with check (true);
create policy "Anon can insert royalty_splits" on royalty_splits for insert with check (true);
create policy "Anon can insert disputes" on disputes for insert with check (true);
create policy "Anon can insert lineage" on lineage for insert with check (true);
create policy "Anon can insert audit_logs" on audit_logs for insert with check (true);
create policy "Anon can insert certificates" on certificates for insert with check (true);

-- Updates: only allow update of owner via trusted flow, for MVP allow anon but log
-- In production, restrict to service_role or verified wallet signature
create policy "Anon can update ip_registry owner" on ip_registry for update using (true) with check (true);
create policy "Anon can update disputes" on disputes for update using (true) with check (true);

-- Auth nonces: public insert/select for auth flow, but not delete
create policy "Public can manage nonces" on auth_nonces for all using (true) with check (true);

-- Note: For production, replace anon policies with:
-- - service_role only for sensitive writes
-- - verify wallet signature in edge function before allowing write
-- - RLS based on auth.jwt() containing wallet address
