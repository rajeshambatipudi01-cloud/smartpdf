
import * as pdfjsLib from "pdfjs-dist";
import { PDFDocument } from "pdf-lib";

export type RedactionRegion = {
  page: number;
  x: number;
  y: number;
  w: number;
  h: number;
  zoom?: number;
};

export async function exportRedactedPdf(
  source: File,
  regions: RedactionRegion[],
  workerUrl: string
): Promise<Uint8Array> {
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

  const data = await source.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data });
  const pdf = await loadingTask.promise;
  const output = await PDFDocument.create();

  try {
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const pdfPage = await pdf.getPage(pageNumber);
      const scale = 2;
      const viewport = pdfPage.getViewport({ scale });

      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");

      if (!context) {
        throw new Error("Unable to create page canvas.");
      }

      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);

      await pdfPage.render({
        canvas,
        canvasContext: context,
        viewport,
      }).promise;

      for (const region of regions.filter(
        item => item.page === pageNumber
      )) {
        const regionZoom = region.zoom || 1;
        const ratio = scale / regionZoom;

        const x = region.x * ratio;
        const y = region.y * ratio;
        const width = region.w * ratio;
        const height = region.h * ratio;

        context.save();
        context.fillStyle = "#000000";
        context.globalAlpha = 1;
        context.fillRect(x, y, width, height);
        context.restore();
      }

      const image = canvas.toDataURL("image/png");
      const imageBytes = await fetch(image).then(response =>
        response.arrayBuffer()
      );

      const embeddedImage = await output.embedPng(imageBytes);

      const outputPage = output.addPage([
        pdfPage.view[2] - pdfPage.view[0],
        pdfPage.view[3] - pdfPage.view[1],
      ]);

      outputPage.drawImage(embeddedImage, {
        x: 0,
        y: 0,
        width: outputPage.getWidth(),
        height: outputPage.getHeight(),
      });

      canvas.width = 0;
      canvas.height = 0;
    }

    return await output.save();
  } finally {
    await loadingTask.destroy();
  }
}
