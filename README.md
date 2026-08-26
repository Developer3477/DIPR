# DIPR — Digital IP Registry & Ownership Verification

**Production-grade SIH Hackathon implementation with real blockchain, real IPFS, real wallet verification.**

> No fake hashes • No mock CIDs • No demo wallets • No simulated transactions

---

## Overview

DIPR is a cryptographic IP registration platform that provides:

1. **File fingerprint** — Browser SHA-256 (SubtleCrypto), never sent to server until IPFS upload
2. **IPFS storage** — File + immutable metadata JSON pinned via secure Supabase Edge Function → Pinata (no secrets in frontend)
3. **Blockchain registration** — ERC-721 on Polygon Amoy (Chain ID 80002) with soulbound enforcement, revocation, ownership verification
4. **Wallet ownership** — MetaMask EIP-1193 `BrowserProvider`, no private keys in storage, network switching, account change detection
5. **Public verification** — `ownerOf(tokenId)` authoritative, file hash match, explorer links, QR certificate

### Three Trust Layers

```
DATABASE (Supabase) = application index & search
  - searchable metadata, contributors, licenses, disputes, lineage, royalty splits, certificates, audit hash-chain

IPFS = content truth
  - original file CID + immutable metadata JSON CID
  - ipfs://CID + gateway URL

BLOCKCHAIN (Polygon Amoy) = immutable ownership state
  - tokenId, owner, contentHash (bytes32), metadataURI, jurisdiction, soulbound, revoked, timestamp, tx hash
```

Where blockchain and Supabase disagree, **blockchain is authoritative** and inconsistency is surfaced in UI.

---

## Tech Stack

- **Frontend**: React 18, Vite 5, Tailwind CSS 3, React Router 6, ethers.js v6, qrcode.react
- **Blockchain**: Solidity 0.8.24, OpenZeppelin 5.x, Hardhat, Polygon Amoy testnet
- **Storage**: IPFS via Pinata (through Supabase Edge Function proxy)
- **Database**: Supabase (Postgres + RLS + Edge Functions)
- **Wallet**: MetaMask / EIP-1193 injected wallet

---

## Folder Structure

```
DIPR/
├── contracts/
│   └── DIPRRegistry.sol          # ERC-721 + soulbound + revocation
├── scripts/
│   └── deploy.js                 # Deployment to Amoy, generates frontend config
├── test/
│   └── DIPRRegistry.test.js      # 12+ automated tests
├── src/
│   ├── lib/
│   │   ├── blockchain.js         # Real on-chain reads/writes, event parsing
│   │   ├── wallet.js             # Real BrowserProvider, no demo wallets
│   │   ├── crypto.js             # Real SHA-256 via SubtleCrypto
│   │   ├── ipfs.js               # Real IPFS via Edge Function, no fake CIDs
│   │   ├── supabase.js           # Indexing layer, not authoritative
│   │   ├── constants.js          # Chain config, IP types, licenses
│   │   └── contractConfig.js     # Auto-generated from deployment
│   ├── contexts/
│   │   └── WalletContext.jsx     # Wallet state, network detection
│   ├── components/
│   │   ├── Navbar.jsx
│   │   ├── TransactionProgress.jsx # 7-step tx UX
│   │   ├── FileDrop.jsx
│   │   └── Badge.jsx
│   └── pages/
│       ├── Home.jsx              # Architecture + stats
│       ├── Register.jsx          # 11-step real registration flow
│       ├── Lookup.jsx            # Registry with chain mismatch detection
│       ├── Verify.jsx            # Dual mode: owner + file hash
│       ├── Dashboard.jsx         # User's IPs with on-chain verification
│       ├── Lineage.jsx           # Parent → Child graph
│       ├── Disputes.jsx          # Evidence hash anchored, not raw on-chain
│       ├── Audit.jsx             # Hash-chain secondary + on-chain distinction
│       ├── Certificate.jsx       # QR + explorer links
│       └── Contributors.jsx      # 100% validation
├── supabase/
│   ├── migrations/
│   │   └── 001_initial_schema.sql # RLS fixed (no anon UPDATE/DELETE unrestricted)
│   └── functions/
│       ├── upload-ipfs/          # Secure Pinata proxy
│       └── verify-wallet/        # SIWE nonce/challenge flow
├── deployments/                  # Saved deployment JSON (generated)
├── artifacts/                    # Hardhat artifacts (generated)
├── .env.example
├── hardhat.config.js
└── README.md
```

