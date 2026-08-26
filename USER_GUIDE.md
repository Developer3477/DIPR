# DIPR — Complete User Guide
## Digital IP Registry & Ownership Verification — Every Feature Explained

This guide explains **how to use every page**, how wallet + chain works, how to add testnet, get test tokens, register, verify, and demo all 30 acceptance criteria.

---

## 1. Prerequisites

### Install MetaMask
1. Go to https://metamask.io/download/
2. Install extension for Chrome/Brave/Firefox
3. Create wallet → **SAVE SEED PHRASE SECURELY** (never share)
4. Set password

### Why MetaMask?
- DIPR uses **real** injected wallet via `ethers.BrowserProvider(window.ethereum)` (EIP-1193)
- **No demo wallets**, no `Wallet.createRandom()`, no private keys in localStorage/sessionStorage
- Your MetaMask address IS your on-chain identity

---

## 2. Add Polygon Amoy Testnet

DIPR runs on **Polygon Amoy** (not Mainnet, not Mumbai deprecated).

**Network Details:**
- Name: Polygon Amoy
- RPC URL: https://rpc-amoy.polygon.technology (or Alchemy/Infura Amoy RPC)
- Chain ID: 80002
- Currency Symbol: POL (not MATIC)
- Explorer: https://amoy.polygonscan.com

**Two ways to add:**

#### Automatic (Recommended)
1. Open DIPR website → Click **Connect Wallet**
2. If wrong network, UI shows yellow badge `Wrong Network (chainId)` + **Switch to Amoy** button
3. Click Switch → MetaMask pops up → **Approve** → chain auto-added

#### Manual
1. MetaMask → Top dropdown (Ethereum Mainnet) → **Add Network** → **Add a network manually**
2. Fill:
   - Network Name: Polygon Amoy
   - New RPC URL: https://rpc-amoy.polygon.technology
   - Chain ID: 80002
   - Currency Symbol: POL
   - Block Explorer: https://amoy.polygonscan.com
3. Save → Switch to Amoy

---

## 3. Get Free Test POL

You need test POL to pay gas for registration (minting NFT).

1. Go to https://faucet.polygon.technology/
2. Connect wallet (optional) or paste your address `0x...`
3. Select **Polygon Amoy** network
4. Select token **POL**
5. Solve captcha → **Submit** → Wait 1-2 mins → Check MetaMask balance (should be 0.5 POL)

Alternative faucets:
- https://www.alchemy.com/faucets/polygon-amoy
- https://faucet.quicknode.com/polygon/amoy

---

## 4. Environment Setup (If Running Locally)

```bash
unzip DIPR-complete.zip
cd DIPR
npm install
cp .env.example .env
```

Edit `.env`:
```
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
VITE_CHAIN_ID=80002
VITE_RPC_URL=https://rpc-amoy.polygon.technology
VITE_CONTRACT_ADDRESS=0x... # after deploy, see deployments/amoy.json or src/lib/contractConfig.js
VITE_BLOCK_EXPLORER_URL=https://amoy.polygonscan.com
VITE_IPFS_GATEWAY=https://gateway.pinata.cloud/ipfs/
```

Supabase backend (for real IPFS):
- Create Supabase project → SQL Editor → Run `supabase/migrations/001_initial_schema.sql`
- Edge Functions: `supabase functions deploy upload-ipfs` + `verify-wallet`
- Secrets: `supabase secrets set PINATA_JWT=your_jwt` (from pinata.cloud → API Keys → JWT)
- Never put PINATA_JWT in VITE_ (frontend) — it goes via Edge Function proxy

Deploy contract:
```bash
npx hardhat compile # or node scripts/compile-smart.js if offline
npx hardhat run scripts/deploy.js --network amoy
# → prints Contract Address, Tx, Explorer link, auto-writes src/lib/contractConfig.js
```

Then:
```bash
npm run dev # http://localhost:5173
```

---

## 5. Connecting Wallet on Website

