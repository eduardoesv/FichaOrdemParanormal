import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Auth,
} from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import type { UserProfile } from '../types';

const LOCAL_USER_KEY = 'ficha_ordem_local_user_v1';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY?.trim() || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || '',
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim() || '',
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId
);

export let app: FirebaseApp | null = null;
export let db: Firestore | null = null;
export let auth: Auth | null = null;
let googleProvider: GoogleAuthProvider | null = null;

if (isFirebaseConfigured) {
  app = initializeApp(firebaseConfig);
  db = getFirestore(app);
  auth = getAuth(app);
  googleProvider = new GoogleAuthProvider();
  googleProvider.setCustomParameters({ prompt: 'select_account' });
}

type AuthListener = (user: UserProfile | null) => void;
const localAuthListeners = new Set<AuthListener>();

function getLocalUser(): UserProfile | null {
  try {
    const raw = localStorage.getItem(LOCAL_USER_KEY);
    return raw ? (JSON.parse(raw) as UserProfile) : null;
  } catch {
    return null;
  }
}

export function subscribeAuth(
  callback: (user: UserProfile | null) => void
): () => void {
  if (isFirebaseConfigured && auth) {
    return onAuthStateChanged(auth, (u) => {
      if (!u) {
        callback(null);
        return;
      }
      callback({
        uid: u.uid,
        displayName: u.displayName || u.email?.split('@')[0] || 'Agente',
        email: u.email || '',
        ...(u.photoURL ? { photoURL: u.photoURL } : {}),
      });
    });
  }

  localAuthListeners.add(callback);
  callback(getLocalUser());
  return () => {
    localAuthListeners.delete(callback);
  };
}

export async function signInWithGoogle(): Promise<UserProfile> {
  if (isFirebaseConfigured && auth && googleProvider) {
    const result = await signInWithPopup(auth, googleProvider);
    const u = result.user;
    return {
      uid: u.uid,
      displayName: u.displayName || u.email?.split('@')[0] || 'Agente',
      email: u.email || '',
      ...(u.photoURL ? { photoURL: u.photoURL } : {}),
    };
  }

  const demoUser: UserProfile = {
    uid: 'local-agent-owner',
    displayName: 'Agente Local',
    email: 'agente@ordorealitas.local',
  };
  localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(demoUser));
  localAuthListeners.forEach((cb) => cb(demoUser));
  return demoUser;
}

export async function signOutUser(): Promise<void> {
  if (isFirebaseConfigured && auth) {
    await signOut(auth);
    return;
  }
  localStorage.removeItem(LOCAL_USER_KEY);
  localAuthListeners.forEach((cb) => cb(null));
}
