import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAnalytics, isSupported as isAnalyticsSupported, logEvent, type Analytics } from 'firebase/analytics';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, type Auth } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  type Firestore,
} from 'firebase/firestore';
import {
  getMessaging,
  getToken,
  isSupported as isMessagingSupported,
  onMessage,
  type Messaging,
} from 'firebase/messaging';

interface FirebaseClientConfig {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  firestoreDatabaseId?: string;
  measurementId?: string;
}

const localConfigModules = import.meta.glob<FirebaseClientConfig>(
  '../firebase-applet-config.json',
  { eager: true, import: 'default' },
);
const fileConfig: FirebaseClientConfig =
  localConfigModules['../firebase-applet-config.json'] ?? {};

const resolvedConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || fileConfig.apiKey || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || fileConfig.authDomain || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || fileConfig.projectId || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || fileConfig.storageBucket || '',
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || fileConfig.messagingSenderId || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || fileConfig.appId || '',
  firestoreDatabaseId:
    import.meta.env.VITE_FIREBASE_DATABASE_ID || fileConfig.firestoreDatabaseId || '(default)',
  ...(import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || fileConfig.measurementId
    ? {
        measurementId:
          import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || fileConfig.measurementId,
      }
    : {}),
};

export const DEFAULT_VAPID_KEY = (import.meta.env.VITE_FIREBASE_VAPID_KEY || '').trim();
export const isFirebaseConfigured = Boolean(
  resolvedConfig.apiKey && resolvedConfig.projectId && resolvedConfig.appId,
);

let appInstance: FirebaseApp | null = null;
let dbInstance: Firestore | null = null;
let authInstance: Auth | null = null;

if (isFirebaseConfigured) {
  appInstance = initializeApp(resolvedConfig);
  // Pass the configured database ID explicitly
  dbInstance = getFirestore(appInstance, resolvedConfig.firestoreDatabaseId);
  authInstance = getAuth(appInstance);
}

export const firebaseApp = appInstance as FirebaseApp;
export const db = dbInstance as Firestore;
export const auth = authInstance as Auth;
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

let analyticsInstance: Analytics | null = null;
let messagingInstance: Messaging | null = null;

export async function initFirebaseAnalytics(): Promise<Analytics | null> {
  if (!appInstance) return null;
  if (analyticsInstance) return analyticsInstance;
  try {
    if (await isAnalyticsSupported()) {
      analyticsInstance = getAnalytics(appInstance);
      return analyticsInstance;
    }
  } catch {
    // Analytics unsupported in sandboxed or offline environments
  }
  return null;
}

export async function trackFirebaseEvent(
  eventName: string,
  params?: Record<string, string | number | boolean>,
): Promise<void> {
  const analytics = await initFirebaseAnalytics();
  if (analytics) {
    try {
      logEvent(analytics, eventName, params);
    } catch {
      // Non-fatal analytics error
    }
  }
}

export async function initFirebaseMessaging(): Promise<Messaging | null> {
  if (!appInstance) return null;
  if (messagingInstance) return messagingInstance;
  try {
    if (await isMessagingSupported()) {
      messagingInstance = getMessaging(appInstance);
      return messagingInstance;
    }
  } catch {
    // Messaging unsupported (e.g. iOS Safari non-PWA or headless browser)
  }
  return null;
}

export async function requestFcmWebToken(): Promise<string> {
  if (!DEFAULT_VAPID_KEY) return '';
  const messaging = await initFirebaseMessaging();
  if (!messaging || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return '';
  }
  try {
    const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
    const token = await getToken(messaging, {
      vapidKey: DEFAULT_VAPID_KEY,
      serviceWorkerRegistration: registration,
    });
    return token || '';
  } catch {
    return '';
  }
}

export async function subscribeFcmForeground(
  onPayload: (title: string, body: string, appointmentId?: string) => void,
): Promise<() => void> {
  const messaging = await initFirebaseMessaging();
  if (!messaging) return () => {};
  return onMessage(messaging, (payload) => {
    const title = payload.notification?.title || 'Appointment Reminder';
    const body = payload.notification?.body || 'Your scheduled session starts in 1 hour.';
    const aptId = payload.data?.appointmentId;
    onPayload(title, body, aptId);
  });
}

export async function signInWithGooglePopup() {
  if (!authInstance) {
    throw new Error('Cloud authentication is not configured for this environment.');
  }
  return signInWithPopup(authInstance, googleProvider);
}

export async function signOutFirebase() {
  if (!authInstance) return;
  return signOut(authInstance);
}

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
      userId: authInstance?.currentUser?.uid ?? null,
      email: authInstance?.currentUser?.email ?? null,
      emailVerified: authInstance?.currentUser?.emailVerified ?? null,
      isAnonymous: authInstance?.currentUser?.isAnonymous ?? null,
      tenantId: authInstance?.currentUser?.tenantId ?? null,
      providerInfo:
        authInstance?.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Startup Firestore connectivity validation
async function testConnection() {
  if (!dbInstance) return;
  try {
    await getDocFromServer(doc(dbInstance, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your cloud configuration. Client is offline.');
    }
  }
}

void testConnection();
void initFirebaseAnalytics();
