import { Download, FolderOpen, Search, Trash2 } from 'lucide-react';
import type { BucketDoc, FileDoc, FolderDoc, SearchScope } from '../types/storage';
import { formatBytes, formatDateShort } from '../utils/storageHelpers';
import { FileExtensionIcon, FolderRowIcon } from './FileTypeIcon';

interface ContentTableProps {
  loading: boolean;
  hasBuckets: boolean;
  activeBucket: BucketDoc | null;
  folders: FolderDoc[];
  files: FileDoc[];
  searchQuery: string;
  searchScope: SearchScope;
  searchResults: FileDoc[];
  onChangeSearchScope: (scope: SearchScope) => void;
  onClearSearch: () => void;
  onOpenFolder: (fullPath: string) => void;
  onJumpToFileLocation: (bucketId: string, folderPath: string) => void;
  onDeleteFolder: (folder: FolderDoc) => void;
  onDownloadFile: (file: FileDoc) => void;
  onDeleteFile: (file: FileDoc) => void;
  onSeedDefaultBuckets: () => void;
}

export function ContentTable({
  loading,
  hasBuckets,
  activeBucket,
  folders,
  files,
  searchQuery,
  searchScope,
  searchResults,
  onChangeSearchScope,
  onClearSearch,
  onOpenFolder,
  onJumpToFileLocation,
  onDeleteFolder,
  onDownloadFile,
  onDeleteFile,
  onSeedDefaultBuckets,
}: ContentTableProps) {
  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="divide-y divide-slate-100">
          {[1, 2, 3, 4].map((row) => (
            <div key={row} className="flex items-center justify-between px-5 py-3.5 animate-pulse">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-md bg-slate-100" />
                <div className="h-4 w-48 rounded bg-slate-100" />
              </div>
              <div className="h-4 w-24 rounded bg-slate-100" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!hasBuckets) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
        <p className="text-sm font-medium text-slate-700">
          Belum ada bucket di Cloud Bucket Storage.
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Buat bucket baru secara manual atau muat 5 bucket akademik default.
        </p>
        <div className="mt-5 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={onSeedDefaultBuckets}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 transition-colors"
          >
            Muat 5 Bucket Default
          </button>
        </div>
      </div>
    );
  }

  if (searchQuery.trim() !== '') {
    return (
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-3">
          <div className="flex items-center gap-2 text-sm text-slate-700">
            <Search className="h-4 w-4 text-teal-700 shrink-0" aria-hidden="true" />
            <span>
              Hasil pencarian <strong className="font-semibold text-slate-900">"{searchQuery.trim()}"</strong>
            </span>
            <span className="text-slate-400" aria-hidden="true">·</span>
            <span className="font-mono text-xs tabular-nums text-slate-600">
              {searchResults.length} dokumen
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 p-0.5">
              <button
                type="button"
                onClick={() => onChangeSearchScope('active')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  searchScope === 'active'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {activeBucket ? activeBucket.name : 'Bucket aktif'}
              </button>
              <button
                type="button"
                onClick={() => onChangeSearchScope('all')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  searchScope === 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Semua bucket
              </button>
            </div>
            <button
              type="button"
              onClick={onClearSearch}
              className="rounded-md px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 whitespace-nowrap"
            >
              Tutup
            </button>
          </div>
        </div>

        {searchResults.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm text-slate-600">
              Tidak ditemukan dokumen yang cocok dengan kata kunci{' '}
              <span className="font-semibold text-slate-900">"{searchQuery.trim()}"</span>.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 bg-slate-50/40">
                  <th className="py-2.5 pl-4 sm:pl-5 pr-2 sm:pr-3">Nama Dokumen</th>
                  <th className="hidden md:table-cell py-2.5 px-3">Lokasi Path</th>
                  <th className="hidden sm:table-cell py-2.5 px-3 text-right">Ukuran</th>
                  <th className="hidden lg:table-cell py-2.5 px-3">Diunggah</th>
                  <th className="py-2.5 pl-2 sm:pl-3 pr-4 sm:pr-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {searchResults.map((file) => {
                  const displayPath = file.folderPath
                    ? `${file.bucketName}/${file.folderPath}/`
                    : `${file.bucketName}/`;
                  return (
                    <tr key={file.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 pl-4 sm:pl-5 pr-2 sm:pr-3">
                        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                          <FileExtensionIcon extension={file.extension} />
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 truncate max-w-[160px] sm:max-w-[280px]">
                              {file.name}
                            </p>
                            <p className="text-xs font-mono text-slate-500">
                              {file.extension.toUpperCase()}
                              <span className="md:hidden"> · {displayPath}</span>
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="hidden md:table-cell py-3 px-3">
                        <button
                          type="button"
                          onClick={() => onJumpToFileLocation(file.bucketId, file.folderPath)}
                          className="font-mono text-xs text-teal-800 hover:underline text-left"
                        >
                          {displayPath}
                        </button>
                      </td>
                      <td className="hidden sm:table-cell py-3 px-3 text-right font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                        {formatBytes(file.size)}
                      </td>
                      <td className="hidden lg:table-cell py-3 px-3 text-xs tabular-nums text-slate-500 whitespace-nowrap">
                        {formatDateShort(file.uploadedAt)}
                      </td>
                      <td className="py-3 pl-2 sm:pl-3 pr-4 sm:pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onDownloadFile(file)}
                            aria-label={`Unduh ${file.name}`}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-teal-800"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            <span className="hidden sm:inline">Unduh</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteFile(file)}
                            aria-label={`Hapus file ${file.name}`}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span className="hidden sm:inline">Hapus</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  if (folders.length === 0 && files.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
        <div className="mx-auto mb-3 inline-flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400">
          <FolderOpen className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="text-sm font-medium text-slate-600">
          Folder ini kosong. Unggah file atau buat folder baru.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500">
              <th className="py-2.5 pl-4 sm:pl-5 pr-2 sm:pr-3">Nama</th>
              <th className="hidden sm:table-cell py-2.5 px-3">Format</th>
              <th className="hidden md:table-cell py-2.5 px-3 text-right">Ukuran</th>
              <th className="hidden lg:table-cell py-2.5 px-3">Tanggal</th>
              <th className="py-2.5 pl-2 sm:pl-3 pr-4 sm:pr-5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {folders.map((folder) => (
              <tr key={folder.id} className="hover:bg-slate-50/80 transition-colors">
                <td className="py-3 pl-4 sm:pl-5 pr-2 sm:pr-3">
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <FolderRowIcon />
                    <button
                      type="button"
                      onClick={() => onOpenFolder(folder.fullPath)}
                      className="font-semibold text-slate-800 hover:text-teal-800 hover:underline text-left truncate max-w-[180px] sm:max-w-[320px]"
                    >
                      {folder.name}
                    </button>
                  </div>
                </td>
                <td className="hidden sm:table-cell py-3 px-3 text-xs text-slate-500">Folder</td>
                <td className="hidden md:table-cell py-3 px-3 text-right font-mono text-xs tabular-nums text-slate-400">
                  —
                </td>
                <td className="hidden lg:table-cell py-3 px-3 text-xs tabular-nums text-slate-500 whitespace-nowrap">
                  {formatDateShort(folder.createdAt)}
                </td>
                <td className="py-3 pl-2 sm:pl-3 pr-4 sm:pr-5 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onDeleteFolder(folder)}
                    aria-label={`Hapus folder ${folder.name}`}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Hapus</span>
                  </button>
                </td>
              </tr>
            ))}

            {files.map((file) => (
              <tr key={file.id} className="hover:bg-slate-50/80 transition-colors">
                <td className="py-3 pl-4 sm:pl-5 pr-2 sm:pr-3">
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <FileExtensionIcon extension={file.extension} />
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 truncate max-w-[160px] sm:max-w-[320px]">
                        {file.name}
                      </p>
                      <p className="sm:hidden text-xs font-mono text-slate-500 tabular-nums">
                        {file.extension.toUpperCase()} · {formatBytes(file.size)}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="hidden sm:table-cell py-3 px-3 font-mono text-xs text-slate-500">
                  {file.extension.toUpperCase()}
                </td>
                <td className="hidden md:table-cell py-3 px-3 text-right font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                  {formatBytes(file.size)}
                </td>
                <td className="hidden lg:table-cell py-3 px-3 text-xs tabular-nums text-slate-500 whitespace-nowrap">
                  {formatDateShort(file.uploadedAt)}
                </td>
                <td className="py-3 pl-2 sm:pl-3 pr-4 sm:pr-5 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onDownloadFile(file)}
                      aria-label={`Unduh ${file.name}`}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-teal-800"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="hidden sm:inline">Unduh</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteFile(file)}
                      aria-label={`Hapus file ${file.name}`}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="hidden sm:inline">Hapus</span>
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
