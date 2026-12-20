
import type { ConvertedFile } from "./types";

export function getFileExtension(fileName: string): string {
  const trimmed = fileName.trim();
  const dot = trimmed.lastIndexOf(".");
  return dot > 0 && dot < trimmed.length - 1
    ? trimmed.slice(dot + 1).toLowerCase()
    : "";
}

export function removeExtension(fileName: string): string {
  return fileName.replace(/\.[^/.]+$/, "");
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "Unknown size";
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
  if (!Array.isArray(files) || files.length === 0) {
    return "Please select at least one file.";
  }

  if (!Number.isFinite(maxSizeMB) || maxSizeMB <= 0) {
    return "The file size limit is not configured correctly. Please refresh and try again.";
  }

  const allowed = new Set(
    allowedTypes.map(type => type.trim().replace(/^\./, "").toLowerCase()).filter(Boolean)
  );

  if (allowed.size === 0) {
    return "This conversion does not have any supported input formats configured.";
  }

  const maxBytes = maxSizeMB * 1024 * 1024;

  for (const file of files) {
    if (!(file instanceof File) || !file.name.trim()) {
      return "One of the selected files is not a valid file.";
    }

    if (!Number.isFinite(file.size) || file.size <= 0) {
      return `${file.name} is empty. Choose a file that contains data.`;
    }

    const extension = getFileExtension(file.name);

    if (!allowed.has(extension)) {
      return `${file.name} has an unsupported file type. Supported formats: ${[...allowed].join(", ")}.`;
    }

    if (file.size > maxBytes) {
      return `${file.name} exceeds the ${maxSizeMB} MB file limit.`;
    }
  }

  return null;
}

export function downloadConvertedFile(file: ConvertedFile): void {
  if (!file?.blob || file.blob.size <= 0) {
    throw new Error("The converted output is empty and cannot be downloaded.");
  }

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
  if (!blob || blob.size <= 0) {
    throw new Error("The conversion did not produce any output data.");
  }

  if (!fileName.trim()) {
    throw new Error("The converted output needs a valid filename.");
  }

  return {
    blob,
    fileName,
    mimeType,
    size: blob.size
  };
}