1. Open https://5173-...e2b.app or localhost:5173
2. Top-right → **Connect Wallet** → MetaMask pops up → Select account → Connect
3. UI shows:
   - Address badge `0x1234...abcd` + gradient avatar
   - Network badge: green `Polygon Amoy` if correct, red `Wrong Network` if not
   - If wrong → Click **Switch to Amoy** → Approve in MetaMask
4. Wallet listeners:
   - Change account in MetaMask → UI auto-updates
   - Change network → UI shows warning
   - Disconnect → Click X icon in navbar

**Troubleshooting:**
- "MetaMask not found" → Install extension, refresh
- "No accounts" → Unlock MetaMask
- "Wrong network" → Switch button or manually switch to Amoy 80002

---

## 6. Home Page

**URL:** `/`

Shows:
- Hero: "Digital IP Registry & Ownership Verification" + badges ON-CHAIN, IPFS, POLYGON AMOY
- Buttons: Register IP, Verify Ownership, Browse Registry
- Stats: Total Registered (from Supabase), Latest Block (from RPC), Chain ID
- Architecture diagram (5 steps):
  01 File Fingerprint (Browser SHA-256)
  02 IPFS Storage (File + Metadata JSON via secure backend)
  03 Blockchain Registration (ERC-721, soulbound, revocation)
  04 Wallet Ownership (MetaMask, ownerOf authoritative)
  05 Public Verification (hash match, owner match, explorer)
- Trust Layers: DATABASE = Index, IPFS = Content, BLOCKCHAIN = Ownership (blockchain authoritative)
- Features grid: Real Wallet, Soulbound, Real IPFS, Verification, Certificates+QR, Disputes, Lineage, Royalties
- Contract info + explorer link
- Disclaimer (legal)

---

## 7. Register IP Page

**URL:** `/register` — **Core flow, 11 steps**

### Step-by-step:

**01 File & Fingerprint**
- Drag & drop file or click to browse (any type: PDF, PNG, MP4, etc.)
- Browser calculates SHA-256 locally via `SubtleCrypto` → shows `0x...` hex (bytes32)
- **No upload yet**, hash is local
- App checks duplicate:
  - Calls `isContentHashRegistered(contentHash)` on-chain via `JsonRpcProvider`
  - Also checks Supabase `ip_registry` by content_hash
  - If exists → Red warning "Already Registered as token #X" + link to view existing → **Cannot register duplicate** (contract also rejects)

**02 IP Metadata Form**
- Title* (e.g., "My Original Artwork - Genesis")
- Description* (detailed)
- IP Type: Original Work, Derivative, Remix, Adaptation, Translation, Compilation, Software, Artwork, Music, Literature, Research, Patent Disclosure, Other
- License: All Rights Reserved, MIT, Apache-2.0, GPL-3.0, CC-BY-4.0, CC-BY-SA-4.0, CC-BY-NC-4.0, CC0-1.0, Proprietary, Custom
- Jurisdiction: IN - India, US, GB, EU, JP, SG, AE, Global, Other
- Version: 1.0
- Creator Name: your name/pseudonym (wallet address auto-recorded as on-chain owner)
- Tags: comma separated
- **EIP-5192 Soulbound Token** checkbox:
  - If checked → token non-transferable, enforced in contract `_update` override, emits `Locked` event
  - If unchecked → transferable ERC-721

**Contributors & Ownership**
- Add rows: Name, Wallet 0x..., Role, Share %
- Validation: total must be 100%
- Duplicate addresses blocked in UI
- Saved to Supabase `contributors` table (not on-chain for MVP)

**Submit → Transaction Progress (7 steps)**

UI shows `TransactionProgress` component:

1. **Preparing Transaction** — validating inputs, checking duplicate again
2. **Uploading File to IPFS** — via `uploadFileToIPFS()` → POST to Supabase Edge Function `/functions/v1/upload-ipfs` with file → Edge Function uses PINATA_JWT to pin to Pinata → returns real CID (never fake)
3. **Uploading Metadata to IPFS** — creates JSON:
   ```json
   {
     "name": "Title",
     "description": "...",
     "contentHash": "0x...",
     "creator": "Name",
     "creatorAddress": "0xWallet...",
     "ipType": "Original Work",
     "jurisdiction": "IN - India",
     "version": "1.0",
     "license": "All Rights Reserved",
     "fileName": "art.png",
     "fileSize": 12345,
     "fileCid": "Qm...",
     "soulbound": false,
     "tags": ["art"],
     "registeredAt": "2025-08-26T...",
     "application": "DIPR",
     "schemaVersion": "1.0",
     "attributes": [...]
   }
   ```
   Uploaded via Edge Function → returns metadata CID
4. **Waiting for Wallet Confirmation** — MetaMask pops up → shows `registerIP(bytes32, string, string, bool)` → gas estimation → Confirm
5. **Transaction Submitted** — tx hash `0x...` shown, link to PolygonScan
6. **Waiting for Confirmation** — mining on Amoy (2-5 secs)
7. **Confirmed On-Chain** — receipt has blockNumber, gasUsed, tokenId extracted from `IPRegistered` event

**If any step fails:**
- No fake success, shows exact failed step + error message
- Allow retry
- Avoid duplicate registrations

**Success Screen:**
- Token ID #X (big)
- Content Hash `0x...`
- File CID `Qm...` + `ipfs://Qm...`
- Metadata CID + URI
- Transaction Hash + Block Number
- Contract Address
- Buttons: View Certificate, Verify Ownership, Register Another
- Links: View on PolygonScan (tx + contract)

**Supabase Indexing (non-critical, chain authoritative):**
- Saves to `ip_registry` table: token_id, content_hash, metadata_uri, file_cid, metadata_cid, owner_address (your wallet lowercased), creator_address, title, description, ip_type, jurisdiction, license, version, soulbound, transaction_hash, block_number, contract_address, chain_id, file_name, file_size, tags
- Saves contributors + royalty splits (if provided)
- Adds audit log: action=registration, actor_wallet, token_id, tx_hash, details

**What is stored where:**
- Blockchain (authoritative): tokenId, owner, contentHash, metadataURI, jurisdiction, soulbound, revoked, timestamp
- IPFS (content truth): original file + metadata JSON
- Supabase (index): searchable metadata, contributors, disputes, lineage, etc.

---

## 8. Registry / Lookup Page

**URL:** `/lookup`

Shows all registered IPs from Supabase index.

**Search & Filters:**
- Search input: title, hash, owner, token ID (uses `ilike` query)
- IP Type filter, Jurisdiction filter, Soulbound filter (All / Soulbound Only / Transferable Only)
- Click Search → reloads

**Each Card Shows:**
- Token ID #X + badges: SOULBOUND or TRANSFERABLE, REVOKED or ACTIVE, IPFS, IP Type, Jurisdiction, License
- Title, Description (truncated)
- Content Hash (first 18 chars) + Owner (first 12 chars)
- **Chain Mismatch Warning** (if any): If on-chain owner != DB owner, shows yellow warning "CHAIN MISMATCH - BLOCKCHAIN AUTHORITATIVE" + chain owner vs DB owner, and revoked mismatch — blockchain is source of truth
- Buttons: Verify →, Certificate, Scan ↗ (PolygonScan tx link)
- Date + ON-CHAIN indicator (green pulse)

**Empty State:** No records → prompt to Register IP

---

## 9. Verify Page

**URL:** `/verify` or `/verify?tokenId=1`

Has **two distinct modes**:

### A. Blockchain Ownership Verification
- Input: Token ID (e.g., 1) → Click Verify
- Reads directly from blockchain via `JsonRpcProvider`:
  - `ownerOf(tokenId)` → current owner
  - `getRecord(tokenId)` → contentHash, metadataURI, jurisdiction, registeredAt, soulbound, revoked
  - `tokenURI(tokenId)` → metadata URI
  - `locked(tokenId)` → soulbound locked?
