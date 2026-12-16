import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ContentTable } from './components/ContentTable';
import { DropZone } from './components/DropZone';
import { ConfirmDeleteModal, CreateBucketModal, CreateFolderModal } from './components/Modals';
import { Sidebar } from './components/Sidebar';
import { ToastContainer } from './components/ToastContainer';
import { WorkspaceHeader } from './components/WorkspaceHeader';
import {
  createBucket,
  createFolder,
  deleteBucket,
  deleteFile,
  deleteFolder,
  downloadFileItem,
  ensureInitialSeed,
  subscribeBuckets,
  subscribeFiles,
  subscribeFolders,
  uploadFile,
} from './services/storageService';
import type {
  BucketDoc,
  FileDoc,
  FolderDoc,
  SearchScope,
  ToastMessage,
  UploadTaskItem,
} from './types/storage';
import {
  filterFolderContents,
  getBucketFileCountMap,
  getTotalStorageBytes,
  searchFiles,
  validateUploadFile,
} from './utils/storageHelpers';

type DeleteTarget =
  | { kind: 'bucket'; bucket: BucketDoc }
  | { kind: 'folder'; folder: FolderDoc }
  | { kind: 'file'; file: FileDoc }
  | null;

const ACTIVE_BUCKET_LS_KEY = 'cbs_v1_active_bucket_id';

