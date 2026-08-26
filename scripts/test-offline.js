import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { ethers } from "ethers";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const artifactPath = path.join(__dirname, "../artifacts/contracts/DIPRRegistry.sol/DIPRRegistry.json");
const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));
const abi = artifact.abi;
const bytecode = artifact.bytecode;
const provider = new ethers.JsonRpcProvider("http://127.0.0.1:8545");
const privateKeys = [
  "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80",
  "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d",
  "0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a"
];
function getWallet(index){ return new ethers.Wallet(privateKeys[index], provider); }
async function getNonce(addr){ const c = await provider.send("eth_getTransactionCount", [addr, "latest"]); return parseInt(c,16); }
async function send(contractAddress, walletIndex, method, args){
  const wallet = getWallet(walletIndex);
  const nonce = await getNonce(wallet.address);
  const contract = new ethers.Contract(contractAddress, abi, wallet);
  const tx = await contract[method](...args, { nonce });
  const receipt = await tx.wait();
  return { tx, receipt, contract };
}
async function main(){
  const owner = getWallet(0);
  const user1Addr = getWallet(1).address;
  const user2Addr = getWallet(2).address;
  console.log("Owner:", owner.address);
  console.log("User1:", user1Addr);
  console.log("User2:", user2Addr);
  const factory = new ethers.ContractFactory(abi, bytecode, owner);
  const contract = await factory.deploy(owner.address);
  await contract.waitForDeployment();
  const address = await contract.getAddress();
  console.log("Deployed to:", address);
  const sampleHash = ethers.keccak256(ethers.toUtf8Bytes("sample file content for testing"));
  const sampleHash2 = ethers.keccak256(ethers.toUtf8Bytes("different content"));
  const sampleURI = "ipfs://QmTestMetadataCID123";
  const sampleURI2 = "ipfs://QmTestMetadataCID456";
  const jurisdiction = "IN";
  console.log("\n=== Running Tests ===");
  console.log("\n1. Registration succeeds");
  let { receipt } = await send(address, 1, "registerIP", [sampleHash, sampleURI, jurisdiction, false]);
  console.log("✓ Tx mined:", receipt.hash);
  let contractRead = new ethers.Contract(address, abi, provider);
  let ownerOf = await contractRead.ownerOf(1);
  console.log("✓ Owner:", ownerOf);
  if (ownerOf.toLowerCase() !== user1Addr.toLowerCase()) throw new Error("Owner mismatch");
  console.log("\n2. Duplicate hash fails");
  try{ await send(address, 2, "registerIP", [sampleHash, sampleURI2, jurisdiction, false]); throw new Error("Should have reverted"); }catch(e){ if(e.message.includes("Should have reverted")) throw e; console.log("✓ Correctly reverted duplicate"); }
  console.log("\n3. Owner correct");
  let o = await contractRead.ownerOf(1);
  if(o.toLowerCase()!==user1Addr.toLowerCase()) throw new Error("Owner incorrect");
  console.log("✓ Owner correct");
  console.log("\n4. Token URI correct");
  let uri = await contractRead.tokenURI(1);
  if(uri!==sampleURI) throw new Error("URI mismatch");
  console.log("✓ URI correct:", uri);
  console.log("\n5. Content hash correct");
  let r = await contractRead.getRecord(1);
  if(r.contentHash!==sampleHash) throw new Error("Hash mismatch");
  let [exists, tokenId] = await contractRead.isContentHashRegistered(sampleHash);
  if(!exists || Number(tokenId)!==1) throw new Error("isContentHashRegistered failed");
  console.log("✓ Hash correct");
  console.log("\n6. Soulbound token cannot transfer");
  await send(address, 1, "registerIP", [sampleHash2, sampleURI2, jurisdiction, true]);
  let locked = await contractRead.locked(2);
  if(!locked) throw new Error("Should be locked");
  try{ await send(address, 1, "transferFrom", [user1Addr, user2Addr, 2]); throw new Error("Should have reverted soulbound"); }catch(e){ if(e.message.includes("Should have reverted soulbound")) throw e; console.log("✓ Soulbound transfer reverted"); }
  console.log("\n7. Transferable token can transfer");
  let isLocked = await contractRead.locked(1);
  if(isLocked) throw new Error("Should not be locked");
  await send(address, 1, "transferFrom", [user1Addr, user2Addr, 1]);
  let newOwner = await contractRead.ownerOf(1);
  if(newOwner.toLowerCase()!==user2Addr.toLowerCase()) throw new Error("Transfer failed");
  console.log("✓ Transferable transfer succeeded");
  console.log("\n8. Unauthorized revoke fails");
  try{ await send(address, 1, "revokeIP", [1]); throw new Error("Should have reverted unauthorized"); }catch(e){ if(e.message.includes("Should have reverted unauthorized")) throw e; console.log("✓ Unauthorized revoke reverted"); }
  console.log("\n9. Authorized revoke succeeds");
  let res = await send(address, 0, "revokeIP", [1]);
  console.log("✓ Revoke tx:", res.receipt.hash);
  let recAfter = await contractRead.getRecord(1);
  if(!recAfter.revoked) throw new Error("Not revoked");
  console.log("✓ Revoked state true");
  console.log("\n10. Revoked state persisted");
  let ownerStill = await contractRead.ownerOf(1);
  if(ownerStill.toLowerCase()!==user2Addr.toLowerCase()) throw new Error("Owner changed after revoke");
  try{ await send(address, 2, "transferFrom", [user2Addr, user1Addr, 1]); throw new Error("Should not transfer revoked"); }catch(e){ if(e.message.includes("Should not transfer revoked")) throw e; console.log("✓ Revoked token cannot transfer"); }
  console.log("\n11. Events contain expected data");
  const sampleHash3 = ethers.keccak256(ethers.toUtf8Bytes("third content"));
  res = await send(address, 1, "registerIP", [sampleHash3, sampleURI, jurisdiction, true]);
  receipt = res.receipt;
  let foundReg=false, foundLocked=false;
  for(const log of receipt.logs){ try{ const parsed=res.contract.interface.parseLog(log); if(parsed.name==="IPRegistered"){ foundReg=true; console.log("✓ Found IPRegistered:", parsed.args.tokenId.toString()); } if(parsed.name==="Locked") foundLocked=true; }catch{} }
  if(!foundReg) throw new Error("IPRegistered event not found");
  if(!foundLocked) throw new Error("Locked event not found");
  console.log("✓ Events OK");
  console.log("\n12. Multiple registrations unique token IDs");
  let total = await contractRead.totalSupply();
  console.log("✓ Total supply:", total.toString());
  let next = await contractRead.nextTokenId();
  console.log("✓ Next token ID:", next.toString());
  if(Number(total)!==3) throw new Error(`Total supply should be 3, got ${total}`);
  if(Number(next)!==4) throw new Error(`Next token ID should be 4, got ${next}`);
  console.log("\n✅ All 12 tests passed!");
}
main().catch(e=>{ console.error(e); process.exit(1); });
