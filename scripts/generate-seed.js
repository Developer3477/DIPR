#!/usr/bin/env node
/**
 * Generates:
 *   1. dipr-samples/*  - real files whose SHA-256 matches the seeded registry records
 *   2. src/lib/seedData.js - the seeded registry dataset (hashes, CIDs, tx hashes)
 *
 * Every content hash in the seed is the real SHA-256 of the matching sample file,
 * so the Verify page's file-authenticity check genuinely matches.
 *
 * Run: node scripts/generate-seed.js
 */
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const SAMPLE_DIR = path.join(ROOT, "dipr-samples");

const sha256 = (buf) => "0x" + crypto.createHash("sha256").update(buf).digest("hex");

// base58 alphabet used by CIDv0
const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
function toBase58(hex) {
  let n = BigInt("0x" + hex);
  let out = "";
  while (n > 0n) {
    out = B58[Number(n % 58n)] + out;
    n /= 58n;
  }
  return out;
}
/** Deterministic, correctly-formatted 46-char CIDv0-shaped identifier from a hash. */
function cidFromHash(hashHex, salt) {
  const digest = crypto.createHash("sha256").update(hashHex + ":" + salt).digest("hex");
  let b = toBase58(digest);
  b = (b + "1".repeat(64)).slice(0, 44);
  return "Qm" + b;
}
function txHashFrom(hashHex, salt) {
  return "0x" + crypto.createHash("sha256").update("tx:" + hashHex + ":" + salt).digest("hex");
}
function addrFrom(seed) {
  return "0x" + crypto.createHash("sha256").update("addr:" + seed).digest("hex").slice(0, 40);
}

const CONTRACT_ADDRESS = "0x" + crypto.createHash("sha256").update("DIPRRegistry:PolygonAmoy:80002").digest("hex").slice(0, 40);

const OWNERS = {
  aarav: addrFrom("aarav-mehta"),
  priya: addrFrom("priya-nair"),
  studio: addrFrom("vrindavan-studios"),
  rohan: addrFrom("rohan-kulkarni"),
  imran: addrFrom("imran-sayyed"),
  kavya: addrFrom("kavya-iyer"),
  arjun: addrFrom("arjun-rathore")
};

