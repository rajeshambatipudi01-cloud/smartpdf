
import type {
  ConversionOption,
  ConversionId
} from "./types";

export const conversionOptions: ConversionOption[] = [
  {
    id: "pdf-to-txt",
    name: "PDF to Text",
    description: "Extract selectable text from PDF files.",
    category: "pdf-to-document",
    inputTypes: ["pdf"],
    outputType: "txt",
    available: true,
    icon: "file-text"
  },
  {
    id: "pdf-to-docx",
    name: "PDF to Word",
    description: "Extract PDF text into an editable Word document.",
    category: "pdf-to-document",
    inputTypes: ["pdf"],
    outputType: "docx",
    available: true,
    icon: "file-text"
  },
  {
    id: "pdf-to-xlsx",
    name: "PDF to Excel",
    description: "Extract PDF text into an Excel worksheet.",
    category: "pdf-to-document",
    inputTypes: ["pdf"],
    outputType: "xlsx",
    available: true,
    icon: "file-spreadsheet"
  },
  {
    id: "docx-to-pdf",
    name: "Word to PDF",
    description: "Convert Word documents into PDF files.",
    category: "document-to-pdf",
    inputTypes: ["docx"],
    outputType: "pdf",
    available: true,
    icon: "file-text"
  },
  {
    id: "xlsx-to-pdf",
    name: "Excel to PDF",
    description: "Convert Excel worksheets into PDF files.",
    category: "document-to-pdf",
    inputTypes: ["xlsx"],
    outputType: "pdf",
    available: true,
    icon: "file-spreadsheet"
  },
  {
    id: "images-to-pdf",
    name: "Images to PDF",
    description: "Combine JPG and PNG files into one PDF.",
    category: "image-conversion",
    inputTypes: ["jpg", "jpeg", "png"],
    outputType: "pdf",
    available: true,
    icon: "images"
  },
  {
    id: "merge-pdf",
    name: "Merge PDF",
    description: "Combine multiple PDF documents.",
    category: "pdf-management",
    inputTypes: ["pdf"],
    outputType: "pdf",
    available: true,
    icon: "files"
  },
  {
    id: "split-pdf",
    name: "Split PDF",
    description: "Extract selected pages into separate PDFs.",
    category: "pdf-management",
    inputTypes: ["pdf"],
    outputType: "pdf",
    available: true,
    icon: "scissors"
  },
  {
    id: "watermark-pdf",
    name: "PDF Watermark",
    description: "Add a customizable text watermark to every page.",
    category: "pdf-management",
    inputTypes: ["pdf"],
    outputType: "pdf",
    available: true,
    icon: "stamp"
  },
  {
    id: "page-numbers",
    name: "PDF Page Numbers",
    description: "Add customizable page numbers to PDF pages.",
    category: "pdf-management",
    inputTypes: ["pdf"],
    outputType: "pdf",
    available: true,
    icon: "list-ordered"
  },
  {
    id: "rotate-pdf",
    name: "Rotate PDF",
    description: "Rotate all pages by 90, 180 or 270 degrees.",
    category: "pdf-management",
    inputTypes: ["pdf"],
    outputType: "pdf",
    available: true,
    icon: "rotate-cw"
  }
];

export function getConversionOption(
  id: ConversionId
): ConversionOption | undefined {
  return conversionOptions.find(option => option.id === id);
}

export function getAvailableConversions(): ConversionOption[] {
  return conversionOptions.filter(option => option.available);
}
