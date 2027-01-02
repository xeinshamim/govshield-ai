"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertOctagon,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Link2,
  Lock,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { useConsoleSession } from "@/context/ConsoleSessionContext";
import {
  VerifyCustodyHashRequestSchema,
  VerifyMerkleProofRequestSchema,
  type AuditChainResult,
  type AuditLogEntry,
  type MerkleVerificationResult,
  type VerifyCustodyHashResult,
} from "@/lib/contracts";
import { ConsoleLoadingSkeleton } from "./ui/ConsolePrimitives";

interface AuditChainVerifierProps {
  refreshSignal: number;
  onRefreshingChange: (busy: boolean) => void;
}

function formatUtc(iso: string): string {
  try {
    return new Date(iso).toISOString().replace("T", " ").slice(0, 19);
  } catch {
    return iso;
  }
}

function shortHash(value: string): string {
  if (value === "GENESIS") return "GENESIS";
  if (value.length <= 16) return value;
  return `${value.slice(0, 10)}…${value.slice(-8)}`;
}

export function AuditChainVerifier({
  refreshSignal,
  onRefreshingChange,
}: AuditChainVerifierProps) {
  const { dict, activeTenantId, authHeaders, signOut } = useConsoleSession();

  const [entries, setEntries] = useState<AuditLogEntry[]>([]);
  const [verification, setVerification] = useState<AuditChainResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [forbiddenMessage, setForbiddenMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [merkleOpen, setMerkleOpen] = useState(false);
  const [merkleRoot, setMerkleRoot] = useState("");
  const [leafJson, setLeafJson] = useState("{}");
  const [proofJson, setProofJson] = useState("[]");
  const [merkleBusy, setMerkleBusy] = useState(false);
  const [merkleError, setMerkleError] = useState<string | null>(null);
  const [merkleResult, setMerkleResult] = useState<MerkleVerificationResult | null>(null);

  const [custodyOpen, setCustodyOpen] = useState(false);
  const [evidenceId, setEvidenceId] = useState("ev-bd-001");
  const [payloadUtf8, setPayloadUtf8] = useState("");
  const [expectedSha256, setExpectedSha256] = useState("");
  const [prevCustodyHash, setPrevCustodyHash] = useState("");
  const [custodyBusy, setCustodyBusy] = useState(false);
  const [custodyError, setCustodyError] = useState<string | null>(null);
  const [custodyResult, setCustodyResult] = useState<VerifyCustodyHashResult | null>(null);

  const loadAudit = useCallback(async () => {
    if (!activeTenantId) {
      setLoading(false);
      setError("No tenant UUID is active for audit inspection.");
      return;
    }

    setLoading(true);
    onRefreshingChange(true);
    setForbiddenMessage(null);
    setError(null);

    try {
      const res = await fetch(
        `/api/console/audit?tenant_id=${encodeURIComponent(activeTenantId)}`,
        {
          method: "GET",
          headers: authHeaders(),
          cache: "no-store",
        }
      );

      if (res.status === 401) {
        signOut();
        return;
      }

      const payload = (await res.json().catch(() => null)) as {
        entries?: AuditLogEntry[];
        verification?: AuditChainResult;
        detail?: string;
      } | null;

      if (res.status === 403) {
        setForbiddenMessage(payload?.detail || dict.audit.forbiddenBody);
        setEntries([]);
        setVerification(null);
        return;
      }

      if (!res.ok) {
        setError(payload?.detail || `Audit ledger request failed (HTTP ${res.status}).`);
        return;
      }

      setEntries(Array.isArray(payload?.entries) ? payload.entries : []);
      setVerification(payload?.verification ?? null);
    } catch {
      setError("Network failure while verifying WORM audit chain.");
    } finally {
      setLoading(false);
      onRefreshingChange(false);
    }
  }, [activeTenantId, authHeaders, signOut, dict.audit.forbiddenBody, onRefreshingChange]);

  useEffect(() => {
    void loadAudit();
  }, [loadAudit, refreshSignal]);

  async function handleVerifyMerkle(e: React.FormEvent) {
    e.preventDefault();
    if (!activeTenantId) return;

    setMerkleError(null);
    setMerkleResult(null);

    let parsedLeaf: unknown;
    try {
      parsedLeaf = JSON.parse(leafJson);
    } catch {
      setMerkleError(dict.audit.merkle.invalidLeafJson);
      return;
    }
    if (!parsedLeaf || typeof parsedLeaf !== "object" || Array.isArray(parsedLeaf)) {
      setMerkleError(dict.audit.merkle.invalidLeafJson);
      return;
    }

    let parsedProof: unknown;
    try {
      parsedProof = JSON.parse(proofJson);
    } catch {
      setMerkleError(dict.audit.merkle.invalidProofJson);
      return;
    }
    if (!Array.isArray(parsedProof)) {
      setMerkleError(dict.audit.merkle.invalidProofJson);
      return;
    }

    const candidate = VerifyMerkleProofRequestSchema.safeParse({
      tenant_id: activeTenantId,
      merkle_root: merkleRoot.trim().toLowerCase(),
      leaf_record: parsedLeaf,
      proof: parsedProof,
    });
    if (!candidate.success) {
      setMerkleError(
        candidate.error.issues[0]?.message || dict.audit.merkle.invalidProofJson
      );
      return;
    }

    setMerkleBusy(true);
    try {
      const res = await fetch("/api/console/audit/merkle/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders(),
          "X-Request-Id": crypto.randomUUID(),
        },
        body: JSON.stringify(candidate.data),
        cache: "no-store",
      });

      if (res.status === 401) {
        signOut();
        return;
      }

      const payload = (await res.json().catch(() => null)) as
        | (MerkleVerificationResult & { detail?: string })
        | { detail?: string }
        | null;

      if (!res.ok) {
        setMerkleError(
          payload && "detail" in payload && payload.detail
            ? payload.detail
            : `Merkle verification failed (HTTP ${res.status}).`
        );
        return;
      }

      if (payload && "verified" in payload) {
        setMerkleResult(payload);
      }
    } catch {
      setMerkleError("Network failure while verifying RFC 6962 Merkle inclusion proof.");
    } finally {
      setMerkleBusy(false);
    }
  }

  async function handleVerifyCustodyHash(e: React.FormEvent) {
    e.preventDefault();
    if (!activeTenantId) return;

    setCustodyError(null);
    setCustodyResult(null);

    const candidate = VerifyCustodyHashRequestSchema.safeParse({
      tenant_id: activeTenantId,
      evidence_id: evidenceId.trim(),
      payload_utf8: payloadUtf8,
      expected_sha256: expectedSha256.trim().toLowerCase(),
      prev_custody_hash: prevCustodyHash.trim() ? prevCustodyHash.trim().toLowerCase() : null,
    });
    if (!candidate.success) {
      setCustodyError(
        candidate.error.issues[0]?.message || "Invalid forensic custody hash verification payload."
      );
      return;
    }

    setCustodyBusy(true);
    try {
      const res = await fetch("/api/console/forensics/verify-hash", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders(),
          "X-Request-Id": crypto.randomUUID(),
        },
        body: JSON.stringify(candidate.data),
        cache: "no-store",
      });

      if (res.status === 401) {
        signOut();
        return;
      }

      const payload = (await res.json().catch(() => null)) as
        | (VerifyCustodyHashResult & { detail?: string })
        | { detail?: string }
        | null;

      if (!res.ok) {
        setCustodyError(
          payload && "detail" in payload && payload.detail
            ? payload.detail
            : `Custody digest verification failed (HTTP ${res.status}).`
        );
        return;
      }

      if (payload && "digest_valid" in payload) {
        setCustodyResult(payload);
      }
    } catch {
      setCustodyError("Network failure while verifying forensic custody SHA-256 digest.");
    } finally {
      setCustodyBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-800 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-50">
            {dict.audit.heading}
          </h1>
          <p className="mt-1 text-sm text-slate-400">{dict.audit.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!forbiddenMessage && (
            <>
              <button
                type="button"
                onClick={() => setCustodyOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] cursor-pointer"
              >
                <span>
                  {custodyOpen ? dict.audit.custody.toggleHide : dict.audit.custody.toggleShow}
                </span>
                {custodyOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setMerkleOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] cursor-pointer"
              >
                <span>
                  {merkleOpen ? dict.audit.merkle.toggleHide : dict.audit.merkle.toggleShow}
                </span>
                {merkleOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => void loadAudit()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-md bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)] disabled:opacity-60 cursor-pointer"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>{loading ? dict.audit.verifyingButton : dict.audit.verifyButton}</span>
          </button>
        </div>
      </div>

      {forbiddenMessage && (
        <div className="rounded-lg border border-amber-500/35 bg-amber-950/20 p-6">
          <div className="flex items-start gap-3">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-semibold text-amber-200">
                {dict.audit.forbiddenTitle}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-amber-200/80">
                {dict.audit.forbiddenBody}
              </p>
              <p className="font-mono-tabular mt-2 text-xs text-amber-300/90">
                {forbiddenMessage}
              </p>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-rose-500/40 bg-rose-950/25 p-4 text-xs text-rose-200"
        >
          <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {verification && (() => {
        const isEmptyLedger = verification.checked_entries === 0 && entries.length === 0;
        const isVerifiedNonEmpty = verification.valid && !isEmptyLedger;
        return (
          <section
            aria-live="polite"
            className={`rounded-lg border p-5 ${
              isEmptyLedger
                ? "border-[var(--border-subtle)] bg-[var(--surface-secondary)]"
                : isVerifiedNonEmpty
                  ? "border-emerald-500/35 bg-emerald-950/20"
                  : "border-rose-500/45 bg-rose-950/25"
            }`}
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                {isEmptyLedger ? (
                  <Link2
                    className="mt-0.5 h-5 w-5 shrink-0 text-slate-400"
                    aria-hidden="true"
                  />
                ) : isVerifiedNonEmpty ? (
                  <CheckCircle2
                    className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400"
                    aria-hidden="true"
                  />
                ) : (
                  <ShieldAlert
                    className="mt-0.5 h-5 w-5 shrink-0 text-rose-400"
                    aria-hidden="true"
                  />
                )}
                <div>
                  <h2
                    className={`text-sm font-semibold ${
                      isEmptyLedger
                        ? "text-slate-200"
                        : isVerifiedNonEmpty
                          ? "text-emerald-200"
                          : "text-rose-200"
                    }`}
                  >
                    {isEmptyLedger
                      ? dict.audit.chainEmptyTitle
                      : isVerifiedNonEmpty
                        ? dict.audit.chainValidTitle
                        : dict.audit.chainInvalidTitle}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">
                    {isEmptyLedger
                      ? dict.audit.chainEmptyBody
                      : isVerifiedNonEmpty
                        ? dict.audit.chainValidBody
                        : dict.audit.chainInvalidBody}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-300">
                <span>
                  {dict.audit.checkedEntriesLabel}:{" "}
                  <strong className="font-mono-tabular text-slate-100">
                    {verification.checked_entries}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {dict.audit.tenantScopeLabel}:{" "}
                  <strong className="font-mono-tabular text-emerald-400">
                    {verification.tenant_id.slice(0, 8)}…
                  </strong>
                </span>
              </div>
            </div>

            <p className="mt-3 border-t border-slate-800/80 pt-3 text-xs text-slate-400">
              {dict.audit.wormPolicyNotice}
            </p>
          </section>
        );
      })()}

      {!forbiddenMessage && custodyOpen && (
        <section
          aria-label={dict.audit.custody.heading}
          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5"
        >
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {dict.audit.custody.heading}
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {dict.audit.custody.subtitle}
            </p>
          </div>

          <form onSubmit={handleVerifyCustodyHash} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label
                  htmlFor="custody-evidence-id"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  {dict.audit.custody.evidenceIdLabel}
                </label>
                <input
                  id="custody-evidence-id"
                  type="text"
                  required
                  value={evidenceId}
                  onChange={(e) => setEvidenceId(e.target.value)}
                  className="font-mono-tabular mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="custody-expected-sha"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  {dict.audit.custody.expectedSha256Label}
                </label>
                <input
                  id="custody-expected-sha"
                  type="text"
                  required
                  value={expectedSha256}
                  onChange={(e) => setExpectedSha256(e.target.value)}
                  placeholder="64-character lowercase SHA-256 hex digest"
                  className="font-mono-tabular mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="custody-payload-utf8"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                {dict.audit.custody.payloadLabel}
              </label>
              <textarea
                id="custody-payload-utf8"
                rows={3}
                required
                value={payloadUtf8}
                onChange={(e) => setPayloadUtf8(e.target.value)}
                className="font-mono-tabular mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="custody-prev-hash"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                {dict.audit.custody.prevCustodyHashLabel}
              </label>
              <input
                id="custody-prev-hash"
                type="text"
                value={prevCustodyHash}
                onChange={(e) => setPrevCustodyHash(e.target.value)}
                placeholder="Optional 64-hex previous custody link hash"
                className="font-mono-tabular mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>

            {custodyError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-rose-500/40 bg-rose-950/25 px-3 py-2 text-xs text-rose-200"
              >
                <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
                <span>{custodyError}</span>
              </div>
            )}

            {custodyResult && (
              <div
                aria-live="polite"
                className={`rounded-md border p-3.5 text-xs space-y-1.5 ${
                  custodyResult.digest_valid
                    ? "border-emerald-500/40 bg-emerald-950/20 text-emerald-200"
                    : "border-rose-500/40 bg-rose-950/25 text-rose-200"
                }`}
              >
                <div className="font-semibold">
                  {custodyResult.digest_valid
                    ? dict.audit.custody.validTitle
                    : dict.audit.custody.invalidTitle}
                </div>
                <div className="font-mono-tabular break-all text-slate-300">
                  {dict.audit.custody.computedShaLabel}: {custodyResult.computed_sha256}
                </div>
                {custodyResult.custody_link_hash && (
                  <div className="font-mono-tabular break-all text-emerald-300">
                    {dict.audit.custody.linkHashLabel}: {custodyResult.custody_link_hash}
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={custodyBusy}
                className="inline-flex items-center gap-2 rounded-md bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)] disabled:opacity-60 cursor-pointer"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>
                  {custodyBusy
                    ? dict.audit.custody.submittingButton
                    : dict.audit.custody.submitButton}
                </span>
              </button>
            </div>
          </form>
        </section>
      )}

      {!forbiddenMessage && merkleOpen && (
        <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {dict.audit.merkle.heading}
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">{dict.audit.merkle.subtitle}</p>
          </div>

          <form onSubmit={handleVerifyMerkle} className="space-y-4">
            <div>
              <label
                htmlFor="merkle-root-input"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                {dict.audit.merkle.rootLabel}
              </label>
              <input
                id="merkle-root-input"
                type="text"
                value={merkleRoot}
                onChange={(e) => setMerkleRoot(e.target.value)}
                placeholder={dict.audit.merkle.rootPlaceholder}
                required
                className="font-mono-tabular mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label
                  htmlFor="merkle-leaf-input"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  {dict.audit.merkle.leafLabel}
                </label>
                <textarea
                  id="merkle-leaf-input"
                  rows={4}
                  value={leafJson}
                  onChange={(e) => setLeafJson(e.target.value)}
                  required
                  className="font-mono-tabular mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="merkle-proof-input"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  {dict.audit.merkle.proofLabel}
                </label>
                <textarea
                  id="merkle-proof-input"
                  rows={4}
                  value={proofJson}
                  onChange={(e) => setProofJson(e.target.value)}
                  required
                  className="font-mono-tabular mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>
            </div>

            {merkleError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-rose-500/40 bg-rose-950/25 px-3 py-2 text-xs text-rose-200"
              >
                <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
                <span>{merkleError}</span>
              </div>
            )}

            {merkleResult && (
              <div
                aria-live="polite"
                className={`rounded-md border p-3.5 text-xs ${
                  merkleResult.verified
                    ? "border-emerald-500/40 bg-emerald-950/20 text-emerald-200"
                    : "border-rose-500/40 bg-rose-950/25 text-rose-200"
                }`}
              >
                <div className="font-semibold">
                  {merkleResult.verified
                    ? dict.audit.merkle.verifiedTitle
                    : dict.audit.merkle.unverifiedTitle}
                </div>
                <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-300">
                  <span>
                    {dict.audit.merkle.proofValidLabel}:{" "}
                    <strong className="font-mono-tabular">
                      {merkleResult.proof_valid
                        ? dict.audit.merkle.yesLabel
                        : dict.audit.merkle.noLabel}
                    </strong>
                  </span>
                  <span>
                    {dict.audit.merkle.anchoredLabel}:{" "}
                    <strong className="font-mono-tabular">
                      {merkleResult.anchored_in_worm
                        ? dict.audit.merkle.yesLabel
                        : dict.audit.merkle.noLabel}
                    </strong>
                  </span>
                  {merkleResult.anchor_audit_id !== null && (
                    <span>
                      {dict.audit.merkle.anchorAuditIdLabel}:{" "}
                      <strong className="font-mono-tabular">
                        #{merkleResult.anchor_audit_id}
                      </strong>
                    </span>
                  )}
                </div>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={merkleBusy}
                className="inline-flex items-center gap-2 rounded-md bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>
                  {merkleBusy
                    ? dict.audit.merkle.submittingButton
                    : dict.audit.merkle.submitButton}
                </span>
              </button>
            </div>
          </form>
        </section>
      )}

      {!forbiddenMessage && (
        <section className="overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)]">
          {loading ? (
            <div className="p-4">
              <ConsoleLoadingSkeleton rows={4} />
            </div>
          ) : entries.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <Link2 className="h-8 w-8 text-[var(--text-muted)]" aria-hidden="true" />
              <h2 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
                {dict.audit.emptyTitle}
              </h2>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">{dict.audit.emptyBody}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    <th scope="col" className="px-4 py-3">{dict.audit.columns.seq}</th>
                    <th scope="col" className="px-4 py-3">{dict.audit.columns.timestamp}</th>
                    <th scope="col" className="px-4 py-3">{dict.audit.columns.actor}</th>
                    <th scope="col" className="px-4 py-3">{dict.audit.columns.action}</th>
                    <th scope="col" className="px-4 py-3">{dict.audit.columns.resource}</th>
                    <th scope="col" className="px-4 py-3">{dict.audit.columns.hashLink}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {entries.map((entry) => {
                    const anchoredRoot =
                      entry.action === "alert.batch_merkle_anchored" &&
                      typeof entry.metadata?.merkle_root === "string"
                        ? entry.metadata.merkle_root
                        : null;
                    return (
                      <tr key={entry.id} className="hover:bg-slate-800/35">
                        <td className="whitespace-nowrap px-4 py-3 font-mono-tabular text-slate-400">
                          #{entry.id}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono-tabular text-xs text-slate-300">
                          {formatUtc(entry.created_at)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-mono-tabular text-slate-100">{entry.actor_sub}</div>
                          <div className="text-xs text-slate-400">{entry.actor_role}</div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono-tabular text-emerald-400">
                          <div>{entry.action}</div>
                          {anchoredRoot && (
                            <button
                              type="button"
                              onClick={() => {
                                setMerkleRoot(anchoredRoot);
                                setMerkleOpen(true);
                                setMerkleResult(null);
                                setMerkleError(null);
                              }}
                              className="mt-1 rounded border border-emerald-500/40 bg-emerald-950/30 px-2 py-0.5 text-xs font-medium text-emerald-300 hover:bg-emerald-900/40"
                            >
                              {dict.audit.merkle.useAnchorButton}
                            </button>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono-tabular text-xs">
                          <div className="text-slate-200">
                            {entry.resource_type}: {entry.resource_id}
                          </div>
                          <div className="text-slate-500">req: {entry.request_id}</div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono-tabular text-xs">
                          <div className="text-slate-500">prev: {shortHash(entry.prev_hash)}</div>
                          <div className="text-emerald-400">hash: {shortHash(entry.entry_hash)}</div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
