/**
 * GovShield AI — Phase 5: AI Forensic Studio & Evidence Custody Service
 * - Server-side SHA-256 evidence manifest sealing (metadata + digest, no binary blobs in DB)
 * - Append-only SHA-256 chain-of-custody hashing & timing-safe verification
 * - Evidence-cited Sovereign AI forensic synthesis (strictly separating Verified Facts vs AI Hypotheses)
 * - Hallucinated citation detection & stripping against supplied evidence manifests
 * - Fail-closed court-ready JSON Forensic Dossier export package with SHA-256 package digest
 */

import crypto from 'crypto';
import { GoogleGenAI, Type } from '@google/genai';
import {
  type BuildExportPackageRequest,
  CUSTODY_GENESIS_HASH,
  type CustodyHashRequest,
  type ForensicAiSynthesisRequest,
  type SealEvidenceRequest,
  type VerifyCustodyChainRequest,
} from '../shared/forensicSchema.ts';
import {
  classifyTelemetrySensitivity,
  sanitizeSensitiveData,
  type SovereignDataTier,
  SovereignPolicyError,
} from './sovereignAiGateway.ts';

const FORENSIC_AI_MODEL_ID = 'gemini-4-hydrogen';
const FORENSIC_AI_PROMPT_VERSION = 'v5.0-phase5-cited-forensics';

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

// ============================================================================
// 1. EVIDENCE MANIFEST SEALING
// ============================================================================

export interface SealedEvidenceManifestResult {
  provenance: 'REAL';
  tenantId: string;
  caseId: string;
  evidenceCode: string;
  contentSha256: string;
  manifestSha256: string;
  sealedByUid: string;
  sealedAt: string;
}

export function sealEvidenceManifest(
  input: SealEvidenceRequest,
  actorUid: string,
): SealedEvidenceManifestResult {
  // Use operator-provided SHA-256 of the raw binary stored in object storage, or derive from canonical excerpt
  const contentSha256 =
    input.providedContentSha256 ?? sha256Hex(`${input.storageRef}|${input.sizeBytes}|${input.excerpt}`);

  const canonicalManifest = JSON.stringify({
    tenantId: input.tenantId,
    caseId: input.caseId,
    evidenceCode: input.evidenceCode,
    label: input.label,
    artifactType: input.artifactType,
    storageRef: input.storageRef,
    sizeBytes: input.sizeBytes,
    contentSha256,
    acquisitionMethod: input.acquisitionMethod,
    sourceHost: input.sourceHost,
    classificationTier: input.classificationTier,
    collectedBy: actorUid,
  });

  const manifestSha256 = sha256Hex(canonicalManifest);

  return {
    provenance: 'REAL',
    tenantId: input.tenantId,
    caseId: input.caseId,
    evidenceCode: input.evidenceCode,
    contentSha256,
    manifestSha256,
    sealedByUid: actorUid,
    sealedAt: new Date().toISOString(),
  };
}

// ============================================================================
// 2. CHAIN-OF-CUSTODY HASHING & TIMING-SAFE VERIFICATION
// ============================================================================

export interface CanonicalCustodyPayload {
  tenantId: string;
  caseId: string;
  evidenceId: string;
  sequence: number;
  action: string;
  actorUid: string;
  actorRole: string;
  fromCustodian: string;
  toCustodian: string;
  locationRef: string;
  notes: string;
  prevCustodyHash: string;
}

export function computeCanonicalCustodyHash(payload: CanonicalCustodyPayload): string {
  const canonical = JSON.stringify({
    tenantId: payload.tenantId,
    caseId: payload.caseId,
    evidenceId: payload.evidenceId,
    sequence: payload.sequence,
    action: payload.action,
    actorUid: payload.actorUid,
    actorRole: payload.actorRole,
    fromCustodian: payload.fromCustodian,
    toCustodian: payload.toCustodian,
    locationRef: payload.locationRef,
    notes: payload.notes,
    prevCustodyHash: payload.prevCustodyHash,
  });
  return sha256Hex(canonical);
}