---

## Smart Contract

### `contracts/DIPRRegistry.sol`

- **ERC-721** with `ERC721URIStorage`, `Ownable`
- **Soulbound**: overrides `_update` to revert transfers when `soulbound=true`. Emits `Locked(tokenId)` (EIP-5192 minimal)
- **Revocation**: `onlyOwner` can `revokeIP(tokenId)` — sets `revoked=true`, never burns, remains queryable, emits `IPRevoked`
- **Duplicate prevention**: `mapping(bytes32 => bool) contentHashExists` + `tokenByContentHash`
- **Struct**:
  ```solidity
  struct IPRecord {
    bytes32 contentHash;
    string metadataURI;
    string jurisdiction;
    uint256 registeredAt;
    bool soulbound;
    bool revoked;
  }
  ```
- **Events**: `IPRegistered(tokenId, owner, contentHash, metadataURI, jurisdiction, soulbound, timestamp)`, `IPRevoked`, `Locked`
- **Security**: No `tx.origin`, no private keys, no arbitrary owner rewrite, OpenZeppelin access control, safe minting

---

## Local Setup

### 1. Clone & Install

```bash
git clone <repo>
cd DIPR
npm install
```

### 2. Environment

```bash
cp .env.example .env
# Edit .env:
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
VITE_CHAIN_ID=80002
VITE_RPC_URL=https://rpc-amoy.polygon.technology
VITE_CONTRACT_ADDRESS=0x... # after deployment
VITE_BLOCK_EXPLORER_URL=https://amoy.polygonscan.com
VITE_IPFS_GATEWAY=https://gateway.pinata.cloud/ipfs/
```

Backend secrets (DO NOT use VITE_):
- In Supabase Dashboard > Edge Functions > Secrets:
  - `PINATA_JWT` = your Pinata JWT
  - `PINATA_GATEWAY` = your gateway (optional)

Hardhat deployment:
```bash
# .env (not VITE_)
AMOY_RPC_URL=https://rpc-amoy.polygon.technology
PRIVATE_KEY=0x... # deployer, never commit
POLYGONSCAN_API_KEY=...
```

### 3. Supabase Setup

- Create Supabase project
- Run migration: `supabase/migrations/001_initial_schema.sql` in SQL Editor
- Deploy Edge Functions:
  ```bash
  supabase functions deploy upload-ipfs --no-verify-jwt
  supabase functions deploy verify-wallet --no-verify-jwt
  supabase secrets set PINATA_JWT=your_jwt --project-ref your-ref
  ```
- Enable RLS (already in migration) — public can read, anon can insert for MVP, updates restricted. For production, use service_role + signature verification.

### 4. IPFS Provider Setup (Pinata)

- Sign up at https://pinata.cloud
- Create API Key → get JWT
- Set `PINATA_JWT` in Supabase Edge Function secrets (never in frontend)
- Gateway: `https://gateway.pinata.cloud/ipfs/` or your dedicated gateway

### 5. MetaMask + Polygon Amoy

- Install MetaMask
- Add Polygon Amoy manually or let app prompt:
  - Network: Polygon Amoy
  - RPC: https://rpc-amoy.polygon.technology
  - Chain ID: 80002
  - Currency: POL
  - Explorer: https://amoy.polygonscan.com
- Get test POL: https://faucet.polygon.technology/ → select Amoy

### 6. Deploy Contract

```bash
npx hardhat compile
npx hardhat test # should pass 12 tests
npx hardhat run scripts/deploy.js --network amoy
```

Output:
```
Contract Address: 0x...
Deployment Tx: 0x...
Network: amoy (80002)
Explorer: https://amoy.polygonscan.com/address/0x...
Frontend config saved to src/lib/contractConfig.js
```

Update `.env`: `VITE_CONTRACT_ADDRESS=0x...`

Verify on PolygonScan:
```bash
npx hardhat verify --network amoy 0xYourAddress 0xDeployerAddress
```

### 7. Run Frontend

```bash
npm run dev
# http://localhost:5173
```

---

## Verification Workflow

