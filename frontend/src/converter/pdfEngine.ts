
import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { PDFDocument, degrees } from "pdf-lib";

import {
  createConvertedFile,
  removeExtension
} from "./fileUtils";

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
  return {
    success: true,
    files,
    message
  };
}

function failure(message: string): ConversionResult {
  return {
    success: false,
    files: [],
    message
  };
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
  const bytes = new Uint8Array(await file.arrayBuffer());
  return PDFDocument.load(bytes);
}

async function pdfToText(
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
    const pages: string[] = [];

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();

      const lines = content.items
        .filter(item => "str" in item)
        .map(item => "str" in item ? item.str : "");

      pages.push(
        `--- Page ${pageNumber} ---\n${lines.join(" ")}`
      );

      onProgress?.({
        current: pageNumber,
        total: pdf.numPages,
        message: `Extracting page ${pageNumber}`
      });
    }

    const blob = new Blob(
      [pages.join("\n\n")],
      { type: "text/plain;charset=utf-8" }
    );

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
  } finally {
    if (task) {
      await task.destroy().catch(() => undefined);
    }
  }
}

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

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 1.5 });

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

    return success(converted, "PDF pages converted to images.");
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
      return failure("No supported JPG or PNG images were selected.");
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
      error instanceof Error ? error.message : "Image-to-PDF conversion failed."
    );
  }
}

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
      : Array.from({ length: pageCount }, (_, index) => index + 1);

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

      const [page] = await output.copyPages(source, [pageNumber - 1]);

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

    return success(converted, "PDF pages split successfully.");
  } catch (error) {
    return failure(
      error instanceof Error ? error.message : "PDF split failed."
    );
  }
}

async function rotatePdf(
  request: ConversionRequest
): Promise<ConversionResult> {
  const file = request.files[0];

  if (!file) return failure("Select a PDF file.");

  try {
    const pdfDocument = await readPdf(file);

    const rotation = request.options?.rotation ?? 90;

    if (![90, 180, 270].includes(rotation)) {
      return failure("Rotation must be 90, 180 or 270 degrees.");
    }

    pdfDocument.getPages().forEach(page => {
      page.setRotation(
        degrees(
          (page.getRotation().angle + rotation) % 360
        )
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

export async function runPdfConversion(
  request: ConversionRequest,
  onProgress?: (progress: ConversionProgress) => void
): Promise<ConversionResult> {
  switch (request.operation) {
    case "pdf-to-txt":
      return pdfToText(request, onProgress);

    case "pdf-to-images":
      return pdfToImages(request, onProgress);

    case "images-to-pdf":
      return imagesToPdf(request);

    case "merge-pdf":
      return mergePdf(request);

    case "split-pdf":
      return splitPdf(request);

    case "rotate-pdf":
      return rotatePdf(request);

    default:
      return failure("This conversion is not implemented yet.");
  }
}
