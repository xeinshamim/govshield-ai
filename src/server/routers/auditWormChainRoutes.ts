import { json as expressJson, type Response, type Router } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import {
  type AuthenticatedRequest,
  authorizeTenantAccess,
  requireAnyPortalAccess,
  requireVerifiedAuth,
} from '../authMiddleware.ts';
import { sendProblem } from '../problemDetails.ts';
import { AUDIT_ROLES, formatZodErrors, safeIdSchema } from './routerHelpers.ts';

export const AUDIT_GENESIS_PREV_HASH = '0'.repeat(64);

export interface CanonicalAuditHashPayload {
  tenantId: string;
  sequence: number;
  correlationId: string;
  actorUid: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  decision: 'ALLOW' | 'DENY';
  summary: string;
  prevHash: string;
}

export function computeCanonicalAuditPayloadString(payload: CanonicalAuditHashPayload): string {
  return JSON.stringify({
    tenantId: payload.tenantId,
    sequence: payload.sequence,
    correlationId: payload.correlationId,
    actorUid: payload.actorUid,
    actorRole: payload.actorRole,
    action: payload.action,
    targetType: payload.targetType,
    targetId: payload.targetId,
    decision: payload.decision,
    summary: payload.summary,
    prevHash: payload.prevHash,
  });
}

export function computeCanonicalAuditHash(payload: CanonicalAuditHashPayload): string {
  const canonical = computeCanonicalAuditPayloadString(payload);
  return crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
}

function constantTimeHexEqual(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, 'hex');
  const bBuf = Buffer.from(b, 'hex');
  return aBuf.length === bBuf.length && aBuf.length === 32 && crypto.timingSafeEqual(aBuf, bBuf);
}

/**
 * Strict cryptographic verification of an audit event's SHA-256 entryHash.
 * Never silently accepts mutated payloads or fuzzy normalizations.
 */
export function verifyCanonicalEventDigest(ev: CanonicalAuditHashPayload, entryHash: string): boolean {
  const direct = computeCanonicalAuditHash(ev);
  return constantTimeHexEqual(direct, entryHash);
}

export interface AuditDigestDiagnostic {
  canonicalPayload: string;
  recomputedEntryHash: string;
  storedEntryHash: string;
  diagnosticVerdict: 'CANONICALIZATION_DRIFT_SUSPECTED' | 'TAMPER_OR_DRIFT_UNEXPLAINED';
  driftHint: string;
}

/**
 * Non-destructive forensic diagnostic helper run ONLY after a strict SHA-256 mismatch is detected.
 * Separates suspected canonicalization drift (whitespace, NFC, correlationId prefix) from
 * unexplained payload/hash tampering without ever downgrading or masking TAMPER_DETECTED.
 */
