
import {
  docxToPdf,
  xlsxToPdf
} from "./documentToPdf";

import type { ConvertedFile } from "./types";

export function getFileExtension(fileName: string): string {
  return fileName.split(".").pop()?.toLowerCase() ?? "";
}

export function removeExtension(fileName: string): string {
  return fileName.replace(/\.[^/.]+$/, "");
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;

  const units = ["KB", "MB", "GB"];
  let size = bytes / 1024;
  let index = 0;

  while (size >= 1024 && index < units.length - 1) {
    size /= 1024;
    index++;
  }

  return `${size.toFixed(2)} ${units[index]}`;
}

export function validateFiles(
  files: File[],
  allowedTypes: string[],
  maxSizeMB = 100
): string | null {
  if (!files.length) {
    return "Please select at least one file.";
  }

  for (const file of files) {
    const extension = getFileExtension(file.name);

    if (!allowedTypes.includes(extension)) {
      return `${file.name} has an unsupported file type.`;
    }

    if (file.size > maxSizeMB * 1024 * 1024) {
      return `${file.name} exceeds the ${maxSizeMB} MB file limit.`;
    }
  }

  return null;
}

export function downloadConvertedFile(file: ConvertedFile): void {
  const url = URL.createObjectURL(file.blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = file.fileName;

  document.body.appendChild(link);
  link.click();
  link.remove();

  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function downloadAllConvertedFiles(
  files: ConvertedFile[]
): void {
  files.forEach((file, index) => {
    window.setTimeout(() => {
      downloadConvertedFile(file);
    }, index * 300);
  });
}

export function createConvertedFile(
  blob: Blob,
  fileName: string,
  mimeType: string
): ConvertedFile {
  return {
    blob,
    fileName,
    mimeType,
    size: blob.size
  };
}