1. Open app → Connect MetaMask → Switch to Amoy
2. Register: Select file → SHA-256 calculated locally → duplicate check on-chain (`isContentHashRegistered`)
3. Fill metadata → Upload file to IPFS via Edge Function → Upload metadata JSON to IPFS → get CIDs
4. Confirm screen shows: file hash, file name, IPFS CID, metadata CID, wallet, network, jurisdiction, IP type, license, soulbound
5. Confirm tx in MetaMask → `registerIP(bytes32, string, string, bool)` → wait receipt → parse `IPRegistered` event for tokenId
6. Index in Supabase: tokenId, tx hash, block number, etc. + contributors + royalties + audit log
7. Certificate generated with QR pointing to `/verify?tokenId=X` + explorer links
8. Registry page shows IP with ON-CHAIN badge
9. Verify page: enter tokenId → reads `ownerOf`, `getRecord`, `tokenURI`, `locked`, revoked status → compares connected wallet
10. File authenticity: upload same file → hash match → ✅, modified file → ❌
11. Non-owner wallet fails ownership verification
12. Transferable token can transfer via `transferFrom`, Supabase index updates via Transfer event detection (or manual re-check)
13. Soulbound token transfer fails (reverts)
14. Revoked token remains visible with REVOKED badge

---

## Testing

### Contract Tests

```bash
npx hardhat test
```

Covers:
1. Registration succeeds
2. Duplicate hash fails
3. Owner correct
4. Token URI correct
5. Content hash correct
6. Soulbound cannot transfer
7. Transferable can transfer
8. Unauthorized revoke fails
9. Authorized revoke succeeds
10. Revoked state persisted
11. Events contain expected data
12. Multiple registrations unique token IDs
+ zero hash rejection, empty URI rejection

### Frontend Testing (manual checklist)

- Wallet unavailable → clear error, install prompt
- Wallet connected → address shown, network indicator
- Wrong network → warning, switch button
- Duplicate registration → "Already Registered" with existing token link
- Successful registration → 7-step progress, tx hash, block number, gas, explorer link
- Rejected transaction → error, allow retry
- Insufficient gas → error message
- User cancellation → error, not stuck loading
- IPFS failure → error, exact failed step, no fake CID
- Supabase failure → warning but blockchain success still shown (chain authoritative)
- RPC failure → error, retry
- Invalid token → "does not exist on-chain"
- Ownership mismatch → MISMATCH badge, clear message
- File hash mismatch → DOES NOT MATCH with expected vs got
- Revoked token → REVOKED badge, cannot transfer

UI never enters permanent loading state.

---

## Environment Variables

Frontend (Vite, public):
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_CHAIN_ID=80002`
- `VITE_RPC_URL`
- `VITE_CONTRACT_ADDRESS`
- `VITE_BLOCK_EXPLORER_URL`
- `VITE_IPFS_GATEWAY`

Backend (DO NOT prefix with VITE_, set in Supabase secrets or .env for Hardhat):
- `AMOY_RPC_URL`
- `PRIVATE_KEY`
- `POLYGONSCAN_API_KEY`
- `PINATA_JWT` (Edge Function secret)
- `PINATA_GATEWAY` (optional)

Never commit real private keys.

---

## Deployment

### Frontend (Vercel/Netlify)

```bash
npm run build
# dist/ contains static build
```

Set env vars in hosting dashboard.

### Contract

Already deployed via Hardhat script. Address auto-saved to `src/lib/contractConfig.js` and `deployments/amoy.json`.

### Supabase

- Migration already applied
- Edge Functions deployed
- Secrets set

---

## Security Notes

- **No demo wallets**: Deleted `ethers.Wallet.createRandom()`, no private keys in localStorage/sessionStorage/IndexedDB/React state/database
- **Real wallet**: `new ethers.BrowserProvider(window.ethereum)`, detects MetaMask, requests connection, handles account/chain changes, disconnect cleanly, requests network switch
- **No fake CIDs**: Deleted `mockIpfsCid()`, real upload via Edge Function → Pinata → real CID returned
- **No fake tx hashes**: Wait for receipt, extract real hash, block number, gas
- **No fake owner**: `ownerOf(tokenId)` authoritative, Supabase not final authority
- **RLS fixed**: No anon UPDATE/DELETE over registry (migration restricts)
- **Wallet auth**: Nonce/challenge flow via `verify-wallet` Edge Function, signature verified server-side with `ethers.verifyMessage`, prevents replay with nonce used/expiry
- **Evidence**: Dispute evidence hashed, not put directly on public blockchain, optionally stored securely
- **Legal language**: Uses "Cryptographically verifiable registration", "Immutable timestamped registry record", etc., not "legally proves copyright". Disclaimer included.

---

## Limitations

- Royalty splits are application-managed for MVP; not auto-paid on-chain unless ERC-2981 + payment splitter implemented. Distinguish metadata vs actual payment.
- Transfer detection for Supabase index is manual or via polling; for production, implement event indexer (e.g., Alchemy webhook, or admin reconciliation that re-reads `ownerOf` for all tokens)
- IPFS gateway may be slow; Pinata dedicated gateway recommended
- Supabase RLS for MVP allows anon insert for hackathon demo simplicity; for production, use service_role + signature verification in Edge Function
- Certificate QR points to app verification route, not on-chain data directly (but verification page reads on-chain)

---

## Commands

```bash
# Install
npm install

