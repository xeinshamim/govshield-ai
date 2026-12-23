export type PatchVerificationMethod =
  | 'LIVE_RESCAN'
  | 'PACKAGE_ADVISORY_RETEST'
  | 'INDEPENDENT_QA_ATTESTATION';

export interface PatchVerificationEvidence {
  verificationMethod: PatchVerificationMethod;
  evidenceRef: string;
  evidenceDigestSha256: string;
  verifiedAtIso: string;
  summaryNotes?: string;
}

const VALID_METHODS = new Set<PatchVerificationMethod>([
  'LIVE_RESCAN',
  'PACKAGE_ADVISORY_RETEST',
  'INDEPENDENT_QA_ATTESTATION',
]);

const SHA256_HEX_REGEX = /^[0-9a-f]{64}$/i;
const EVIDENCE_MARKER_REGEX =
  /\[PATCH_VERIFIED_EVIDENCE\s+method=(LIVE_RESCAN|PACKAGE_ADVISORY_RETEST|INDEPENDENT_QA_ATTESTATION)\s+ref=([^\s\]]{6,80})\s+sha256=([0-9a-f]{64})\s+at=([^\s\]]+)\]/i;

export function validatePatchVerificationEvidence(
  evidence?: PatchVerificationEvidence | null,
): {
  valid: boolean;
  reason?: string;
  formattedProof?: string;
} {
  if (!evidence) {
    return {
      valid: false,
      reason:
        'PATCH_VERIFIED requires authoritative verification evidence (method, reference >= 6 chars, and 64-hex SHA-256 evidence digest).',
    };
  }

  if (!VALID_METHODS.has(evidence.verificationMethod)) {
    return {
      valid: false,
      reason:
        'Verification method must be LIVE_RESCAN, PACKAGE_ADVISORY_RETEST, or INDEPENDENT_QA_ATTESTATION.',
    };
  }

  const cleanRef = evidence.evidenceRef.trim().replace(/\s+/g, '_').slice(0, 80);
  if (cleanRef.length < 6) {
    return {
      valid: false,
      reason: 'Authoritative evidence reference (scan ID, ticket, or SBOM digest ref) must be at least 6 characters.',
    };
  }

  const cleanDigest = evidence.evidenceDigestSha256.trim().toLowerCase();
  if (!SHA256_HEX_REGEX.test(cleanDigest)) {
    return {
      valid: false,
      reason: 'Authoritative evidence requires a valid 64-character hexadecimal SHA-256 digest.',
    };
  }

  const parsedDate = Date.parse(evidence.verifiedAtIso);
  if (!Number.isFinite(parsedDate)) {
    return {
      valid: false,
      reason: 'Authoritative evidence requires a valid ISO-8601 verification timestamp.',
    };
  }
  const isoTimestamp = new Date(parsedDate).toISOString();

  const notes = (evidence.summaryNotes || '').trim().replace(/[\r\n]+/g, ' ');
  const prefix = `[PATCH_VERIFIED_EVIDENCE method=${evidence.verificationMethod} ref=${cleanRef} sha256=${cleanDigest} at=${isoTimestamp}]`;
  const formattedProof = notes ? `${prefix} ${notes}`.slice(0, 500) : prefix.slice(0, 500);

  return {
    valid: true,
    formattedProof,
  };
}

/**
 * Returns true ONLY if the persisted remediation notes contain a valid
 * structured authoritative verification proof block with a 64-hex SHA-256 digest.
 */
export function hasAuthoritativePatchEvidence(remediationNotes?: string | null): boolean {
  if (!remediationNotes) return false;
  return EVIDENCE_MARKER_REGEX.test(remediationNotes);
}

export async function sha256HexBrowser(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