export function diagnoseAuditDigestMismatch(
  ev: CanonicalAuditHashPayload,
  entryHash: string,
): AuditDigestDiagnostic {
  const canonicalPayload = computeCanonicalAuditPayloadString(ev);
  const recomputedEntryHash = crypto.createHash('sha256').update(canonicalPayload, 'utf8').digest('hex');

  if (ev.summary !== ev.summary.trim()) {
    const trimmed = computeCanonicalAuditHash({ ...ev, summary: ev.summary.trim() });
    if (constantTimeHexEqual(trimmed, entryHash)) {
      return {
        canonicalPayload,
        recomputedEntryHash,
        storedEntryHash: entryHash,
        diagnosticVerdict: 'CANONICALIZATION_DRIFT_SUSPECTED',
        driftHint: 'Hash matches after trimming leading/trailing whitespace on summary.',
      };
    }
  }

  const nfcSummary = ev.summary.normalize('NFC');
  if (nfcSummary !== ev.summary) {
    const nfc = computeCanonicalAuditHash({ ...ev, summary: nfcSummary });
    if (constantTimeHexEqual(nfc, entryHash)) {
      return {
        canonicalPayload,
        recomputedEntryHash,
        storedEntryHash: entryHash,
        diagnosticVerdict: 'CANONICALIZATION_DRIFT_SUSPECTED',
        driftHint: 'Hash matches after Unicode NFC normalization on summary.',
      };
    }
  }

  if (ev.correlationId.startsWith('req-')) {
    const stripped = computeCanonicalAuditHash({ ...ev, correlationId: ev.correlationId.slice(4) });
    if (constantTimeHexEqual(stripped, entryHash)) {
      return {
        canonicalPayload,
        recomputedEntryHash,
        storedEntryHash: entryHash,
        diagnosticVerdict: 'CANONICALIZATION_DRIFT_SUSPECTED',
        driftHint: 'Hash matches after stripping legacy req- prefix from correlationId.',
      };
    }
  } else {
    const prefixed = computeCanonicalAuditHash({ ...ev, correlationId: `req-${ev.correlationId}` });
    if (constantTimeHexEqual(prefixed, entryHash)) {
      return {
        canonicalPayload,
        recomputedEntryHash,
        storedEntryHash: entryHash,
        diagnosticVerdict: 'CANONICALIZATION_DRIFT_SUSPECTED',
        driftHint: 'Hash matches after prepending legacy req- prefix to correlationId.',
      };
    }
  }

  return {
    canonicalPayload,
    recomputedEntryHash,
    storedEntryHash: entryHash,
    diagnosticVerdict: 'TAMPER_OR_DRIFT_UNEXPLAINED',
    driftHint:
      'No whitespace, Unicode NFC, or correlationId prefix variant reproduced stored entryHash; indicates out-of-band payload mutation or legacy pre-canonical write.',
  };
}

const sha256Schema = z.string().regex(/^[0-9a-f]{64}$/, 'Must be a 64-character lowercase SHA-256 hex digest');

const hashEntryRequestSchema = z.object({
  tenantId: safeIdSchema,
  sequence: z.number().int().min(1).max(100_000_000),
  correlationId: z.string().min(4).max(80).optional(),
  actorRole: z.string().min(2).max(64),
  action: z.string().min(3).max(80),
  targetType: z.string().min(2).max(64),
  targetId: z.string().min(1).max(128),
  decision: z.enum(['ALLOW', 'DENY']),
  summary: z.string().min(4).max(400),
  prevHash: sha256Schema,
});

const verifyAuditEventItemSchema = z.object({
  tenantId: safeIdSchema,
  sequence: z.number().int().min(1).max(100_000_000),
  correlationId: z.string().min(4).max(80),
  actorUid: safeIdSchema,
  actorRole: z.string().min(2).max(64),
  action: z.string().min(3).max(80),
  targetType: z.string().min(2).max(64),
  targetId: z.string().min(1).max(128),
  decision: z.enum(['ALLOW', 'DENY']),
  summary: z.string().min(4).max(400),
  prevHash: sha256Schema,
  entryHash: sha256Schema,
});

const verifyAuditJobSchema = z.object({
  tenantId: safeIdSchema,
  events: z.array(verifyAuditEventItemSchema).max(500),
});

interface AuditForensicDiffEntry {
  sequence: number;
  reason: string;
  storedEntryHash: string;
  recomputedEntryHash: string;
  storedPrevHash: string;
  expectedPrevHash: string;
  prevSequence: number | null;
  prevEntryHash: string | null;
  nextSequence: number | null;
  nextPrevHash: string | null;
  nextLinksToStoredHash: boolean | null;
  canonicalPayload: string;
  storedPayload: CanonicalAuditHashPayload;
  diagnosticVerdict:
    | 'CANONICALIZATION_DRIFT_SUSPECTED'
    | 'TAMPER_OR_DRIFT_UNEXPLAINED'
    | 'LINKAGE_OR_SEQUENCE_VIOLATION';
  driftHint: string;
  forensicSnapshotSha256: string;
}

type AuditVerifyEventItem = z.infer<typeof verifyAuditEventItemSchema>;