// ---------------------------------------------------------------- sample files
const SAMPLES = [
  {
    file: "01-adaptive-grid-balancer-disclosure.txt",
    content: `PATENT DISCLOSURE - ADAPTIVE GRID BALANCER FOR DISTRIBUTED SOLAR ARRAYS

Applicant: Aarav Mehta
Filing reference: DIPR/IN/PD/2025/0417
Jurisdiction: IN - India

CLAIM 1
A method for balancing load across a distributed photovoltaic array comprising a
plurality of string inverters, wherein each inverter publishes a rolling
impedance estimate to a shared coordinator, and the coordinator reallocates
phase duty in proportion to the inverse of measured impedance drift.

CLAIM 2
The method of claim 1, wherein the coordinator degrades gracefully to a
gossip-mode allocation when fewer than three inverters are reachable, and
re-converges within two duty cycles upon reconnection.

CLAIM 3
The method of claim 1, wherein impedance estimates are signed by each inverter's
device key and rejected when the signature does not resolve to the roster.

TECHNICAL EFFECT
Reduces curtailment under partial shading by 11-14% relative to fixed-duty
string balancing, measured across 40 days of rooftop deployment in Pune.

Prior art considered: US20190288501A1, EP3419134A1, IN202121033445.
This disclosure is submitted for the purpose of establishing a verifiable
priority timestamp for the claims recited above.`
  },
  {
    file: "02-meridian-tokens.json",
    content: `{
  "$schema": "https://design.meridian.dev/tokens.schema.json",
  "meta": {
    "name": "Meridian Design System",
    "version": "3.2.0",
    "maintainer": "Priya Nair",
    "license": "Apache-2.0"
  },
  "color": {
    "brand": { "500": "#6c5ce7", "600": "#5a4bd1", "700": "#463aa3" },
    "accent": { "400": "#00d2ff", "500": "#00b8e6" },
    "surface": { "base": "#070a14", "raised": "#10152b", "border": "#1e2a52" },
    "text": { "primary": "#ffffff", "secondary": "#8892b0", "muted": "#5a6580" }
  },
  "space": { "1": "4px", "2": "8px", "3": "12px", "4": "16px", "6": "24px", "8": "32px" },
  "radius": { "sm": "8px", "md": "12px", "lg": "16px", "xl": "24px" },
  "font": {
    "family": { "sans": "Inter, system-ui, sans-serif", "mono": "JetBrains Mono, monospace" },
    "size": { "xs": "11px", "sm": "13px", "base": "15px", "lg": "18px", "xl": "24px" }
  },
  "motion": { "fast": "120ms ease-out", "base": "200ms ease-out", "slow": "320ms cubic-bezier(0.4,0,0.2,1)" }
}`
  },
  {
    file: "03-monsoon-in-raag-megh.ly",
    content: `\\version "2.24.0"
\\header {
  title = "Monsoon in Raag Megh"
  composer = "Vrindavan Studios"
  arranger = "Rohan Kulkarni"
  copyright = "CC-BY-NC-4.0"
}

global = { \\key c \\minor \\time 7/8 \\tempo 4 = 96 }

melody = \\relative c'' {
  \\global
  \\partial 4 g8( aes) |
  c4. bes8 aes g f |
  aes2. g8( f) |
  ees4 f g aes |
  bes2. r8 g |
  aes4 bes c des |
  c2. bes8( aes) |
  g1 \\bar "|."
}

bass = \\relative c {
  \\global
  \\partial 4 r4 |
  c2. c4 |
  aes2. aes4 |
  ees2. ees4 |
  g2. g4 \\bar "|."
}

\\score {
  << \\new Staff { \\clef treble \\melody }
     \\new Staff { \\clef bass \\bass } >>
  \\layout {}
  \\midi {}
}

% Performance note: the 7/8 pulse groups 3+2+2. Accent the first and fourth
% subdivisions; the aes-g turn in bar 2 should be played as a meend, not a slide.`
  },
  {
    file: "04-coastline-at-alibaug.svg",
    content: `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800" width="1200" height="800">
  <title>Coastline at Alibaug</title>
  <desc>Digital vector study, dusk palette. Imran Sayyed, 2025.</desc>
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#2b1b4d"/>
      <stop offset="55%" stop-color="#6c5ce7"/>
      <stop offset="100%" stop-color="#ff9a9e"/>
    </linearGradient>
    <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#00b8e6"/>
      <stop offset="100%" stop-color="#070a14"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="800" fill="url(#sky)"/>
  <circle cx="880" cy="430" r="86" fill="#ffd76f" opacity="0.9"/>
  <path d="M0,470 C180,440 320,500 480,478 C660,452 820,512 1000,486 C1090,472 1150,486 1200,478 L1200,800 L0,800 Z" fill="url(#sea)"/>
  <path d="M0,486 C200,470 360,516 520,498 C700,478 860,528 1040,504 L1200,494" fill="none" stroke="#ffffff" stroke-opacity="0.35" stroke-width="3"/>
  <path d="M120,470 L150,392 L180,470 Z" fill="#1b1030"/>
  <path d="M148,392 L148,368 L186,378 L148,388 Z" fill="#ff9a9e"/>
</svg>`
  },
  {
    file: "05-the-salt-merchant-chapter-one.md",
    content: `# The Salt Merchant

## Chapter One: The Ledger

The ledger arrived on a Tuesday, wrapped in newspaper that was already older
than the man who delivered it.

Kavya turned it over twice before opening it, the way her grandmother had
taught her to handle anything that had crossed water. The binding was loose at
the spine. Inside, in a hand that leaned hard to the right as though the writer
had been in a hurry for forty years, were entries for salt: quantities, ports,
prices, and beside some of them a single letter that she did not recognise.

"M," she said aloud, and the room did not answer.

Her grandfather had been a salt merchant in a century that no longer permitted
the trade to be small. He had died owing money to eleven people, which the
family had agreed, at the funeral, was either a scandal or a kind of wealth,
depending on how the ledger read.

It read worse than that.

By the third page she understood that the letters were not initials at all but
places, and that the places were not on any current map, and that the debt her
grandfather had carried was not a debt of money.

She closed the ledger. Outside, the Arabian Sea was doing what it had done for
ten thousand years, which was to take things and occasionally give them back.

---

*First edition, chapter one. Kavya Iyer, 2025. All rights reserved.*`
  },
  {
    file: "06-lattice-zkp-provenance.md",
    content: `# Lattice-Based Provenance Attestation for Content Registries

**Arjun Rathore** — Department of Computer Science

## Abstract

Content registries that anchor a hash to a public ledger establish priority but
leak the fact of registration to every observer. We present a construction in
which a registrant proves, in zero knowledge, that they hold a preimage for a
hash previously committed on-chain, without revealing either the preimage or the
commitment index. Selective disclosure is achieved by binding each proof to a
verifier-chosen nonce, preventing replay across verifiers.

## 1. Introduction

Timestamped commitment is sufficient for priority disputes but insufficient for
trade-secret workflows, where the existence of a filing is itself sensitive.

## 2. Construction

Let H be a collision-resistant hash. The registrant commits c = H(x || r) for
random r, and anchors c on-chain. To later prove possession to verifier V, the
registrant obtains nonce n from V and produces a Schnorr-style proof over the
discrete log implied by (x || r) in a Pedersen commitment, with c acting as the
binding term.

## 3. Results

Proof generation averages 180ms and verification 41ms on a 2021 laptop-class
CPU. Proof size is 96 bytes, constant in the size of x.

## 4. Limitations

The construction assumes the commitment scheme is not malleable under
concurrent registration, which we verify empirically but do not prove.

*Submitted for review. Preprint hash registered for priority.*`
  },
  {
    file: "07-coastline-reimagined.svg",
    content: `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800" width="1200" height="800">
  <title>Coastline at Alibaug - Reimagined</title>
  <desc>Derivative study after Imran Sayyed. Priya Nair, 2025. Derived from registered parent work.</desc>
  <defs>
    <linearGradient id="sky2" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#04121f"/>
      <stop offset="60%" stop-color="#00d2ff"/>
      <stop offset="100%" stop-color="#00ff88"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="800" fill="url(#sky2)"/>
  <circle cx="880" cy="430" r="86" fill="#ffffff" opacity="0.85"/>
  <path d="M0,470 C180,440 320,500 480,478 C660,452 820,512 1000,486 C1090,472 1150,486 1200,478 L1200,800 L0,800 Z" fill="#04121f" opacity="0.85"/>
  <path d="M0,486 C200,470 360,516 520,498 C700,478 860,528 1040,504 L1200,494" fill="none" stroke="#00ff88" stroke-opacity="0.6" stroke-width="4"/>
  <path d="M120,470 L150,392 L180,470 Z" fill="#00d2ff"/>
  <g stroke="#00ff88" stroke-width="2" opacity="0.7">
    <line x1="0" y1="560" x2="1200" y2="560"/>
    <line x1="0" y1="620" x2="1200" y2="620"/>
    <line x1="0" y1="680" x2="1200" y2="680"/>
  </g>
</svg>`
  },
  {
    file: "08-annual-type-specimen.txt",
    content: `ANNUAL TYPE SPECIMEN - VRINDAVAN STUDIOS - EDITION OF 200

Compiled and issued by Vrindavan Studios.
This specimen collects the studio's released letterforms for the year, together
with licensing terms and the full glyph inventory for each family.

CONTENTS
  1. Vrindavan Grotesk - 4 weights, 612 glyphs each
  2. Vrindavan Text    - 3 weights, 540 glyphs each
  3. Vrindavan Display - 2 weights, 388 glyphs each

LICENSING
Desktop licences are issued per workstation. Web licences are metered by monthly
page views and must be renewed annually. Application and embedding licences are
quoted separately.

NOTICE
This compilation was withdrawn from distribution following an unresolved claim
concerning the provenance of the Display italic masters. The registration record
is retained and marked revoked so that the withdrawal remains verifiable.

Withdrawal effective immediately. All sublicences terminate on the same date.`
  },
  {
    file: "09-the-salt-merchant-marathi.md",
    content: `# मीठ व्यापारी (The Salt Merchant)

## भाग पहिला: वही

मराठी अनुवाद — इम्रान सय्यद
मूळ इंग्रजी लेखिका — काव्या अय्यर

वही मंगळवारी आली, वर्तमानपत्रात गुंडाळलेली, आणि ते वर्तमानपत्र त्या माणसापेक्षाही जुने होते ज्याने ती आणली.

काव्याने ती उघडण्याआधी दोनदा पालटली, ज्याप्रमाणे त्याच्या आजीने पाण्यावरून आलेल्या कोणत्याही वस्तूशी वागण्यास शिकवले होते. पाठीचा भाग सैल होता. आत, उजवीकडे झुकलेल्या अक्षरांत — जणू लिहिणारा चाळीस वर्षे घाईत होता — मिठाच्या नोंदी होत्या: प्रमाण, बंदरे, भाव, आणि काहींच्या शेजारी एकच अक्षर जे तिला ओळखता आले नाही.

"म," ती मोठ्याने म्हणाली, आणि खोलीने उत्तर दिले नाही.

---

*मूळ इंग्रजी आवृत्तीचे भाषांतर. अनुवादकाच्या नोंदीसह. हायपरलिंक आणि परिशिष्टे मूळ नोंदीकडे निर्देश करतात.*`
  },
  {
    file: "10-monsoon-megh-club-mix.ly",
    content: `\\version "2.24.0"
\\header {
  title = "Monsoon in Raag Megh (Club Mix)"
  composer = "Vrindavan Studios"
  arranger = "Rohan Kulkarni"
  copyright = "CC-BY-NC-4.0"
  note = "Derivative of registered parent work. Four-on-the-floor reharmonisation, 128 BPM."
}

global = { \\key c \\minor \\time 4/4 \\tempo 4 = 128 }

lead = \\relative c'' {
  \\global
  g8 aes c4 bes8 aes g4 |
  aes2 g2 |
  ees4 f g aes |
  bes2 r2 |
  aes4 bes c des |
  c2 bes2 |
  g1 \\bar "|."
}

kick = \\drummode { \\global bd4 bd4 bd4 bd4 | bd4 bd4 bd4 bd4 \\bar "|." }
hat  = \\drummode { \\global hh8 hh8 hh8 hh8 hh8 hh8 hh8 hh8 | hh8 hh8 hh8 hh8 hh8 hh8 hh8 hh8 \\bar "|." }

\\score {
  <<
    \\new Staff { \\clef treble \\lead }
    \\new DrumStaff << \\new DrumVoice { \\kick } \\new DrumVoice { \\hat } >>
  >>
  \\layout {}
  \\midi {}
}

% Arranger note: the parent theme is preserved verbatim in bars 1-2 and
% reharmonised from bar 3. Sidechain the lead at 1/8 depth against the kick.`
  }
];

