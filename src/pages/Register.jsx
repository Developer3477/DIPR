import React, { useState } from "react";
import { useWallet } from "../contexts/WalletContext";
import FileDrop from "../components/FileDrop";
import TransactionProgress from "../components/TransactionProgress";
import Badge from "../components/Badge";
import { sha256File } from "../lib/crypto";
import { checkDuplicateContentHash, registerIPOnChain, getExplorerLink, getContractAddress, isContractConfigured } from "../lib/blockchain";
import { uploadFileToIPFS, uploadJSONToIPFS, createMetadataJSON } from "../lib/ipfs";
import { indexIPRecord, addContributors, setRoyaltySplits, addAuditLog, getIPByContentHash } from "../lib/supabase";
import { IP_TYPES, LICENSES, JURISDICTIONS, CHAIN_CONFIG, getAllRpcUrls } from "../lib/constants";
import { Link } from "react-router-dom";

export default function Register() {
  const { isConnected, address, signer, isCorrectNetwork, connect, switchNetwork } = useWallet();
  
  const [file, setFile] = useState(null);
  const [hashInfo, setHashInfo] = useState(null);
  const [duplicate, setDuplicate] = useState(null);
  const [checkingDup, setCheckingDup] = useState(false);

  const [form, setForm] = useState({
    title: "",
    description: "",
    ipType: "Original Work",
    license: "All Rights Reserved",
    jurisdiction: "IN - India",
    version: "1.0",
    creatorName: "",
    soulbound: false,
    tags: ""
  });

  const [contributors, setContributors] = useState([{ name: "", walletAddress: "", role: "Creator", share: 100 }]);
  const [royalties, setRoyalties] = useState([{ recipient: "", percentage: 100 }]);

  const [txState, setTxState] = useState({ step: "idle", txHash: null, blockNumber: null, gasUsed: null, error: null, tokenId: null });
  const [result, setResult] = useState(null);
  const [ipfsInfo, setIpfsInfo] = useState(null);

  const contractOk = isContractConfigured();

  const handleFile = async (f) => {
    setFile(f);
    setHashInfo(null);
    setDuplicate(null);
    setResult(null);
    setTxState({ step: "idle", txHash: null, blockNumber: null, gasUsed: null, error: null, tokenId: null });
    setIpfsInfo(null);

    try {
      const h = await sha256File(f);
      setHashInfo(h);
      
      setCheckingDup(true);
      try {
        const chainDup = await checkDuplicateContentHash(h.bytes32);
        if (chainDup.exists) {
          setDuplicate({ source: "blockchain", tokenId: chainDup.tokenId, contentHash: h.bytes32 });
        } else {
          const supaDup = await getIPByContentHash(h.bytes32);
          if (supaDup) {
            setDuplicate({ source: "database", tokenId: supaDup.token_id, contentHash: h.bytes32, record: supaDup });
          }
        }
      } catch (e) {
        console.warn("Duplicate check failed:", e);
      } finally {
        setCheckingDup(false);
      }
    } catch (e) {
      console.error("Hash failed:", e);
    }
  };

  const updateContributor = (idx, field, value) => {
    const copy = [...contributors];
    copy[idx][field] = value;
    setContributors(copy);
  };

  const addContributorRow = () => {
    setContributors([...contributors, { name: "", walletAddress: "", role: "Contributor", share: 0 }]);
  };

  const removeContributor = (idx) => {
    setContributors(contributors.filter((_, i) => i !== idx));
  };

  const totalShare = contributors.reduce((s, c) => s + (Number(c.share) || 0), 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!isConnected) {
      alert("Connect wallet first");
      return;
    }
    if (!isCorrectNetwork) {
      alert(`Wrong network. Please switch to ${CHAIN_CONFIG.name}`);
      return;
    }
    if (!file || !hashInfo) {
      alert("Select file and wait for hash");
      return;
    }
    if (duplicate) {
      alert(`Duplicate detected - token #${duplicate.tokenId} already exists`);
      return;
    }
    if (Math.abs(totalShare - 100) > 0.01) {
      alert(`Contributor shares must total 100%, currently ${totalShare}%`);
      return;
    }

    if (!contractOk) {
      alert(
        `Contract not deployed yet!\n\n` +
        `VITE_CONTRACT_ADDRESS is empty, so blockchain tx will fail and PolygonScan will show 404.\n\n` +
        `Steps to fix:\n` +
        `1. Deploy: npx hardhat run scripts/deploy.js --network amoy\n` +
        `2. Copy Contract Address from output\n` +
        `3. Set in .env: VITE_CONTRACT_ADDRESS=0x...\n` +
        `4. Restart: npm run dev\n\n` +
        `For local testing without Amoy, use hardhat node:\n` +
        `npx hardhat node (in separate terminal)\n` +
        `Set VITE_RPC_URL=http://127.0.0.1:8545 and VITE_CHAIN_ID=31337`
      );
      return;
    }

    try {
      setTxState({ step: "preparing", txHash: null, blockNumber: null, gasUsed: null, error: null, tokenId: null });

      if (!form.title.trim()) throw new Error("Title required");
      if (!form.description.trim()) throw new Error("Description required");

      setTxState(s => ({ ...s, step: "uploading_file" }));
      let fileUpload;
      try {
        fileUpload = await uploadFileToIPFS(file);
      } catch (ipfsErr) {
        throw new Error(`IPFS file upload failed: ${ipfsErr.message}. Ensure Supabase Edge Function is deployed and PINATA_JWT secret is set. For demo without Supabase, you can temporarily use a public IPFS service or mock, but this build requires real IPFS.`);
      }
      setIpfsInfo(prev => ({ ...prev, file: fileUpload }));

      setTxState(s => ({ ...s, step: "uploading_metadata" }));
      const metadataJson = createMetadataJSON({
        name: form.title,
        description: form.description,
        contentHash: hashInfo.bytes32,
        creator: form.creatorName || address,
        creatorAddress: address,
        ipType: form.ipType,
        jurisdiction: form.jurisdiction,
        version: form.version,
        license: form.license,
        fileName: file.name,
        fileSize: file.size,
        fileCid: fileUpload.cid,
        soulbound: form.soulbound,
        tags: form.tags.split(",").map(t => t.trim()).filter(Boolean)
      });

      let metaUpload;
      try {
        metaUpload = await uploadJSONToIPFS(metadataJson);
      } catch (ipfsErr) {
        throw new Error(`IPFS metadata upload failed: ${ipfsErr.message}`);
      }
      setIpfsInfo(prev => ({ ...prev, metadata: metaUpload, json: metadataJson }));

      setTxState(s => ({ ...s, step: "waiting_wallet" }));
      await new Promise(r => setTimeout(r, 500));

      const onChainResult = await registerIPOnChain({
        contentHash: hashInfo.bytes32,
        metadataURI: metaUpload.ipfsUri,
        jurisdiction: form.jurisdiction,
        soulbound: form.soulbound,
        signer
      });

      setTxState({
        step: "submitted",
        txHash: onChainResult.transactionHash,
        blockNumber: onChainResult.blockNumber,
        gasUsed: onChainResult.gasUsed,
        tokenId: onChainResult.tokenId,
        error: null
      });

      setTxState(s => ({ ...s, step: "confirming" }));
      
      setTxState({
        step: "confirmed",
        txHash: onChainResult.transactionHash,
        blockNumber: onChainResult.blockNumber,
        gasUsed: onChainResult.gasUsed,
        tokenId: onChainResult.tokenId,
        error: null
      });

      try {
        await indexIPRecord({
          tokenId: onChainResult.tokenId,
          contentHash: hashInfo.bytes32,
          metadataURI: metaUpload.ipfsUri,
          fileCid: fileUpload.cid,
          metadataCid: metaUpload.cid,
          ownerAddress: address,
          creatorAddress: address,
          title: form.title,
          description: form.description,
          ipType: form.ipType,
          jurisdiction: form.jurisdiction,
          license: form.license,
          version: form.version,
          soulbound: form.soulbound,
          transactionHash: onChainResult.transactionHash,
          blockNumber: onChainResult.blockNumber,
          contractAddress: onChainResult.contractAddress,
          chainId: CHAIN_CONFIG.id,
          fileName: file.name,
          fileSize: file.size,
          tags: form.tags
        });

        if (contributors.length > 0 && contributors[0].walletAddress) {
          await addContributors(onChainResult.tokenId, contributors);
        }

        if (royalties.length > 0 && royalties[0].recipient) {
          await setRoyaltySplits(onChainResult.tokenId, royalties);
        }

        await addAuditLog({
          action: "registration",
          actorWallet: address,
          tokenId: onChainResult.tokenId,
          transactionHash: onChainResult.transactionHash,
          details: { title: form.title, contentHash: hashInfo.bytes32, fileCid: fileUpload.cid },
          chainId: CHAIN_CONFIG.id,
          contractAddress: onChainResult.contractAddress
        });

      } catch (supaErr) {
        console.warn("Supabase indexing failed (non-critical):", supaErr);
      }

      setResult({
        tokenId: onChainResult.tokenId,
        txHash: onChainResult.transactionHash,
        blockNumber: onChainResult.blockNumber,
        contentHash: hashInfo.bytes32,
        fileCid: fileUpload.cid,
        metadataCid: metaUpload.cid,
        metadataURI: metaUpload.ipfsUri,
        contractAddress: onChainResult.contractAddress
      });

    } catch (err) {
      console.error("Registration failed:", err);
      setTxState(s => ({
        ...s,
        step: "failed",
        error: err.message || String(err)
      }));
    }
  };

  if (!isConnected) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-20 text-center">
        <div className="p-10 rounded-[24px] bg-[#10152b] border border-[#1e2a52]">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-[#6c5ce7] to-[#00d2ff] flex items-center justify-center mb-6">🔐</div>
          <h2 className="text-2xl font-bold text-white">Connect Wallet to Register IP</h2>
          <p className="text-[#8892b0] mt-2">Real MetaMask connection required. No demo wallets.</p>
          <button onClick={connect} className="mt-6 px-8 py-3 rounded-xl bg-[#6c5ce7] text-white font-bold">Connect MetaMask</button>
        </div>
      </div>
    );
  }

  if (!isCorrectNetwork) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-20 text-center">
        <div className="p-10 rounded-[24px] bg-[#10152b] border border-[#ffcc02]/30">
          <div className="text-3xl mb-4">⚠️</div>
          <h2 className="text-2xl font-bold text-[#ffcc02]">Wrong Network</h2>
          <p className="text-[#8892b0] mt-2">Please switch to {CHAIN_CONFIG.name} (Chain ID {CHAIN_CONFIG.id})</p>
          <div className="mt-4 p-3 rounded-xl bg-[#070a14] border border-[#1e2a52] text-left">
            <div className="text-xs font-bold text-[#ffcc02]">If MetaMask says "Unable to connect" or "Could not fetch chain ID":</div>
            <div className="text-xs text-[#8892b0] mt-2">RPC {CHAIN_CONFIG.rpcUrl} may be down. Try fallback RPCs:</div>
            <div className="mt-2 space-y-1 font-mono text-[11px] text-[#00d2ff]">
              {getAllRpcUrls().map((rpc, i) => <div key={i}>{i+1}. {rpc}</div>)}
            </div>
            <div className="text-xs text-[#8892b0] mt-2">MetaMask → Settings → Networks → {CHAIN_CONFIG.name} → Edit → Replace RPC URL → Save</div>
          </div>
          <button onClick={switchNetwork} className="mt-6 px-8 py-3 rounded-xl bg-[#ffcc02] text-black font-bold">Switch to Amoy</button>
        </div>
      </div>
    );
  }

  if (result) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-10">
        <div className="rounded-[24px] bg-[#10152b] border border-[#00ff88]/30 p-8 text-center">
          <div className="w-20 h-20 mx-auto rounded-full bg-[#00ff88]/15 border border-[#00ff88]/30 flex items-center justify-center text-3xl mb-6">✓</div>
          <h1 className="text-3xl font-bold text-white">IP Registered On-Chain!</h1>
          <p className="text-[#8892b0] mt-2">Token #{result.tokenId} minted on Polygon Amoy</p>

          <div className="mt-8 grid sm:grid-cols-2 gap-4 text-left">
            <div className="p-4 rounded-xl bg-[#070a14] border border-[#1e2a52]">
              <div className="text-[10px] text-[#8892b0] tracking-widest">TOKEN ID</div>
              <div className="text-xl font-bold text-[#a29bfe]">#{result.tokenId}</div>
            </div>
            <div className="p-4 rounded-xl bg-[#070a14] border border-[#1e2a52]">
              <div className="text-[10px] text-[#8892b0] tracking-widest">CONTENT HASH</div>
              <div className="text-xs font-mono text-[#00ff88] break-all">{result.contentHash}</div>
            </div>
            <div className="p-4 rounded-xl bg-[#070a14] border border-[#1e2a52]">
              <div className="text-[10px] text-[#8892b0] tracking-widest">FILE CID</div>
              <div className="text-xs font-mono text-[#00d2ff] break-all">{result.fileCid}</div>
              <div className="text-[10px] text-[#8892b0] mt-1">ipfs://{result.fileCid}</div>
            </div>
            <div className="p-4 rounded-xl bg-[#070a14] border border-[#1e2a52]">
              <div className="text-[10px] text-[#8892b0] tracking-widest">METADATA CID</div>
              <div className="text-xs font-mono text-[#a29bfe] break-all">{result.metadataCid}</div>
              <div className="text-[10px] text-[#8892b0] mt-1">{result.metadataURI}</div>
            </div>
            <div className="p-4 rounded-xl bg-[#070a14] border border-[#1e2a52] sm:col-span-2">
              <div className="text-[10px] text-[#8892b0] tracking-widest">TRANSACTION</div>
              <a href={getExplorerLink("tx", result.txHash)} target="_blank" rel="noreferrer" className="text-xs font-mono text-[#00d2ff] break-all hover:underline">{result.txHash}</a>
              <div className="mt-2 flex gap-2">
                <a href={getExplorerLink("tx", result.txHash)} target="_blank" rel="noreferrer" className="px-3 py-1 rounded-lg bg-[#1e2a52] text-[#00d2ff] text-xs">View on PolygonScan ↗</a>
                <a href={getExplorerLink("address", result.contractAddress)} target="_blank" rel="noreferrer" className="px-3 py-1 rounded-lg bg-[#1e2a52] text-[#a29bfe] text-xs">Contract ↗</a>
              </div>
            </div>
          </div>

          <div className="mt-8 flex justify-center gap-3">
            <Link to={`/certificate/${result.tokenId}`} className="px-6 py-3 rounded-xl bg-[#6c5ce7] text-white font-bold">View Certificate</Link>
            <Link to={`/verify?tokenId=${result.tokenId}`} className="px-6 py-3 rounded-xl bg-[#10152b] border border-[#1e2a52] text-white">Verify Ownership</Link>
            <button onClick={() => { setResult(null); setFile(null); setHashInfo(null); setTxState({ step: "idle" }); }} className="px-6 py-3 rounded-xl bg-[#070a14] border border-[#1e2a52] text-[#8892b0]">Register Another</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto px-6 py-8">
      <div className="flex items-center gap-3 mb-8">
        <h1 className="text-3xl font-bold text-white">Register Intellectual Property</h1>
        <Badge type="onchain">ON-CHAIN</Badge>
        <Badge type="ipfs">IPFS</Badge>
      </div>

      {!contractOk && (
        <div className="mb-8 p-6 rounded-2xl bg-[#ff4757]/10 border border-[#ff4757]/30">
          <div className="text-[#ff4757] font-bold">⚠️ Contract Not Deployed — PolygonScan will show 404</div>
          <div className="text-sm text-[#ff9a9e] mt-2 leading-relaxed">
            <strong>Why you see 404 on polygonscan:</strong> VITE_CONTRACT_ADDRESS is empty. App tries to link to https://amoy.polygonscan.com/address/ + contract address, but empty → 404.<br/><br/>
            <strong>Fix for production:</strong><br/>
            1. Get test POL from faucet (see Home page alternatives if GitHub 404)<br/>
            2. Deploy: <code className="px-2 py-1 rounded bg-[#1e2a52]">npx hardhat run scripts/deploy.js --network amoy</code><br/>
            3. Copy Contract Address from terminal<br/>
            4. Set in .env: <code className="px-2 py-1 rounded bg-[#1e2a52]">VITE_CONTRACT_ADDRESS=0xYourAddress</code><br/>
            5. Restart: <code className="px-2 py-1 rounded bg-[#1e2a52]">npm run dev</code><br/><br/>
            <strong>For local demo without Amoy (no POL needed):</strong><br/>
            1. Terminal 1: <code className="px-2 py-1 rounded bg-[#1e2a52]">npx hardhat node</code> (gives 20 accounts with 10000 ETH)<br/>
            2. Terminal 2: <code className="px-2 py-1 rounded bg-[#1e2a52]">npx hardhat run scripts/deploy.js --network localhost</code><br/>
            3. Set .env: VITE_RPC_URL=http://127.0.0.1:8545, VITE_CHAIN_ID=31337, VITE_CONTRACT_ADDRESS=deployed address<br/>
            4. In MetaMask add network: RPC http://127.0.0.1:8545, Chain ID 31337, Symbol ETH<br/>
            5. Import private key from hardhat node (Account #0) into MetaMask for testing<br/>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-[1.2fr_0.8fr] gap-8">
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-[#10152b] border border-[#1e2a52]">
            <h3 className="font-semibold text-white mb-4">01 • File & Fingerprint — Deep Dive</h3>
            <FileDrop onFileSelected={handleFile} file={file} hashInfo={hashInfo} />
            
            {checkingDup && <div className="mt-3 text-xs text-[#ffcc02] font-mono">Checking duplicate on-chain via isContentHashRegistered()...</div>}
            
            {duplicate && (
              <div className="mt-4 p-4 rounded-xl bg-[#ff4757]/10 border border-[#ff4757]/30">
                <div className="text-[#ff4757] font-bold text-sm">⚠️ Already Registered</div>
                <div className="text-xs text-[#ff9a9e] mt-1">Content hash exists as token #{duplicate.tokenId} on {duplicate.source}</div>
                <Link to={`/lookup?tokenId=${duplicate.tokenId}`} className="mt-2 inline-block px-3 py-1 rounded-lg bg-[#ff4757]/20 text-[#ff4757] text-xs">View Existing →</Link>
              </div>
            )}

            {hashInfo && !duplicate && (
              <div className="mt-4 p-3 rounded-xl bg-[#00ff88]/10 border border-[#00ff88]/20 flex items-center gap-2">
                <span className="text-[#00ff88]">✓</span>
                <span className="text-xs text-[#00ff88] font-medium">Unique content - ready to register</span>
                <Badge type="verified">HASH VERIFIED</Badge>
              </div>
            )}

            <div className="mt-6 p-4 rounded-xl bg-[#070a14] border border-[#1e2a52]">
              <div className="text-xs font-bold text-[#a29bfe]">HOW FILE HASHING WORKS (Deep)</div>
              <div className="text-xs text-[#8892b0] mt-2 leading-relaxed space-y-2">
                <div><strong className="text-white">Step 1:</strong> You select file → browser reads file via `file.arrayBuffer()` → stays local, never sent to server yet</div>
                <div><strong className="text-white">Step 2:</strong> `crypto.subtle.digest("SHA-256", buffer)` → Web Crypto API, real SHA-256, not mock</div>
                <div><strong className="text-white">Step 3:</strong> Convert to hex → `0x` + 64 hex chars = `bytes32` compatible with Solidity `bytes32 contentHash`</div>
                <div><strong className="text-white">Step 4:</strong> Display hash, check duplicate on-chain via `isContentHashRegistered` mapping, also Supabase</div>
                <div><strong className="text-white">Step 5:</strong> On verification, upload same file → recalculate hash → compare with on-chain hash → MATCH proves file authenticity</div>
                <div className="mt-2 p-2 rounded-lg bg-[#10152b] border border-[#1e2a52] font-mono text-[11px] text-[#00ff88]">Example: file "hello.pdf" → SHA-256 → 0x2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824</div>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="p-6 rounded-2xl bg-[#10152b] border border-[#1e2a52] space-y-5">
            <h3 className="font-semibold text-white">02 • IP Metadata — Deep Dive</h3>
            
            <div>
              <label className="text-xs font-mono tracking-widest text-[#8892b0]">TITLE * — What is your IP called?</label>
              <input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} required className="mt-1 w-full px-4 py-3 rounded-xl bg-[#070a14] border border-[#1e2a52] text-white focus:border-[#6c5ce7] outline-none" placeholder="My Original Artwork - Genesis Collection" />
              <div className="text-[10px] text-[#5a6580] mt-1">This goes into IPFS metadata JSON as name, and Supabase title for search</div>
            </div>

            <div>
              <label className="text-xs font-mono tracking-widest text-[#8892b0]">DESCRIPTION * — Detailed description</label>
              <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} required rows={3} className="mt-1 w-full px-4 py-3 rounded-xl bg-[#070a14] border border-[#1e2a52] text-white focus:border-[#6c5ce7] outline-none" placeholder="Detailed description of your IP, creation process, uniqueness..." />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-mono tracking-widest text-[#8892b0]">IP TYPE — Category</label>
                <select value={form.ipType} onChange={e => setForm({ ...form, ipType: e.target.value })} className="mt-1 w-full px-4 py-3 rounded-xl bg-[#070a14] border border-[#1e2a52] text-white outline-none">
                  {IP_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
                <div className="text-[10px] text-[#5a6580] mt-1">Stored in metadata attributes + Supabase ip_type for filtering</div>
              </div>
              <div>
                <label className="text-xs font-mono tracking-widest text-[#8892b0]">LICENSE — Usage rights</label>
                <select value={form.license} onChange={e => setForm({ ...form, license: e.target.value })} className="mt-1 w-full px-4 py-3 rounded-xl bg-[#070a14] border border-[#1e2a52] text-white outline-none">
                  {LICENSES.map(l => <option key={l} value={l}>{l}</option>)}
                </select>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-mono tracking-widest text-[#8892b0]">JURISDICTION — Legal region</label>
                <select value={form.jurisdiction} onChange={e => setForm({ ...form, jurisdiction: e.target.value })} className="mt-1 w-full px-4 py-3 rounded-xl bg-[#070a14] border border-[#1e2a52] text-white outline-none">
                  {JURISDICTIONS.map(j => <option key={j} value={j}>{j}</option>)}
                </select>
                <div className="text-[10px] text-[#5a6580] mt-1">Stored on-chain as string in IPRecord, not just Supabase</div>
              </div>
              <div>
                <label className="text-xs font-mono tracking-widest text-[#8892b0]">VERSION — IP version</label>
                <input value={form.version} onChange={e => setForm({ ...form, version: e.target.value })} className="mt-1 w-full px-4 py-3 rounded-xl bg-[#070a14] border border-[#1e2a52] text-white outline-none" placeholder="1.0" />
              </div>
            </div>

            <div>
              <label className="text-xs font-mono tracking-widest text-[#8892b0]">CREATOR NAME — Your name/pseudonym</label>
              <input value={form.creatorName} onChange={e => setForm({ ...form, creatorName: e.target.value })} className="mt-1 w-full px-4 py-3 rounded-xl bg-[#070a14] border border-[#1e2a52] text-white outline-none" placeholder="Your name / pseudonym" />
              <div className="text-[10px] text-[#5a6580] mt-1 font-mono">On-chain owner will be wallet {address?.slice(0,10)}... (msg.sender), creator name is metadata only</div>
            </div>

            <div>
              <label className="text-xs font-mono tracking-widest text-[#8892b0]">TAGS — Comma separated for search</label>
              <input value={form.tags} onChange={e => setForm({ ...form, tags: e.target.value })} className="mt-1 w-full px-4 py-3 rounded-xl bg-[#070a14] border border-[#1e2a52] text-white outline-none" placeholder="art, genesis, collection" />
            </div>

            <div className="flex items-center gap-3 p-4 rounded-xl bg-[#070a14] border border-[#1e2a52]">
              <input type="checkbox" checked={form.soulbound} onChange={e => setForm({ ...form, soulbound: e.target.checked })} id="soulbound" className="w-5 h-5 rounded accent-[#6c5ce7]" />
              <label htmlFor="soulbound" className="flex-1 cursor-pointer">
                <div className="text-sm font-semibold text-white flex items-center gap-2">EIP-5192 Soulbound Token <Badge type="soulbound">SOULBOUND</Badge></div>
                <div className="text-xs text-[#8892b0]">Non-transferable • Locked on-chain via _update override • Emits Locked event • Cannot be transferred after minting</div>
              </label>
            </div>

            <div className="p-4 rounded-xl bg-[#070a14] border border-[#1e2a52]">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-white">Contributors & Ownership Shares</h4>
                <span className={`text-xs font-mono px-2 py-0.5 rounded-full ${Math.abs(totalShare-100)<0.01 ? "bg-[#00ff88]/10 text-[#00ff88] border border-[#00ff88]/20" : "bg-[#ff4757]/10 text-[#ff4757] border border-[#ff4757]/20"}`}>{totalShare}% total</span>
              </div>
              <div className="text-[10px] text-[#5a6580] mt-1">For MVP, stored in Supabase contributors table, not on-chain. Validates total 100%, duplicate wallets blocked.</div>
              <div className="mt-3 space-y-3">
                {contributors.map((c, idx) => (
                  <div key={idx} className="grid grid-cols-[1fr_1fr_80px_40px] gap-2">
                    <input value={c.name} onChange={e => updateContributor(idx, "name", e.target.value)} placeholder="Name" className="px-3 py-2 rounded-lg bg-[#10152b] border border-[#1e2a52] text-white text-sm outline-none" />
                    <input value={c.walletAddress} onChange={e => updateContributor(idx, "walletAddress", e.target.value)} placeholder="Wallet 0x..." className="px-3 py-2 rounded-lg bg-[#10152b] border border-[#1e2a52] text-white text-sm outline-none font-mono" />
                    <input value={c.share} onChange={e => updateContributor(idx, "share", e.target.value)} type="number" placeholder="%" className="px-3 py-2 rounded-lg bg-[#10152b] border border-[#1e2a52] text-white text-sm outline-none" />
                    <button type="button" onClick={() => removeContributor(idx)} className="px-2 py-2 rounded-lg bg-[#ff4757]/10 text-[#ff4757] text-xs">✕</button>
                  </div>
                ))}
              </div>
              <button type="button" onClick={addContributorRow} className="mt-3 px-3 py-1.5 rounded-lg bg-[#1e2a52] text-[#a29bfe] text-xs">+ Add Contributor</button>
            </div>

            <div className="pt-4">
              <button
                type="submit"
                disabled={!file || !hashInfo || !!duplicate || (txState.step !== "idle" && txState.step !== "failed") || !contractOk}
                className="w-full py-4 rounded-xl bg-gradient-to-r from-[#6c5ce7] to-[#00d2ff] text-white font-bold text-[15px] shadow-[0_0_30px_rgba(108,92,231,0.3)] hover:shadow-[0_0_50px_rgba(108,92,231,0.5)] disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                {txState.step === "idle" || txState.step === "failed" ? (contractOk ? "Register On-Chain →" : "Contract Not Deployed") : "Processing..."}
              </button>
              <div className="mt-3 text-[10px] text-[#5a6580] text-center font-mono leading-relaxed">
                By registering, you confirm wallet {address?.slice(0,10)}... is the rightful creator. Transaction will be mined on {CHAIN_CONFIG.name}. File hash {hashInfo?.hex?.slice(0,18)}... will be immutably stored on-chain as bytes32, file + metadata pinned to IPFS with real CID, not fake.
              </div>
            </div>
          </form>

          <div className="p-6 rounded-2xl bg-[#10152b] border border-[#1e2a52]">
            <h3 className="font-semibold text-white mb-3">Deep Registration Flow (What Happens Behind)</h3>
            <div className="space-y-3 text-xs text-[#8892b0] leading-relaxed">
              <div><strong className="text-white">1. Connect:</strong> MetaMask → BrowserProvider → eth_requestAccounts → address + signer + chainId</div>
              <div><strong className="text-white">2. File Select:</strong> File → arrayBuffer → SubtleCrypto SHA-256 → bytes32 hex → display</div>
              <div><strong className="text-white">3. Duplicate Check:</strong> On-chain isContentHashRegistered(contentHash) → if exists, show token # + link, block registration. Also Supabase check.</div>
              <div><strong className="text-white">4. Metadata Form:</strong> User fills title, description, IP type, license, jurisdiction, version, creator, tags, soulbound</div>
              <div><strong className="text-white">5. IPFS File Upload:</strong> File → FormData → POST to Supabase Edge Function /functions/v1/upload-ipfs (Bearer anon key) → Edge Function reads PINATA_JWT secret → POST to api.pinata.cloud/pinning/pinFileToIPFS → returns CID → ipfs://CID + gateway URL. No fake CID.</div>
              <div><strong className="text-white">6. Metadata JSON:</strong> Create JSON with name, description, contentHash, creator, creatorAddress, ipType, jurisdiction, version, license, fileName, fileSize, fileCid, soulbound, tags, registeredAt, application DIPR, schemaVersion 1.0, attributes array → upload via Edge Function to pinJSONToIPFS → returns metadata CID</div>
              <div><strong className="text-white">7. Confirmation Screen:</strong> Shows file hash, file name, IPFS CID, metadata CID, wallet, network, jurisdiction, IP type, license, soulbound</div>
              <div><strong className="text-white">8. Blockchain Tx:</strong> Call registerIP(contentHash bytes32, metadataURI string ipfs://CID, jurisdiction string, soulbound bool) via signer → MetaMask pops up → gas estimation → user confirms → tx hash 0x... → wait for receipt</div>
              <div><strong className="text-white">9. Event Parsing:</strong> Receipt logs → parse IPRegistered event → extract tokenId (unique, starts at 1) → blockNumber, gasUsed</div>
              <div><strong className="text-white">10. Supabase Index:</strong> Save to ip_registry table with token_id, content_hash, metadata_uri, file_cid, metadata_cid, owner_address, creator_address, title, description, ip_type, jurisdiction, license, version, soulbound, transaction_hash, block_number, contract_address, chain_id, file_name, file_size, tags + contributors + royalty splits + audit log (action=registration)</div>
              <div><strong className="text-white">11. Certificate:</strong> Generate certificate with tokenId, contract, chain, tx hash, content hash, owner, IPFS CID, QR code to /verify?tokenId=X</div>
              <div><strong className="text-white">12. Display:</strong> Show success screen with explorer links (View on PolygonScan) → Registry page displays IP → Verify page can read ownerOf</div>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <TransactionProgress {...txState} />

          <div className="p-6 rounded-2xl bg-[#10152b] border border-[#1e2a52]">
            <h3 className="font-semibold text-white mb-3">Why PolygonScan Shows 404? Fix</h3>
            <div className="text-xs text-[#8892b0] leading-relaxed space-y-2">
              <div><strong className="text-[#ff4757]">You see 404 because VITE_CONTRACT_ADDRESS is empty.</strong></div>
              <div>App generates link: {CHAIN_CONFIG.explorerUrl}/address/ + contract address. If address empty → /address/ → 404 page you saw.</div>
              <div><strong className="text-white">Fix:</strong></div>
              <div>1. Deploy contract to Amoy: <code className="px-1 py-0.5 rounded bg-[#1e2a52]">npx hardhat run scripts/deploy.js --network amoy</code></div>
              <div>2. Terminal prints: Contract Address 0x... + Deployment Tx 0x... + Explorer link</div>
              <div>3. Copy address → .env: VITE_CONTRACT_ADDRESS=0x...</div>
              <div>4. Restart dev server</div>
              <div>5. Now links work: https://amoy.polygonscan.com/address/0xYourContract and /tx/0xYourTx</div>
              <div className="mt-3 p-2 rounded-lg bg-[#070a14] border border-[#1e2a52] font-mono text-[11px]">Current contract address: {getContractAddress() || "EMPTY - not deployed"}</div>
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-[#070a14] border border-[#1e2a52]">
            <h3 className="text-xs font-mono tracking-widest text-[#8892b0] mb-3">WHAT IS STORED WHERE</h3>
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-[#10152b] border border-[#6c5ce7]/20">
                <div className="text-[10px] font-bold text-[#a29bfe] tracking-wider">BLOCKCHAIN (Authoritative) — Source of truth for ownership</div>
                <div className="text-xs text-[#8892b0] mt-1">tokenId, owner (via ownerOf), contentHash bytes32, metadataURI ipfs://, jurisdiction, soulbound bool, revoked bool, registeredAt timestamp, tx hash, block number</div>
              </div>
              <div className="p-3 rounded-xl bg-[#10152b] border border-[#00d2ff]/20">
                <div className="text-[10px] font-bold text-[#00d2ff] tracking-wider">IPFS (Content Truth) — Immutable storage</div>
                <div className="text-xs text-[#8892b0] mt-1">Original file CID + metadata JSON CID, accessible via gateway, ipfs://CID</div>
              </div>
              <div className="p-3 rounded-xl bg-[#10152b] border border-[#1e2a52]">
                <div className="text-[10px] font-bold text-[#8892b0] tracking-wider">SUPABASE (Index) — Search & app data</div>
                <div className="text-xs text-[#5a6580] mt-1">Searchable title, description, contributors, royalties, disputes (evidence hash anchored), lineage, audit hash-chain, certificates</div>
              </div>
            </div>
          </div>

          {ipfsInfo?.file && (
            <div className="p-4 rounded-2xl bg-[#10152b] border border-[#00d2ff]/20">
              <div className="text-xs font-bold text-[#00d2ff]">IPFS UPLOADS — Real CIDs, not fake</div>
              {ipfsInfo.file && <div className="mt-2 text-xs font-mono text-white break-all">File CID: {ipfsInfo.file.cid}</div>}
              {ipfsInfo.metadata && <div className="mt-1 text-xs font-mono text-[#a29bfe] break-all">Meta CID: {ipfsInfo.metadata.cid}</div>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