function runStrictAuditChainVerification(tenantId: string, events: AuditVerifyEventItem[]) {
  const bySeq = new Map<number, AuditVerifyEventItem[]>();
  for (const ev of events) {
    const list = bySeq.get(ev.sequence) || [];
    list.push(ev);
    bySeq.set(ev.sequence, list);
  }

  const distinctSeqs = Array.from(bySeq.keys()).sort((a, b) => a - b);
  const brokenSequences: { sequence: number; reason: string }[] = [];
  const forensicDiffs: AuditForensicDiffEntry[] = [];
  const canonicalEvents: AuditVerifyEventItem[] = [];
  let orphanedDuplicatesCount = 0;

  let expectedPrevHash = AUDIT_GENESIS_PREV_HASH;
  let expectedSequence = 1;
  const rootHasher = crypto.createHash('sha256');

  for (let i = 0; i < distinctSeqs.length; i++) {
    const seq = distinctSeqs[i];
    const candidates = bySeq.get(seq)!;

    if (candidates.length > 1) {
      orphanedDuplicatesCount += candidates.length - 1;
    }

    const matchingPrev = candidates.filter((c) => c.prevHash === expectedPrevHash);
    let chosen: AuditVerifyEventItem | undefined;

    if (matchingPrev.length === 1) {
      chosen = matchingPrev[0];
    } else if (matchingPrev.length > 1) {
      const nextSeqCandidates = bySeq.get(seq + 1);
      if (nextSeqCandidates && nextSeqCandidates.length > 0) {
        chosen =
          matchingPrev.find(
            (c) =>
              nextSeqCandidates.some((next) => next.prevHash === c.entryHash) &&
              verifyCanonicalEventDigest(c, c.entryHash),
          ) ||
          matchingPrev.find((c) =>
            nextSeqCandidates.some((next) => next.prevHash === c.entryHash),
          );
      }
      if (!chosen) {
        chosen = matchingPrev.find((c) => verifyCanonicalEventDigest(c, c.entryHash)) || matchingPrev[0];
      }
    } else {
      chosen = candidates.find((c) => verifyCanonicalEventDigest(c, c.entryHash)) || candidates[0];
    }

    if (!chosen) continue;

    const prevEvent = canonicalEvents.length > 0 ? canonicalEvents[canonicalEvents.length - 1] : null;
    const nextCandidates = bySeq.get(seq + 1) || [];
    const nextMatched =
      nextCandidates.find((n) => n.prevHash === chosen!.entryHash) || nextCandidates[0] || null;

    const payload: CanonicalAuditHashPayload = {
      tenantId: chosen.tenantId,
      sequence: chosen.sequence,
      correlationId: chosen.correlationId,
      actorUid: chosen.actorUid,
      actorRole: chosen.actorRole,
      action: chosen.action,
      targetType: chosen.targetType,
      targetId: chosen.targetId,
      decision: chosen.decision,
      summary: chosen.summary,
      prevHash: chosen.prevHash,
    };

    const canonicalPayload = computeCanonicalAuditPayloadString(payload);
    const recomputedEntryHash = crypto.createHash('sha256').update(canonicalPayload, 'utf8').digest('hex');

    const pushForensicDiff = (
      reason: string,
      diagnosticVerdict: AuditForensicDiffEntry['diagnosticVerdict'],
      driftHint: string,
    ) => {
      const diffCore = {
        sequence: chosen!.sequence,
        reason,
        storedEntryHash: chosen!.entryHash,
        recomputedEntryHash,
        storedPrevHash: chosen!.prevHash,
        expectedPrevHash,
        prevSequence: prevEvent ? prevEvent.sequence : null,
        prevEntryHash: prevEvent ? prevEvent.entryHash : null,
        nextSequence: nextMatched ? nextMatched.sequence : null,
        nextPrevHash: nextMatched ? nextMatched.prevHash : null,
        nextLinksToStoredHash: nextMatched ? nextMatched.prevHash === chosen!.entryHash : null,
        canonicalPayload,
        storedPayload: payload,
        diagnosticVerdict,
        driftHint,
      };
      const forensicSnapshotSha256 = crypto
        .createHash('sha256')
        .update(JSON.stringify(diffCore), 'utf8')
        .digest('hex');
      forensicDiffs.push({ ...diffCore, forensicSnapshotSha256 });
    };

    if (seq !== expectedSequence) {
      const reason = `Sequence gap or duplicate: expected #${expectedSequence}, found #${seq}`;
      brokenSequences.push({ sequence: seq, reason });
      pushForensicDiff(
        reason,
        'LINKAGE_OR_SEQUENCE_VIOLATION',
        `Expected monotonic sequence #${expectedSequence} following #${prevEvent?.sequence ?? 0}.`,
      );
    }

    if (matchingPrev.length === 0) {
      const reason = 'Broken prevHash pointer relative to preceding entry';
      brokenSequences.push({ sequence: seq, reason });
      pushForensicDiff(
        reason,
        'LINKAGE_OR_SEQUENCE_VIOLATION',
        `Stored prevHash (${chosen.prevHash.slice(0, 16)}...) does not equal preceding entryHash (${expectedPrevHash.slice(0, 16)}...).`,
      );
    }

    if (chosen.tenantId !== tenantId) {
      const reason = 'Tenant boundary mismatch inside chain';
      brokenSequences.push({ sequence: chosen.sequence, reason });
      pushForensicDiff(
        reason,
        'LINKAGE_OR_SEQUENCE_VIOLATION',
        `Event tenantId '${chosen.tenantId}' differs from requested tenant '${tenantId}'.`,
      );
    }

    const isValidDigest = verifyCanonicalEventDigest(payload, chosen.entryHash);
    if (!isValidDigest) {
      const reason = 'SHA-256 entryHash digest mismatch (payload tampering detected)';
      const diag = diagnoseAuditDigestMismatch(payload, chosen.entryHash);
      brokenSequences.push({ sequence: chosen.sequence, reason });
      pushForensicDiff(reason, diag.diagnosticVerdict, diag.driftHint);
    }

    canonicalEvents.push(chosen);
    rootHasher.update(chosen.entryHash, 'utf8');
    expectedPrevHash = chosen.entryHash;
    expectedSequence = seq + 1;
  }

  const checkpointRootSha256 = rootHasher.digest('hex');
  const headHash =
    canonicalEvents.length > 0
      ? canonicalEvents[canonicalEvents.length - 1].entryHash
      : AUDIT_GENESIS_PREV_HASH;

  return {
    status: brokenSequences.length === 0 ? ('VERIFIED' as const) : ('TAMPER_DETECTED' as const),
    checkedCount: canonicalEvents.length,
    orphanedDuplicatesCount,
    brokenSequences,
    forensicDiffs,
    headHash,
    checkpointRootSha256,
  };
}

