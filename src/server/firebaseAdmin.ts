import fs from 'node:fs';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

function resolveFirebaseProjectId(): string {
  const envProjectId = process.env.GOVSHIELD_FIREBASE_PROJECT_ID?.trim();
  if (envProjectId) {
    return envProjectId;
  }
  const configUrl = new URL('../../firebase-applet-config.json', import.meta.url);
  if (fs.existsSync(configUrl)) {
    const firebaseConfig = JSON.parse(fs.readFileSync(configUrl, 'utf8')) as {
      projectId?: string;
    };
    if (firebaseConfig.projectId?.trim()) {
      return firebaseConfig.projectId.trim();
    }
  }
  throw new Error(
    'Firebase projectId unavailable: provide firebase-applet-config.json or GOVSHIELD_FIREBASE_PROJECT_ID.',
  );
}

/**
 * Server-side Firebase Admin Auth verifier.
 * verifyIdToken(token, false) performs full RS256 cryptographic signature, iss, aud, exp, and iat
 * verification against Google's public x509 certificates with zero GCP IAM roles required.
 * Remote Firebase revocation checks (checkRevoked=true) require explicit service-account IAM
 * credentials and are complemented by IdentityGovernanceService local session revocation.
 */
export const resolvedFirebaseProjectId = resolveFirebaseProjectId();

const adminApp = getApps().length
  ? getApp()
  : initializeApp({
      projectId: resolvedFirebaseProjectId,
    });

export const adminAuth = getAuth(adminApp);
