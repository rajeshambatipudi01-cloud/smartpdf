
import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { PDFDocument, degrees, rgb } from "pdf-lib";

import {
  createConvertedFile,
  removeExtension
} from "./fileUtils";

import {
  docxToPdf,
  xlsxToPdf
} from "./documentToPdf";

import type {
  ConversionRequest,
  ConversionResult,
  ConversionProgress,
  ConvertedFile
} from "./types";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

function success(
  files: ConvertedFile[],
  message: string
): ConversionResult {
  return { success: true, files, message };
}

function failure(message: string): ConversionResult {
  return { success: false, files: [], message };
}

function createPdfBlob(bytes: Uint8Array): Blob {
  const safeBytes = new Uint8Array(bytes.byteLength);
  safeBytes.set(bytes);

  return new Blob(
    [safeBytes.buffer as ArrayBuffer],
    { type: "application/pdf" }
  );
}

async function readPdf(file: File): Promise<PDFDocument> {
  if (!file || file.size === 0) {
    throw new Error("The selected PDF is empty. Choose a valid PDF file.");
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const headerWindow = new TextDecoder("latin1").decode(bytes.subarray(0, Math.min(bytes.length, 1024)));

  if (!headerWindow.includes("%PDF-")) {
    throw new Error("This file does not contain a valid PDF header. Check the file and try again.");
  }

  try {
    const document = await PDFDocument.load(bytes, {
      ignoreEncryption: false,
      throwOnInvalidObject: true
    });

    if (document.getPageCount() < 1) {
      throw new Error("The PDF contains no pages.");
    }

    return document;
  } catch (error) {
    const message = error instanceof Error ? error.message : "";

    if (/encrypt|password|decrypt/i.test(message)) {
      throw new Error("This PDF appears to be password-protected. Unlock it with the correct password before processing.");
    }

    if (error instanceof Error && /no pages/i.test(error.message)) {
      throw error;
    }

    throw new Error("The PDF could not be read. It may be damaged, unsupported, or password-protected.");
  }
}

async function extractPdfPages(
  file: File,
  onProgress?: (progress: ConversionProgress) => void
): Promise<string[]> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const task = pdfjsLib.getDocument({ data: bytes });

  try {
    const pdf = await task.promise;
    const pages: string[] = [];

    for (
      let pageNumber = 1;
      pageNumber <= pdf.numPages;
      pageNumber++
    ) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();

      const text = content.items
        .filter(item => "str" in item)
        .map(item => "str" in item ? item.str : "")
        .join(" ");

      pages.push(text);

      onProgress?.({
        current: pageNumber,
        total: pdf.numPages,
        message: `Extracting page ${pageNumber}`
      });
    }

    return pages;
  } finally {
    await task.destroy().catch(() => undefined);
  }
}

// 1. PDF TO TXT

async function pdfToText(
  request: ConversionRequest,
  onProgress?: (progress: ConversionProgress) => void
): Promise<ConversionResult> {
  const file = request.files[0];

  if (!file) return failure("Select a PDF file.");

  try {
    const pages = await extractPdfPages(file, onProgress);

    const text = pages
      .map((page, index) => `--- Page ${index + 1} ---\n${page}`)
      .join("\n\n");

    const blob = new Blob([text], {
      type: "text/plain;charset=utf-8"
    });

    return success(
      [
        createConvertedFile(
          blob,
          `${removeExtension(file.name)}.txt`,
          "text/plain"
        )
      ],
      "PDF text extraction completed."
    );
  } catch (error) {
    return failure(
      error instanceof Error ? error.message : "Text extraction failed."
    );
  }
}

// 2. PDF TO DOCX

