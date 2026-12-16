import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../firebase.js';
import type { AllowedExtension, BucketDoc, FileDoc, FolderDoc } from '../types/storage';
import {
  base64DataUrlToBlob,
  buildFolderFullPath,
  DEFAULT_SEED_BUCKETS,
  isSubPathOrEqual,
  resolveMimeType,
} from '../utils/storageHelpers';

const LS_BUCKETS_KEY = 'cbs_v1_buckets';
const LS_FOLDERS_KEY = 'cbs_v1_folders';
const LS_FILES_KEY = 'cbs_v1_files';
const LS_SEEDED_KEY = 'cbs_v1_seeded';

type Listener<T> = (items: T[]) => void;

const localBucketListeners = new Set<Listener<BucketDoc>>();
const localFolderListeners = new Set<Listener<FolderDoc>>();
const localFileListeners = new Set<Listener<FileDoc>>();

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function readLocalArray<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalArray<T>(key: string, data: T[]): void {
  localStorage.setItem(key, JSON.stringify(data));
}

function notifyLocalBuckets(): void {
  const items = readLocalArray<BucketDoc>(LS_BUCKETS_KEY).sort((a, b) => a.createdAt - b.createdAt);
  localBucketListeners.forEach((cb) => cb(items));
}

function notifyLocalFolders(): void {
  const items = readLocalArray<FolderDoc>(LS_FOLDERS_KEY).sort((a, b) => a.createdAt - b.createdAt);
  localFolderListeners.forEach((cb) => cb(items));
}

function notifyLocalFiles(): void {
  const items = readLocalArray<FileDoc>(LS_FILES_KEY).sort((a, b) => b.uploadedAt - a.uploadedAt);
  localFileListeners.forEach((cb) => cb(items));
}

function normalizeTimestamp(value: unknown): number {
  if (typeof value === 'number') return value;
  if (
    value &&
    typeof value === 'object' &&
    'toMillis' in value &&
    typeof (value as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

function readFileAsDataUrl(file: File, onProgress: (percent: number) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(80, Math.round((event.loaded / event.total) * 80));
        onProgress(pct);
      }
    };

    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onProgress(85);
        resolve(reader.result);
      } else {
        reject(new Error('Gagal membaca isi file sebagai Base64.'));
      }
    };

    reader.onerror = () => {
      reject(reader.error || new Error('Gagal membaca file dari perangkat.'));
    };

    reader.readAsDataURL(file);
  });
}

export function subscribeBuckets(
  onData: Listener<BucketDoc>,
  onError: (err: Error) => void
): Unsubscribe {
  if (isFirebaseConfigured && db) {
    const q = query(collection(db, 'buckets'), orderBy('createdAt', 'asc'));
    return onSnapshot(
      q,
      (snapshot) => {
        const items: BucketDoc[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            name: String(data.name || ''),
            createdAt: normalizeTimestamp(data.createdAt),
          };
        });
        onData(items);
      },
      (err) => onError(err)
    );
  }

  localBucketListeners.add(onData);
  onData(readLocalArray<BucketDoc>(LS_BUCKETS_KEY).sort((a, b) => a.createdAt - b.createdAt));
  return () => {
    localBucketListeners.delete(onData);
  };
}

export function subscribeFolders(
  onData: Listener<FolderDoc>,
  onError: (err: Error) => void
): Unsubscribe {
  if (isFirebaseConfigured && db) {
    const q = query(collection(db, 'folders'), orderBy('createdAt', 'asc'));
    return onSnapshot(
      q,
      (snapshot) => {
        const items: FolderDoc[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            bucketId: String(data.bucketId || ''),
            name: String(data.name || ''),
            parentPath: String(data.parentPath || ''),
            fullPath: String(data.fullPath || ''),
            createdAt: normalizeTimestamp(data.createdAt),
          };
        });
        onData(items);
      },
      (err) => onError(err)
    );
  }

  localFolderListeners.add(onData);
  onData(readLocalArray<FolderDoc>(LS_FOLDERS_KEY).sort((a, b) => a.createdAt - b.createdAt));
  return () => {
    localFolderListeners.delete(onData);
  };
}

export function subscribeFiles(
  onData: Listener<FileDoc>,
  onError: (err: Error) => void
): Unsubscribe {
  if (isFirebaseConfigured && db) {
    const q = query(collection(db, 'files'), orderBy('uploadedAt', 'desc'));
    return onSnapshot(
      q,
      (snapshot) => {
        const items: FileDoc[] = snapshot.docs.map((d) => {
          const data = d.data();
          const extension = (data.extension as AllowedExtension) || 'pdf';
          return {
            id: String(data.id || d.id),
            bucketId: String(data.bucketId || ''),
            bucketName: String(data.bucketName || ''),
            folderPath: String(data.folderPath || ''),
            name: String(data.name || ''),
            size: Number(data.size || 0),
            extension,
            mimeType: resolveMimeType(extension, String(data.mimeType || '')),
            base64Data: String(data.base64Data || ''),
            uploadedAt: normalizeTimestamp(data.uploadedAt),
          };
        });
        onData(items);
      },
      (err) => onError(err)
    );
  }

  localFileListeners.add(onData);
  onData(readLocalArray<FileDoc>(LS_FILES_KEY).sort((a, b) => b.uploadedAt - a.uploadedAt));
  return () => {
    localFileListeners.delete(onData);
  };
}

