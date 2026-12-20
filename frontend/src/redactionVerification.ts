import type { PDFDocumentProxy } from "pdfjs-dist";

export type RedactionVerificationResult = {
  pageCount: number;
  textItemsFound: number;
};

/**
 * Reopens a flattened export and checks page integrity and the absence of a
 * selectable text layer. This cannot prove that the user marked every
 * sensitive region; the exported pages must still be visually inspected.
 */
export async function verifyFlattenedRedactionPdf(
  bytes: Uint8Array,
  expectedPageCount: number,
  workerUrl: string
): Promise<RedactionVerificationResult> {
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
      const context = canvas.getContext("2d");
      if (!context) {
        throw new Error(`Redaction verification failed: could not render page ${pageNumber}.`);
      }
      await page.render({ canvas, canvasContext: context, viewport }).promise;
      canvas.width = 1;
      canvas.height = 1;
    }

    if (textItemsFound > 0) {
      throw new Error(
        `Redaction verification failed: exported PDF contains ${textItemsFound} selectable text item(s).`
      );
    }

    return { pageCount: document.numPages, textItemsFound };
  } finally {
    await loadingTask.destroy();
  }
}
