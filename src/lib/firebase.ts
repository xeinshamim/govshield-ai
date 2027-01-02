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

const SESSION_SYNC_CHANNEL = 'govshield:session-sync';
const SESSION_SYNC_STORAGE_KEY = 'govshield:session-sync-event';

function redactSensitiveTokens(raw: string): string {
  return raw
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[REDACTED_EMAIL]')
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED_TOKEN]')
    .slice(0, 220);
}

export function broadcastSessionSync(type: 'signed_out' | 'revoked', scope?: string): void {
  if (typeof window === 'undefined') return;
  const payload = {
    type,
    scope: scope ?? 'current_session',
    nonce: Math.random().toString(36).slice(2, 10),
    at: Date.now(),
  };
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(SESSION_SYNC_CHANNEL);
      ch.postMessage(payload);
      ch.close();
    }
  } catch {
    // Ignore restricted channel environments
  }
  try {
    window.localStorage.setItem(SESSION_SYNC_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore private-mode storage restrictions
  }
}

export function subscribeCrossTabSessionSync(
  onRemoteEvent: (event: { type: 'signed_out' | 'revoked'; scope?: string }) => void,
): () => void {
  if (typeof window === 'undefined') return () => {};
  let channel: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(SESSION_SYNC_CHANNEL);
      channel.onmessage = (ev: MessageEvent<{ type?: unknown; scope?: unknown }>) => {
        if (ev.data?.type === 'signed_out' || ev.data?.type === 'revoked') {
          onRemoteEvent({
            type: ev.data.type,
            scope: typeof ev.data.scope === 'string' ? ev.data.scope : undefined,
          });
        }
      };
    }
  } catch {
    channel = null;
  }

  const onStorage = (ev: StorageEvent) => {
    if (ev.key !== SESSION_SYNC_STORAGE_KEY || !ev.newValue) return;
    try {
      const parsed = JSON.parse(ev.newValue) as { type?: unknown; scope?: unknown };
      if (parsed.type === 'signed_out' || parsed.type === 'revoked') {
        onRemoteEvent({
          type: parsed.type,
          scope: typeof parsed.scope === 'string' ? parsed.scope : undefined,
        });
      }
    } catch {
      // Ignore malformed storage payload
    }
  };
  window.addEventListener('storage', onStorage);

  return () => {
    window.removeEventListener('storage', onStorage);
    try {
      channel?.close();
    } catch {
      // Ignore cleanup error
    }
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const rawMessage = error instanceof Error ? error.message : String(error);
  const correlationId = `GS-FS-${Date.now().toString(36).toUpperCase()}`;
  const sanitizedInfo = {
    correlationId,
    operationType,
    path: path ? path.replace(/\/users\/[^/]+/gi, '/users/[REDACTED]') : null,
    error: redactSensitiveTokens(rawMessage),
  };
  console.error('Firestore Error:', JSON.stringify(sanitizedInfo));
  throw new Error(JSON.stringify(sanitizedInfo));
}

let activeGoogleSignIn: Promise<import('firebase/auth').UserCredential | null> | null = null;

export function isAuthPopupDismissedError(error: unknown): boolean {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return true;
  }
  const message = error instanceof Error ? error.message : String(error ?? '');
  return message.includes('auth/popup-closed-by-user') || message.includes('auth/cancelled-popup-request');
}

export async function signInWithGoogle(): Promise<import('firebase/auth').UserCredential | null> {
  if (activeGoogleSignIn) {
    return activeGoogleSignIn;
  }
  activeGoogleSignIn = signInWithPopup(auth, googleProvider)
    .catch((error: unknown) => {
      if (isAuthPopupDismissedError(error)) {
        return null;
      }
      throw error;
    })
    .finally(() => {
      activeGoogleSignIn = null;
    });
  return activeGoogleSignIn;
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
    broadcastSessionSync('signed_out', scope);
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
  if (firstResponse.status === 403 && typeof window !== 'undefined') {
    const contentType = firstResponse.headers.get('content-type') ?? '';
    if (contentType.includes('json')) {
      void firstResponse
        .clone()
        .json()
        .then((body: unknown) => {
          const typeSlug =
            body && typeof body === 'object' && 'type' in body
              ? String((body as { type?: unknown }).type ?? '')
              : '';
          if (
            typeSlug.includes('portal-access-denied') ||
            typeSlug.includes('module-access-denied') ||
            typeSlug.includes('authorization-revoked')
          ) {
            window.dispatchEvent(
              new CustomEvent('govshield:authorization-revoked', {
                detail: { type: typeSlug, path: input, timestamp: new Date().toISOString() },
              }),
            );
          }
        })
        .catch(() => {});
    }
    return firstResponse;
  }
  if (firstResponse.status !== 401) {
    return firstResponse;
  }

  const wwwAuth = firstResponse.headers.get('www-authenticate') ?? '';
  if (wwwAuth.includes('token_revoked')) {
    await signOut(auth).catch(() => {});
    broadcastSessionSync('revoked', 'token_revoked');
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