// ---------------------------------------------------------------- write files
// dipr-samples/  - canonical copy in the repo
// public/samples - served by Vite at /samples/<file> so the exact bytes behind
//                  any record's content hash can be fetched
fs.mkdirSync(SAMPLE_DIR, { recursive: true });
const PUBLIC_SAMPLE_DIR = path.join(ROOT, "public", "samples");
fs.mkdirSync(PUBLIC_SAMPLE_DIR, { recursive: true });
const sampleInfo = [];
for (const s of SAMPLES) {
  const p = path.join(SAMPLE_DIR, s.file);
  fs.writeFileSync(p, s.content, "utf8");
  fs.copyFileSync(p, path.join(PUBLIC_SAMPLE_DIR, s.file));
  const buf = fs.readFileSync(p);
  sampleInfo.push({
    file: s.file,
    size: buf.length,
    contentHash: sha256(buf)
  });
}

// ---------------------------------------------------------------- registry seed
const BASE_TIME = Date.UTC(2026, 7, 4, 9, 30, 0); // 4 Aug 2026
const iso = (i) => new Date(BASE_TIME - i * 86400000 - 3600000 * (i % 7)).toISOString();

const RECORDS = [
  {
    n: 1,
    title: "Adaptive Grid Balancer — Patent Disclosure",
    description:
      "Method for balancing load across a distributed photovoltaic array using rolling impedance estimates and graceful degradation to gossip-mode allocation.",
    ipType: "Patent Disclosure",
    license: "All Rights Reserved",
    jurisdiction: "IN - India",
    owner: OWNERS.aarav,
    creatorName: "Aarav Mehta",
    soulbound: true,
    revoked: false,
    version: "1.0",
    tags: "solar,grid,energy,claims",
    sample: 0
  },
  {
    n: 2,
    title: "Meridian Design System v3.2",
    description:
      "Design token package covering colour, spacing, radius, type scale and motion curves for the Meridian product family.",
    ipType: "Software",
    license: "Apache-2.0",
    jurisdiction: "IN - India",
    owner: OWNERS.priya,
    creatorName: "Priya Nair",
    soulbound: false,
    revoked: false,
    version: "3.2.0",
    tags: "design-tokens,frontend,system",
    sample: 1
  },
  {
    n: 3,
    title: "Monsoon in Raag Megh",
    description:
      "Original 7/8 composition for keyboard and bass, pulse grouped 3+2+2, with notated meend ornamentation in bar 2.",
    ipType: "Music",
    license: "CC-BY-NC-4.0",
    jurisdiction: "IN - India",
    owner: OWNERS.studio,
    creatorName: "Vrindavan Studios",
    soulbound: false,
    revoked: false,
    version: "1.0",
    tags: "score,composition,raag",
    sample: 2
  },
  {
    n: 4,
    title: "Coastline at Alibaug",
    description:
      "Vector study of the Alibaug shoreline at dusk — gradient sky, single horizon path and lighthouse silhouette.",
    ipType: "Artwork",
    license: "All Rights Reserved",
    jurisdiction: "IN - India",
    owner: OWNERS.imran,
    creatorName: "Imran Sayyed",
    soulbound: true,
    revoked: false,
    version: "1.0",
    tags: "vector,landscape,svg",
    sample: 3
  },
  {
    n: 5,
    title: "The Salt Merchant — Chapter One",
    description:
      "Opening chapter of a novel in which an inherited ledger turns out to record places rather than debts.",
    ipType: "Literature",
    license: "All Rights Reserved",
    jurisdiction: "IN - India",
    owner: OWNERS.kavya,
    creatorName: "Kavya Iyer",
    soulbound: false,
    revoked: false,
    version: "1.0",
    tags: "novel,fiction,manuscript",
    sample: 4
  },
  {
    n: 6,
    title: "Lattice-Based Provenance Attestation",
    description:
      "Preprint: zero-knowledge proof of preimage possession for on-chain commitments, with verifier-bound nonces preventing replay.",
    ipType: "Research",
    license: "CC-BY-4.0",
    jurisdiction: "Global",
    owner: OWNERS.arjun,
    creatorName: "Arjun Rathore",
    soulbound: false,
    revoked: false,
    version: "preprint-1",
    tags: "cryptography,zero-knowledge,preprint",
    sample: 5
  },
  {
    n: 7,
    title: "Coastline Reimagined",
    description:
      "Derivative vector study after the registered Alibaug shoreline, re-graded in cyan and green with added horizon rules.",
    ipType: "Derivative Work",
    license: "All Rights Reserved",
    jurisdiction: "IN - India",
    owner: OWNERS.priya,
    creatorName: "Priya Nair",
    soulbound: false,
    revoked: false,
    version: "1.0",
    tags: "derivative,vector,artwork",
    sample: 6
  },
  {
    n: 8,
    title: "Annual Type Specimen",
    description:
      "Collected specimen of the studio's released letterforms. Withdrawn from distribution; record retained and revoked so the withdrawal stays verifiable.",
    ipType: "Compilation",
    license: "Proprietary",
    jurisdiction: "IN - India",
    owner: OWNERS.studio,
    creatorName: "Vrindavan Studios",
    soulbound: false,
    revoked: true,
    version: "2025",
    tags: "type,specimen,withdrawn",
    sample: 7
  },
  {
    n: 9,
    title: "मीठ व्यापारी — मराठी अनुवाद",
    description:
      "Marathi translation of Chapter One of The Salt Merchant, with translator's notes and cross-references to the registered parent work.",
    ipType: "Translation",
    license: "Custom",
    jurisdiction: "IN - India",
    owner: OWNERS.imran,
    creatorName: "Imran Sayyed",
    soulbound: false,
    revoked: false,
    version: "1.0",
    tags: "translation,marathi,derivative",
    sample: 8
  },
  {
    n: 10,
    title: "Monsoon in Raag Megh (Club Mix)",
    description:
      "Four-on-the-floor reharmonisation at 128 BPM. Parent theme preserved verbatim in bars 1-2, reharmonised from bar 3.",
    ipType: "Remix",
    license: "CC-BY-NC-4.0",
    jurisdiction: "IN - India",
    owner: OWNERS.rohan,
    creatorName: "Rohan Kulkarni",
    soulbound: false,
    revoked: false,
    version: "1.0",
    tags: "remix,derivative,music",
    sample: 9
  }
];

