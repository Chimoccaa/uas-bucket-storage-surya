import type { AllowedExtension, BucketDoc, FileDoc, FolderDoc, SearchScope } from '../types/storage';

export interface SeedBucketDefinition {
  name: string;
  description: string;
  folders: string[];
}

export const DEFAULT_SEED_BUCKETS: SeedBucketDefinition[] = [
  {
    name: 'bucket-akademik',
    description: 'Penyimpanan data mahasiswa',
    folders: ['Data_Mahasiswa', 'Data_Nilai', 'Kartu_Rencana_Studi', 'Transkrip_Nilai'],
  },
  {
    name: 'bucket-dosen',
    description: 'Penyimpanan data dosen',
    folders: ['Data_Dosen', 'RPS', 'Materi_Pengajaran'],
  },
  {
    name: 'bucket-materi',
    description: 'Penyimpanan materi perkuliahan',
    folders: ['Modul_Kuliah', 'Slide_Presentasi'],
  },
  {
    name: 'bucket-administrasi',
    description: 'Dokumen administrasi',
    folders: ['Surat_Tugas', 'Jadwal_Kuliah'],
  },
  {
    name: 'bucket-arsip',
    description: 'Penyimpanan arsip akademik',
    folders: ['Arsip_2025', 'Arsip_2026'],
  },
];

export const ALLOWED_EXTENSIONS: AllowedExtension[] = ['pdf', 'docx', 'xlsx', 'jpg'];
export const MAX_FILE_SIZE_BYTES = 700 * 1024; // 700 KB (aman di bawah batas 1 MB dokumen Firestore)

const MIME_TYPE_BY_EXTENSION: Record<AllowedExtension, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  jpg: 'image/jpeg',
};

const BUCKET_NAME_REGEX = /^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])?$/;

export function validateBucketName(
  rawName: string,
  existingNames: string[]
): { valid: boolean; normalized: string; error?: string } {
  const normalized = rawName.trim();

  if (!normalized) {
    return { valid: false, normalized, error: 'Nama bucket wajib diisi.' };
  }

  if (normalized.length < 3 || normalized.length > 63) {
    return {
      valid: false,
      normalized,
      error: 'Nama bucket harus terdiri dari 3 hingga 63 karakter.',
    };
  }

  if (/[A-Z]/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Nama bucket hanya boleh menggunakan huruf kecil (a-z), angka (0-9), dan tanda hubung (-).',
    };
  }

  if (!BUCKET_NAME_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Gunakan hanya huruf kecil, angka, dan tanda hubung (-), serta tidak diawali atau diakhiri tanda hubung.',
    };
  }

  if (normalized.includes('--')) {
    return {
      valid: false,
      normalized,
      error: 'Nama bucket tidak boleh mengandung tanda hubung ganda (--).',
    };
  }

  if (existingNames.some((existing) => existing.toLowerCase() === normalized)) {
    return {
      valid: false,
      normalized,
      error: `Bucket "${normalized}" sudah ada.`,
    };
  }

  return { valid: true, normalized };
}

export function validateFolderName(
  rawName: string,
  existingSiblingNames: string[]
): { valid: boolean; normalized: string; error?: string } {
  const normalized = rawName.trim();

  if (!normalized) {
    return { valid: false, normalized, error: 'Nama folder wajib diisi.' };
  }

  if (normalized.length > 80) {
    return { valid: false, normalized, error: 'Nama folder maksimal 80 karakter.' };
  }

  if (normalized === '.' || normalized === '..') {
    return { valid: false, normalized, error: 'Nama folder tidak valid.' };
  }

  if (/[/\\<>:"|?*]/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Nama folder tidak boleh mengandung karakter / \\ < > : " | ? *.',
    };
  }

  if (existingSiblingNames.some((sibling) => sibling.toLowerCase() === normalized.toLowerCase())) {
    return {
      valid: false,
      normalized,
      error: `Folder "${normalized}" sudah ada di lokasi ini.`,
    };
  }

  return { valid: true, normalized };
}

