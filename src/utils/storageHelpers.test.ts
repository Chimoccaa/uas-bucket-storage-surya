import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFolderFullPath,
  buildStoragePath,
  DEFAULT_SEED_BUCKETS,
  filterFolderContents,
  formatBytes,
  getBucketFileCountMap,
  getTotalStorageBytes,
  isSubPathOrEqual,
  searchFiles,
  validateBucketName,
  validateFolderName,
  validateUploadFile,
} from './storageHelpers';
import type { BucketDoc, FileDoc, FolderDoc } from '../types/storage';

test('DEFAULT_SEED_BUCKETS defines the 5 mandatory academic buckets and folders', () => {
  assert.equal(DEFAULT_SEED_BUCKETS.length, 5);
  assert.deepEqual(
    DEFAULT_SEED_BUCKETS.map((b) => b.name),
    ['bucket-akademik', 'bucket-dosen', 'bucket-materi', 'bucket-administrasi', 'bucket-arsip']
  );
  assert.deepEqual(DEFAULT_SEED_BUCKETS[0].folders, [
    'Data_Mahasiswa',
    'Data_Nilai',
    'Kartu_Rencana_Studi',
    'Transkrip_Nilai',
  ]);
});

test('validateBucketName enforces lowercase, numbers, hyphens, and uniqueness', () => {
  assert.equal(validateBucketName('bucket-skripsi', ['bucket-akademik']).valid, true);
  assert.equal(validateBucketName('b12', []).valid, true);
  assert.equal(validateBucketName('Bucket-Baru', []).valid, false);
  assert.equal(validateBucketName('bucket_baru', []).valid, false);
  assert.equal(validateBucketName('-bucket', []).valid, false);
  assert.equal(validateBucketName('bucket-', []).valid, false);
  assert.equal(validateBucketName('ab', []).valid, false);
  assert.equal(validateBucketName('bucket-akademik', ['bucket-akademik']).valid, false);
});

test('validateFolderName enforces non-empty, no illegal slashes, and sibling uniqueness', () => {
  assert.equal(validateFolderName('Data_Mahasiswa', []).valid, true);
  assert.equal(validateFolderName('Data Nilai', []).valid, true);
  assert.equal(validateFolderName('', []).valid, false);
  assert.equal(validateFolderName('a/b', []).valid, false);
  assert.equal(validateFolderName('..', []).valid, false);
  assert.equal(validateFolderName('RPS', ['rps']).valid, false);
});

test('validateUploadFile strictly allows only pdf, docx, xlsx, jpg/jpeg', () => {
  assert.deepEqual(validateUploadFile('KRS_Semester5.PDF'), { valid: true, extension: 'pdf' });
  assert.deepEqual(validateUploadFile('Silabus.docx'), { valid: true, extension: 'docx' });
  assert.deepEqual(validateUploadFile('Rekap_Nilai.xlsx'), { valid: true, extension: 'xlsx' });
  assert.deepEqual(validateUploadFile('Kartu_Ujian.jpg'), { valid: true, extension: 'jpg' });
  assert.deepEqual(validateUploadFile('Foto_Dosen.JPEG'), { valid: true, extension: 'jpg' });
  assert.equal(validateUploadFile('malware.exe').valid, false);
  assert.equal(validateUploadFile('catatan.txt').valid, false);
  assert.equal(validateUploadFile('noextension').valid, false);
});

test('path builders and subpath containment work accurately', () => {
  assert.equal(buildFolderFullPath('', 'Data_Mahasiswa'), 'Data_Mahasiswa');
  assert.equal(buildFolderFullPath('Data_Mahasiswa', '2026'), 'Data_Mahasiswa/2026');
  assert.equal(
    buildStoragePath('bucket-akademik', 'Data_Mahasiswa/2026', 'NIM_101.pdf'),
    'buckets/bucket-akademik/Data_Mahasiswa/2026/NIM_101.pdf'
  );
  assert.equal(
    buildStoragePath('bucket-akademik', '', 'Readme.pdf'),
    'buckets/bucket-akademik/Readme.pdf'
  );
  assert.equal(isSubPathOrEqual('Data_Mahasiswa', 'Data_Mahasiswa'), true);
  assert.equal(isSubPathOrEqual('Data_Mahasiswa/2026', 'Data_Mahasiswa'), true);
  assert.equal(isSubPathOrEqual('Data_Mahasiswa_Lama', 'Data_Mahasiswa'), false);
});

test('formatBytes, bucket stats, folder filtering, and searchFiles compute accurately', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2.00 KB');
  assert.equal(formatBytes(2569011), '2.45 MB');

  const buckets: BucketDoc[] = [
    { id: 'b1', name: 'bucket-akademik', createdAt: 100 },
    { id: 'b2', name: 'bucket-dosen', createdAt: 200 },
  ];
  const folders: FolderDoc[] = [
    { id: 'f1', bucketId: 'b1', name: 'Data_Mahasiswa', parentPath: '', fullPath: 'Data_Mahasiswa', createdAt: 100 },
    { id: 'f2', bucketId: 'b1', name: '2026', parentPath: 'Data_Mahasiswa', fullPath: 'Data_Mahasiswa/2026', createdAt: 101 },
  ];
  const files: FileDoc[] = [
    {
      id: 'd1',
      bucketId: 'b1',
      bucketName: 'bucket-akademik',
      folderPath: 'Data_Mahasiswa',
      name: 'Daftar_Mahasiswa_SI.xlsx',
      size: 1024,
      extension: 'xlsx',
      storagePath: 'buckets/bucket-akademik/Data_Mahasiswa/Daftar_Mahasiswa_SI.xlsx',
      downloadUrl: 'blob:1',
      uploadedAt: 500,
    },
    {
      id: 'd2',
      bucketId: 'b2',
      bucketName: 'bucket-dosen',
      folderPath: 'RPS',
      name: 'RPS_Cloud_Computing.pdf',
      size: 2048,
      extension: 'pdf',
      storagePath: 'buckets/bucket-dosen/RPS/RPS_Cloud_Computing.pdf',
      downloadUrl: 'blob:2',
      uploadedAt: 600,
    },
  ];

  assert.deepEqual(getBucketFileCountMap(buckets, files), { b1: 1, b2: 1 });
  assert.equal(getTotalStorageBytes(files), 3072);

  const rootContents = filterFolderContents(folders, files, 'b1', '');
  assert.equal(rootContents.folders.length, 1);
  assert.equal(rootContents.files.length, 0);

  const subContents = filterFolderContents(folders, files, 'b1', 'Data_Mahasiswa');
  assert.equal(subContents.folders.length, 1);
  assert.equal(subContents.files.length, 1);

  assert.equal(searchFiles(files, 'Cloud', 'b1', 'active').length, 0);
  assert.equal(searchFiles(files, 'Cloud', 'b1', 'all').length, 1);
  assert.equal(searchFiles(files, 'Mahasiswa', 'b1', 'active').length, 1);
});