export async function ensureInitialSeed(force = false): Promise<boolean> {
  if (isFirebaseConfigured && db) {
    const existing = await getDocs(collection(db, 'buckets'));
    if (!existing.empty && !force) {
      return false;
    }

    const existingNames = new Set(existing.docs.map((d) => String(d.data().name || '')));
    const batch = writeBatch(db);
    const baseTime = Date.now();
    let createdCount = 0;

    DEFAULT_SEED_BUCKETS.forEach((seed, bucketIdx) => {
      if (existingNames.has(seed.name)) return;
      createdCount += 1;
      const bucketRef = doc(collection(db!, 'buckets'));
      const bucketId = bucketRef.id;
      batch.set(bucketRef, {
        id: bucketId,
        name: seed.name,
        createdAt: baseTime + bucketIdx * 10,
      });

      seed.folders.forEach((folderName, folderIdx) => {
        const folderRef = doc(collection(db!, 'folders'));
        batch.set(folderRef, {
          id: folderRef.id,
          bucketId,
          name: folderName,
          parentPath: '',
          fullPath: folderName,
          createdAt: baseTime + bucketIdx * 10 + folderIdx + 1,
        });
      });
    });

    if (createdCount > 0) {
      await batch.commit();
      return true;
    }
    return false;
  }

  const alreadySeeded = localStorage.getItem(LS_SEEDED_KEY) === 'true';
  const currentBuckets = readLocalArray<BucketDoc>(LS_BUCKETS_KEY);
  if ((alreadySeeded && !force) || (currentBuckets.length > 0 && !force)) {
    return false;
  }

  const existingNames = new Set(currentBuckets.map((b) => b.name));
  const currentFolders = readLocalArray<FolderDoc>(LS_FOLDERS_KEY);
  const baseTime = Date.now();
  let added = false;

  DEFAULT_SEED_BUCKETS.forEach((seed, bucketIdx) => {
    if (existingNames.has(seed.name)) return;
    added = true;
    const bucketId = generateId('bkt');
    currentBuckets.push({
      id: bucketId,
      name: seed.name,
      createdAt: baseTime + bucketIdx * 10,
    });

    seed.folders.forEach((folderName, folderIdx) => {
      currentFolders.push({
        id: generateId('fld'),
        bucketId,
        name: folderName,
        parentPath: '',
        fullPath: folderName,
        createdAt: baseTime + bucketIdx * 10 + folderIdx + 1,
      });
    });
  });

  localStorage.setItem(LS_SEEDED_KEY, 'true');
  if (added) {
    writeLocalArray(LS_BUCKETS_KEY, currentBuckets);
    writeLocalArray(LS_FOLDERS_KEY, currentFolders);
    notifyLocalBuckets();
    notifyLocalFolders();
  }
  return added;
}

export async function createBucket(name: string): Promise<BucketDoc> {
  const createdAt = Date.now();

  if (isFirebaseConfigured && db) {
    const bucketRef = doc(collection(db, 'buckets'));
    const newBucket: BucketDoc = {
      id: bucketRef.id,
      name,
      createdAt,
    };
    await setDoc(bucketRef, newBucket);
    return newBucket;
  }

  const buckets = readLocalArray<BucketDoc>(LS_BUCKETS_KEY);
  const newBucket: BucketDoc = {
    id: generateId('bkt'),
    name,
    createdAt,
  };
  buckets.push(newBucket);
  writeLocalArray(LS_BUCKETS_KEY, buckets);
  localStorage.setItem(LS_SEEDED_KEY, 'true');
  notifyLocalBuckets();
  return newBucket;
}

export async function deleteBucket(bucketId: string): Promise<void> {
  if (isFirebaseConfigured && db) {
    const foldersSnap = await getDocs(
      query(collection(db, 'folders'), where('bucketId', '==', bucketId))
    );
    const filesSnap = await getDocs(
      query(collection(db, 'files'), where('bucketId', '==', bucketId))
    );

    const batch = writeBatch(db);
    filesSnap.docs.forEach((d) => batch.delete(d.ref));
    foldersSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'buckets', bucketId));
    await batch.commit();
    return;
  }

  const buckets = readLocalArray<BucketDoc>(LS_BUCKETS_KEY).filter((b) => b.id !== bucketId);
  const folders = readLocalArray<FolderDoc>(LS_FOLDERS_KEY).filter((f) => f.bucketId !== bucketId);
  const remainingFiles = readLocalArray<FileDoc>(LS_FILES_KEY).filter(
    (f) => f.bucketId !== bucketId
  );

  writeLocalArray(LS_BUCKETS_KEY, buckets);
  writeLocalArray(LS_FOLDERS_KEY, folders);
  writeLocalArray(LS_FILES_KEY, remainingFiles);
  notifyLocalBuckets();
  notifyLocalFolders();
  notifyLocalFiles();
}

