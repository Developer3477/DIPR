import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getRegistryStats, isSupabaseConfigured } from "../lib/supabase";
import { getContractAddress, getReadOnlyProvider, isContractConfigured } from "../lib/blockchain";
import { CHAIN_CONFIG, getAllRpcUrls } from "../lib/constants";
import Badge from "../components/Badge";
import { useWallet } from "../contexts/WalletContext";
import { testRpcConnectivity, findWorkingRpc } from "../lib/wallet";

export default function Home() {
  const [stats, setStats] = useState(null);
  const [chainInfo, setChainInfo] = useState(null);
  const [rpcStatus, setRpcStatus] = useState(null);
  const [testingRpc, setTestingRpc] = useState(false);
  const { isConnected } = useWallet();

  useEffect(() => {
    async function load() {
      try {
        const s = await getRegistryStats();
        setStats(s);
      } catch {}
      try {
        const provider = getReadOnlyProvider();
        const network = await provider.getNetwork();
        const blockNumber = await provider.getBlockNumber();
        setChainInfo({ chainId: Number(network.chainId), blockNumber });
        setRpcStatus({ success: true, rpcUrl: CHAIN_CONFIG.rpcUrl, blockNumber, chainId: Number(network.chainId) });
      } catch (e) {
        console.warn("Primary RPC failed, testing fallbacks:", e.message);
        setRpcStatus({ success: false, error: e.message, rpcUrl: CHAIN_CONFIG.rpcUrl });
        // Try fallback
        setTestingRpc(true);
        const working = await findWorkingRpc();
        setRpcStatus(working);
        setTestingRpc(false);
        if (working.success) {
          try {
            const provider = new (await import("ethers")).JsonRpcProvider(working.rpcUrl);
            const blockNumber = await provider.getBlockNumber();
            setChainInfo({ chainId: working.chainId, blockNumber });
          } catch {}
        }
      }
    }
    load();
  }, []);

  const contractAddr = getContractAddress();
  const contractOk = isContractConfigured();

  return (
    <div className="min-h-screen bg-[#070a14] text-white">
      {/* Hero */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-[#6c5ce7]/20 via-transparent to-[#00d2ff]/10" />
        <div className="absolute top-20 left-10 w-72 h-72 bg-[#6c5ce7]/20 rounded-full blur-[100px]" />
        <div className="absolute bottom-20 right-10 w-96 h-96 bg-[#00d2ff]/10 rounded-full blur-[120px]" />
        
        <div className="relative max-w-[1600px] mx-auto px-6 lg:px-8 py-20 lg:py-28">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div>
              <div className="flex items-center gap-3 mb-6">
                <Badge type="onchain">ON-CHAIN REGISTRY</Badge>
                <Badge type="ipfs">IPFS STORAGE</Badge>
                <Badge type="verified">POLYGON AMOY</Badge>
              </div>
              
              <h1 className="text-5xl lg:text-7xl font-bold tracking-tight leading-[0.9]">
                Digital IP
                <span className="block bg-gradient-to-r from-[#6c5ce7] to-[#00d2ff] bg-clip-text text-transparent">Registry</span>
                <span className="block text-3xl lg:text-4xl mt-2 text-[#8892b0] font-light">& Ownership Verification</span>
              </h1>
              
              <p className="mt-6 text-lg text-[#8892b0] leading-relaxed max-w-xl">
                Cryptographically verifiable registration with immutable timestamped records.
                File fingerprint → IPFS storage → Blockchain mint → Public verification.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link to="/register" className="px-8 py-4 rounded-xl bg-gradient-to-r from-[#6c5ce7] to-[#00d2ff] text-white font-bold shadow-[0_0_30px_rgba(108,92,231,0.4)] hover:shadow-[0_0_50px_rgba(108,92,231,0.6)] transition-all">
                  Register IP →
                </Link>
                <Link to="/verify" className="px-8 py-4 rounded-xl bg-[#10152b] border border-[#1e2a52] text-white font-semibold hover:bg-[#1e2a52] transition">
                  Verify Ownership
                </Link>
                <Link to="/lookup" className="px-8 py-4 rounded-xl bg-transparent border border-[#1e2a52] text-[#8892b0] font-medium hover:text-white hover:border-[#2a3a6a] transition">
                  Browse Registry
                </Link>
              </div>

              <div className="mt-10 grid grid-cols-3 gap-6 p-6 rounded-2xl bg-[#10152b]/50 border border-[#1e2a52] backdrop-blur">
                <div>
                  <div className="text-2xl font-bold text-white">{stats?.total ?? "—"}</div>
                  <div className="text-xs text-[#8892b0] font-mono tracking-wider">TOTAL REGISTERED</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-[#00ff88]">{chainInfo?.blockNumber?.toLocaleString() ?? "—"}</div>
                  <div className="text-xs text-[#8892b0] font-mono tracking-wider">LATEST BLOCK</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-[#a29bfe]">{CHAIN_CONFIG.id}</div>
                  <div className="text-xs text-[#8892b0] font-mono tracking-wider">CHAIN ID • AMOY</div>
                </div>
              </div>

              {/* RPC Status */}
              <div className="mt-6 p-4 rounded-2xl bg-[#10152b] border border-[#1e2a52]">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-mono tracking-widest text-[#8892b0]">RPC STATUS • {CHAIN_CONFIG.name}</div>
                  <div className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${rpcStatus?.success ? "bg-[#00ff88]/10 border-[#00ff88]/20 text-[#00ff88]" : "bg-[#ff4757]/10 border-[#ff4757]/20 text-[#ff4757]"}`}>
                    {testingRpc ? "TESTING..." : rpcStatus?.success ? "CONNECTED" : "FAILED"}
                  </div>
                </div>
                {rpcStatus && (
                  <div className="mt-3 text-xs font-mono">
                    {rpcStatus.success ? (
                      <>
                        <div className="text-[#00ff88]">✓ Connected to {rpcStatus.rpcUrl}</div>
                        <div className="text-[#8892b0] mt-1">Chain ID {rpcStatus.chainId} • Block {rpcStatus.blockNumber?.toLocaleString()}</div>
                      </>
                    ) : (
                      <>
                        <div className="text-[#ff4757]">✕ Primary RPC failed: {rpcStatus.error?.slice(0, 100)}</div>
                        <div className="text-[#ffcc02] mt-2">If MetaMask shows "Unable to connect" or "Could not fetch chain ID":</div>
                        <div className="text-[#8892b0] mt-1">Try fallback RPCs in MetaMask → Settings → Networks → {CHAIN_CONFIG.name} → Edit RPC:</div>
                        <div className="mt-2 space-y-1 max-h-[120px] overflow-auto bg-[#070a14] p-2 rounded-xl border border-[#1e2a52]">
                          {getAllRpcUrls().map((rpc, i) => (
                            <div key={i} className="text-[#00d2ff] break-all">{i+1}. {rpc}</div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Architecture diagram */}
            <div className="relative">
              <div className="rounded-[24px] bg-[#10152b] border border-[#1e2a52] p-8 shadow-[0_0_80px_rgba(108,92,231,0.15)]">
                <div className="text-xs font-mono tracking-[0.2em] text-[#6c5ce7] mb-6">ARCHITECTURE • TRUST LAYERS</div>
                
                <div className="space-y-4">
                  {[
                    { step: "01", title: "File Fingerprint", desc: "Browser SHA-256 • Local hashing • Never sent until IPFS", badge: "BROWSER", color: "#00ff88" },
                    { step: "02", title: "IPFS Storage", desc: "File + Metadata JSON pinned via secure backend (Pinata JWT hidden)", badge: "IPFS", color: "#00d2ff" },
                    { step: "03", title: "Blockchain Registration", desc: "ERC-721 mint • Soulbound enforcement • Revocation • Duplicate check", badge: "ON-CHAIN", color: "#6c5ce7" },
                    { step: "04", title: "Wallet Ownership", desc: "MetaMask EIP-1193 • ownerOf() authoritative • No fake wallets", badge: "WALLET", color: "#ffcc02" },
                    { step: "05", title: "Public Verification", desc: "Hash match • Owner match • Explorer links • QR certificate", badge: "VERIFIED", color: "#00ff88" },
                  ].map((item) => (
                    <div key={item.step} className="flex gap-4 p-4 rounded-xl bg-[#070a14] border border-[#1e2a52]/50 hover:border-[#2a3a6a] transition">
                      <div className="w-10 h-10 rounded-xl bg-[#1e2a52] flex items-center justify-center font-mono text-xs font-bold text-[#a29bfe] shrink-0">
                        {item.step}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-white">{item.title}</span>
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-bold tracking-wider border" style={{ background: `${item.color}15`, borderColor: `${item.color}30`, color: item.color }}>
                            {item.badge}
                          </span>
                        </div>
                        <div className="text-xs text-[#8892b0] mt-1">{item.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-6 p-4 rounded-xl bg-[#6c5ce7]/10 border border-[#6c5ce7]/20">
                  <div className="text-xs font-bold text-[#a29bfe]">THREE TRUST LAYERS</div>
                  <div className="mt-2 grid grid-cols-3 gap-2 text-[10px] font-mono">
                    <div className="p-2 rounded-lg bg-[#070a14] border border-[#1e2a52] text-center">
                      <div className="text-[#8892b0]">DATABASE</div>
                      <div className="text-white mt-1">Index & Search</div>
                    </div>
                    <div className="p-2 rounded-lg bg-[#070a14] border border-[#00d2ff]/30 text-center">
                      <div className="text-[#00d2ff]">IPFS</div>
                      <div className="text-white mt-1">Content</div>
                    </div>
                    <div className="p-2 rounded-lg bg-[#070a14] border border-[#6c5ce7]/30 text-center">
                      <div className="text-[#6c5ce7]">BLOCKCHAIN</div>
                      <div className="text-white mt-1">Ownership</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Features */}
      <div className="max-w-[1600px] mx-auto px-6 lg:px-8 py-16">
        <div className="grid md:grid-cols-3 lg:grid-cols-4 gap-4">
          {[
            { title: "Real Wallet", desc: "MetaMask EIP-1193 • No demo wallets • No private keys in storage", icon: "🔐" },
            { title: "Soulbound Tokens", desc: "EIP-5192 Locked • Non-transferable enforcement on-chain via _update", icon: "🔒" },
            { title: "Real IPFS", desc: "Pinata via Edge Function • No fake CIDs • JWT hidden in backend", icon: "📦" },
            { title: "Ownership Verification", desc: "ownerOf() authoritative • Wallet match • File hash match", icon: "✅" },
            { title: "Certificates + QR", desc: "Token ID • Tx hash • Contract • Explorer • QR to verify page", icon: "📜" },
            { title: "Disputes", desc: "Evidence hash anchored • Status workflow • Audit trail • Private evidence", icon: "⚖️" },
            { title: "Lineage Graph", desc: "Parent → Child • Derivative • Remix • On-chain refs + explorer", icon: "🌳" },
            { title: "Royalties & Contributors", desc: "100% validation • Wallet addresses • App-managed (not auto-paid)", icon: "💸" },
          ].map((f, i) => (
            <div key={i} className="p-5 rounded-2xl bg-[#10152b] border border-[#1e2a52] hover:border-[#2a3a6a] hover:bg-[#151d36] transition group">
              <div className="text-2xl mb-3">{f.icon}</div>
              <div className="font-semibold text-white group-hover:text-[#a29bfe] transition">{f.title}</div>
              <div className="text-xs text-[#8892b0] mt-1 leading-relaxed">{f.desc}</div>
            </div>
          ))}
        </div>

        {/* Contract info */}
        <div className="mt-12 p-6 rounded-2xl bg-[#10152b] border border-[#1e2a52]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-mono tracking-widest text-[#8892b0]">SMART CONTRACT • POLYGON AMOY</div>
              <div className="mt-2 font-mono text-sm text-white break-all">
                {contractOk ? contractAddr : "Not deployed - Set VITE_CONTRACT_ADDRESS in .env (see below)"}
              </div>
              <div className="mt-1 text-xs text-[#8892b0]">Chain ID: {CHAIN_CONFIG.id} • Currency: POL • Explorer: {CHAIN_CONFIG.explorerUrl}</div>
              {rpcStatus?.success && <div className="mt-1 text-xs font-mono text-[#00ff88]">RPC Working: {rpcStatus.rpcUrl}</div>}
            </div>
            <div className="flex gap-2">
              {contractOk ? (
                <>
                  <a href={`${CHAIN_CONFIG.explorerUrl}/address/${contractAddr}`} target="_blank" rel="noreferrer" className="px-4 py-2 rounded-xl bg-[#1e2a52] text-[#00d2ff] text-sm font-medium hover:bg-[#2a3a6a] transition">View on PolygonScan ↗</a>
                  <Link to="/register" className="px-4 py-2 rounded-xl bg-[#6c5ce7] text-white text-sm font-bold hover:bg-[#5a4bd1] transition">Register Now</Link>
                </>
              ) : (
                <div className="px-4 py-2 rounded-xl bg-[#ff4757]/10 border border-[#ff4757]/20 text-[#ff9a9e] text-xs">
                  Contract not deployed → PolygonScan will show 404 if you click with empty address. Deploy first!
                </div>
              )}
            </div>
          </div>

          {!isSupabaseConfigured() && (
            <div className="mt-4 p-3 rounded-xl bg-[#ffcc02]/10 border border-[#ffcc02]/20 text-xs text-[#ffcc02]">
              ⚠️ Supabase not configured — indexing, disputes, lineage will use offline mode. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY for full features.
            </div>
          )}
          {!contractOk && (
            <div className="mt-4 p-4 rounded-xl bg-[#ff4757]/10 border border-[#ff4757]/20">
              <div className="text-xs font-bold text-[#ff4757]">⚠️ Contract Not Configured — This is why PolygonScan shows 404</div>
              <div className="text-xs text-[#ff9a9e] mt-2 leading-relaxed">
                You are seeing 404 on polygonscan because VITE_CONTRACT_ADDRESS is empty. The app tries to link to https://amoy.polygonscan.com/address/ + contract address, but if address is empty, it goes to /address/ or /error?404.<br/>
                <strong>Fix:</strong><br/>
                1. Deploy contract: <code className="px-1 py-0.5 rounded bg-[#1e2a52]">npx hardhat run scripts/deploy.js --network amoy</code><br/>
                2. Copy printed Contract Address (0x...)<br/>
                3. Set in .env: <code className="px-1 py-0.5 rounded bg-[#1e2a52]">VITE_CONTRACT_ADDRESS=0xYourAddress</code><br/>
                4. Restart dev server: <code className="px-1 py-0.5 rounded bg-[#1e2a52]">npm run dev</code><br/>
                For local testing without deployment, use Hardhat node: <code className="px-1 py-0.5 rounded bg-[#1e2a52]">npx hardhat node</code> + set RPC to http://127.0.0.1:8545 and Chain ID 31337 temporarily.
              </div>
            </div>
          )}

          {/* RPC Troubleshooting */}
          <div className="mt-6 p-4 rounded-xl bg-[#070a14] border border-[#1e2a52]">
            <div className="text-xs font-bold text-[#ffcc02] tracking-widest">RPC TROUBLESHOOTING — "Unable to connect to Polygon Amoy" Fix</div>
            <div className="text-xs text-[#8892b0] mt-2 leading-relaxed">
              MetaMask error "Could not fetch chain ID. Is your RPC URL correct?" or "Unable to connect" means the RPC URL is down or blocked in your region.<br/>
              <strong>Solution:</strong><br/>
              1. In MetaMask → Settings → Networks → Find Polygon Amoy → Edit<br/>
              2. Try these fallback RPCs one by one (copy-paste into RPC URL field, Save):<br/>
              <div className="mt-2 bg-[#10152b] p-3 rounded-xl border border-[#1e2a52] font-mono text-[#00d2ff] break-all text-[11px]">
                {getAllRpcUrls().map((rpc, i) => <div key={i}>{i+1}. {rpc}</div>)}
              </div>
              3. Best reliable: <code className="px-1 py-0.5 rounded bg-[#1e2a52] text-[#00ff88]">https://polygon-amoy-bor-rpc.publicnode.com</code> or <code className="px-1 py-0.5 rounded bg-[#1e2a52] text-[#00ff88]">https://rpc.ankr.com/polygon_amoy</code><br/>
              4. If still fails, get free Alchemy RPC: alchemy.com → Create App → Polygon Amoy → Copy HTTPS URL → Use that<br/>
              5. Also try: <code className="px-1 py-0.5 rounded bg-[#1e2a52]">https://1rpc.io/polygon/amoy</code> (1RPC, privacy focused)
            </div>
          </div>

          {/* Faucet Troubleshooting */}
          <div className="mt-4 p-4 rounded-xl bg-[#070a14] border border-[#1e2a52]">
            <div className="text-xs font-bold text-[#00d2ff] tracking-widest">FAUCET 404 FIX — "Verify identity via GitHub shows 404"</div>
            <div className="text-xs text-[#8892b0] mt-2 leading-relaxed">
              Polygon faucet GitHub verification sometimes 404 due to OAuth issue.<br/>
              <strong>Alternatives:</strong><br/>
              1. Use Alchemy Faucet: <a href="https://www.alchemy.com/faucets/polygon-amoy" target="_blank" rel="noreferrer" className="text-[#00d2ff] underline">alchemy.com/faucets/polygon-amoy</a> (no GitHub, just wallet)<br/>
              2. QuickNode Faucet: <a href="https://faucet.quicknode.com/polygon/amoy" target="_blank" rel="noreferrer" className="text-[#00d2ff] underline">faucet.quicknode.com/polygon/amoy</a><br/>
              3. Try Polygon faucet with Google login instead of GitHub<br/>
              4. Use Discord: Polygon Discord → #faucet channel → request Amoy POL<br/>
              5. If all fail, I can send you 0.1 POL if you share your Amoy address (for hackathon demo, we can use local hardhat node with 10000 ETH free)
            </div>
          </div>
        </div>

        {/* Legal disclaimer */}
        <div className="mt-8 p-4 rounded-xl bg-[#070a14] border border-[#1e2a52]/50">
          <div className="text-[11px] text-[#5a6580] leading-relaxed font-mono">
            <strong className="text-[#8892b0]">Disclaimer:</strong> DIPR provides a cryptographic registration and verification record. Legal ownership and enforceability may depend on applicable intellectual-property law. 
            This platform provides: "Cryptographically verifiable registration" • "Immutable timestamped registry record" • "Proof of wallet control" • "Content integrity verification" • "Blockchain-backed ownership record".
            It does not constitute legal advice. Soulbound enforcement is on-chain via ERC-721 _update override. IPFS uploads occur via secure backend to protect provider secrets.
          </div>
        </div>
      </div>
    </div>
  );
}