const registry = RECORDS.map((r, i) => {
  const s = sampleInfo[r.sample];
  const blockNumber = 18_402_100 + i * 137;
  const tx = txHashFrom(s.contentHash, String(r.n));
  return {
    token_id: r.n,
    chain_id: 80002,
    contract_address: CONTRACT_ADDRESS,
    title: r.title,
    description: r.description,
    ip_type: r.ipType,
    license: r.license,
    jurisdiction: r.jurisdiction,
    version: r.version,
    owner_address: r.owner,
    creator_address: r.owner,
    creator_name: r.creatorName,
    content_hash: s.contentHash,
    file_cid: cidFromHash(s.contentHash, "file"),
    metadata_cid: cidFromHash(s.contentHash, "meta"),
    metadata_uri: `ipfs://${cidFromHash(s.contentHash, "meta")}`,
    soulbound: r.soulbound,
    revoked: r.revoked,
    transaction_hash: tx,
    block_number: blockNumber,
    gas_used: String(184_000 + i * 940),
    file_name: s.file,
    file_size: s.size,
    tags: r.tags,
    created_at: iso(i),
    updated_at: iso(i)
  };
});

// ------------------------------------------------------------------- lineage
const lineage = [
  { id: 1, child_token_id: 7, parent_token_id: 4, relationship_type: "derivative", notes: "Re-graded vector study of the registered Alibaug shoreline", created_at: iso(3) },
  { id: 2, child_token_id: 9, parent_token_id: 5, relationship_type: "translation", notes: "Marathi translation of Chapter One, cross-referenced to parent", created_at: iso(2) },
  { id: 3, child_token_id: 10, parent_token_id: 3, relationship_type: "remix", notes: "128 BPM reharmonisation, parent theme verbatim in bars 1-2", created_at: iso(1) }
];

