import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

/**
 * ============================================================================
 * KONFIGURASI FIREBASE (CLOUD FIRESTORE & FIREBASE STORAGE)
 * ============================================================================
 * Cara mengaktifkan di Firebase Console:
 * 1. Buka https://console.firebase.google.com/ dan klik "Add project" (Buat Project).
 * 2. Beri nama project (misal: "cloud-bucket-storage-uas") lalu ikuti langkah hingga selesai.
 * 3. Di Dashboard Project, klik ikon Web (</>) untuk mendaftarkan Web App.
 * 4. Salin objek `firebaseConfig` yang muncul, lalu tempelkan menggantikan nilai placeholder di bawah ini.
 *
 * Cara mengaktifkan Cloud Firestore:
 * 1. Di menu kiri Firebase Console, pilih Build > Firestore Database.
 * 2. Klik "Create database", pilih lokasi server terdekat (misal: asia-southeast2 / Jakarta).
 * 3. Pilih "Start in test mode" (untuk keperluan demo/praktikum UAS) atau gunakan rules dari README.md.
 *
 * Cara mengaktifkan Firebase Storage:
 * 1. Di menu kiri Firebase Console, pilih Build > Storage.
 * 2. Klik "Get started", pilih "Start in test mode", lalu klik "Done".
 * 3. Sesuaikan Storage Rules di tab "Rules" menggunakan aturan dari README.md agar upload & download berjalan lancar.
 *
 * Catatan: Jika nilai di bawah masih berupa placeholder ("YOUR_API_KEY"), aplikasi akan
 * otomatis berjalan dalam mode penyimpanan lokal (IndexedDB + localStorage) agar tetap
 * dapat diuji secara penuh di browser tanpa error koneksi.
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
  firebaseConfig.storageBucket &&
  !firebaseConfig.apiKey.startsWith('YOUR_') &&
  !firebaseConfig.projectId.startsWith('YOUR_')
);

/** @type {import('firebase/app').FirebaseApp | null} */
let app = null;
/** @type {import('firebase/firestore').Firestore | null} */
let db = null;
/** @type {import('firebase/storage').FirebaseStorage | null} */
let storage = null;

if (isFirebaseConfigured) {
  app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
  db = getFirestore(app);
  storage = getStorage(app);
}

export { app, db, storage, firebaseConfig };