export function registerAuditWormChainRoutes(router: Router): void {
  router.post(
    '/audit/hash-entry',
    requireVerifiedAuth,
    requireAnyPortalAccess([
      { portalId: 'forensics', moduleId: 'audit' },
      { portalId: 'soc' },
      { portalId: 'rules' },
      { portalId: 'executive' },
      { portalId: 'command' },
    ]),
    (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const parsed = hashEntryRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'validation-error',
          title: 'Validation Failed',
          detail: 'One or more audit hash parameters failed schema validation.',
          instance: req.originalUrl,
          correlationId,
          fieldErrors: formatZodErrors(parsed.error),
        });
        return;
      }

      if (!authorizeTenantAccess(req, res, parsed.data.tenantId, [...AUDIT_ROLES])) {
        return;
      }

      const actorUid = req.authIdentity!.uid;
      const eventCorrelationId = parsed.data.correlationId || correlationId;
      const entryHash = computeCanonicalAuditHash({
        tenantId: parsed.data.tenantId,
        sequence: parsed.data.sequence,
        correlationId: eventCorrelationId,
        actorUid,
        actorRole: parsed.data.actorRole,
        action: parsed.data.action,
        targetType: parsed.data.targetType,
        targetId: parsed.data.targetId,
        decision: parsed.data.decision,
        summary: parsed.data.summary,
        prevHash: parsed.data.prevHash,
      });

      res.status(200).json({
        provenance: 'REAL',
        algorithm: 'SHA-256',
        actorUid,
        correlationId: eventCorrelationId,
        entryHash,
      });
    },
  );

  router.post(
    '/audit/verify-jobs',
    requireVerifiedAuth,
    expressJson({ limit: '2mb' }),
    requireAnyPortalAccess([
      { portalId: 'forensics', moduleId: 'audit' },
      { portalId: 'executive', moduleId: 'compliance' },
      { portalId: 'command' },
    ]),
    (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const parsed = verifyAuditJobSchema.safeParse(req.body);
      if (!parsed.success) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'validation-error',
          title: 'Validation Failed',
          detail: 'Invalid audit chain payload supplied for verification.',
          instance: req.originalUrl,
          correlationId,
          fieldErrors: formatZodErrors(parsed.error),
        });
        return;
      }

      const { tenantId, events } = parsed.data;
      if (!authorizeTenantAccess(req, res, tenantId, [...AUDIT_ROLES])) {
        return;
      }

      const verification = runStrictAuditChainVerification(tenantId, events);

      res.status(200).json({
        provenance: 'REAL',
        tenantId,
        status: verification.status,
        checkedCount: verification.checkedCount,
        orphanedDuplicatesCount: verification.orphanedDuplicatesCount,
        brokenSequences: verification.brokenSequences,
        forensicDiffs: verification.forensicDiffs,
        headHash: verification.headHash,
        checkpointRootSha256: verification.checkpointRootSha256,
        verifiedAt: new Date().toISOString(),
        correlationId,
      });
    },
  );

  router.post(
    '/audit/reconcile-chain',
    requireVerifiedAuth,
    expressJson({ limit: '2mb' }),
    requireAnyPortalAccess([
      { portalId: 'forensics', moduleId: 'audit' },
      { portalId: 'command' },
    ]),
    (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const parsed = verifyAuditJobSchema.safeParse(req.body);
      if (!parsed.success) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'validation-error',
          title: 'Validation Failed',
          detail: 'Invalid audit chain payload supplied for reconciliation.',
          instance: req.originalUrl,
          correlationId,
          fieldErrors: formatZodErrors(parsed.error),
        });
        return;
      }

      const { tenantId, events } = parsed.data;
      if (!authorizeTenantAccess(req, res, tenantId, ['PLATFORM_SUPER_ADMIN', 'ORG_ADMIN', 'SOC_MANAGER', 'AUDITOR'])) {
        return;
      }

      const verification = runStrictAuditChainVerification(tenantId, events);

      let hmacSignature: string | null = null;
      if (verification.status === 'VERIFIED') {
        const configuredKey = process.env.GOVSHIELD_ATTESTATION_KEY?.trim() || '';
        if (process.env.NODE_ENV === 'production' && configuredKey.length < 32) {
          sendProblem(res, {
            status: 503,
            typeSlug: 'attestation-key-unavailable',
            title: 'Attestation Signing Key Missing',
            detail:
              'Production Security Failure: GOVSHIELD_ATTESTATION_KEY (>=32 chars) must be configured for HMAC reconciliation attestations.',
            instance: req.originalUrl,
            correlationId,
          });
          return;
        }
        const hmacKey =
          configuredKey.length >= 16 ? configuredKey : crypto.randomBytes(32);
        hmacSignature = crypto
          .createHmac('sha256', hmacKey)
          .update(`${tenantId}:${verification.checkedCount}:${verification.checkpointRootSha256}`, 'utf8')
          .digest('hex');
      }

      res.status(200).json({
        provenance: 'REAL',
        tenantId,
        status: verification.status,
        checkedCount: verification.checkedCount,
        orphanedDuplicatesPruned: verification.orphanedDuplicatesCount,
        brokenSequences: verification.brokenSequences,
        forensicDiffs: verification.forensicDiffs,
        headHash: verification.headHash,
        checkpointRootSha256: verification.checkpointRootSha256,
        hmacSignature,
        reconciledByUid: req.authIdentity!.uid,
        reconciledAt: new Date().toISOString(),
        verifiedAt: new Date().toISOString(),
        correlationId,
      });
    },
  );
}