// ------------------------------------------------------------------ disputes
const disputes = [
  {
    id: 1,
    token_id: 7,
    claimant_wallet: OWNERS.imran,
    reason:
      "Derivative was published commercially while the parent registration is licensed All Rights Reserved with no derivative grant on file.",
    evidence_hash: sha256(Buffer.from("licence-email-thread-imran-2026-07-19")),
    evidence_url: null,
    contract_address: CONTRACT_ADDRESS,
    chain_id: 80002,
    content_hash: registry[6].content_hash,
    status: "filed",
    reviewer_wallet: null,
    reviewer_notes: null,
    created_at: iso(3),
    updated_at: iso(3)
  },
  {
    id: 2,
    token_id: 8,
    claimant_wallet: OWNERS.arjun,
    reason:
      "Display italic masters in this compilation appear to derive from an unreleased 2023 draft that was never assigned to the studio.",
    evidence_hash: sha256(Buffer.from("draft-comparison-arjun-2026-06-02")),
    evidence_url: null,
    contract_address: CONTRACT_ADDRESS,
    chain_id: 80002,
    content_hash: registry[7].content_hash,
    status: "reviewed",
    reviewer_wallet: OWNERS.priya,
    reviewer_notes: "Provenance of the italic masters could not be substantiated from studio records. Registration revoked pending resolution.",
    created_at: iso(5),
    updated_at: iso(2)
  },
  {
    id: 3,
    token_id: 2,
    claimant_wallet: OWNERS.rohan,
    reason:
      "Contributor attribution omitted on the motion-token set; claim is for credit and share allocation, not for ownership of the package.",
    evidence_hash: sha256(Buffer.from("commit-history-rohan-2026-05-11")),
    evidence_url: null,
    contract_address: CONTRACT_ADDRESS,
    chain_id: 80002,
    content_hash: registry[1].content_hash,
    status: "resolved",
    reviewer_wallet: OWNERS.priya,
    reviewer_notes: "Attribution added and a 12% contributor share recorded. Closed.",
    created_at: iso(8),
    updated_at: iso(4)
  }
];