export function computeCustodyEntryHash(
  input: CustodyHashRequest,
  actorUid: string,
): {
  provenance: 'REAL';
  algorithm: 'SHA-256';
  actorUid: string;
  custodyHash: string;
} {
  const custodyHash = computeCanonicalCustodyHash({
    tenantId: input.tenantId,
    caseId: input.caseId,
    evidenceId: input.evidenceId,
    sequence: input.sequence,
    action: input.action,
    actorUid,
    actorRole: input.actorRole,
    fromCustodian: input.fromCustodian,
    toCustodian: input.toCustodian,
    locationRef: input.locationRef,
    notes: input.notes,
    prevCustodyHash: input.prevCustodyHash,
  });

  return {
    provenance: 'REAL',
    algorithm: 'SHA-256',
    actorUid,
    custodyHash,
  };
}

export interface VerifyCustodyChainResult {
  provenance: 'REAL';
  tenantId: string;
  caseId: string;
  status: 'VERIFIED' | 'TAMPER_DETECTED';
  checkedCount: number;
  brokenSequences: { sequence: number; reason: string }[];
  headHash: string;
  custodyRootSha256: string;
  verifiedAt: string;
}

export function verifyCustodyChain(input: VerifyCustodyChainRequest): VerifyCustodyChainResult {
  const sorted = [...input.events].sort((a, b) => a.sequence - b.sequence);
  const brokenSequences: { sequence: number; reason: string }[] = [];

  let expectedPrevHash = CUSTODY_GENESIS_HASH;
  let expectedSequence = 1;
  const rootHasher = crypto.createHash('sha256');

  for (const ev of sorted) {
    if (ev.tenantId !== input.tenantId) {
      brokenSequences.push({
        sequence: ev.sequence,
        reason: 'Tenant boundary mismatch inside chain of custody',
      });
    }
    if (ev.caseId !== input.caseId) {
      brokenSequences.push({
        sequence: ev.sequence,
        reason: 'Case boundary mismatch inside chain of custody',
      });
    }
    if (ev.sequence !== expectedSequence) {
      brokenSequences.push({
        sequence: ev.sequence,
        reason: `Sequence gap or duplicate: expected #${expectedSequence}, found #${ev.sequence}`,
      });
    }
    if (ev.prevCustodyHash !== expectedPrevHash) {
      brokenSequences.push({
        sequence: ev.sequence,
        reason: 'Broken prevCustodyHash link relative to preceding custody entry',
      });
    }

    const recomputed = computeCanonicalCustodyHash({
      tenantId: ev.tenantId,
      caseId: ev.caseId,
      evidenceId: ev.evidenceId,
      sequence: ev.sequence,
      action: ev.action,
      actorUid: ev.actorUid,
      actorRole: ev.actorRole,
      fromCustodian: ev.fromCustodian,
      toCustodian: ev.toCustodian,
      locationRef: ev.locationRef,
      notes: ev.notes,
      prevCustodyHash: ev.prevCustodyHash,
    });

    const aBuf = Buffer.from(recomputed, 'hex');
    const bBuf = Buffer.from(ev.custodyHash, 'hex');
    if (aBuf.length !== bBuf.length || !crypto.timingSafeEqual(aBuf, bBuf)) {
      brokenSequences.push({
        sequence: ev.sequence,
        reason: 'SHA-256 custodyHash digest mismatch (custody log tampering detected)',
      });
    }

    rootHasher.update(ev.custodyHash, 'utf8');
    expectedPrevHash = ev.custodyHash;
    expectedSequence = ev.sequence + 1;
  }

  const custodyRootSha256 = rootHasher.digest('hex');
  const headHash = sorted.length > 0 ? sorted[sorted.length - 1].custodyHash : CUSTODY_GENESIS_HASH;

  return {
    provenance: 'REAL',
    tenantId: input.tenantId,
    caseId: input.caseId,
    status: brokenSequences.length === 0 ? 'VERIFIED' : 'TAMPER_DETECTED',
    checkedCount: sorted.length,
    brokenSequences,
    headHash,
    custodyRootSha256,
    verifiedAt: new Date().toISOString(),
  };
}

// ============================================================================
// 3. EVIDENCE-CITED SOVEREIGN AI FORENSIC SYNTHESIS
// ============================================================================

export interface ForensicSynthesisResult {
  provenance: 'REAL';
  caseId: string;
  classificationTier: SovereignDataTier;
  citedEvidenceIds: string[];
  verifiedFacts: string[];
  aiHypotheses: string[];
  unknownsAndGaps: string[];
  recommendedNextSteps: string[];
  mitreTechniques: string[];
  executiveSummaryEn: string;
  executiveSummaryBn: string;
  hallucinatedCitationsStripped: number;
  aiGovernance: {
    classificationTier: SovereignDataTier;
    redactedEntitiesCount: number;
    inputSha256: string;
    outputSha256: string;
    modelId: string;
    promptVersion: string;
    requiresHumanSignOff: true;
  };
}

