
export type ConversionCategory =
  | "pdf-to-document"
  | "document-to-pdf"
  | "pdf-management"
  | "image-conversion"
  | "ocr";

export type ConversionId =
  | "pdf-to-txt"
  | "pdf-to-docx"
  | "pdf-to-xlsx"
  | "docx-to-pdf"
  | "xlsx-to-pdf"
  | "pdf-to-images"
  | "images-to-pdf"
  | "merge-pdf"
  | "split-pdf"
  | "rotate-pdf"
  | "watermark-pdf"
  | "page-numbers";

export interface ConversionOption {
  id: ConversionId;
  name: string;
  description: string;
  category: ConversionCategory;
  inputTypes: string[];
  outputType: string;
  available: boolean;
  icon: string;
}

export interface ConversionRequest {
  operation: ConversionId;
  files: File[];
  options?: {
    pageNumbers?: number[];
    rotation?: number;
    imageFormat?: "png" | "jpeg";
    imageScale?: number;
    watermarkText?: string;
    watermarkFontSize?: number;
    watermarkOpacity?: number;
    watermarkRotation?: number;
    watermarkColor?: string;
    watermarkPosition?: "center" | "top" | "bottom";
    pageNumberStart?: number;
    pageNumberPrefix?: string;
    pageNumberSuffix?: string;
    pageNumberFontSize?: number;
    pageNumberColor?: string;
    pageNumberVertical?: "top" | "bottom";
    pageNumberAlign?: "left" | "center" | "right";
  };
}

export interface ConvertedFile {
  blob: Blob;
  fileName: string;
  mimeType: string;
  size: number;
}

export interface ConversionResult {
  success: boolean;
  files: ConvertedFile[];
  message: string;
}

export interface ConversionProgress {
  current: number;
  total: number;
  message: string;
}

export type ConversionHandler = (
  request: ConversionRequest,
  onProgress?: (progress: ConversionProgress) => void
) => Promise<ConversionResult>;