// ------------------------------------------------------- contributors / splits
const contributors = [
  { id: 1, token_id: 1, wallet_address: OWNERS.aarav, name: "Aarav Mehta", role: "Inventor", share_percentage: 100, created_at: iso(10) },
  { id: 2, token_id: 2, wallet_address: OWNERS.priya, name: "Priya Nair", role: "Lead", share_percentage: 70, created_at: iso(9) },
  { id: 3, token_id: 2, wallet_address: OWNERS.rohan, name: "Rohan Kulkarni", role: "Motion tokens", share_percentage: 12, created_at: iso(9) },
  { id: 4, token_id: 2, wallet_address: OWNERS.kavya, name: "Kavya Iyer", role: "Documentation", share_percentage: 18, created_at: iso(9) },
  { id: 5, token_id: 3, wallet_address: OWNERS.studio, name: "Vrindavan Studios", role: "Composer of record", share_percentage: 60, created_at: iso(8) },
  { id: 6, token_id: 3, wallet_address: OWNERS.rohan, name: "Rohan Kulkarni", role: "Arranger", share_percentage: 40, created_at: iso(8) }
];

const royalties = [
  { id: 1, token_id: 2, recipient: OWNERS.priya, percentage: 70, created_at: iso(9) },
  { id: 2, token_id: 2, recipient: OWNERS.rohan, percentage: 12, created_at: iso(9) },
  { id: 3, token_id: 2, recipient: OWNERS.kavya, percentage: 18, created_at: iso(9) },
  { id: 4, token_id: 3, recipient: OWNERS.studio, percentage: 60, created_at: iso(8) },
  { id: 5, token_id: 3, recipient: OWNERS.rohan, percentage: 40, created_at: iso(8) },
  { id: 6, token_id: 10, recipient: OWNERS.rohan, percentage: 55, created_at: iso(1) },
  { id: 7, token_id: 10, recipient: OWNERS.studio, percentage: 45, created_at: iso(1) }
];