async function pdfToDocx(
  request: ConversionRequest,
  onProgress?: (progress: ConversionProgress) => void
): Promise<ConversionResult> {
  const file = request.files[0];

  if (!file) return failure("Select a PDF file.");

  try {
    const { Document, Paragraph, TextRun, Packer, HeadingLevel } =
      await import("docx");

    const pages = await extractPdfPages(file, onProgress);

    const children: InstanceType<typeof Paragraph>[] = [];

    pages.forEach((pageText, index) => {
      children.push(
        new Paragraph({
          text: `Page ${index + 1}`,
          heading: HeadingLevel.HEADING_2,
          spacing: { after: 200 }
        })
      );

      const paragraphs = pageText
        .split(/\n+/)
        .map(text => text.trim())
        .filter(Boolean);

      if (paragraphs.length === 0) {
        children.push(new Paragraph({ text: "" }));
      } else {
        paragraphs.forEach(text => {
          children.push(
            new Paragraph({
              children: [new TextRun({ text })],
              spacing: { after: 120 }
            })
          );
        });
      }

      if (index < pages.length - 1) {
        children.push(
          new Paragraph({
            children: [new TextRun({ text: "" })],
            pageBreakBefore: true
          })
        );
      }
    });

    const document = new Document({
      sections: [{ children }]
    });

    const blob = await Packer.toBlob(document);

    return success(
      [
        createConvertedFile(
          blob,
          `${removeExtension(file.name)}.docx`,
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        )
      ],
      "PDF text exported to Word successfully."
    );
  } catch (error) {
    return failure(
      error instanceof Error ? error.message : "Word conversion failed."
    );
  }
}

// 3. PDF TO XLSX

async function pdfToXlsx(
  request: ConversionRequest,
  onProgress?: (progress: ConversionProgress) => void
): Promise<ConversionResult> {
  const file = request.files[0];

  if (!file) return failure("Select a PDF file.");

  try {
    const XLSX = await import("xlsx");

    const pages = await extractPdfPages(file, onProgress);

    const rows: (string | number)[][] = [
      ["Page", "Extracted text"]
    ];

    pages.forEach((pageText, index) => {
      rows.push([index + 1, pageText]);
    });

    const worksheet = XLSX.utils.aoa_to_sheet(rows);

    worksheet["!cols"] = [
      { wch: 12 },
      { wch: 100 }
    ];

    const workbook = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(
      workbook,
      worksheet,
      "PDF Text"
    );

    const bytes = XLSX.write(workbook, {
      bookType: "xlsx",
      type: "array"
    });

    const blob = new Blob([bytes], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    });

    return success(
      [
        createConvertedFile(
          blob,
          `${removeExtension(file.name)}.xlsx`,
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        )
      ],
      "PDF text exported to Excel successfully."
    );
  } catch (error) {
    return failure(
      error instanceof Error ? error.message : "Excel conversion failed."
    );
  }
}

// 4. PDF TO IMAGES

async function pdfToImages(
  request: ConversionRequest,
  onProgress?: (progress: ConversionProgress) => void
): Promise<ConversionResult> {
  const file = request.files[0];

  if (!file) return failure("Select a PDF file.");

  let task: ReturnType<typeof pdfjsLib.getDocument> | null = null;

  try {
    const bytes = new Uint8Array(await file.arrayBuffer());

    task = pdfjsLib.getDocument({ data: bytes });

    const pdf = await task.promise;
    const converted: ConvertedFile[] = [];

    const format = request.options?.imageFormat ?? "png";
    const mimeType = format === "jpeg" ? "image/jpeg" : "image/png";

    for (
      let pageNumber = 1;
      pageNumber <= pdf.numPages;
      pageNumber++
    ) {
      const page = await pdf.getPage(pageNumber);
      const viewport = page.getViewport({ scale: Math.min(4, Math.max(0.5, request.options?.imageScale ?? 1.5)) });

      const canvas = document.createElement("canvas");

      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);

      const context = canvas.getContext("2d");

      if (!context) {
        throw new Error("Could not create image canvas.");
      }

      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({
        canvas,
        canvasContext: context,
        viewport
      }).promise;

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          result => result
            ? resolve(result)
            : reject(new Error("Image conversion failed.")),
          mimeType,
          0.92
        );
      });

      converted.push(
        createConvertedFile(
          blob,
          `${removeExtension(file.name)}-page-${pageNumber}.${format}`,
          mimeType
        )
      );

      canvas.width = 1;
      canvas.height = 1;

      onProgress?.({
        current: pageNumber,
        total: pdf.numPages,
        message: `Converting page ${pageNumber}`
      });
    }

    return success(
      converted,
      "PDF pages converted to images."
    );
  } catch (error) {
    return failure(
      error instanceof Error ? error.message : "Image conversion failed."
    );
  } finally {
    if (task) {
      await task.destroy().catch(() => undefined);
    }
  }
}