- Also fetches IPFS metadata JSON via gateway
- Compares connected wallet with ownerOf:
  - If match → green badge "YOU OWN THIS" + "✓ MATCH"
  - If not → red "NOT YOURS" + "✕ MISMATCH"
- Shows:
  - BLOCKCHAIN OWNER (full address)
  - CONNECTED WALLET
  - MATCH status
  - CONTRACT (address from env)
  - NETWORK (Amoy 80002)
  - TOKEN ID
  - CONTENT HASH
  - JURISDICTION
  - SOULBOUND/TRANSFERABLE badge
  - REVOKED/ACTIVE badge
  - METADATA URI
  - REGISTERED AT (timestamp → human date)
  - Explorer links: View Contract on PolygonScan
  - IPFS metadata JSON (pretty printed)
  - Link to Certificate

### B. File Authenticity
- Below or right side: File drop
- Upload file → calculates SHA-256 locally
- Shows calculated hash
- If token already verified (chainRecord exists):
  - Compares uploaded hash with on-chain contentHash
  - If equal → ✅ MATCH - File Authentic (green, shows hash)
  - If not equal → ❌ DOES NOT MATCH (red, shows expected vs got)
- Proves uploaded bytes correspond to registered content hash
- If no token entered yet → yellow prompt "Enter Token ID on left first"

**Use Cases:**
- Prove you own token #X
- Prove file is original registered file
- Detect modified file

---

## 10. Dashboard Page

**URL:** `/dashboard` (requires wallet connected)

Shows **your** IPs:
- Stats: Your IPs count, Total Registry, Soulbound count, Contract address
- Grid of your tokens (filtered by owner_address or creator_address = your wallet lowercased)
- For each:
  - Token ID + SOULBOUND/TRANSFERABLE + REVOKED
  - Title, IP Type, Jurisdiction
  - **On-chain Owner Check**: calls `getRecordOnChain(tokenId)` → shows chain owner, compares with your address → green "You own this on-chain" or red "Ownership changed on-chain - chain authoritative"
  - Buttons: Verify, Certificate, Scan ↗

**Authority Note:** Explains blockchain is authoritative via `ownerOf`, Supabase is only index.

---

## 11. Lineage Page

**URL:** `/lineage`

Shows IP derivation graph: Parent → Current → Children

**Left:**
- Explore: Input Token ID → Load → shows lineage
- Add Relationship Form:
  - Child Token ID (current IP)
  - Parent Token ID (source IP)
  - Relationship Type: parent, derivative, remix, adaptation, translation, sequel, compilation, sample
  - Notes
  - Submit → validates both tokens exist on-chain via `getRecordOnChain` → saves to Supabase `lineage` table
- Recent Registry list (quick links to verify)

**Right:**
- Current IP big badge Token #X
- Parents list (⬆): each shows parent token ID, relationship type, notes, View → link
- Children / Derivatives list (⬇): same
- If no parents → "No parents - Genesis IP"
- If no children → "No derivatives yet"

**Use:** Track remix, adaptation, sequel, etc., with cryptographic reference to parent token.

---

## 12. Disputes Page

**URL:** `/disputes`

**Left: File a Dispute**
- Token ID* (must exist on-chain)
- Reason* (describe infringement/claim)
- Evidence (private, will be hashed) — text area, e.g., legal evidence description
- Submit → flow:
  - Fetch on-chain record for tokenId to get contentHash
  - Hash evidence via SHA-256 (not storing raw evidence on public blockchain)
  - Calls `createDispute()` → saves to Supabase `disputes` table: token_id, claimant_wallet (your address), reason, evidence_hash (SHA-256), evidence_url (null for MVP, could be private storage), contract_address, chain_id, content_hash, status=filed
- Shows "Dispute filed - evidence hash anchored"

