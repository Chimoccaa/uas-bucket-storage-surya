# Cloud Bucket Storage — Sistem Manajemen Dokumen Akademik

Aplikasi web manajemen dokumen akademik berbasis konsep **Cloud Bucket Storage** yang dibangun menggunakan **React (Vite)**, **Tailwind CSS**, **Lucide Icons**, **Cloud Firestore**, dan **Firebase Storage**.

## Fitur Utama

1. **Manajemen Bucket (Auto-Seed & Custom Bucket)**
   - Otomatis membuat 5 bucket akademik wajib beserta struktur folder bawaan saat database masih kosong:
     - `bucket-akademik` (`Data_Mahasiswa`, `Data_Nilai`, `Kartu_Rencana_Studi`, `Transkrip_Nilai`)
     - `bucket-dosen` (`Data_Dosen`, `RPS`, `Materi_Pengajaran`)
     - `bucket-materi` (`Modul_Kuliah`, `Slide_Presentasi`)
     - `bucket-administrasi` (`Surat_Tugas`, `Jadwal_Kuliah`)
     - `bucket-arsip` (`Arsip_2025`, `Arsip_2026`)
   - Pembuatan bucket baru dengan validasi penamaan (huruf kecil, angka, dan tanda hubung `-`).
   - Penghapusan bucket beserta seluruh folder dan file di dalamnya secara bertingkat.

2. **Navigasi Folder & Breadcrumb Interaktif**
   - Pembuatan sub-folder di dalam path aktif (`Folder baru`).
   - Navigasi breadcrumb untuk berpindah kembali ke folder induk atau root bucket.

3. **Unggah File (Tombol & Drag-and-Drop)**
   - Validasi ketat ekstensi dokumen akademik: hanya menerima `.pdf`, `.docx`, `.xlsx`, dan `.jpg` / `.jpeg`.
   - Progress bar real-time selama proses unggah berlangsung.
   - Penyimpanan file fisik di Firebase Storage pada path `buckets/{bucketName}/{folderPath}/{fileName}`.

4. **Pencarian Dokumen Real-Time**
   - Pencarian instan berdasarkan nama file atau lokasi folder pada bucket aktif maupun seluruh bucket.

---

## Konfigurasi Firebase (`src/firebase.js`)

1. Buka [Firebase Console](https://console.firebase.google.com/) dan buat project baru.
2. Daftarkan aplikasi Web (`</>`) untuk mendapatkan objek `firebaseConfig`.
3. Buka file `src/firebase.js` dan masukkan nilai `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, dan `appId` milik Anda (atau atur melalui variabel environment `VITE_FIREBASE_*`).
4. Aktifkan **Cloud Firestore** di menu *Build > Firestore Database*.
5. Aktifkan **Firebase Storage** di menu *Build > Storage*.

---

## Security Rules (Demo / Praktikum UAS)

### Firestore Security Rules (`firestore.rules`)

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /buckets/{bucketId} {
      allow read, write: if true;
    }
    match /folders/{folderId} {
      allow read, write: if true;
    }
    match /files/{fileId} {
      allow read, write: if true;
    }
  }
}
```

### Firebase Storage Rules (`storage.rules`)

```javascript
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /buckets/{bucketName}/{allPaths=**} {
      allow read, delete: if true;
      allow write: if request.resource.size < 25 * 1024 * 1024
        && request.resource.name.matches('.*\\.(pdf|docx|xlsx|jpg|jpeg|PDF|DOCX|XLSX|JPG|JPEG)$');
    }
  }
}
```

---

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

---

## Panduan Deployment

### Opsi 1: Deploy ke Firebase Hosting

1. Install Firebase CLI secara global:
   ```bash
   npm install -g firebase-tools
   ```
2. Login ke akun Google Firebase Anda:
   ```bash
   firebase login
   ```
3. Inisialisasi Firebase Hosting di direktori project:
   ```bash
   firebase init hosting firestore storage
   ```
   - Pilih project Firebase Anda.
   - Set *public directory* ke `dist`.
   - Pilih *Configure as a single-page app (rewrite all urls to /index.html)* -> **Yes**.
4. Build aplikasi produksi dan deploy:
   ```bash
   npm run build
   firebase deploy
   ```

### Opsi 2: Deploy ke Vercel

1. Push kode sumber project ke repositori GitHub/GitLab.
2. Buka [Vercel Dashboard](https://vercel.com/) lalu pilih **Add New Project**.
3. Impor repositori Anda dengan konfigurasi:
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. (Opsional) Tambahkan Environment Variables `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, dan `VITE_FIREBASE_APP_ID` di pengaturan Vercel jika tidak menulis konfigurasi langsung di `src/firebase.js`.
5. Klik **Deploy** hingga URL publik aktif.
