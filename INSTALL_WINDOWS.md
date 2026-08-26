# DIPR - Windows Install Guide (Fix for your screenshot)

You are seeing 2 errors in screenshot:

### Error 1: `HHE3: No Hardhat config file found.`
You ran `npx hardhat` from `C:/Users/innov` (home), not from project folder.
Hardhat must be run INSIDE project where `hardhat.config.js` exists.

### Error 2: `DeclarationError: Function "mcopy" not found` in OpenZeppelin Bytes.sol
This happens because:
- You downloaded `DIPR-main.zip` which is EMPTY (only initial commit)
- You don't have `package.json` with correct hardhat + openzeppelin versions
- Or you have OpenZeppelin 5.x but solc evmVersion not set to `cancun`

### FIX - Do this exactly:

#### Step 1: Delete the wrong folder
Delete `C:/Users/innov/OneDrive/Desktop/Projects/DIPR` (the empty main branch).

**Important:** Don't keep project inside OneDrive. OneDrive breaks `node_modules` symlinks. Use:
`C:/Projects/DIPR` or `D:/DIPR` or `C:/Users/innov/Desktop/DIPR`

#### Step 2: Download CORRECT code (Full App)
Go to:
https://github.com/Developer3477/DIPR/archive/refs/heads/arena/01a03812-dipr.zip

Download -> Unzip -> Rename folder to `DIPR` -> Move to `C:/Projects/DIPR` (NOT inside OneDrive)

You should see files like:
- package.json
- hardhat.config.js
- contracts/DIPRRegistry.sol
- src/
- etc.

If you only see README.md, you downloaded wrong branch.

#### Step 3: Install Node.js
Download https://nodejs.org/ -> LTS (20.x) -> Install with default.

Open NEW terminal (PowerShell or Git Bash) and check:
```bash
node -v
npm -v
```
Should show v18+ / v20+ and npm 9+.

#### Step 4: Install dependencies (MUST do before hardhat)
```bash
cd C:/Projects/DIPR
npm install
```
Wait 2-3 minutes. Should create `node_modules` folder (200MB).

If you see errors, delete `node_modules` and `package-lock.json` and run again:
```bash
rm -rf node_modules package-lock.json
npm install --legacy-peer-deps
```

#### Step 5: Verify hardhat now works
```bash
npx hardhat --version
# Should show 2.22.10, NOT 63.14.0

npx hardhat compile
# Should compile with "Compiled 10 Solidity files" or similar, NO mcopy error
```

If you still see mcopy error, we fixed config:
- Open `hardhat.config.js` -> should have `evmVersion: "cancun"` (already fixed in latest code)
- If still fails, run alternative compile:
```bash
node scripts/compile-smart.js
```

#### Step 6: Run local blockchain (Quick Demo - No POL needed)

Terminal 1 (keep open):
```bash
npx hardhat node
```
Will show 20 accounts with private keys.

Terminal 2:
```bash
npx hardhat run scripts/deploy.js --network localhost
```
Copy Contract Address: `0x5FbDB...`

#### Step 7: Setup .env
```bash
copy .env.example .env
```
Edit `.env` with Notepad:
```
VITE_RPC_URL=http://127.0.0.1:8545
VITE_CHAIN_ID=31337
VITE_CONTRACT_ADDRESS=0x5FbDB2315678afecb367f032d93F642f64180aa3  # paste yours
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

#### Step 8: Run frontend
```bash
npm run dev
```
Open http://localhost:5173

#### Step 9: MetaMask Local
- Add network: RPC http://127.0.0.1:8545, Chain ID 31337, Symbol ETH, Name Localhost
- Import account: Private Key from Terminal 1 Account #0: `0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f4a29e`

Now register IP will work.

---

### If you want Full Amoy (Real Testnet)

1. Get RPC: https://polygon-amoy-bor-rpc.publicnode.com
2. Get POL from Alchemy faucet: https://www.alchemy.com/faucets/polygon-amoy
3. Set .env:
```
VITE_RPC_URL=https://polygon-amoy-bor-rpc.publicnode.com
VITE_CHAIN_ID=80002
AMOY_RPC_URL=https://polygon-amoy-bor-rpc.publicnode.com
PRIVATE_KEY=0x... # your MetaMask private key with POL
```
4. Deploy:
```bash
npx hardhat run scripts/deploy.js --network amoy
```
5. Update VITE_CONTRACT_ADDRESS and run `npm run dev`

---

### Why your screenshot failed?

1. You were in `C:/Users/innov` (home) with no config -> HHE3
2. Then you were in `OneDrive/Desktop/Projects/DIPR` which was empty main branch, you manually installed hardhat globally (v63? bug) -> no package.json -> tried to compile OpenZeppelin 5.x with wrong solc -> mcopy error.

Solution: Use correct ZIP from arena branch, `npm install` FIRST, then `npx hardhat`.

If still stuck, send screenshot of `C:/Projects/DIPR` folder contents and `package.json`.
