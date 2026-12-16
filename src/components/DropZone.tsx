import { useState, type DragEvent } from 'react';
import { UploadCloud } from 'lucide-react';
import type { UploadTaskItem } from '../types/storage';

interface DropZoneProps {
  targetLabel: string;
  disabled: boolean;
  uploadTasks: UploadTaskItem[];
  onFilesSelected: (files: FileList | File[]) => void;
  onTriggerPicker: () => void;
}

export function DropZone({
  targetLabel,
  disabled,
  uploadTasks,
  onFilesSelected,
  onTriggerPicker,
}: DropZoneProps) {
  const [isDragging, setIsDragging] = useState(false);

  const handleDragEnter = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) setIsDragging(true);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled && !isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (disabled) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFilesSelected(e.dataTransfer.files);
    }
  };

  return (
    <div className="space-y-3">
      <div
        role="region"
        aria-label="Area seret dan lepas unggah file"
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`rounded-xl border-2 border-dashed px-6 py-6 text-center transition-colors ${
          disabled
            ? 'border-slate-200 bg-slate-50 text-slate-400'
            : isDragging
              ? 'border-teal-600 bg-teal-50/80 text-teal-900'
              : 'border-slate-300 bg-white/80 text-slate-600 hover:border-teal-500/70 hover:bg-teal-50/25'
        }`}
      >
        <div className="flex flex-col items-center justify-center gap-2">
          <div
            className={`inline-flex h-10 w-10 items-center justify-center rounded-full ${
              isDragging ? 'bg-teal-100 text-teal-700' : 'bg-slate-100 text-slate-500'
            }`}
          >
            <UploadCloud className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-sm font-medium">
            Seret file ke sini untuk mengunggah ke{' '}
            <span className="font-mono font-semibold text-teal-800">{targetLabel}/</span>
          </p>
          <p className="text-xs text-slate-500">
            Format didukung: PDF, DOCX, XLSX, JPG (maks. 700 KB){' '}
            <span aria-hidden="true">·</span>{' '}
            <button
              type="button"
              disabled={disabled}
              onClick={onTriggerPicker}
              className="font-semibold text-teal-700 underline underline-offset-2 hover:text-teal-800 disabled:opacity-50"
            >
              Pilih file dari perangkat
            </button>
          </p>
        </div>
      </div>

      {uploadTasks.length > 0 && (
        <div
          aria-live="polite"
          className="rounded-lg border border-slate-200 bg-white px-4 py-3 space-y-2.5"
        >
          {uploadTasks.map((task) => (
            <div key={task.id} className="space-y-1.5">
              <div className="flex items-center justify-between gap-4 text-xs">
                <span className="font-medium text-slate-700 truncate">{task.fileName}</span>
                <span className="font-mono tabular-nums text-slate-600 shrink-0">
                  {task.status === 'error'
                    ? 'Gagal'
                    : task.status === 'completed'
                      ? 'Selesai (100%)'
                      : `${task.progress}%`}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full transition-all duration-150 ${
                    task.status === 'error'
                      ? 'bg-red-600'
                      : task.status === 'completed'
                        ? 'bg-emerald-600'
                        : 'bg-teal-700'
                  }`}
                  style={{ width: `${task.progress}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
