import type { PDFDocumentProxy } from "pdfjs-dist";

export type RedactionVerificationRegion = {
  page: number;
  x: number;
  y: number;
  w: number;
  h: number;
  pageWidth: number;
  pageHeight: number;
};

export type RedactionVerificationResult = {
  pageCount: number;
  textItemsFound: number;
  regionsChecked: number;
};

/**
 * Reopens a flattened export and checks page integrity, the absence of a
 * selectable text layer, and that sampled pixels inside every marked
 * redaction region are opaque black.
 *
 * This confirms the export contains black pixels at the supplied annotation
 * coordinates. It cannot determine whether the user marked every sensitive
 * item; every exported page must still be visually inspected.
 */
export async function verifyFlattenedRedactionPdf(
  bytes: Uint8Array,
  expectedPageCount: number,
  workerUrl: string,
  redactionRegions: RedactionVerificationRegion[]
): Promise<RedactionVerificationResult> {
  if (redactionRegions.length === 0) {
    throw new Error("Redaction verification failed: no redaction regions were supplied.");
  }

  for (const region of redactionRegions) {
    if (
      !Number.isInteger(region.page) ||
      region.page < 1 ||
      region.page > expectedPageCount ||
      ![region.x, region.y, region.w, region.h, region.pageWidth, region.pageHeight].every(Number.isFinite) ||
      region.x < 0 ||
      region.y < 0 ||
      region.w <= 0 ||
      region.h <= 0 ||
      region.pageWidth <= 0 ||
      region.pageHeight <= 0
    ) {
      throw new Error("Redaction verification failed: an annotation has invalid page coordinates.");
    }
  }

  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(bytes) });

  try {
    const document: PDFDocumentProxy = await loadingTask.promise;
    if (document.numPages !== expectedPageCount) {
      throw new Error(
        `Redaction verification failed: expected ${expectedPageCount} pages, found ${document.numPages}.`
      );
    }

    let textItemsFound = 0;
    let regionsChecked = 0;

    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber++) {
      const page = await document.getPage(pageNumber);
      const text = await page.getTextContent();
      textItemsFound += text.items.filter(
        item => "str" in item && item.str.trim().length > 0
      ).length;

      const viewport = page.getViewport({ scale: 0.5 });
      const canvas = window.document.createElement("canvas");
      canvas.width = Math.max(1, Math.ceil(viewport.width));
      canvas.height = Math.max(1, Math.ceil(viewport.height));

      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) {
        throw new Error(`Redaction verification failed: could not render page ${pageNumber}.`);
      }

      await page.render({ canvas, canvasContext: context, viewport }).promise;

      const pageRegions = redactionRegions.filter(region => region.page === pageNumber);
      for (const region of pageRegions) {
        const scaleX = viewport.width / region.pageWidth;
        const scaleY = viewport.height / region.pageHeight;
        const left = Math.max(0, Math.ceil(region.x * scaleX));
        const top = Math.max(0, Math.ceil(region.y * scaleY));
        const right = Math.min(canvas.width, Math.floor((region.x + region.w) * scaleX));
        const bottom = Math.min(canvas.height, Math.floor((region.y + region.h) * scaleY));

        if (right - left < 1 || bottom - top < 1) {
          throw new Error(
            `Redaction verification failed: marked area on page ${pageNumber} is outside the exported page.`
          );
        }

        // Sample a 7x7 grid away from the rectangle edges to avoid antialiasing.
        for (let row = 0; row < 7; row++) {
          for (let column = 0; column < 7; column++) {
            const sampleX = Math.min(
              right - 1,
              Math.max(left, Math.floor(left + (right - left - 1) * (column + 0.5) / 7))
            );
            const sampleY = Math.min(
              bottom - 1,
              Math.max(top, Math.floor(top + (bottom - top - 1) * (row + 0.5) / 7))
            );
            const pixel = context.getImageData(sampleX, sampleY, 1, 1).data;

            if (pixel[0] > 32 || pixel[1] > 32 || pixel[2] > 32 || pixel[3] < 240) {
              throw new Error(
                `Redaction verification failed: black coverage check failed on page ${pageNumber}. Review the marked area and export again.`
              );
            }
          }
        }

        regionsChecked++;
      }

      canvas.width = 1;
      canvas.height = 1;
    }

    if (textItemsFound > 0) {
      throw new Error(
        `Redaction verification failed: exported PDF contains ${textItemsFound} selectable text item(s).`
      );
    }

    return { pageCount: document.numPages, textItemsFound, regionsChecked };
  } finally {
    await loadingTask.destroy();
  }
}