// 5. IMAGES TO PDF

async function imagesToPdf(
  request: ConversionRequest
): Promise<ConversionResult> {
  try {
    const output = await PDFDocument.create();

    for (const file of request.files) {
      const bytes = new Uint8Array(await file.arrayBuffer());

      const extension = file.name.split(".").pop()?.toLowerCase();

      let image;

      if (extension === "png") {
        image = await output.embedPng(bytes);
      } else if (extension === "jpg" || extension === "jpeg") {
        image = await output.embedJpg(bytes);
      } else {
        continue;
      }

      const page = output.addPage([
        image.width,
        image.height
      ]);

      page.drawImage(image, {
        x: 0,
        y: 0,
        width: image.width,
        height: image.height
      });
    }

    if (output.getPageCount() === 0) {
      return failure(
        "No supported JPG or PNG images were selected."
      );
    }

    const bytes = await output.save();

    return success(
      [
        createConvertedFile(
          createPdfBlob(bytes),
          "images-converted.pdf",
          "application/pdf"
        )
      ],
      "Images converted into PDF."
    );
  } catch (error) {
    return failure(
      error instanceof Error
        ? error.message
        : "Image-to-PDF conversion failed."
    );
  }
}

// 6. MERGE PDF

async function mergePdf(
  request: ConversionRequest
): Promise<ConversionResult> {
  try {
    if (request.files.length < 2) {
      return failure("Select at least two PDF files to merge.");
    }

    const output = await PDFDocument.create();

    for (const file of request.files) {
      const source = await readPdf(file);

      const pages = await output.copyPages(
        source,
        source.getPageIndices()
      );

      pages.forEach(page => output.addPage(page));
    }

    const bytes = await output.save();

    return success(
      [
        createConvertedFile(
          createPdfBlob(bytes),
          "merged-document.pdf",
          "application/pdf"
        )
      ],
      "PDF files merged successfully."
    );
  } catch (error) {
    return failure(
      error instanceof Error ? error.message : "PDF merge failed."
    );
  }
}

// 7. SPLIT PDF

async function splitPdf(
  request: ConversionRequest
): Promise<ConversionResult> {
  const file = request.files[0];

  if (!file) return failure("Select a PDF file.");

  try {
    const source = await readPdf(file);
    const pageCount = source.getPageCount();

    const selectedPages = request.options?.pageNumbers?.length
      ? request.options.pageNumbers
      : Array.from(
          { length: pageCount },
          (_, index) => index + 1
        );

    const converted: ConvertedFile[] = [];

    for (const pageNumber of selectedPages) {
      if (
        !Number.isInteger(pageNumber) ||
        pageNumber < 1 ||
        pageNumber > pageCount
      ) {
        return failure(`Invalid page number: ${pageNumber}`);
      }

      const output = await PDFDocument.create();

      const [page] = await output.copyPages(
        source,
        [pageNumber - 1]
      );

      output.addPage(page);

      const bytes = await output.save();

      converted.push(
        createConvertedFile(
          createPdfBlob(bytes),
          `${removeExtension(file.name)}-page-${pageNumber}.pdf`,
          "application/pdf"
        )
      );
    }

    return success(
      converted,
      "PDF pages split successfully."
    );
  } catch (error) {
    return failure(
      error instanceof Error ? error.message : "PDF split failed."
    );
  }
}

// 8. PDF WATERMARK

