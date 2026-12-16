import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

/**
 * ============================================================================
 * KONFIGURASI FIREBASE (CLOUD FIRESTORE - PAKET SPARK GRATIS)
 * ============================================================================
 * Aplikasi ini menyimpan seluruh metadata bucket, folder, sekaligus konten file
 * (dalam format Base64 Data URL, maksimal 700 KB per file) langsung di Cloud
 * Firestore agar berjalan lancar pada paket Firebase Spark tanpa Firebase Storage.
 *
 * Cara mengaktifkan Cloud Firestore di Firebase Console:
 * 1. Buka https://console.firebase.google.com/ dan pilih project Anda.
 * 2. Di menu kiri, pilih Build > Firestore Database.
 * 3. Klik "Create database", pilih lokasi server (misal: asia-southeast2 / Jakarta).
 * 4. Pilih "Start in test mode" atau terapkan aturan dari file firestore.rules.
 */
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyBBWzFOaAbIc76aPc3xB2bKn_6XB89qgbA',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'uas-bucket-surya.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'uas-bucket-surya',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'uas-bucket-surya.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '604521810717',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:604521810717:web:75287ce4ab2022a3deaff4',
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.projectId &&
  !firebaseConfig.apiKey.startsWith('YOUR_') &&
  !firebaseConfig.projectId.startsWith('YOUR_')
);

/** @type {import('firebase/app').FirebaseApp | null} */
let app = null;
/** @type {import('firebase/firestore').Firestore | null} */
let db = null;

if (isFirebaseConfigured) {
  app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
  db = getFirestore(app);
}

export { app, db, firebaseConfig };
