export type AllowedExtension = 'pdf' | 'docx' | 'xlsx' | 'jpg';

export interface BucketDoc {
  id: string;
  name: string;
  createdAt: number;
}

export interface FolderDoc {
  id: string;
  bucketId: string;
  name: string;
  parentPath: string;
  fullPath: string;
  createdAt: number;
}

export interface FileDoc {
  id: string;
  bucketId: string;
  bucketName: string;
  folderPath: string;
  name: string;
  size: number;
  extension: AllowedExtension;
  storagePath: string;
  downloadUrl: string;
  uploadedAt: number;
}

export interface UploadTaskItem {
  id: string;
  fileName: string;
  progress: number;
  status: 'uploading' | 'completed' | 'error';
  error?: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}

export type SearchScope = 'active' | 'all';
