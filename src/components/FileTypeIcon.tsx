import { FileImage, FileSpreadsheet, FileText, Folder } from 'lucide-react';
import type { AllowedExtension } from '../types/storage';

export function FolderRowIcon() {
  return (
    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-amber-50 text-amber-600 border border-amber-200/70">
      <Folder className="h-4 w-4 fill-amber-100" aria-hidden="true" />
    </span>
  );
}

export function FileExtensionIcon({ extension }: { extension: AllowedExtension }) {
  switch (extension) {
    case 'pdf':
      return (
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-red-50 text-red-700 border border-red-200/70">
          <FileText className="h-4 w-4" aria-hidden="true" />
        </span>
      );
    case 'docx':
      return (
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-blue-50 text-blue-700 border border-blue-200/70">
          <FileText className="h-4 w-4" aria-hidden="true" />
        </span>
      );
    case 'xlsx':
      return (
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/70">
          <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
        </span>
      );
    case 'jpg':
      return (
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-amber-50 text-amber-700 border border-amber-200/70">
          <FileImage className="h-4 w-4" aria-hidden="true" />
        </span>
      );
  }
}
