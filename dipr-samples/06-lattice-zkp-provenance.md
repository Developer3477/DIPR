# Lattice-Based Provenance Attestation for Content Registries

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

*Submitted for review. Preprint hash registered for priority.*