async function watermarkPdf(
  request: ConversionRequest
): Promise<ConversionResult> {
  const file = request.files[0];
  const text = request.options?.watermarkText?.trim();

  if (!file) return failure("Select a PDF file.");
  if (!text) return failure("Enter watermark text.");

  try {
    const pdf = await readPdf(file);
    const font = await pdf.embedFont("Helvetica");
    const fontSize = Math.min(200, Math.max(8, request.options?.watermarkFontSize ?? 42));
    const opacity = Math.min(1, Math.max(0.05, request.options?.watermarkOpacity ?? 0.2));
    const rotation = request.options?.watermarkRotation ?? -45;
    const position = request.options?.watermarkPosition ?? "center";
    const hex = (request.options?.watermarkColor ?? "#777777").replace("#", "");
    const colorValue = /^[0-9a-fA-F]{6}$/.test(hex) ? hex : "777777";
    const color = {
      r: parseInt(colorValue.slice(0, 2), 16) / 255,
      g: parseInt(colorValue.slice(2, 4), 16) / 255,
      b: parseInt(colorValue.slice(4, 6), 16) / 255
    };

    for (const page of pdf.getPages()) {
      const { width, height } = page.getSize();
      const textWidth = font.widthOfTextAtSize(text, fontSize);
      const x = Math.max(12, (width - textWidth) / 2);
      const y = position === "top"
        ? height - fontSize * 2
        : position === "bottom"
          ? fontSize * 2
          : Math.max(fontSize, (height - fontSize) / 2);

      page.drawText(text, {
        x,
        y,
        size: fontSize,
        font,
        color: rgb(color.r, color.g, color.b),
        opacity,
        rotate: degrees(rotation)
      });
    }

    const bytes = await pdf.save();
    return success(
      [createConvertedFile(createPdfBlob(bytes), `${removeExtension(file.name)}-watermarked.pdf`, "application/pdf")],
      "Watermark added to every PDF page."
    );
  } catch (error) {
    return failure(error instanceof Error ? error.message : "PDF watermark failed.");
  }
}

// 9. ADD PAGE NUMBERS

async function addPageNumbers(request: ConversionRequest): Promise<ConversionResult> {
  const file = request.files[0];
  if (!file) return failure("Select a PDF file.");
  try {
    const pdf = await readPdf(file);
    const font = await pdf.embedFont("Helvetica");
    const start = Math.max(1, Math.floor(request.options?.pageNumberStart ?? 1));
    const fontSize = Math.min(48, Math.max(8, request.options?.pageNumberFontSize ?? 12));
    const prefix = request.options?.pageNumberPrefix ?? "";
    const suffix = request.options?.pageNumberSuffix ?? "";
    const vertical = request.options?.pageNumberVertical ?? "bottom";
    const align = request.options?.pageNumberAlign ?? "center";
    const hex = (request.options?.pageNumberColor ?? "#333333").replace("#", "");
    const safeHex = /^[0-9a-fA-F]{6}$/.test(hex) ? hex : "333333";
    const color = rgb(parseInt(safeHex.slice(0, 2), 16) / 255, parseInt(safeHex.slice(2, 4), 16) / 255, parseInt(safeHex.slice(4, 6), 16) / 255);
    pdf.getPages().forEach((page, index) => {
      const label = `${prefix}${start + index}${suffix}`;
      const { width, height } = page.getSize();
      const textWidth = font.widthOfTextAtSize(label, fontSize);
      const margin = 28;
      const x = align === "left" ? margin : align === "right" ? Math.max(margin, width - margin - textWidth) : Math.max(margin, (width - textWidth) / 2);
      const y = vertical === "top" ? height - margin - fontSize : margin;
      page.drawText(label, { x, y, size: fontSize, font, color });
    });
    const bytes = await pdf.save();
    return success([createConvertedFile(createPdfBlob(bytes), `${removeExtension(file.name)}-numbered.pdf`, "application/pdf")], "Page numbers added successfully.");
  } catch (error) {
    return failure(error instanceof Error ? error.message : "Could not add page numbers.");
  }
}

