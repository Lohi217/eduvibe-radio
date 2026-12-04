/// <reference types="vite/client" />
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, setPersistence, browserLocalPersistence, GoogleAuthProvider } from 'firebase/auth';
import { initializeFirestore, getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfigData from '../firebase-applet-config.json';

const metaEnv = (import.meta as unknown as { env?: Record<string, string> }).env || {};

const firebaseConfig = {
  apiKey: "AIzaSyC7np3r7GZf0aXtvAyyB-sS_IsAHFPv_hM",
  authDomain: "campuswave-6f34a.firebaseapp.com",
  projectId: "campuswave-6f34a",
  storageBucket: "campuswave-6f34a.firebasestorage.app",
  messagingSenderId: "829420834907",
  appId: "1:829420834907:web:8dfc03491ed8afec88ef7e"
};

// Initialize Firebase App
export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// Initialize Firebase Auth
export const auth = getAuth(app);
setPersistence(auth, browserLocalPersistence).catch((err) => {
  console.warn("Firebase Auth persistence error:", err);
});

export const googleProvider = new GoogleAuthProvider();

// Initialize Firestore safely - use existing instance if App is already initialized to prevent BloomFilter/transport errors
const databaseId = (firebaseConfigData as Record<string, any>).firestoreDatabaseId || undefined;
export const db = getApps().length > 0
  ? getFirestore(app, databaseId)
  : initializeFirestore(app, {
      experimentalAutoDetectLongPolling: true,
    }, databaseId);

// Initialize Firebase Storage
export const storage = getStorage(app);
