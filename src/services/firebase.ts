import { FirebaseApp, getApp, getApps, initializeApp } from "firebase/app";
import { Auth, getAuth } from "firebase/auth";
import { Firestore, getFirestore } from "firebase/firestore";
import { FirebaseStorage, getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID
};

function isLikelyFirebaseApiKey(value: string | undefined) {
  return Boolean(value && /^AIza[0-9A-Za-z_-]{20,}$/.test(value));
}

export const hasFirebaseConfig = Boolean(
  isLikelyFirebaseApiKey(firebaseConfig.apiKey) && firebaseConfig.projectId && firebaseConfig.appId
);

let firebaseApp: FirebaseApp | null = null;
let firebaseAuth: Auth | null = null;
let firestoreDb: Firestore | null = null;
let firebaseStorage: FirebaseStorage | null = null;

export function getFirebaseApp() {
  if (!hasFirebaseConfig) return null;
  if (firebaseApp) return firebaseApp;
  firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
  return firebaseApp;
}

export function getFirebaseAuth() {
  const app = getFirebaseApp();
  if (!app) return null;
  firebaseAuth ??= getAuth(app);
  return firebaseAuth;
}

export function getFirestoreDb() {
  const app = getFirebaseApp();
  if (!app) return null;
  firestoreDb ??= getFirestore(app);
  return firestoreDb;
}

export function getFirebaseStorage() {
  const app = getFirebaseApp();
  if (!app) return null;
  firebaseStorage ??= getStorage(app);
  return firebaseStorage;
}