export default function App() {
  const [buckets, setBuckets] = useState<BucketDoc[]>([]);
  const [folders, setFolders] = useState<FolderDoc[]>([]);
  const [files, setFiles] = useState<FileDoc[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeBucketId, setActiveBucketId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(ACTIVE_BUCKET_LS_KEY);
    } catch {
      return null;
    }
  });
  const [currentPath, setCurrentPath] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchScope, setSearchScope] = useState<SearchScope>('active');

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [createBucketOpen, setCreateBucketOpen] = useState(false);
  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget>(null);

  const [uploadTasks, setUploadTasks] = useState<UploadTaskItem[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const addToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { ...toast, id }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4500);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    let active = true;

    ensureInitialSeed(false).catch((err) => {
      if (!active) return;
      addToast({
        type: 'error',
        title: 'Gagal memuat bucket awal',
        description: err instanceof Error ? err.message : 'Terjadi kesalahan koneksi.',
      });
    });

    const handleSyncError = (err: Error) => {
      if (!active) return;
      addToast({
        type: 'error',
        title: 'Sinkronisasi data terganggu',
        description: err.message,
      });
      setLoading(false);
    };

    const unsubBuckets = subscribeBuckets((nextBuckets) => {
      if (!active) return;
      setBuckets(nextBuckets);
      setLoading(false);
    }, handleSyncError);

    const unsubFolders = subscribeFolders((nextFolders) => {
      if (!active) return;
      setFolders(nextFolders);
    }, handleSyncError);

    const unsubFiles = subscribeFiles((nextFiles) => {
      if (!active) return;
      setFiles(nextFiles);
    }, handleSyncError);

    return () => {
      active = false;
      unsubBuckets();
      unsubFolders();
      unsubFiles();
    };
  }, [addToast]);

  useEffect(() => {
    if (loading) return;

    if (buckets.length === 0) {
      setActiveBucketId(null);
      setCurrentPath('');
      return;
    }

    const exists = activeBucketId && buckets.some((b) => b.id === activeBucketId);
    if (!exists) {
      const fallbackId = buckets[0].id;
      setActiveBucketId(fallbackId);
      setCurrentPath('');
      try {
        localStorage.setItem(ACTIVE_BUCKET_LS_KEY, fallbackId);
      } catch {
        // Ignore storage restriction
      }
    }
  }, [buckets, activeBucketId, loading]);

  const activeBucket = useMemo(
    () => buckets.find((b) => b.id === activeBucketId) || null,
    [buckets, activeBucketId]
  );

  const fileCountByBucket = useMemo(
    () => getBucketFileCountMap(buckets, files),
    [buckets, files]
  );

  const totalBytes = useMemo(() => getTotalStorageBytes(files), [files]);

  const currentFolderContents = useMemo(
    () => filterFolderContents(folders, files, activeBucket?.id || null, currentPath),
    [folders, files, activeBucket, currentPath]
  );

  const currentSiblingFolderNames = useMemo(
    () => currentFolderContents.folders.map((f) => f.name),
    [currentFolderContents.folders]
  );

  const searchResults = useMemo(
    () => searchFiles(files, searchQuery, activeBucket?.id || null, searchScope),
    [files, searchQuery, activeBucket, searchScope]
  );

  const targetLocationLabel = activeBucket
    ? currentPath
      ? `${activeBucket.name}/${currentPath}`
      : activeBucket.name
    : 'bucket';

  const handleSelectBucket = (bucketId: string) => {
    setActiveBucketId(bucketId);
    setCurrentPath('');
    setSearchQuery('');
    try {
      localStorage.setItem(ACTIVE_BUCKET_LS_KEY, bucketId);
    } catch {
      // Ignore storage restriction
    }
  };

  const handleCreateBucket = async (name: string) => {
    const created = await createBucket(name);
    setActiveBucketId(created.id);
    setCurrentPath('');
    setSearchQuery('');
    try {
      localStorage.setItem(ACTIVE_BUCKET_LS_KEY, created.id);
    } catch {
      // Ignore storage restriction
    }
    addToast({
      type: 'success',
      title: 'Bucket dibuat',
      description: `Bucket "${created.name}" siap digunakan.`,
    });
  };

  const handleCreateFolder = async (name: string) => {
    if (!activeBucket) return;
    await createFolder(activeBucket.id, name, currentPath);
    addToast({
      type: 'success',
      title: 'Folder dibuat',
      description: `Folder "${name}" ditambahkan ke ${targetLocationLabel}/.`,
    });
  };

  const handleFilesSelected = async (incomingFiles: FileList | File[]) => {
    if (!activeBucket) {
      addToast({
        type: 'error',
        title: 'Tidak ada bucket aktif',
        description: 'Pilih atau buat bucket terlebih dahulu sebelum mengunggah file.',
      });
      return;
    }

    const fileList = Array.from(incomingFiles);
    for (const file of fileList) {
      const validation = validateUploadFile(file.name, file.size);
      if (!validation.valid || !validation.extension) {
        addToast({
          type: 'error',
          title:
            validation.reason === 'size'
              ? 'Ukuran file melebihi batas'
              : 'Format file tidak didukung',
          description:
            validation.error ||
            'Hanya menerima format .pdf, .docx, .xlsx, dan .jpg (maks. 700 KB).',
        });
        continue;
      }

      const taskId = `up_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setUploadTasks((prev) => [
        ...prev,
        { id: taskId, fileName: file.name, progress: 0, status: 'uploading' },
      ]);

      try {
        await uploadFile({
          bucket: activeBucket,
          folderPath: currentPath,
          file,
          extension: validation.extension,
          onProgress: (percent) => {
            setUploadTasks((prev) =>
              prev.map((task) =>
                task.id === taskId ? { ...task, progress: percent } : task
              )
            );
          },
        });

        setUploadTasks((prev) =>
          prev.map((task) =>
            task.id === taskId ? { ...task, progress: 100, status: 'completed' } : task
          )
        );
        addToast({
          type: 'success',
          title: 'File berhasil diunggah',
          description: `"${file.name}" tersimpan di ${targetLocationLabel}/.`,
        });

        setTimeout(() => {
          setUploadTasks((prev) => prev.filter((task) => task.id !== taskId));
        }, 1600);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Gagal mengunggah file.';
        setUploadTasks((prev) =>
          prev.map((task) =>
            task.id === taskId ? { ...task, status: 'error', error: message } : task
          )
        );
        addToast({
          type: 'error',
          title: `Gagal mengunggah ${file.name}`,
          description: message,
        });
      }
    }
  };

  const handleDownload = async (file: FileDoc) => {
    try {
      await downloadFileItem(file);
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Gagal mengunduh file',
        description: err instanceof Error ? err.message : 'URL file tidak tersedia.',
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;

    if (deleteTarget.kind === 'bucket') {
      const targetName = deleteTarget.bucket.name;
      await deleteBucket(deleteTarget.bucket.id);
      addToast({
        type: 'success',
        title: 'Bucket dihapus',
        description: `Bucket "${targetName}" beserta seluruh isinya telah dihapus.`,
      });
    } else if (deleteTarget.kind === 'folder') {
      const targetName = deleteTarget.folder.name;
      await deleteFolder(deleteTarget.folder.bucketId, deleteTarget.folder.fullPath);
      addToast({
        type: 'success',
        title: 'Folder dihapus',
        description: `Folder "${targetName}" beserta seluruh isinya telah dihapus.`,
      });
    } else if (deleteTarget.kind === 'file') {
      const targetName = deleteTarget.file.name;
      await deleteFile(deleteTarget.file);
      addToast({
        type: 'success',
        title: 'File dihapus',
        description: `File "${targetName}" telah dihapus dari penyimpanan.`,
      });
    }
  };

  const handleSeedDefaultBuckets = async () => {
    try {
      await ensureInitialSeed(true);
      addToast({
        type: 'success',
        title: 'Bucket default dimuat',
        description: '5 bucket akademik dan folder bawaan berhasil dibuat.',
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Gagal memuat bucket default',
        description: err instanceof Error ? err.message : 'Terjadi kesalahan.',
      });
    }
  };

  const deleteModalCopy = useMemo(() => {
    if (!deleteTarget) {
      return { title: '', description: '', confirmLabel: 'Hapus' };
    }
    if (deleteTarget.kind === 'bucket') {
      return {
        title: `Hapus bucket "${deleteTarget.bucket.name}"?`,
        description:
          'Seluruh folder dan file di dalam bucket ini akan dihapus secara permanen dan tidak dapat dikembalikan.',
        confirmLabel: 'Hapus bucket',
      };
    }
    if (deleteTarget.kind === 'folder') {
      return {
        title: `Hapus folder "${deleteTarget.folder.name}"?`,
        description:
          'Sub-folder dan semua file di dalam folder ini akan ikut terhapus secara permanen.',
        confirmLabel: 'Hapus folder',
      };
    }
    return {
      title: `Hapus file "${deleteTarget.file.name}"?`,
      description: 'Dokumen ini akan dihapus permanen dari storage dan indeks metadata.',
      confirmLabel: 'Hapus file',
    };
  }, [deleteTarget]);

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F8FAFC] text-slate-900">
      <Sidebar
        buckets={buckets}
        activeBucketId={activeBucket?.id || null}
        fileCountByBucket={fileCountByBucket}
        totalBytes={totalBytes}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onSelectBucket={handleSelectBucket}
        onOpenCreateBucket={() => setCreateBucketOpen(true)}
      />

      <div className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
        <WorkspaceHeader
          activeBucket={activeBucket}
          currentPath={currentPath}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onNavigatePath={setCurrentPath}
          onOpenNewFolder={() => setCreateFolderOpen(true)}
          onTriggerUpload={() => fileInputRef.current?.click()}
          onOpenDeleteBucket={() => {
            if (activeBucket) setDeleteTarget({ kind: 'bucket', bucket: activeBucket });
          }}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
        />

        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              handleFilesSelected(e.target.files);
              e.target.value = '';
            }
          }}
        />

        <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5">
          <DropZone
            targetLabel={targetLocationLabel}
            disabled={!activeBucket}
            uploadTasks={uploadTasks}
            onFilesSelected={handleFilesSelected}
            onTriggerPicker={() => fileInputRef.current?.click()}
          />

          <ContentTable
            loading={loading}
            hasBuckets={buckets.length > 0}
            activeBucket={activeBucket}
            folders={currentFolderContents.folders}
            files={currentFolderContents.files}
            searchQuery={searchQuery}
            searchScope={searchScope}
            searchResults={searchResults}
            onChangeSearchScope={setSearchScope}
            onClearSearch={() => setSearchQuery('')}
            onOpenFolder={(fullPath) => setCurrentPath(fullPath)}
            onJumpToFileLocation={(bucketId, folderPath) => {
              setActiveBucketId(bucketId);
              setCurrentPath(folderPath);
              setSearchQuery('');
            }}
            onDeleteFolder={(folder) => setDeleteTarget({ kind: 'folder', folder })}
            onDownloadFile={handleDownload}
            onDeleteFile={(file) => setDeleteTarget({ kind: 'file', file })}
            onSeedDefaultBuckets={handleSeedDefaultBuckets}
          />
        </main>
      </div>

      <CreateBucketModal
        open={createBucketOpen}
        existingNames={buckets.map((b) => b.name)}
        onClose={() => setCreateBucketOpen(false)}
        onCreate={handleCreateBucket}
      />

      <CreateFolderModal
        open={createFolderOpen}
        targetPathLabel={targetLocationLabel}
        existingSiblingNames={currentSiblingFolderNames}
        onClose={() => setCreateFolderOpen(false)}
        onCreate={handleCreateFolder}
      />

      <ConfirmDeleteModal
        open={deleteTarget !== null}
        title={deleteModalCopy.title}
        description={deleteModalCopy.description}
        confirmLabel={deleteModalCopy.confirmLabel}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