// 10. ROTATE PDF

async function rotatePdf(
  request: ConversionRequest
): Promise<ConversionResult> {
  const file = request.files[0];

  if (!file) return failure("Select a PDF file.");

  try {
    const pdfDocument = await readPdf(file);
    const rotation = request.options?.rotation ?? 90;

    if (![90, 180, 270].includes(rotation)) {
      return failure(
        "Rotation must be 90, 180 or 270 degrees."
      );
    }

    pdfDocument.getPages().forEach(page => {
      page.setRotation(
        degrees((page.getRotation().angle + rotation) % 360)
      );
    });

    const bytes = await pdfDocument.save();

    return success(
      [
        createConvertedFile(
          createPdfBlob(bytes),
          `${removeExtension(file.name)}-rotated.pdf`,
          "application/pdf"
        )
      ],
      "PDF rotated successfully."
    );
  } catch (error) {
    return failure(
      error instanceof Error ? error.message : "PDF rotation failed."
    );
  }
}

async function verifyConversionOutputs(result: ConversionResult): Promise<ConversionResult> {
  if (!result.success) return result;

  if (result.files.length === 0) {
    return failure("The conversion did not create an output file. Please try again.");
  }

  try {
    for (const file of result.files) {
      if (!file.blob || file.blob.size <= 0) {
        throw new Error(`The output "${file.fileName}" is empty.`);
      }

      if (!file.fileName.trim()) {
        throw new Error("A converted file has no filename.");
      }

      if (file.mimeType === "application/pdf" || file.fileName.toLowerCase().endsWith(".pdf")) {
        const bytes = new Uint8Array(await file.blob.arrayBuffer());
        const header = new TextDecoder("latin1").decode(bytes.subarray(0, Math.min(bytes.length, 1024)));

        if (!header.includes("%PDF-")) {
          throw new Error(`The output "${file.fileName}" does not have a valid PDF header.`);
        }

        const checked = await PDFDocument.load(bytes, {
          ignoreEncryption: false,
          throwOnInvalidObject: true
        });

        if (checked.getPageCount() < 1) {
          throw new Error(`The output "${file.fileName}" contains no pages.`);
        }
      }
    }

    return result;
  } catch (error) {
    return failure(
      error instanceof Error
        ? `Output verification failed: ${error.message}`
        : "Output verification failed. The file was not marked as successful."
    );
  }
}

// MAIN CONVERSION DISPATCHER

export async function runPdfConversion(
  request: ConversionRequest,
  onProgress?: (progress: ConversionProgress) => void
): Promise<ConversionResult> {
  if (!request || !Array.isArray(request.files) || request.files.length === 0) {
    return failure("Add at least one input file before converting.");
  }

  let result: ConversionResult;

  switch (request.operation) {
    case "pdf-to-txt":
      result = await pdfToText(request, onProgress);
      break;

    case "pdf-to-docx":
      result = await pdfToDocx(request, onProgress);
      break;

    case "pdf-to-xlsx":
      result = await pdfToXlsx(request, onProgress);
      break;

    case "pdf-to-images":
      result = await pdfToImages(request, onProgress);
      break;

    case "docx-to-pdf":
      result = await docxToPdf(request);
      break;

    case "xlsx-to-pdf":
      result = await xlsxToPdf(request);
      break;

    case "images-to-pdf":
      result = await imagesToPdf(request);
      break;

    case "merge-pdf":
      result = await mergePdf(request);
      break;

    case "split-pdf":
      result = await splitPdf(request);
      break;

    case "watermark-pdf":
      result = await watermarkPdf(request);
      break;

    case "page-numbers":
      result = await addPageNumbers(request);
      break;

    case "rotate-pdf":
      result = await rotatePdf(request);
      break;

    default:
      return failure("This conversion is not implemented yet.");
  }

  return verifyConversionOutputs(result);
}