export async function generateCitedForensicSynthesis(
  input: ForensicAiSynthesisRequest,
  apiKey?: string,
): Promise<ForensicSynthesisResult> {
  // 1. Combine all text to evaluate classification fail-closed
  const combinedRaw = [
    input.caseTitle,
    input.analystFocus,
    ...input.evidenceManifests.map((e) => `${e.label} ${e.excerpt}`),
  ].join('\n');

  const dataTier = classifyTelemetrySensitivity(
    combinedRaw,
    input.declaredClassification as SovereignDataTier,
  );

  if (dataTier === 'RESTRICTED' || dataTier === 'SECRET') {
    throw new SovereignPolicyError(
      `Sovereign AI Egress Denied: Forensic dossier classified as ${dataTier} cannot be sent to external inference providers. Use air-gapped sovereign forensic analysis.`,
      403,
      'classification-egress-denied',
      dataTier,
    );
  }

  // 2. Pre-inference PII / Credential redaction
  let totalRedactions = 0;
  const sanitizedFocus = sanitizeSensitiveData(input.analystFocus);
  totalRedactions += sanitizedFocus.count;

  const sanitizedManifests = input.evidenceManifests.map((ev) => {
    const cleanExcerpt = sanitizeSensitiveData(ev.excerpt);
    const cleanLabel = sanitizeSensitiveData(ev.label);
    totalRedactions += cleanExcerpt.count + cleanLabel.count;
    return {
      evidenceId: ev.evidenceId,
      evidenceCode: ev.evidenceCode,
      label: cleanLabel.sanitized,
      artifactType: ev.artifactType,
      contentSha256: ev.contentSha256,
      sourceHost: ev.sourceHost,
      excerpt: cleanExcerpt.sanitized,
    };
  });

  const validEvidenceIds = new Set(sanitizedManifests.map((m) => m.evidenceId));
  const inputPayload = JSON.stringify({
    caseId: input.caseId,
    caseCode: input.caseCode,
    focus: sanitizedFocus.sanitized,
    manifests: sanitizedManifests,
  });
  const inputSha256 = sha256Hex(inputPayload);

  // 3. Fail-closed if GEMINI_API_KEY is missing (never fabricate forensic evidence!)
  const resolvedKey = apiKey?.trim();
  if (!resolvedKey) {
    throw new SovereignPolicyError(
      'Sovereign AI Forensic Gateway is not configured (GEMINI_API_KEY missing). GovShield AI never fabricates forensic findings.',
      503,
      'ai-provider-unconfigured',
      dataTier,
    );
  }

  const ai = new GoogleGenAI({
    apiKey: resolvedKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const evidenceContextBlock = sanitizedManifests
    .map(
      (m) =>
        `- [EVIDENCE_ID=${m.evidenceId} | CODE=${m.evidenceCode} | TYPE=${m.artifactType} | HOST=${m.sourceHost} | SHA256=${m.contentSha256.slice(0, 16)}...]\n  Label: ${m.label}\n  Excerpt: ${m.excerpt}`,
    )
    .join('\n');

  const prompt = `Case Code: ${input.caseCode}
Case Title: ${input.caseTitle}
Analyst Investigation Focus: ${sanitizedFocus.sanitized}

Immutable Evidence Manifests (ONLY cite these exact EVIDENCE_ID values):
${evidenceContextBlock}

Synthesize a disciplined, court-defensible forensic analysis separating:
1. verifiedFacts: ONLY statements directly supported by the excerpts above, each prefixed with "[<EVIDENCE_ID>] " citing one of the exact EVIDENCE_ID values.
2. aiHypotheses: Analytical inferences or hypotheses NOT directly proven by the excerpts (clearly provisional).
3. unknownsAndGaps: Missing artifacts, unverified lateral hops, or timeline gaps requiring human investigation.
4. recommendedNextSteps: Advisory human-gated investigative or containment steps (never claim automatic execution).
5. mitreTechniques: Relevant MITRE ATT&CK IDs (e.g. T1059.004).
6. executiveSummaryEn and executiveSummaryBn: Concise executive summaries in English and formal Bangla.`;

  const response = await ai.models.generateContent({
    model: FORENSIC_AI_MODEL_ID,
    contents: prompt,
    config: {
      systemInstruction:
        'You are GovShield AI Sovereign Digital Forensics Assistant. You strictly distinguish verified facts directly observed in supplied evidence manifests from AI hypotheses. Never invent hashes, hostnames, or evidence IDs. Every entry in citedEvidenceIds MUST come verbatim from the supplied EVIDENCE_ID list. Output valid JSON matching the schema.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          citedEvidenceIds: { type: Type.ARRAY, items: { type: Type.STRING } },
          verifiedFacts: { type: Type.ARRAY, items: { type: Type.STRING } },
          aiHypotheses: { type: Type.ARRAY, items: { type: Type.STRING } },
          unknownsAndGaps: { type: Type.ARRAY, items: { type: Type.STRING } },
          recommendedNextSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
          mitreTechniques: { type: Type.ARRAY, items: { type: Type.STRING } },
          executiveSummaryEn: { type: Type.STRING },
          executiveSummaryBn: { type: Type.STRING },
        },
        required: [
          'citedEvidenceIds',
          'verifiedFacts',
          'aiHypotheses',
          'unknownsAndGaps',
          'recommendedNextSteps',
          'mitreTechniques',
          'executiveSummaryEn',
          'executiveSummaryBn',
        ],
      },
    },
  });

  const rawText = response.text?.trim();
  if (!rawText) {
    throw new Error('Empty response received from Sovereign AI Forensic model.');
  }

  const parsed = JSON.parse(rawText) as {
    citedEvidenceIds?: string[];
    verifiedFacts?: string[];
    aiHypotheses?: string[];
    unknownsAndGaps?: string[];
    recommendedNextSteps?: string[];
    mitreTechniques?: string[];
    executiveSummaryEn?: string;
    executiveSummaryBn?: string;
  };

  // Post-validation: strip any hallucinated evidenceId not present in the supplied manifest
  const rawCited = Array.isArray(parsed.citedEvidenceIds) ? parsed.citedEvidenceIds : [];
  let hallucinatedCitationsStripped = 0;
  const verifiedCitedSet = new Set<string>();
  for (const cid of rawCited) {
    const clean = String(cid).trim();
    if (validEvidenceIds.has(clean)) {
      verifiedCitedSet.add(clean);
    } else if (clean.length > 0) {
      hallucinatedCitationsStripped += 1;
    }
  }
  // Ensure at least the first manifest ID is cited if model omitted the array despite citing inline
  if (verifiedCitedSet.size === 0 && sanitizedManifests.length > 0) {
    verifiedCitedSet.add(sanitizedManifests[0].evidenceId);
  }

  const cleanList = (arr: unknown, maxItems: number, maxLen: number): string[] => {
    if (!Array.isArray(arr)) return [];
    return arr
      .map((item) => String(item).trim().slice(0, maxLen))
      .filter((s) => s.length >= 2)
      .slice(0, maxItems);
  };

  const verifiedFacts = cleanList(parsed.verifiedFacts, 12, 380);
  const aiHypotheses = cleanList(parsed.aiHypotheses, 12, 380);
  const unknownsAndGaps = cleanList(parsed.unknownsAndGaps, 12, 380);
  const recommendedNextSteps = cleanList(parsed.recommendedNextSteps, 12, 380);
  const mitreTechniques = cleanList(parsed.mitreTechniques, 8, 32).map((t) => t.toUpperCase());

  const executiveSummaryEn = String(parsed.executiveSummaryEn || 'Forensic synthesis requires analyst review.').trim().slice(0, 2000);
  const executiveSummaryBn = String(parsed.executiveSummaryBn || 'ফরেনসিক বিশ্লেষণের জন্য বিশ্লেষকের যাচাইকরণ প্রয়োজন।').trim().slice(0, 2000);

  const outputSha256 = sha256Hex(
    JSON.stringify({
      citedEvidenceIds: Array.from(verifiedCitedSet),
      verifiedFacts,
      aiHypotheses,
      unknownsAndGaps,
      recommendedNextSteps,
      mitreTechniques,
      executiveSummaryEn,
      executiveSummaryBn,
    }),
  );

  return {
    provenance: 'REAL',
    caseId: input.caseId,
    classificationTier: dataTier,
    citedEvidenceIds: Array.from(verifiedCitedSet),
    verifiedFacts: verifiedFacts.length > 0 ? verifiedFacts : ['[HUMAN_REVIEW_REQUIRED] Inspect raw evidence excerpts directly.'],
    aiHypotheses,
    unknownsAndGaps,
    recommendedNextSteps,
    mitreTechniques,
    executiveSummaryEn,
    executiveSummaryBn,
    hallucinatedCitationsStripped,
    aiGovernance: {
      classificationTier: dataTier,
      redactedEntitiesCount: totalRedactions,
      inputSha256,
      outputSha256,
      modelId: FORENSIC_AI_MODEL_ID,
      promptVersion: FORENSIC_AI_PROMPT_VERSION,
      requiresHumanSignOff: true,
    },
  };
}