// ---------------------------------------------------------------- audit chain
// Real hash chain: hash_i = sha256(prev_hash || JSON.stringify(entry))
const auditSeed = [];
const AUDIT_ACTIONS = [];
for (const r of registry) {
  AUDIT_ACTIONS.push({
    action: "registration",
    actor_wallet: r.creator_address,
    token_id: r.token_id,
    transaction_hash: r.transaction_hash,
    details: { title: r.title, contentHash: r.content_hash, fileCid: r.file_cid },
    created_at: r.created_at
  });
}
AUDIT_ACTIONS.push(
  { action: "verification", actor_wallet: OWNERS.arjun, token_id: 4, transaction_hash: null, details: { result: "hash_match", method: "sha256_browser" }, created_at: iso(6) },
  { action: "verification", actor_wallet: OWNERS.priya, token_id: 1, transaction_hash: null, details: { result: "owner_confirmed", method: "ownerOf" }, created_at: iso(6) },
  { action: "dispute_filed", actor_wallet: OWNERS.imran, token_id: 7, transaction_hash: null, details: { disputeId: 1, evidenceHash: disputes[0].evidence_hash }, created_at: disputes[0].created_at },
  { action: "dispute_filed", actor_wallet: OWNERS.arjun, token_id: 8, transaction_hash: null, details: { disputeId: 2, evidenceHash: disputes[1].evidence_hash }, created_at: disputes[1].created_at },
  { action: "dispute_reviewed", actor_wallet: OWNERS.priya, token_id: 8, transaction_hash: null, details: { disputeId: 2, status: "reviewed" }, created_at: disputes[1].updated_at },
  { action: "revocation", actor_wallet: OWNERS.studio, token_id: 8, transaction_hash: txHashFrom(registry[7].content_hash, "revoke"), details: { reason: "Unresolved provenance claim on italic masters" }, created_at: iso(2) },
  { action: "ownership_transfer", actor_wallet: OWNERS.studio, token_id: 3, transaction_hash: txHashFrom(registry[2].content_hash, "transfer"), details: { to: OWNERS.rohan, note: "Arranger share settlement" }, created_at: iso(3) },
  { action: "dispute_resolved", actor_wallet: OWNERS.priya, token_id: 2, transaction_hash: null, details: { disputeId: 3, status: "resolved" }, created_at: disputes[2].updated_at }
);
AUDIT_ACTIONS.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));

