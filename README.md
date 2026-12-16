# Cloud Bucket Storage — Sistem Manajemen Dokumen Akademik

Aplikasi web manajemen dokumen akademik berbasis konsep **Cloud Bucket Storage** yang dibangun menggunakan **React (Vite)**, **Tailwind CSS**, **Lucide Icons**, dan **Cloud Firestore** (kompatibel penuh dengan paket **Firebase Spark gratis** tanpa Firebase Storage).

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

3. **Unggah & Unduh File Langsung via Cloud Firestore**
   - Validasi ketat ekstensi dokumen akademik: hanya menerima `.pdf`, `.docx`, `.xlsx`, dan `.jpg` / `.jpeg`.
   - Pembatasan ukuran maksimal **700 KB per file** agar konten Base64 aman di dalam batas dokumen Firestore (~1 MB).
   - File dikonversi menjadi string Base64 (`FileReader.readAsDataURL`) dan disimpan langsung di koleksi `files` Firestore dengan struktur:
     `{ id, bucketId, bucketName, folderPath, name, size, extension, mimeType, base64Data, uploadedAt }`.
   - Tombol **Unduh** mengonversi `base64Data` kembali menjadi `Blob` sehingga file asli dapat diunduh dan dibuka normal.

4. **Pencarian Dokumen Real-Time**
   - Pencarian instan berdasarkan nama file atau lokasi folder pada bucket aktif maupun seluruh bucket.

---

## Konfigurasi Firebase (`src/firebase.js`)

1. Buka [Firebase Console](https://console.firebase.google.com/) dan pilih project Anda (misal: `uas-bucket-surya`).
2. Pastikan **Cloud Firestore** sudah diaktifkan melalui menu *Build > Firestore Database*.
3. Konfigurasi Firebase Web SDK sudah terpasang di `src/firebase.js` (dan dapat dioverride menggunakan variabel environment `VITE_FIREBASE_*`).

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

---

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

---

## Panduan Deployment ke Vercel atau Firebase Hosting

### Opsi 1: Deploy ke Vercel

1. Push kode sumber project ke repositori GitHub/GitLab.
2. Buka [Vercel Dashboard](https://vercel.com/) lalu pilih **Add New Project**.
3. Impor repositori Anda dengan konfigurasi:
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Klik **Deploy** hingga URL publik aktif.

### Opsi 2: Deploy ke Firebase Hosting

1. Install Firebase CLI secara global:
   ```bash
   npm install -g firebase-tools
   ```
2. Login dan inisialisasi Firebase Hosting:
   ```bash
   firebase login
   firebase init hosting firestore
   ```
   - Set *public directory* ke `dist` dan pilih *single-page app* (`Yes`).
3. Build dan deploy:
   ```bash
   npm run build
   firebase deploy
   ```