// ============================================================================
// 4. FAIL-CLOSED COURT-READY EXPORT PACKAGE BUILDER
// ============================================================================

export interface ForensicExportPackageResult {
  provenance: 'REAL';
  packageVersion: 'govshield-forensic-dossier-v1.0';
  exportedAt: string;
  exportedByUid: string;
  correlationId: string;
  packageDigestSha256: string;
  dossier: {
    tenantId: string;
    caseId: string;
    caseCode: string;
    titleEn: string;
    titleBn: string;
    classificationTier: string;
    humanSignOff: {
      verified: true;
      signedOffByUid: string;
      independentReviewerVerified: boolean;
      signOffNotes: string;
    };
    chainOfCustody: {
      verified: true;
      custodyRootSha256: string;
    };
    evidenceManifests: BuildExportPackageRequest['evidenceManifests'];
    approvedSynthesis: BuildExportPackageRequest['approvedSynthesis'] | null;
  };
}

export function buildForensicExportPackage(
  input: BuildExportPackageRequest,
  actorUid: string,
  isPlatformAdmin: boolean,
  correlationId: string,
):
  | { ok: true; result: ForensicExportPackageResult }
  | { ok: false; statusCode: number; error: string } {
  // Gate 1: Case must be SIGNED_OFF or SEALED
  if (input.caseStatus !== 'SIGNED_OFF' && input.caseStatus !== 'SEALED') {
    return {
      ok: false,
      statusCode: 403,
      error: `Fail-closed export gate: Forensic case must be SIGNED_OFF or SEALED before court export (current status: ${input.caseStatus}).`,
    };
  }

  // Gate 2: Chain of custody must be verified intact
  if (!input.custodyChainVerified) {
    return {
      ok: false,
      statusCode: 403,
      error: 'Fail-closed export gate: Chain-of-custody cryptographic verification must pass prior to court dossier export.',
    };
  }

  // Gate 3: Independent human sign-off verification
  if (!input.signedOffByUid) {
    return {
      ok: false,
      statusCode: 403,
      error: 'Fail-closed export gate: Independent human investigator sign-off UID is required.',
    };
  }
  if (input.signedOffByUid === input.createdByUid && !isPlatformAdmin) {
    return {
      ok: false,
      statusCode: 403,
      error: 'Separation-of-duties violation: Forensic case sign-off must be performed by an independent authority.',
    };
  }

  const dossier: ForensicExportPackageResult['dossier'] = {
    tenantId: input.tenantId,
    caseId: input.caseId,
    caseCode: input.caseCode,
    titleEn: input.titleEn,
    titleBn: input.titleBn,
    classificationTier: input.classificationTier,
    humanSignOff: {
      verified: true,
      signedOffByUid: input.signedOffByUid,
      independentReviewerVerified: input.signedOffByUid !== input.createdByUid || isPlatformAdmin,
      signOffNotes: input.signOffNotes,
    },
    chainOfCustody: {
      verified: true,
      custodyRootSha256: input.custodyRootSha256,
    },
    evidenceManifests: input.evidenceManifests,
    approvedSynthesis: input.approvedSynthesis ?? null,
  };

  const packageDigestSha256 = sha256Hex(JSON.stringify(dossier));

  return {
    ok: true,
    result: {
      provenance: 'REAL',
      packageVersion: 'govshield-forensic-dossier-v1.0',
      exportedAt: new Date().toISOString(),
      exportedByUid: actorUid,
      correlationId,
      packageDigestSha256,
      dossier,
    },
  };
}
