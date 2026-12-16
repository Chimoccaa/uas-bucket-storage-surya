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
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytesResumable,
} from 'firebase/storage';
import { db, isFirebaseConfigured, storage } from '../firebase.js';
import type { AllowedExtension, BucketDoc, FileDoc, FolderDoc } from '../types/storage';
import {
  buildFolderFullPath,
  buildStoragePath,
  DEFAULT_SEED_BUCKETS,
  isSubPathOrEqual,
} from '../utils/storageHelpers';

const LS_BUCKETS_KEY = 'cbs_v1_buckets';
const LS_FOLDERS_KEY = 'cbs_v1_folders';
const LS_FILES_KEY = 'cbs_v1_files';
const LS_SEEDED_KEY = 'cbs_v1_seeded';
const IDB_NAME = 'cloud_bucket_storage_db';
const IDB_STORE = 'file_blobs';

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

function openBlobDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia di browser ini.'));
      return;
    }
    const request = indexedDB.open(IDB_NAME, 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(IDB_STORE)) {
        database.createObjectStore(IDB_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Gagal membuka IndexedDB.'));
  });
}

async function saveLocalBlob(id: string, file: Blob): Promise<void> {
  try {
    const database = await openBlobDb();
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(file, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Fallback gracefully if IndexedDB is blocked in restricted contexts
  }
}

async function getLocalBlob(id: string): Promise<Blob | null> {
  try {
    const database = await openBlobDb();
    return await new Promise<Blob | null>((resolve, reject) => {
      const tx = database.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(id);
      req.onsuccess = () => resolve((req.result as Blob) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function deleteLocalBlob(id: string): Promise<void> {
  try {
    const database = await openBlobDb();
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore cleanup error
  }
}

function normalizeTimestamp(value: unknown): number {
  if (typeof value === 'number') return value;
  if (value && typeof value === 'object' && 'toMillis' in value && typeof (value as { toMillis: () => number }).toMillis === 'function') {
    return (value as { toMillis: () => number }).toMillis();
  }
  return Date.now();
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
            id: data.id || d.id,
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
            id: data.id || d.id,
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
          return {
            id: data.id || d.id,
            bucketId: String(data.bucketId || ''),
            bucketName: String(data.bucketName || ''),
            folderPath: String(data.folderPath || ''),
            name: String(data.name || ''),
            size: Number(data.size || 0),
            extension: (data.extension as AllowedExtension) || 'pdf',
            storagePath: String(data.storagePath || ''),
            downloadUrl: String(data.downloadUrl || ''),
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
  if (isFirebaseConfigured && db && storage) {
    const foldersSnap = await getDocs(query(collection(db, 'folders'), where('bucketId', '==', bucketId)));
    const filesSnap = await getDocs(query(collection(db, 'files'), where('bucketId', '==', bucketId)));

    for (const fileDoc of filesSnap.docs) {
      const storagePath = String(fileDoc.data().storagePath || '');
      if (storagePath) {
        try {
          await deleteObject(ref(storage, storagePath));
        } catch {
          // Object may already be absent in Storage
        }
      }
    }

    const batch = writeBatch(db);
    filesSnap.docs.forEach((d) => batch.delete(d.ref));
    foldersSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'buckets', bucketId));
    await batch.commit();
    return;
  }

  const buckets = readLocalArray<BucketDoc>(LS_BUCKETS_KEY).filter((b) => b.id !== bucketId);
  const folders = readLocalArray<FolderDoc>(LS_FOLDERS_KEY).filter((f) => f.bucketId !== bucketId);
  const allFiles = readLocalArray<FileDoc>(LS_FILES_KEY);
  const removedFiles = allFiles.filter((f) => f.bucketId === bucketId);
  const remainingFiles = allFiles.filter((f) => f.bucketId !== bucketId);

  for (const file of removedFiles) {
    await deleteLocalBlob(file.id);
  }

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
  if (isFirebaseConfigured && db && storage) {
    const foldersSnap = await getDocs(query(collection(db, 'folders'), where('bucketId', '==', bucketId)));
    const filesSnap = await getDocs(query(collection(db, 'files'), where('bucketId', '==', bucketId)));

    const matchingFolders = foldersSnap.docs.filter((d) =>
      isSubPathOrEqual(String(d.data().fullPath || ''), fullPath)
    );
    const matchingFiles = filesSnap.docs.filter((d) =>
      isSubPathOrEqual(String(d.data().folderPath || ''), fullPath)
    );

    for (const fileDoc of matchingFiles) {
      const storagePath = String(fileDoc.data().storagePath || '');
      if (storagePath) {
        try {
          await deleteObject(ref(storage, storagePath));
        } catch {
          // Ignore missing storage object
        }
      }
    }

    const batch = writeBatch(db);
    matchingFiles.forEach((d) => batch.delete(d.ref));
    matchingFolders.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    return;
  }

  const folders = readLocalArray<FolderDoc>(LS_FOLDERS_KEY).filter(
    (f) => !(f.bucketId === bucketId && isSubPathOrEqual(f.fullPath, fullPath))
  );
  const allFiles = readLocalArray<FileDoc>(LS_FILES_KEY);
  const removedFiles = allFiles.filter(
    (f) => f.bucketId === bucketId && isSubPathOrEqual(f.folderPath, fullPath)
  );
  const remainingFiles = allFiles.filter(
    (f) => !(f.bucketId === bucketId && isSubPathOrEqual(f.folderPath, fullPath))
  );

  for (const file of removedFiles) {
    await deleteLocalBlob(file.id);
  }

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
  const storagePath = buildStoragePath(bucket.name, folderPath, file.name);
  const uploadedAt = Date.now();

  if (isFirebaseConfigured && db && storage) {
    const storageRef = ref(storage, storagePath);
    const uploadTask = uploadBytesResumable(storageRef, file);

    await new Promise<void>((resolve, reject) => {
      uploadTask.on(
        'state_changed',
        (snapshot) => {
          const percent =
            snapshot.totalBytes > 0
              ? Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)
              : 0;
          onProgress(percent);
        },
        (error) => reject(error),
        () => resolve()
      );
    });

    const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
    const fileRef = doc(collection(db, 'files'));
    const fileRecord: FileDoc = {
      id: fileRef.id,
      bucketId: bucket.id,
      bucketName: bucket.name,
      folderPath,
      name: file.name,
      size: file.size,
      extension,
      storagePath,
      downloadUrl,
      uploadedAt,
    };
    await setDoc(fileRef, fileRecord);
    onProgress(100);
    return fileRecord;
  }

  const fileId = generateId('fil');
  onProgress(20);
  await new Promise((r) => setTimeout(r, 80));
  onProgress(60);
  await saveLocalBlob(fileId, file);
  await new Promise((r) => setTimeout(r, 90));
  onProgress(100);

  const fileRecord: FileDoc = {
    id: fileId,
    bucketId: bucket.id,
    bucketName: bucket.name,
    folderPath,
    name: file.name,
    size: file.size,
    extension,
    storagePath,
    downloadUrl: `local-idb://${fileId}`,
    uploadedAt,
  };

  const files = readLocalArray<FileDoc>(LS_FILES_KEY);
  files.unshift(fileRecord);
  writeLocalArray(LS_FILES_KEY, files);
  notifyLocalFiles();
  return fileRecord;
}

export async function deleteFile(fileDoc: FileDoc): Promise<void> {
  if (isFirebaseConfigured && db && storage) {
    if (fileDoc.storagePath) {
      try {
        await deleteObject(ref(storage, fileDoc.storagePath));
      } catch {
        // Ignore if file already removed from Storage
      }
    }
    await deleteDoc(doc(db, 'files', fileDoc.id));
    return;
  }

  await deleteLocalBlob(fileDoc.id);
  const remaining = readLocalArray<FileDoc>(LS_FILES_KEY).filter((f) => f.id !== fileDoc.id);
  writeLocalArray(LS_FILES_KEY, remaining);
  notifyLocalFiles();
}

export async function downloadFileItem(fileDoc: FileDoc): Promise<void> {
  if (fileDoc.downloadUrl && !fileDoc.downloadUrl.startsWith('local-idb://')) {
    const link = document.createElement('a');
    link.href = fileDoc.downloadUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.download = fileDoc.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    return;
  }

  const blob = await getLocalBlob(fileDoc.id);
  if (!blob) {
    throw new Error(`Data file "${fileDoc.name}" tidak ditemukan di penyimpanan lokal.`);
  }
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = fileDoc.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
}
