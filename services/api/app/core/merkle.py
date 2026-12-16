"""
GovShield AI — RFC 6962 Domain-Separated SHA-256 Merkle Batch Anchoring (ADR-009 Phase 2C Part 1).

Provides deterministic, second-preimage-resistant Merkle tree construction,
inclusion proof generation, and constant-time proof verification for high-throughput
sovereign WORM audit anchoring without per-record PostgreSQL advisory lock contention.

Domain Separation:
  - Leaf hash:     SHA-256(0x00 || canonical_json(record))
  - Internal node: SHA-256(0x01 || left_digest_bytes || right_digest_bytes)
"""
from __future__ import annotations

import hashlib
import hmac
import json
import re
from typing import Any

LEAF_DOMAIN_PREFIX = b"\x00"
NODE_DOMAIN_PREFIX = b"\x01"
MAX_MERKLE_PROOF_DEPTH = 64
_SHA256_HEX_RE = re.compile(r"^[0-9a-f]{64}$")


def canonicalize_record(record: dict[str, Any]) -> bytes:
    """Serialize a structured telemetry/alert record deterministically as UTF-8 JSON."""
    return json.dumps(record, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")


def hash_merkle_leaf(record: dict[str, Any]) -> str:
    """Compute domain-separated SHA-256 leaf digest: SHA-256(0x00 || canonical_json(record))."""
    return hashlib.sha256(LEAF_DOMAIN_PREFIX + canonicalize_record(record)).hexdigest()


def hash_merkle_node(left_hex: str, right_hex: str) -> str:
    """Compute domain-separated SHA-256 parent digest: SHA-256(0x01 || left_bytes || right_bytes)."""
    left_bytes = bytes.fromhex(left_hex)
    right_bytes = bytes.fromhex(right_hex)
    return hashlib.sha256(NODE_DOMAIN_PREFIX + left_bytes + right_bytes).hexdigest()


def is_valid_sha256_hex(value: str) -> bool:
    return isinstance(value, str) and bool(_SHA256_HEX_RE.fullmatch(value))


def build_merkle_levels(leaf_hashes: list[str]) -> list[list[str]]:
    """
    Build all levels of a binary Merkle tree from bottom (level 0 = leaves) to top
    (level -1 = [root]). Odd trailing nodes are promoted cleanly to the next level
    without duplicating sibling hashes (preventing CVE-2012-2459-style duplicate-leaf ambiguity).
    """
    if not leaf_hashes:
        raise ValueError("Cannot construct a Merkle tree from an empty leaf list.")
    for h in leaf_hashes:
        if not is_valid_sha256_hex(h):
            raise ValueError("All Merkle leaf hashes must be 64-character lowercase SHA-256 hex strings.")

    levels: list[list[str]] = [list(leaf_hashes)]
    current = levels[0]
    while len(current) > 1:
        next_level: list[str] = []
        idx = 0
        n = len(current)
        while idx < n:
            if idx + 1 < n:
                next_level.append(hash_merkle_node(current[idx], current[idx + 1]))
            else:
                # Promote odd trailing node unchanged (no sibling duplication)
                next_level.append(current[idx])
            idx += 2
        levels.append(next_level)
        current = next_level
    return levels


def compute_merkle_root(records: list[dict[str, Any]]) -> tuple[str, list[str]]:
    """Return (merkle_root_hex, leaf_hashes) for a non-empty list of records."""
    leaf_hashes = [hash_merkle_leaf(rec) for rec in records]
    levels = build_merkle_levels(leaf_hashes)
    return levels[-1][0], leaf_hashes


def generate_merkle_proof(leaf_hashes: list[str], index: int) -> list[dict[str, str]]:
    """
    Generate an inclusion proof for the leaf at `index` in `leaf_hashes`.
    Each proof step is `{"position": "left" | "right", "hash": "<64-hex>"}`,
    indicating the side on which the sibling hash sits during parent hashing.
    """
    if index < 0 or index >= len(leaf_hashes):
        raise IndexError(f"Leaf index {index} out of range for {len(leaf_hashes)} leaves.")

    levels = build_merkle_levels(leaf_hashes)
    proof: list[dict[str, str]] = []
    pos = index
    for level in levels[:-1]:
        is_right_child = (pos % 2) == 1
        if is_right_child:
            sibling_idx = pos - 1
            proof.append({"position": "left", "hash": level[sibling_idx]})
        else:
            sibling_idx = pos + 1
            if sibling_idx < len(level):
                proof.append({"position": "right", "hash": level[sibling_idx]})
            # If odd trailing node was promoted, no sibling step is emitted at this level.
        pos //= 2
    return proof


def verify_merkle_proof(
    leaf_record: dict[str, Any],
    proof: list[dict[str, str]],
    expected_root: str,
) -> bool:
    """
    Verify that `leaf_record` is cryptographically included in `expected_root`
    given `proof`. Uses constant-time root comparison and enforces bounded depth.
    """
    if not is_valid_sha256_hex(expected_root):
        return False
    if not isinstance(proof, list) or len(proof) > MAX_MERKLE_PROOF_DEPTH:
        return False

    computed = hash_merkle_leaf(leaf_record)
    for step in proof:
        if not isinstance(step, dict):
            return False
        position = step.get("position")
        sibling_hash = step.get("hash")
        if position not in {"left", "right"} or not is_valid_sha256_hex(sibling_hash or ""):
            return False
        if position == "left":
            computed = hash_merkle_node(sibling_hash, computed)
        else:
            computed = hash_merkle_node(computed, sibling_hash)

    return hmac.compare_digest(computed, expected_root)