**How Disputes Work:**
- Disputes reference tokenId, contract, owner, claimant wallet, content hash, evidence hash, timestamp
- Evidence files stored privately or controlled storage, NOT directly on public blockchain
- Hash evidence, anchor hash, preserve audit history
- Status workflow: filed → reviewed → resolved / dismissed (application-managed)
- Blockchain only for immutable anchors that matter

**Right: All Disputes**
- List of disputes from Supabase, ordered by created_at desc
- Each shows: Token #X, status badge (FILED/WARNING, RESOLVED/VERIFIED, DISMISSED/DANGER, REVIEWED/INFO), reason, claimant wallet, content hash, evidence hash (anchored), contract, chain, date
- Buttons: Mark Reviewed, Resolve, Dismiss → calls `updateDisputeStatus` → updates reviewer_wallet (your address), reviewer_notes, status, updated_at

---

## 13. Audit Page

**URL:** `/audit`

Shows audit trail.

**Left: Filter + Explanation**
- Filter by Token ID (optional) → Filter button → loads logs
- Clear filter
- Explanation:
  - Application Audit Hash Chain (secondary, hash-linked logs for UI, NOT described as blockchain)
  - On-chain Immutable Registry (actual blockchain registration authoritative for ownership, content hash, timestamp, revocation)
- Note: Audit logs kept for registration, verification, dispute filed/reviewed/resolved/dismissed, license creation, contributor changes, ownership transfer detected, revocation. Include action, actor wallet, timestamp, token, tx hash. Append-only.

**Right: Logs**
- List of audit_logs from Supabase, ordered desc, limit 200
- Each shows: action badge (REGISTRATION=verified, dispute=warning, revocation=danger), Token #X, actor wallet, time, tx hash link to PolygonScan, hash + prev_hash (hash-chain), details JSON snippet
- Refresh button

---

## 14. Certificate Page

**URL:** `/certificate/:tokenId` e.g., `/certificate/1`

Generates verifiable certificate.

**Reads:**
- On-chain record via `getRecordOnChain(tokenId)` → owner, contentHash, metadataURI, jurisdiction, registeredAt, soulbound, revoked
- Supabase record via `getIPByTokenId` → title, ip_type, license, file_cid, metadata_cid, transaction_hash, etc.

**Certificate Shows (white background, black text, like official):**
- Header: DIGITAL INTELLECTUAL PROPERTY REGISTRY, CERTIFICATE OF REGISTRATION, DIPR — DIGITAL IP REGISTRY & OWNERSHIP VERIFICATION
- Left column:
  - Certificate Number: DIPR-80002-tokenId-registeredAt
  - Token ID #X
  - IP Title
  - IP Type
  - Creator (wallet truncated)
  - Registered Wallet (full truncated)
  - Content Hash (truncated)
  - IPFS CID (truncated)
- Right column:
  - Contract Address (truncated)
  - Blockchain Network: Polygon Amoy (80002)
  - Registration Timestamp (human date)
  - Transaction Hash (truncated)
  - Soulbound / Transferable (colored)
  - Revoked / Active (colored)
  - License
  - Jurisdiction
- Footer:
  - Disclaimer (legal)
  - Verify at: `https://yourapp.com/verify?tokenId=X`
  - Explorer: `https://amoy.polygonscan.com/address/0x...`
  - Content hash full
  - QR Code (using qrcode.react) → points to verification URL `window.location.origin/verify?tokenId=X` — scan to verify
  - Generated timestamp, Application: DIPR v1.0, Schema 1.0, Contract, Chain, Token
  - Signature line: DIPR Registry Authority, Polygon Amoy, ERC-721, EIP-5192

**Buttons:**
- View Contract on PolygonScan ↗
- View Tx ↗ (if available)
- Print Certificate (window.print)

---

## 15. Contributors & Royalty Page

**URL:** `/contributors`

Manages contributors and royalty splits (application-managed for MVP).

