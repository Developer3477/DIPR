import { expect } from "chai";
import hre from "hardhat";
const { ethers } = hre;

describe("DIPRRegistry", function () {
  let registry, owner, user1, user2;
  const sampleHash = ethers.keccak256(ethers.toUtf8Bytes("sample file content for testing"));
  const sampleHash2 = ethers.keccak256(ethers.toUtf8Bytes("different content"));
  const sampleURI = "ipfs://QmTestMetadataCID123";
  const sampleURI2 = "ipfs://QmTestMetadataCID456";
  const jurisdiction = "IN";

  beforeEach(async function () {
    [owner, user1, user2] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("DIPRRegistry");
    registry = await Factory.deploy(owner.address);
    await registry.waitForDeployment();
  });

  it("1. Registration succeeds", async function () {
    const tx = await registry.connect(user1).registerIP(sampleHash, sampleURI, jurisdiction, false);
    const receipt = await tx.wait();
    expect(receipt.status).to.equal(1);
    
    const tokenId = 1;
    expect(await registry.ownerOf(tokenId)).to.equal(user1.address);
    const record = await registry.getRecord(tokenId);
    expect(record.contentHash).to.equal(sampleHash);
    expect(record.metadataURI).to.equal(sampleURI);
    expect(record.jurisdiction).to.equal(jurisdiction);
    expect(record.soulbound).to.equal(false);
    expect(record.revoked).to.equal(false);

    // Event check
    const events = receipt.logs.map(log => {
      try { return registry.interface.parseLog(log); } catch { return null; }
    }).filter(Boolean);
    const regEvent = events.find(e => e.name === "IPRegistered");
    expect(regEvent).to.not.be.undefined;
    expect(regEvent.args.tokenId).to.equal(1n);
    expect(regEvent.args.owner).to.equal(user1.address);
  });

  it("2. Duplicate hash fails", async function () {
    await registry.connect(user1).registerIP(sampleHash, sampleURI, jurisdiction, false);
    await expect(
      registry.connect(user2).registerIP(sampleHash, sampleURI2, jurisdiction, false)
    ).to.be.revertedWithCustomError(registry, "DuplicateContentHash");
  });

  it("3. Owner is correct", async function () {
    await registry.connect(user1).registerIP(sampleHash, sampleURI, jurisdiction, false);
    expect(await registry.ownerOf(1)).to.equal(user1.address);
  });

  it("4. Token URI is correct", async function () {
    await registry.connect(user1).registerIP(sampleHash, sampleURI, jurisdiction, false);
    expect(await registry.tokenURI(1)).to.equal(sampleURI);
  });

  it("5. Content hash is correct", async function () {
    await registry.connect(user1).registerIP(sampleHash, sampleURI, jurisdiction, false);
    const rec = await registry.getRecord(1);
    expect(rec.contentHash).to.equal(sampleHash);
    const [exists, tokenId] = await registry.isContentHashRegistered(sampleHash);
    expect(exists).to.be.true;
    expect(tokenId).to.equal(1);
  });

  it("6. Soulbound token cannot transfer", async function () {
    await registry.connect(user1).registerIP(sampleHash, sampleURI, jurisdiction, true);
    expect(await registry.locked(1)).to.be.true;
    await expect(
      registry.connect(user1).transferFrom(user1.address, user2.address, 1)
    ).to.be.revertedWithCustomError(registry, "TokenIsSoulbound");
    
    // Also test safeTransfer
    await expect(
      registry.connect(user1)["safeTransferFrom(address,address,uint256)"](user1.address, user2.address, 1)
    ).to.be.revertedWithCustomError(registry, "TokenIsSoulbound");
  });

  it("7. Transferable token can transfer", async function () {
    await registry.connect(user1).registerIP(sampleHash, sampleURI, jurisdiction, false);
    expect(await registry.locked(1)).to.be.false;
    await registry.connect(user1).transferFrom(user1.address, user2.address, 1);
    expect(await registry.ownerOf(1)).to.equal(user2.address);
  });

  it("8. Unauthorized revoke fails", async function () {
    await registry.connect(user1).registerIP(sampleHash, sampleURI, jurisdiction, false);
    await expect(
      registry.connect(user1).revokeIP(1)
    ).to.be.reverted; // onlyOwner
    await expect(
      registry.connect(user2).revokeIP(1)
    ).to.be.reverted;
  });

  it("9. Authorized revoke succeeds", async function () {
    await registry.connect(user1).registerIP(sampleHash, sampleURI, jurisdiction, false);
    const tx = await registry.connect(owner).revokeIP(1);
    const receipt = await tx.wait();
    expect(receipt.status).to.equal(1);
    const rec = await registry.getRecord(1);
    expect(rec.revoked).to.be.true;

    const events = receipt.logs.map(log => {
      try { return registry.interface.parseLog(log); } catch { return null; }
    }).filter(Boolean);
    const revEvent = events.find(e => e.name === "IPRevoked");
    expect(revEvent).to.not.be.undefined;
    expect(revEvent.args.tokenId).to.equal(1n);
  });

  it("10. Revoked state is persisted", async function () {
    await registry.connect(user1).registerIP(sampleHash, sampleURI, jurisdiction, false);
    await registry.connect(owner).revokeIP(1);
    const rec = await registry.getRecord(1);
    expect(rec.revoked).to.be.true;
    // Still exists, owner still queryable
    expect(await registry.ownerOf(1)).to.equal(user1.address);
    // Cannot transfer revoked token
    await expect(
      registry.connect(user1).transferFrom(user1.address, user2.address, 1)
    ).to.be.revertedWithCustomError(registry, "TokenIsRevoked");
  });

  it("11. Events contain expected data", async function () {
    const tx = await registry.connect(user1).registerIP(sampleHash, sampleURI, jurisdiction, true);
    const receipt = await tx.wait();
    const block = await ethers.provider.getBlock(receipt.blockNumber);
    
    const parsed = receipt.logs.map(l => {
      try { return registry.interface.parseLog(l); } catch { return null; }
    }).filter(Boolean);
    
    const ipReg = parsed.find(e => e.name === "IPRegistered");
    expect(ipReg.args.contentHash).to.equal(sampleHash);
    expect(ipReg.args.metadataURI).to.equal(sampleURI);
    expect(ipReg.args.jurisdiction).to.equal(jurisdiction);
    expect(ipReg.args.soulbound).to.equal(true);
    expect(ipReg.args.timestamp).to.be.closeTo(block.timestamp, 5);

    const locked = parsed.find(e => e.name === "Locked");
    expect(locked).to.not.be.undefined;
    expect(locked.args.tokenId).to.equal(1n);
  });

  it("12. Multiple registrations create unique token IDs", async function () {
    await registry.connect(user1).registerIP(sampleHash, sampleURI, jurisdiction, false);
    await registry.connect(user1).registerIP(sampleHash2, sampleURI2, jurisdiction, true);
    expect(await registry.ownerOf(1)).to.equal(user1.address);
    expect(await registry.ownerOf(2)).to.equal(user1.address);
    expect(await registry.totalSupply()).to.equal(2);
    expect(await registry.nextTokenId()).to.equal(3);
    const rec1 = await registry.getRecord(1);
    const rec2 = await registry.getRecord(2);
    expect(rec1.contentHash).to.not.equal(rec2.contentHash);
  });

  it("Rejects zero hash", async function () {
    await expect(
      registry.connect(user1).registerIP(ethers.ZeroHash, sampleURI, jurisdiction, false)
    ).to.be.revertedWithCustomError(registry, "InvalidContentHash");
  });

  it("Rejects empty URI", async function () {
    await expect(
      registry.connect(user1).registerIP(sampleHash, "", jurisdiction, false)
    ).to.be.revertedWithCustomError(registry, "InvalidMetadataURI");
  });
});