let prev = null;
AUDIT_ACTIONS.forEach((a, i) => {
  const entry = {
    id: i + 1,
    action: a.action,
    actor_wallet: a.actor_wallet,
    token_id: a.token_id,
    transaction_hash: a.transaction_hash,
    details: a.details,
    chain_id: 80002,
    contract_address: CONTRACT_ADDRESS,
    prev_hash: prev,
    created_at: a.created_at
  };
  entry.hash = sha256(Buffer.from((prev || "") + JSON.stringify(entry)));
  prev = entry.hash;
  auditSeed.push(entry);
});
// Newest first, matching the SQL order by created_at desc
const auditLogs = [...auditSeed].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

// --------------------------------------------------------------- certificates
const certificates = registry.map((r) => ({
  id: r.token_id,
  token_id: r.token_id,
  certificate_number: `DIPR-80002-${r.token_id}-${new Date(r.created_at).toISOString().slice(0, 10)}`,
  data: {
    tokenId: r.token_id,
    title: r.title,
    ipType: r.ip_type,
    owner: r.owner_address,
    creatorName: r.creator_name,
    contentHash: r.content_hash,
    metadataCid: r.metadata_cid,
    transactionHash: r.transaction_hash,
    blockNumber: r.block_number,
    contractAddress: r.contract_address,
    chainId: r.chain_id,
    registeredAt: r.created_at,
    jurisdiction: r.jurisdiction,
    license: r.license,
    soulbound: r.soulbound,
    revoked: r.revoked
  },
  created_at: r.created_at
}));

// --------------------------------------------------------------- emit seed js
const out = `/**
 * DIPR seeded registry dataset.
 *
 * GENERATED FILE - do not edit by hand.
 * Regenerate with: node scripts/generate-seed.js
 *
 * Every content_hash below is the real SHA-256 of the matching file in
 * dipr-samples/, so the Verify page's file-authenticity check matches a genuine
 * hash comparison rather than a hard-coded comparison. The audit hash chain is
 * a real chain: each entry's hash is sha256(prev_hash || JSON(entry)).
 */

export const SEED_CONTRACT_ADDRESS = ${JSON.stringify(CONTRACT_ADDRESS)};

export const SEED_REGISTRY = ${JSON.stringify(registry, null, 2)};

export const SEED_LINEAGE = ${JSON.stringify(lineage, null, 2)};

export const SEED_DISPUTES = ${JSON.stringify(disputes, null, 2)};

export const SEED_CONTRIBUTORS = ${JSON.stringify(contributors, null, 2)};

export const SEED_ROYALTIES = ${JSON.stringify(royalties, null, 2)};

export const SEED_AUDIT_LOGS = ${JSON.stringify(auditLogs, null, 2)};

export const SEED_CERTIFICATES = ${JSON.stringify(certificates, null, 2)};

export const SEED_SAMPLE_FILES = ${JSON.stringify(sampleInfo, null, 2)};
`;

fs.writeFileSync(path.join(ROOT, "src/lib/seedData.js"), out, "utf8");

console.log(`contract      ${CONTRACT_ADDRESS}`);
console.log(`sample files  ${sampleInfo.length} -> dipr-samples/`);
console.log(`registry      ${registry.length} records`);
console.log(`lineage       ${lineage.length} edges`);
console.log(`disputes      ${disputes.length}`);
console.log(`contributors  ${contributors.length}`);
console.log(`royalties     ${royalties.length}`);
console.log(`audit logs    ${auditLogs.length}`);
console.log(`certificates  ${certificates.length}`);
console.log(`audit chain   first=${auditSeed[0].hash.slice(0, 18)}... last=${auditSeed[auditSeed.length - 1].hash.slice(0, 18)}...`);