export async function createFolder(
  bucketId: string,
  name: string,
  parentPath: string
): Promise<FolderDoc> {
  const fullPath = buildFolderFullPath(parentPath, name);
  const createdAt = Date.now();

  if (isFirebaseConfigured && db) {
    const folderRef = doc(collection(db, 'folders'));
    const newFolder: FolderDoc = {
      id: folderRef.id,
      bucketId,
      name,
      parentPath,
      fullPath,
      createdAt,
    };
    await setDoc(folderRef, newFolder);
    return newFolder;
  }

  const folders = readLocalArray<FolderDoc>(LS_FOLDERS_KEY);
  const newFolder: FolderDoc = {
    id: generateId('fld'),
    bucketId,
    name,
    parentPath,
    fullPath,
    createdAt,
  };
  folders.push(newFolder);
  writeLocalArray(LS_FOLDERS_KEY, folders);
  notifyLocalFolders();
  return newFolder;
}

export async function deleteFolder(bucketId: string, fullPath: string): Promise<void> {
  if (isFirebaseConfigured && db) {
    const foldersSnap = await getDocs(
      query(collection(db, 'folders'), where('bucketId', '==', bucketId))
    );
    const filesSnap = await getDocs(
      query(collection(db, 'files'), where('bucketId', '==', bucketId))
    );

    const matchingFolders = foldersSnap.docs.filter((d) =>
      isSubPathOrEqual(String(d.data().fullPath || ''), fullPath)
    );
    const matchingFiles = filesSnap.docs.filter((d) =>
      isSubPathOrEqual(String(d.data().folderPath || ''), fullPath)
    );

    const batch = writeBatch(db);
    matchingFiles.forEach((d) => batch.delete(d.ref));
    matchingFolders.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    return;
  }

  const folders = readLocalArray<FolderDoc>(LS_FOLDERS_KEY).filter(
    (f) => !(f.bucketId === bucketId && isSubPathOrEqual(f.fullPath, fullPath))
  );
  const remainingFiles = readLocalArray<FileDoc>(LS_FILES_KEY).filter(
    (f) => !(f.bucketId === bucketId && isSubPathOrEqual(f.folderPath, fullPath))
  );

  writeLocalArray(LS_FOLDERS_KEY, folders);
  writeLocalArray(LS_FILES_KEY, remainingFiles);
  notifyLocalFolders();
  notifyLocalFiles();
}

export async function uploadFile(params: {
  bucket: BucketDoc;
  folderPath: string;
  file: File;
  extension: AllowedExtension;
  onProgress: (percent: number) => void;
}): Promise<FileDoc> {
  const { bucket, folderPath, file, extension, onProgress } = params;
  const uploadedAt = Date.now();
  const mimeType = resolveMimeType(extension, file.type);

  onProgress(10);
  const base64Data = await readFileAsDataUrl(file, onProgress);

  if (isFirebaseConfigured && db) {
    onProgress(92);
    const fileRef = doc(collection(db, 'files'));
    const fileRecord: FileDoc = {
      id: fileRef.id,
      bucketId: bucket.id,
      bucketName: bucket.name,
      folderPath,
      name: file.name,
      size: file.size,
      extension,
      mimeType,
      base64Data,
      uploadedAt,
    };
    await setDoc(fileRef, fileRecord);
    onProgress(100);
    return fileRecord;
  }

  const fileRecord: FileDoc = {
    id: generateId('fil'),
    bucketId: bucket.id,
    bucketName: bucket.name,
    folderPath,
    name: file.name,
    size: file.size,
    extension,
    mimeType,
    base64Data,
    uploadedAt,
  };

  const files = readLocalArray<FileDoc>(LS_FILES_KEY);
  files.unshift(fileRecord);
  writeLocalArray(LS_FILES_KEY, files);
  onProgress(100);
  notifyLocalFiles();
  return fileRecord;
}

export async function deleteFile(fileDoc: FileDoc): Promise<void> {
  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, 'files', fileDoc.id));
    return;
  }

  const remaining = readLocalArray<FileDoc>(LS_FILES_KEY).filter((f) => f.id !== fileDoc.id);
  writeLocalArray(LS_FILES_KEY, remaining);
  notifyLocalFiles();
}

export async function downloadFileItem(fileDoc: FileDoc): Promise<void> {
  if (!fileDoc.base64Data) {
    throw new Error(`Konten file "${fileDoc.name}" tidak tersedia di Firestore.`);
  }

  const blob = base64DataUrlToBlob(
    fileDoc.base64Data,
    resolveMimeType(fileDoc.extension, fileDoc.mimeType)
  );
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = fileDoc.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
}
