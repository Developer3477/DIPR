# DIPR Troubleshooting — Fixing Your Issues

## Issue 1: MetaMask "Unable to connect to Polygon Amoy" / "Could not fetch chain ID. Is your RPC URL correct?"

**Screenshot you showed:** Edit network → Default RPC URL → Polygon Amoy rpc-amoy.polygon.technology → red error "Could not fetch chain ID"

**Root Cause:**
- `https://rpc-amoy.polygon.technology` is official but sometimes down, slow, or blocked in your region/ISP
- MetaMask tries to fetch chain ID via RPC, if fails → shows this error, cannot add/switch network

**Fix — Use Fallback RPCs:**

1. In MetaMask → Settings → Networks → Click Polygon Amoy → Edit
2. Replace RPC URL with one of these (try one by one, Save after each):

**Most Reliable Fallbacks:**
```
https://polygon-amoy-bor-rpc.publicnode.com
https://rpc.ankr.com/polygon_amoy
https://polygon-amoy.drpc.org
https://polygon-amoy.blockpi.network/v1/rpc/public
https://1rpc.io/polygon/amoy
https://rpc-amoy.polygon.technology (original, try again)
```

**Best for India region (your location Mumbai):**
- `https://polygon-amoy-bor-rpc.publicnode.com` — PublicNode, very reliable
- `https://rpc.ankr.com/polygon_amoy` — Ankr, global
- `https://1rpc.io/polygon/amoy` — 1RPC, privacy, often works when others blocked

**Get Free Private RPC (More Reliable):**
- **Alchemy:** https://www.alchemy.com/ → Sign up → Create App → Chain: Polygon Amoy → Copy HTTPS URL → Paste into MetaMask RPC
- **Infura:** https://www.infura.io/ → Create Project → Polygon Amoy → Copy RPC
- **QuickNode:** https://www.quicknode.com/ → Free endpoint for Amoy