export function validateUploadFile(
  fileName: string,
  fileSize?: number
): { valid: boolean; extension?: AllowedExtension; reason?: 'format' | 'size'; error?: string } {
  const trimmed = fileName.trim();
  const lastDot = trimmed.lastIndexOf('.');
  if (lastDot <= 0 || lastDot === trimmed.length - 1) {
    return {
      valid: false,
      reason: 'format',
      error: `Format file "${fileName}" tidak didukung. Hanya menerima .pdf, .docx, .xlsx, dan .jpg.`,
    };
  }

  const rawExt = trimmed.slice(lastDot + 1).toLowerCase();
  let extension: AllowedExtension | null = null;
  if (rawExt === 'jpeg' || rawExt === 'jpg') {
    extension = 'jpg';
  } else if (rawExt === 'pdf' || rawExt === 'docx' || rawExt === 'xlsx') {
    extension = rawExt;
  }

  if (!extension) {
    return {
      valid: false,
      reason: 'format',
      error: `Format ".${rawExt}" ditolak. Hanya file PDF, DOCX, XLSX, atau JPG yang diizinkan.`,
    };
  }

  if (typeof fileSize === 'number' && fileSize > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      reason: 'size',
      error: `Ukuran "${fileName}" (${formatBytes(fileSize)}) melebihi batas maksimal 700 KB untuk penyimpanan Firestore.`,
    };
  }

  return { valid: true, extension };
}

export function resolveMimeType(extension: AllowedExtension, rawMimeType?: string): string {
  const trimmed = rawMimeType?.trim();
  if (trimmed) return trimmed;
  return MIME_TYPE_BY_EXTENSION[extension];
}

export function base64DataUrlToBlob(base64DataUrl: string, fallbackMimeType = 'application/octet-stream'): Blob {
  const commaIndex = base64DataUrl.indexOf(',');
  let mimeType = fallbackMimeType;
  let base64Body = base64DataUrl;

  if (commaIndex !== -1 && base64DataUrl.startsWith('data:')) {
    const header = base64DataUrl.slice(5, commaIndex);
    const mimePart = header.split(';')[0];
    if (mimePart) {
      mimeType = mimePart;
    }
    base64Body = base64DataUrl.slice(commaIndex + 1);
  }

  const binaryStr = atob(base64Body);
  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i += 1) {
    bytes[i] = binaryStr.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

export function buildFolderFullPath(parentPath: string, folderName: string): string {
  const cleanParent = parentPath.replace(/^\/+|\/+$/g, '');
  const cleanName = folderName.trim().replace(/^\/+|\/+$/g, '');
  return cleanParent ? `${cleanParent}/${cleanName}` : cleanName;
}

export function buildStoragePath(bucketName: string, folderPath: string, fileName: string): string {
  const cleanBucket = bucketName.replace(/^\/+|\/+$/g, '');
  const cleanFolder = folderPath.replace(/^\/+|\/+$/g, '');
  const cleanFile = fileName.replace(/^\/+/, '');
  return cleanFolder
    ? `buckets/${cleanBucket}/${cleanFolder}/${cleanFile}`
    : `buckets/${cleanBucket}/${cleanFile}`;
}

export function isSubPathOrEqual(targetPath: string, prefixPath: string): boolean {
  if (!prefixPath) return false;
  return targetPath === prefixPath || targetPath.startsWith(`${prefixPath}/`);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 2)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(2)} MB`;
  const gb = mb / 1024;
  return `${gb.toFixed(2)} GB`;
}

export function formatDateShort(timestamp: number): string {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return '-';
  const date = new Date(timestamp);
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function getBucketFileCountMap(
  buckets: BucketDoc[],
  files: FileDoc[]
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const bucket of buckets) {
    counts[bucket.id] = 0;
  }
  for (const file of files) {
    counts[file.bucketId] = (counts[file.bucketId] || 0) + 1;
  }
  return counts;
}

export function getTotalStorageBytes(files: FileDoc[]): number {
  return files.reduce((sum, file) => sum + (Number.isFinite(file.size) ? file.size : 0), 0);
}

export function filterFolderContents(
  folders: FolderDoc[],
  files: FileDoc[],
  bucketId: string | null,
  currentPath: string
): { folders: FolderDoc[]; files: FileDoc[] } {
  if (!bucketId) {
    return { folders: [], files: [] };
  }

  const matchingFolders = folders
    .filter((f) => f.bucketId === bucketId && f.parentPath === currentPath)
    .sort((a, b) => a.name.localeCompare(b.name, 'id'));

  const matchingFiles = files
    .filter((f) => f.bucketId === bucketId && f.folderPath === currentPath)
    .sort((a, b) => b.uploadedAt - a.uploadedAt);

  return { folders: matchingFolders, files: matchingFiles };
}

export function searchFiles(
  files: FileDoc[],
  query: string,
  activeBucketId: string | null,
  scope: SearchScope = 'active'
): FileDoc[] {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return [];

  return files
    .filter((file) => {
      if (scope === 'active' && activeBucketId && file.bucketId !== activeBucketId) {
        return false;
      }
      return (
        file.name.toLowerCase().includes(normalizedQuery) ||
        file.folderPath.toLowerCase().includes(normalizedQuery) ||
        file.bucketName.toLowerCase().includes(normalizedQuery)
      );
    })
    .sort((a, b) => b.uploadedAt - a.uploadedAt);
}