**Left: Select IP + Current**
- Dropdown: Choose Token ID from registry
- Shows current contributors: name, role, wallet, share_percentage
- Shows current royalty splits: recipient wallet, percentage
- Note: For MVP, royalty splits remain in application DB, not auto-paid on-chain unless ERC-2981 + payment splitter implemented. Distinguish metadata vs actual payment.

**Right: Edit**
- Edit Contributors: rows of Name, Wallet 0x..., Role, Share %, Remove X, + Add, Save Contributors → validates total 100% → calls `addContributors` → deletes existing then inserts new
- Edit Royalty Splits: Recipient wallet, Percentage, Remove, + Add, Save Royalties → validates 100%

**Validation:**
- Total must be 100%
- Wallet addresses must be valid (ethers.isAddress)
- Duplicate addresses blocked

---

## 16. Blockchain Details (For Demo)

**Contract:** `DIPRRegistry.sol`
- Deployed on Amoy 80002
- Address in `.env` `VITE_CONTRACT_ADDRESS` and `src/lib/contractConfig.js`
- ABI in `src/lib/contract.json` + `contractConfig.js`
- Explorer: `https://amoy.polygonscan.com/address/0xYourContract`

**Key Functions:**
- `registerIP(bytes32 contentHash, string metadataURI, string jurisdiction, bool soulbound)` → returns tokenId, mints to msg.sender, stores record, emits IPRegistered, reverts if duplicate
- `ownerOf(tokenId)` → authoritative owner
- `getRecord(tokenId)` → full struct
- `tokenURI(tokenId)` → metadataURI (ipfs://CID)
- `locked(tokenId)` → soulbound?
- `revokeIP(tokenId)` → onlyOwner, sets revoked=true, emits IPRevoked, never burns
- `isContentHashRegistered(bytes32)` → (bool exists, uint256 tokenId)
- `totalSupply()`, `nextTokenId()`

**Soulbound Enforcement:**
- Override `_update(address to, uint256 tokenId, address auth)` → if from!=0 && to!=0 (not mint/burn) and record.soulbound → revert TokenIsSoulbound
- Also blocks revoked transfers → revert TokenIsRevoked
- Emits Locked event on mint if soulbound

**Security:**
- Uses OpenZeppelin Ownable, ERC721, ERC721URIStorage
- No tx.origin, no arbitrary owner rewrite, no private keys
- Duplicate prevention on-chain authoritative

---

## 17. IPFS Details

**Real IPFS, not fake:**
- File upload: Browser → FormData → POST to `https://your-supabase.supabase.co/functions/v1/upload-ipfs` with Bearer anon key → Edge Function checks PINATA_JWT secret → POST to `https://api.pinata.cloud/pinning/pinFileToIPFS` → returns CID
- Metadata JSON upload: similar but to `pinJSONToIPFS`
- Returns: cid, ipfsUri `ipfs://CID`, gatewayUrl `https://gateway.pinata.cloud/ipfs/CID`
- Frontend never sees PINATA_JWT
- Gateway for display: `VITE_IPFS_GATEWAY` (e.g., `https://gateway.pinata.cloud/ipfs/` or dedicated)
- Validation: `isValidCID` checks Qm... or bafy...

**If Supabase not configured:**
- App shows warning "Supabase not configured — indexing, disputes, lineage will use offline mode"
- IPFS upload will fail with clear error "Supabase not configured" or "Edge Function not deployed" — no fake CID generated

---

## 18. Supabase Role

**Supabase = index/cache, NOT authoritative**

Handles:
- searchable metadata (title, description, tags)
- contributors, licenses, disputes, evidence hashes, audit UI, lineage, royalty splits, certificate records, application indexing, optional user/profile data, auth nonces

**Blockchain = authoritative:**
- token ownership, immutable content hash, registration timestamp, token ID, contract identity, IPFS metadata reference, soulbound enforcement, revocation, transfer history

**Where disagree:** Mark blockchain value as authoritative, surface inconsistency (Lookup page shows yellow warning)

**RLS Fixed:**
- Migration `001_initial_schema.sql` enables RLS, public can read, anon can insert for MVP demo, but updates restricted. For production, use service_role + signature verification in Edge Function.

---

## 19. Wallet Authentication (SIWE-style)

**Flow via Edge Function `verify-wallet`:**
1. User connects wallet
2. Frontend POST to `/functions/v1/verify-wallet?action=nonce` with walletAddress → backend creates nonce UUID + message:
   ```
   DIPR wants you to sign in with your Ethereum account:
   0x...
   Sign this message to authenticate...
   URI: https://yourapp.com
   Chain ID: 80002
   Nonce: uuid-...
   Issued At: ...
   Expiration: ...
   ```
   Stores in `auth_nonces` table
3. User signs message via `signer.signMessage(message)` in MetaMask
4. Frontend POST to `?action=verify` with walletAddress, signature, nonce
5. Backend verifies via `ethers.verifyMessage(message, signature)` → recovers address → compares → marks nonce used, returns verified=true
6. Prevents replay via nonce used/expiry

**Never trust raw wallet address from form field without signature verification.**

---

## 20. Complete Demo Script (30 Steps)

Use this for SIH demo:

1. Open application (Home shows architecture)
2. Connect MetaMask (top-right)
3. Switch to Polygon Amoy (if wrong network, click Switch to Amoy)
4. Go to Register IP
5. Select test file (e.g., PDF) → SHA-256 calculated locally, shown green
6. Duplicate check performed (on-chain + Supabase) → shows Unique
7. Fill metadata: Title, Description, IP Type, License, Jurisdiction, Version, Creator Name, Tags, Soulbound checkbox, Contributors (100%)
8. Click Register On-Chain →
9. Step 1 Preparing → Step 2 Uploading File to IPFS (real CID) → Step 3 Uploading Metadata to IPFS (real CID) → Step 4 Waiting for Wallet → MetaMask pops up → Confirm → Step 5 Submitted (tx hash) → Step 6 Confirming → Step 7 Confirmed (block number, gas)
10. Smart contract mints registry token
11. Transaction mined on Amoy
12. Token ID extracted from IPRegistered event
13. Supabase indexes record (check Lookup page)
14. Certificate generated (View Certificate button)
15. QR code generated (on certificate, scan points to /verify?tokenId=X)
16. Registry page displays IP (Lookup → search your title)
17. PolygonScan transaction link works (click Scan ↗ → shows tx on amoy.polygonscan.com)
18. Verify page: enter tokenId → reads ownerOf(tokenId) → shows BLOCKCHAIN OWNER
19. Connected wallet correctly identified as owner → MATCH green
20. Uploading same file in Verify B section → hash calculated → MATCH ✅ File Authentic
21. Uploading modified file (change 1 byte) → hash mismatch → DOES NOT MATCH ❌
22. Switch to different wallet in MetaMask (non-owner) → Verify page shows MISMATCH red
23. For transferable token: in MetaMask, use Polygonscan or write contract → transferFrom → back to Dashboard → owner check shows new owner (chain authoritative)
24. For soulbound token: try transfer → transaction reverts with TokenIsSoulbound error
25. Revoked token: as contract owner, call revokeIP(tokenId) via Polygonscan or script → token remains visible in Lookup with REVOKED badge, cannot transfer
26. Search/lookup works (search by title, hash, owner)
27. Lineage works: go to Lineage → enter tokenId → add parent relationship → graph shows parent → current → children
28. Disputes workflow: Disputes page → file dispute with tokenId, reason, evidence → evidence hash anchored → status workflow filed→reviewed→resolved/dismissed
29. Audit trail: Audit page → shows logs for registration, verification, dispute, revocation with hash-chain
30. No fake values: check all displayed values are real — tx hash from receipt, CID from Pinata, owner from ownerOf, hash from SubtleCrypto

---

## 21. Troubleshooting

**MetaMask missing:** Install extension, refresh, ensure `window.ethereum` exists
**Wrong network:** Click Switch to Amoy, or manually add chain 80002
**Transaction rejected:** User clicked Reject in MetaMask → UI shows Transaction Failed with exact error → retry
**Transaction reverted Duplicate:** Content hash already exists → shows existing token link
**IPFS upload failed:** Check Supabase Edge Function deployed? PINATA_JWT secret set? Check Edge Function logs in Supabase Dashboard
**Contract unavailable:** Check VITE_CONTRACT_ADDRESS set? RPC URL working? Try https://rpc-amoy.polygon.technology
**Supabase unavailable:** Check VITE_SUPABASE_URL + ANON_KEY, RLS policies, network
**Invalid token:** Token does not exist on-chain → check tokenId, contract address, chain
**Wallet mismatch:** Connected wallet not owner → MISMATCH badge, switch wallet
**Hash mismatch:** File modified → DOES NOT MATCH, shows expected vs got
**Insufficient gas:** Need test POL → get from faucet
**Nonce too low:** Hardhat node automining issue — restart node or wait, or use explicit nonce via `provider.send("eth_getTransactionCount")`
**Build fails:** `npm install --legacy-peer-deps`, check vite.config allowedHosts true
**Preview sandbox not found:** Use LIVE PREVIEW button in Arena for Website process, hard refresh, check sandbox ID `i08xmii89ugkg3kvgjp9r`

---

## 22. Security & Legal Notes

- **No private keys** in localStorage, sessionStorage, IndexedDB, React state, database, VITE_ env
- **No fake** transaction hashes, IPFS CIDs, wallets
- **RLS fixed** — no anon UPDATE/DELETE unrestricted
- **Evidence** hashed, not raw on public chain
- **Legal wording:** Use "Cryptographically verifiable registration", "Immutable timestamped registry record", "Proof of wallet control", "Content integrity verification", "Blockchain-backed ownership record" — NOT "legally proves copyright"
- **Disclaimer:** "DIPR provides a cryptographic registration and verification record. Legal ownership and enforceability may depend on applicable intellectual-property law."

---

## 23. Commands Reference

```bash
npm install
npm run dev # dev server 0.0.0.0:5173
npm run build # production build dist/
npm run preview # preview build

# Contract
npx hardhat compile # needs internet for solc list, or use node scripts/compile-smart.js offline
node scripts/compile-smart.js # offline compile via solc 0.8.24, generates ABI + artifacts
npx hardhat test # 12 tests (needs solc download)
node scripts/test-offline.js # offline test via hardhat node (requires npx hardhat node running)

# Deploy
npx hardhat run scripts/deploy.js --network amoy
# → Contract Address, Deployment Tx, Explorer link, auto-writes src/lib/contractConfig.js

# Supabase
supabase functions deploy upload-ipfs
supabase functions deploy verify-wallet
supabase secrets set PINATA_JWT=... --project-ref ...

# Verify contract on Polygonscan
npx hardhat verify --network amoy 0xContractAddress 0xDeployerAddress
```

---

## 24. What Makes This Production-Grade (Not Demo)

- Real `BrowserProvider`, not `Wallet.createRandom()`
- Real `ownerOf(tokenId)` authoritative, not Supabase field
- Real IPFS upload via secure backend, not `mockIpfsCid()` hash
- Real tx hash from receipt, not `Math.random()`
- Real SHA-256 via SubtleCrypto, not placeholder
- Soulbound enforced in `_update` override, not boolean in DB
- Revocation persists, not delete
- RLS fixed, nonce/challenge auth, evidence hash anchored
- Transaction UX 7 steps, explorer links, QR codes, certificates with real data
- No TODO/FIXME/MOCK in core flows

---

**You are ready to demo DIPR for SIH Hackathon!**

For any issue, check README.md + this guide + contract source + Edge Functions.
