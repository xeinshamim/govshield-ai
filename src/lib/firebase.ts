import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutUser(options?: {
  allDevices?: boolean;
  reason?: string;
}): Promise<{ serverRevoked: boolean; scope: 'current_session' | 'all_devices' }> {
  const scope = options?.allDevices ? 'all_devices' : 'current_session';
  let serverRevoked = false;
  try {
    const currentUser = auth.currentUser;
    if (currentUser) {
      const idToken = await currentUser.getIdToken(false).catch(() => null);
      if (idToken) {
        const endpoint = options?.allDevices ? '/api/v1/auth/logout-all' : '/api/v1/auth/logout';
        const resp = await fetch(endpoint, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${idToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            reason:
              options?.reason ||
              (options?.allDevices
                ? 'Operator requested global sign-out from all devices'
                : 'Operator requested secure session sign-out'),
          }),
        });
        serverRevoked = resp.ok;
      }
    }
  } catch {
    serverRevoked = false;
  } finally {
    await signOut(auth);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('govshield:session-ended', {
          detail: { scope, serverRevoked, timestamp: new Date().toISOString() },
        }),
      );
    }
  }
  return { serverRevoked, scope };
}

export async function signOutAllDevices(reason?: string) {
  return signOutUser({ allDevices: true, reason });
}

/**
 * Waits for Firebase Auth to finish restoring session state and returns the
 * current UID only if the operator is signed in with a verified email.
 */
export async function requireVerifiedAuthUid(): Promise<string | null> {
  await auth.authStateReady();
  const currentUser = auth.currentUser;
  if (!currentUser?.uid || !currentUser.emailVerified) {
    return null;
  }
  return currentUser.uid;
}

/**
 * Performs an authenticated fetch request attaching a fresh Firebase ID token
 * held strictly in memory (never persisted to localStorage or cookies).
 */
export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  await auth.authStateReady();
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Authentication required. Please sign in with a verified institutional account.');
  }

  const performRequest = async (forceRefresh: boolean): Promise<Response> => {
    const idToken = await currentUser.getIdToken(forceRefresh);
    const headers = new Headers(init.headers || {});
    headers.set('Authorization', `Bearer ${idToken}`);
    if (init.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    return fetch(input, {
      ...init,
      headers,
    });
  };

  const firstResponse = await performRequest(false);
  if (firstResponse.status !== 401) {
    return firstResponse;
  }

  const wwwAuth = firstResponse.headers.get('www-authenticate') ?? '';
  if (wwwAuth.includes('token_revoked')) {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('govshield:session-revoked', {
          detail: { reason: 'token_revoked', timestamp: new Date().toISOString() },
        }),
      );
    }
    return firstResponse;
  }

  // Retry exactly once with a freshly rotated Firebase ID token to eliminate transient expiry/rotation 401s
  return performRequest(true);
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