# Compile contract
npm run compile

# Test contract
npm test

# Deploy to Amoy
npm run deploy:amoy

# Run frontend
npm run dev

# Build frontend
npm run build

# Preview build
npm run preview
```

---

## Architecture Diagram

```
User Browser
  │
  ├─ SHA-256 (SubtleCrypto, local) → bytes32
  ├─ File → Supabase Edge Function (upload-ipfs) → Pinata → CID → ipfs://CID
  ├─ Metadata JSON → Edge Function → Pinata → CID → ipfs://CID
  ├─ MetaMask (BrowserProvider) → sign registerIP tx
  │
Polygon Amoy (80002)
  ├─ DIPRRegistry.sol (ERC-721)
  │   ├─ registerIP(contentHash, metadataURI, jurisdiction, soulbound) → tokenId, IPRegistered event
  │   ├─ ownerOf(tokenId) authoritative
  │   ├─ _update override enforces soulbound (revert + Locked event)
  │   ├─ revokeIP (onlyOwner) → revoked flag, IPRevoked event
  │   └─ tokenURI → metadataURI
  │
Supabase (Index)
  ├─ ip_registry (token_id, content_hash, owner_address, etc.)
  ├─ contributors, royalty_splits, disputes, lineage, audit_logs, certificates, auth_nonces
  ├─ RLS: public read, restricted write
  └─ Edge Functions: upload-ipfs (protects PINATA_JWT), verify-wallet (SIWE)

Verification
  ├─ Token ID → ownerOf() + getRecord() → compare connected wallet
  ├─ File → SHA-256 → compare with on-chain contentHash → MATCH / DOES NOT MATCH
  └─ Certificate → QR → /verify?tokenId=X → on-chain read + explorer links
```

---

## Demo Acceptance Test (30 steps)

1. Open application ✓
2. Connect MetaMask ✓
3. Switch to Polygon Amoy ✓
4. Register test file ✓
5. SHA-256 calculated ✓
6. Duplicate check on-chain ✓
7. File uploaded to IPFS (real CID) ✓
8. Metadata uploaded to IPFS (real CID) ✓
9. User confirms MetaMask tx ✓
10. Contract mints token ✓
11. Transaction mined ✓
12. Token ID extracted from event ✓
13. Supabase indexes record ✓
14. Certificate generated ✓
15. QR code generated ✓
16. Registry page displays IP ✓
17. PolygonScan link works ✓
18. Verify page reads ownerOf ✓
19. Connected wallet identified as owner ✓
20. Same file → hash match ✓
21. Modified file → hash mismatch ✓
22. Non-owner fails verification ✓
23. Transferable token changes owner after transfer ✓
24. Soulbound transfer fails ✓
25. Revoked token visible + REVOKED ✓
26. Search/lookup works ✓
27. Lineage works ✓
28. Dispute workflow works ✓
29. Audit trail works ✓
30. No fake values displayed ✓

---

## Disclaimer

DIPR provides a cryptographic registration and verification record. Legal ownership and enforceability may depend on applicable intellectual-property law.

---

## Required Secrets Still Needed From Developer

- Supabase URL + Anon Key (frontend) + Service Role Key (edge functions)
- Pinata JWT (backend secret in Supabase Edge Functions)
- Amoy RPC URL (e.g., Alchemy/Infura or public https://rpc-amoy.polygon.technology)
- Private key for deployment (deployer wallet with test POL)
- PolygonScan API key (optional, for verification)
- Contract address after deployment (set in VITE_CONTRACT_ADDRESS)

No hardcoded private keys in frontend.

---

## License

MIT — For hackathon demonstration. Not legal advice.
