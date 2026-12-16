import fs from 'node:fs';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const firebaseConfig = JSON.parse(
  fs.readFileSync(new URL('../../firebase-applet-config.json', import.meta.url), 'utf8'),
) as { projectId: string };

/**
 * Server-side Firebase Admin Auth verifier.
 * Only verifyIdToken() is invoked (cryptographic verification against Google's public certs);
 * zero GCP IAM roles are required.
 */
const adminApp = getApps().length
  ? getApp()
  : initializeApp({
      projectId: firebaseConfig.projectId,
    });

export const adminAuth = getAuth(adminApp);
