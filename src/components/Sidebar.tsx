import { Database, Plus, X } from 'lucide-react';
import type { BucketDoc } from '../types/storage';
import { formatBytes } from '../utils/storageHelpers';

interface SidebarProps {
  buckets: BucketDoc[];
  activeBucketId: string | null;
  fileCountByBucket: Record<string, number>;
  totalBytes: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectBucket: (bucketId: string) => void;
  onOpenCreateBucket: () => void;
}

export function Sidebar({
  buckets,
  activeBucketId,
  fileCountByBucket,
  totalBytes,
  mobileOpen,
  onCloseMobile,
  onSelectBucket,
  onOpenCreateBucket,
}: SidebarProps) {
  const sidebarInner = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      <div className="flex items-center justify-between px-5 pt-5 pb-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-700 text-white">
            <Database className="h-4 w-4" aria-hidden="true" />
          </span>
          <h1 className="text-base font-bold tracking-tight text-slate-900 truncate">
            Bucket Storage
          </h1>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup menu bucket"
          className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="px-4 pb-4">
        <button
          type="button"
          onClick={() => {
            onOpenCreateBucket();
            onCloseMobile();
          }}
          className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap"
        >
          <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Buat bucket</span>
        </button>
      </div>

      <nav
        aria-label="Daftar Bucket"
        className="flex-1 overflow-y-auto px-3 py-1 space-y-0.5"
      >
        {buckets.length === 0 ? (
          <p className="px-3 py-4 text-xs text-slate-500">
            Belum ada bucket tersedia.
          </p>
        ) : (
          buckets.map((bucket) => {
            const isActive = bucket.id === activeBucketId;
            const count = fileCountByBucket[bucket.id] ?? 0;
            return (
              <button
                key={bucket.id}
                type="button"
                onClick={() => {
                  onSelectBucket(bucket.id);
                  onCloseMobile();
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-700 ${
                  isActive
                    ? 'bg-teal-50 text-teal-800 font-semibold'
                    : 'text-slate-700 font-medium hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="truncate">{bucket.name}</span>
                <span
                  className={`font-mono text-xs tabular-nums shrink-0 ${
                    isActive ? 'text-teal-800 font-semibold' : 'text-slate-400'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })
        )}
      </nav>

      <div className="border-t border-slate-200 px-5 py-3.5 bg-slate-50/70">
        <p className="text-xs text-slate-600 tabular-nums">
          Total terpakai:{' '}
          <span className="font-mono font-medium text-slate-800">
            {formatBytes(totalBytes)}
          </span>{' '}
          di {buckets.length} bucket
        </p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden md:block w-[260px] shrink-0 h-full">
        {sidebarInner}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-[260px] max-w-[82vw] h-full shadow-xl">
            {sidebarInner}
          </aside>
        </div>
      )}
    </>
  );
}