**Steps in MetaMask:**
1. Settings → Networks → Add Network → Add manually
2. Network Name: Polygon Amoy
3. RPC URL: Paste fallback (e.g., https://polygon-amoy-bor-rpc.publicnode.com)
4. Chain ID: 80002
5. Currency Symbol: POL
6. Explorer: https://amoy.polygonscan.com
7. Save → Should not show "Could not fetch chain ID" now

**In DIPR App:**
- I updated `src/lib/constants.js` to have `fallbackRpcs` array
- `src/lib/wallet.js` now tries all RPCs when adding network
- `src/lib/blockchain.js` has `getWorkingProvider()` that tries each RPC until one works
- Home page now shows RPC STATUS with working RPC URL or fallback list if primary fails

**If still fails:**
- Check internet, VPN, firewall
- Try different browser
- Try mobile MetaMask
- Use Hardhat local node for demo: `npx hardhat node` → RPC http://127.0.0.1:8545, Chain ID 31337, Symbol ETH (no POL needed, 10000 ETH free)

---

## Issue 2: Not able to add testnet in MetaMask

**Fix:**
- Update MetaMask to latest version
- Use Chainlist: https://chainlist.org/chain/80002 → Connect Wallet → Add to MetaMask → Approve
- Chainlist uses verified RPCs, often works when manual fails
- Or use automatic add from DIPR app: Connect Wallet → if wrong network → Click "Switch to Amoy" → MetaMask will auto-add with fallback RPCs

**Manual via chainlist.org:**
1. Go to https://chainlist.org/
2. Search "Amoy" or "80002"
3. Find "Polygon Amoy Testnet" → Click "Add to MetaMask"
4. Approve

---

## Issue 3: Polygon Faucet 404 when connecting via GitHub

**Screenshot you showed:** amoy.polygonscan.com/error.html?404 after GitHub verification on faucet.polygon.technology

**Root Cause:**
- Polygon faucet GitHub OAuth sometimes broken, returns 404 after verification
- GitHub account may be new, no activity, or OAuth app issue

**Fixes:**

**Option A: Use Alternative Faucets (No GitHub needed)**
1. **Alchemy Faucet** (Best, no GitHub):
   - https://www.alchemy.com/faucets/polygon-amoy
   - Connect wallet or paste address → Request 0.5 POL → No GitHub, just wallet
2. **QuickNode Faucet:**
   - https://faucet.quicknode.com/polygon/amoy
   - Paste address, solve captcha, get POL
3. **Chainstack Faucet:**
   - https://faucet.chainstack.com/polygon-amoy-faucet
4. **Thirdweb Faucet:**
   - https://thirdweb.com/polygon-amoy-testnet
   - Connect wallet → Claim

**Option B: Fix Polygon Faucet GitHub 404**
1. Try Google login instead of GitHub on faucet.polygon.technology
2. Or try in Incognito, clear cache
3. Ensure GitHub account is verified (email), has some activity, not brand new
4. Try different browser
5. If GitHub still 404, use Alchemy faucet (no verification needed)

**Option C: For Hackathon Demo Without Faucet**
- Use local Hardhat node: `npx hardhat node` → gives 20 accounts with 10000 ETH each (or POL if configured)
- Import private key from hardhat node into MetaMask:
  - Hardhat node prints: Account #0: 0xf39F... Private Key: 0xac09...
  - MetaMask → Import Account → Paste private key → Now you have 10000 ETH for local testing
- Set DIPR .env to local: VITE_RPC_URL=http://127.0.0.1:8545, VITE_CHAIN_ID=31337, VITE_CONTRACT_ADDRESS=deployed local address

---

## Issue 4: PolygonScan shows 404 when redirected from app

**Screenshot you showed:** amoy.polygonscan.com/error.html?404 after clicking View on PolygonScan

**Root Cause:**
- `VITE_CONTRACT_ADDRESS` is empty in your `.env`
- App generates link: `https://amoy.polygonscan.com/address/` + contract address
- If address empty → `https://amoy.polygonscan.com/address/` or `/address/undefined` → PolygonScan returns 404
- Same for tx hash if tx not yet mined or contract not deployed

**Fix:**

**You must deploy contract first:**

1. **Get test POL** from faucet (use Alchemy faucet if GitHub 404)
2. **Set deployment env:**
   ```
   # .env (not VITE_, backend only)
   AMOY_RPC_URL=https://polygon-amoy-bor-rpc.publicnode.com (or working RPC)
   PRIVATE_KEY=0xYourPrivateKeyWithPOL (deployer wallet, never commit, from MetaMask export)
   POLYGONSCAN_API_KEY=... (optional, from polygonscan API keys)
   ```
   Get private key: MetaMask → Account Details → Export Private Key → Enter password → Copy

3. **Deploy:**
   ```bash
   npx hardhat compile # or node scripts/compile-smart.js for offline
   npx hardhat run scripts/deploy.js --network amoy
   ```
   Output will be:
   ```
   === DIPR Registry Deployment ===
   Network: amoy
   Deployer: 0xYourAddress
   Balance: 0.5 POL
   Chain ID: 80002
   Deploying DIPRRegistry...
   ✅ DIPRRegistry deployed!
   Contract Address: 0x1234...abcd
   Deployment Tx: 0xabcd...1234
   Explorer: https://amoy.polygonscan.com/address/0x1234...abcd
   Deployment info saved to deployments/amoy.json
   Frontend config saved to src/lib/contractConfig.js
   ```

4. **Update frontend .env:**
   ```
   VITE_CONTRACT_ADDRESS=0x1234...abcd (paste from output)
   VITE_RPC_URL=https://polygon-amoy-bor-rpc.publicnode.com
   VITE_CHAIN_ID=80002
   ```

5. **Restart dev server:**
   ```bash
   npm run dev
   ```

6. **Now PolygonScan links work:**
   - Contract: https://amoy.polygonscan.com/address/0xYourContract
   - Tx: https://amoy.polygonscan.com/tx/0xYourDeploymentTx

**For local testing without deployment (to avoid 404):**
- The app now has fix in `getExplorerLink()` — if contract not configured, it returns explorer home `https://amoy.polygonscan.com` instead of invalid `/address/` link, to avoid 404
- But you still need contract for real registration — use hardhat node for local demo

**Check current contract config:**
- Open browser console → type `localStorage` or check Home page → Contract section shows address or "Not deployed"
- If shows "Not deployed - Set VITE_CONTRACT_ADDRESS" → you need to deploy

---

## Issue 5: How to Register IP — Deep Step-by-Step

**Full Flow:**

**Prerequisites:**
- MetaMask installed, connected, on Amoy with test POL
- Contract deployed, VITE_CONTRACT_ADDRESS set
- Supabase configured (for IPFS) or you will get IPFS error (real IPFS required)

**Steps:**

1. **Connect Wallet:** Top-right → Connect Wallet → Select account in MetaMask → Approve → Shows address `0x35d3...a230` + green `Polygon Amoy` badge

2. **Go to Register IP:** Click `Register IP →` button or navbar `Register IP`

3. **Select File:** 
   - Drag file into drop zone or click to browse
   - Any file: PDF, image, video, doc, zip, etc.
   - File stays local initially, not uploaded yet

4. **SHA-256 Hashing (Local):**
   - Browser reads file via `file.arrayBuffer()`
   - Calculates SHA-256 via `crypto.subtle.digest("SHA-256", buffer)` — real hash, not mock
   - Converts to hex `0x...` 64 chars → `bytes32` for Solidity
   - Displays hash with badges VERIFIED HASH, BYTES32
   - Example: `0x2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824`

5. **Duplicate Check:**
   - Automatically calls `isContentHashRegistered(contentHash)` on-chain
   - Also checks Supabase `ip_registry` table
   - If duplicate → Red warning "Already Registered as token #X on blockchain" + link to view existing → cannot proceed (contract also reverts)
   - If unique → Green "Unique content - ready to register"

6. **Fill Metadata:**
   - **Title***: e.g., "My Original Artwork - Genesis Collection" → goes to IPFS metadata name + Supabase title for search
   - **Description***: Detailed description → metadata description + Supabase
   - **IP Type**: Select from Original Work, Derivative, Remix, etc. → stored in metadata attributes + Supabase ip_type for filtering
   - **License**: All Rights Reserved, MIT, CC-BY, etc.
   - **Jurisdiction**: IN - India, US, etc. → stored ON-CHAIN as string in IPRecord struct (not just Supabase)
   - **Version**: 1.0
   - **Creator Name**: Your name/pseudonym → metadata creator, but on-chain owner is wallet address (msg.sender)
   - **Tags**: Comma separated e.g., "art, genesis" → for search
   - **Soulbound Checkbox**: If checked → token non-transferable, enforced in contract `_update` override, emits Locked event (EIP-5192), cannot be transferred after minting. If unchecked → transferable ERC-721

7. **Contributors:**
   - Add rows: Name, Wallet 0x..., Role (Creator, Contributor), Share %
   - Must total 100% → UI shows total % badge green if 100%, red if not
   - Validates wallet addresses via `ethers.isAddress`
   - Stored in Supabase `contributors` table (for MVP, not on-chain)

8. **Submit → Transaction Progress (7 steps visible):**
   - **Preparing Transaction**: Validating inputs, checking duplicate again
   - **Uploading File to IPFS**: File → FormData → POST to Supabase Edge Function `https://your-supabase.supabase.co/functions/v1/upload-ipfs` with Bearer anon key → Edge Function uses PINATA_JWT secret (hidden from frontend) → POST to `https://api.pinata.cloud/pinning/pinFileToIPFS` → returns real CID `Qm...` → `ipfs://Qm...` + gateway URL. **No fake CID**, if fails shows exact error.
   - **Uploading Metadata to IPFS**: Creates JSON metadata (see example in guide) → POST to Edge Function → pinJSONToIPFS → returns metadata CID
   - **Waiting for Wallet Confirmation**: MetaMask pops up → shows `registerIP(bytes32 contentHash, string metadataURI, string jurisdiction, bool soulbound)` → gas estimation → Confirm
   - **Transaction Submitted**: Tx hash `0x...` shown, link to PolygonScan, status "Sent to Amoy mempool"
   - **Waiting for Confirmation**: Mining block on Amoy (2-5 seconds)
   - **Confirmed On-Chain**: Receipt has blockNumber, gasUsed, tokenId extracted from IPRegistered event logs

9. **If Fails:**
   - No fake success, shows exact failed step + error message in red
   - Allow retry
   - Common failures: IPFS upload failed (check Supabase Edge Function deployed + PINATA_JWT secret set), Contract not configured (deploy first), Wrong network (switch to Amoy), Insufficient gas (get POL from faucet), User rejected (you clicked Reject in MetaMask), Duplicate (already registered)

10. **Success Screen:**
    - Big green check, "IP Registered On-Chain! Token #X minted on Polygon Amoy"
    - Cards: Token ID, Content Hash, File CID + ipfs://, Metadata CID + URI, Transaction Hash + links View on PolygonScan ↗ + Contract ↗
    - Buttons: View Certificate → goes to `/certificate/X`, Verify Ownership → `/verify?tokenId=X`, Register Another

11. **Supabase Indexing (non-critical, blockchain authoritative):**
    - Saves to `ip_registry` table: token_id, content_hash, metadata_uri, file_cid, metadata_cid, owner_address (your wallet lowercased), creator_address, title, description, ip_type, jurisdiction, license, version, soulbound, transaction_hash, block_number, contract_address, chain_id, file_name, file_size, tags, created_at, updated_at
    - Saves contributors to `contributors` table, royalty splits to `royalty_splits` if provided
    - Adds audit log to `audit_logs`: action=registration, actor_wallet, token_id, transaction_hash, details JSON, chain_id, contract_address, hash (current), prev_hash (previous log hash for hash-chain)

12. **Certificate + Verification:**
    - Click View Certificate → shows official certificate with all fields + QR code pointing to `https://yourapp.com/verify?tokenId=X` → print
    - Registry page (Lookup) shows your IP with ON-CHAIN badge
    - Verify page: enter tokenId → reads ownerOf → shows BLOCKCHAIN OWNER vs CONNECTED WALLET → MATCH green if you own it

**What is stored where (important for demo):**
- Blockchain (authoritative, source of truth for ownership): tokenId, owner via ownerOf, contentHash bytes32, metadataURI ipfs://, jurisdiction string, soulbound bool, revoked bool, registeredAt timestamp, tx hash, block number
- IPFS (content truth): original file CID + metadata JSON CID, ipfs:// + gateway URL
- Supabase (index/cache): searchable title, description, tags, contributors, royalties, disputes (evidence hash anchored), lineage, audit hash-chain (secondary, not blockchain), certificates

**For Hackathon Demo Without Full Setup (Quick Local):**
1. `npx hardhat node` in terminal 1 (gives 20 accounts with 10000 ETH, prints private keys)
2. `npx hardhat run scripts/deploy.js --network localhost` in terminal 2
3. Copy deployed address → .env: VITE_RPC_URL=http://127.0.0.1:8545, VITE_CHAIN_ID=31337, VITE_CONTRACT_ADDRESS=0x...
4. MetaMask → Add Network: RPC http://127.0.0.1:8545, Chain ID 31337, Symbol ETH, Name Localhost
5. Import private key from hardhat node (Account #0) into MetaMask → now you have 10000 ETH for local testing
6. Register IP → will work with local chain, no POL faucet needed, no IPFS needed if you mock? But this build requires real IPFS, so for local without Supabase, you will get IPFS error — you can temporarily set Supabase to dummy and the app will still show blockchain success (chain authoritative)

---

## Summary Checklist

- [x] Fixed RPC fallback list for "Unable to connect" error
- [x] Fixed explorer 404 by handling empty contract address (returns explorer home instead of invalid /address/)
- [x] Added clear error messages for contract not deployed
- [x] Provided faucet alternatives for GitHub 404
- [x] Deep registration guide added
- [x] Home page shows RPC status + troubleshooting
- [x] Register page shows contract not deployed warning with fix steps

**If still stuck, share:**
- Your MetaMask RPC URL
- Your VITE_CONTRACT_ADDRESS value
- Screenshot of error
- Browser console logs

We will fix!
