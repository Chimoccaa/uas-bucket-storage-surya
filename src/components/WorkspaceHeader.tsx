import { FolderPlus, Menu, Search, Trash2, Upload, X } from 'lucide-react';
import type { BucketDoc } from '../types/storage';

interface WorkspaceHeaderProps {
  activeBucket: BucketDoc | null;
  currentPath: string;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onNavigatePath: (path: string) => void;
  onOpenNewFolder: () => void;
  onTriggerUpload: () => void;
  onOpenDeleteBucket: () => void;
  onOpenMobileSidebar: () => void;
}

export function WorkspaceHeader({
  activeBucket,
  currentPath,
  searchQuery,
  onSearchChange,
  onNavigatePath,
  onOpenNewFolder,
  onTriggerUpload,
  onOpenDeleteBucket,
  onOpenMobileSidebar,
}: WorkspaceHeaderProps) {
  const pathSegments = currentPath ? currentPath.split('/').filter(Boolean) : [];

  return (
    <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-2.5 sm:py-3.5">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 sm:gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Buka daftar bucket"
            className="md:hidden inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>

          <nav aria-label="Navigasi path folder" className="flex items-center flex-wrap gap-1 text-sm min-w-0">
            {activeBucket ? (
              <>
                <button
                  type="button"
                  onClick={() => onNavigatePath('')}
                  className={`font-semibold rounded px-1.5 py-0.5 transition-colors whitespace-nowrap ${
                    pathSegments.length === 0
                      ? 'text-teal-800 bg-teal-50/70'
                      : 'text-slate-700 hover:text-teal-800 hover:bg-slate-100'
                  }`}
                >
                  {activeBucket.name}
                </button>
                {pathSegments.map((segment, index) => {
                  const targetPath = pathSegments.slice(0, index + 1).join('/');
                  const isLast = index === pathSegments.length - 1;
                  return (
                    <span key={targetPath} className="inline-flex items-center gap-1 min-w-0">
                      <span className="text-slate-400 select-none" aria-hidden="true">
                        /
                      </span>
                      <button
                        type="button"
                        onClick={() => onNavigatePath(targetPath)}
                        className={`rounded px-1.5 py-0.5 transition-colors truncate max-w-[180px] ${
                          isLast
                            ? 'font-semibold text-teal-800 bg-teal-50/70'
                            : 'font-medium text-slate-600 hover:text-teal-800 hover:bg-slate-100'
                        }`}
                      >
                        {segment}
                      </button>
                    </span>
                  );
                })}
                {pathSegments.length > 0 && (
                  <span className="text-slate-400 select-none" aria-hidden="true">
                    /
                  </span>
                )}
              </>
            ) : (
              <span className="font-semibold text-slate-500">Pilih atau buat bucket</span>
            )}
          </nav>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 shrink-0">
          <div className="relative flex-1 sm:flex-initial min-w-[160px] sm:w-52">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari nama..."
              aria-label="Cari nama dokumen"
              className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-8 py-1.5 sm:py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Bersihkan pencarian"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={!activeBucket}
            onClick={onOpenNewFolder}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap shrink-0"
          >
            <FolderPlus className="h-4 w-4 text-slate-500" aria-hidden="true" />
            <span>Folder baru</span>
          </button>

          <button
            type="button"
            disabled={!activeBucket}
            onClick={onTriggerUpload}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap shrink-0"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Unggah file</span>
          </button>

          <button
            type="button"
            disabled={!activeBucket}
            onClick={onOpenDeleteBucket}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-medium text-red-700 transition-colors hover:bg-red-50 disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap shrink-0"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>Hapus bucket</span>
          </button>
        </div>
      </div>
    </header>
  );
}
