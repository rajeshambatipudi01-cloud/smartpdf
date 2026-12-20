import type { PDFPageProxy } from "pdfjs-dist";

export type RecognizedPdfTextBlock = {
  id: string;
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontName: string;
  fontFamily: string;
  fontSize: number;
  hasEOL: boolean;
};

type PdfTextItemLike = {
  str?: string;
  transform?: number[];
  width?: number;
  height?: number;
  fontName?: string;
  hasEOL?: boolean;
};

type PdfTextStyleLike = {
  fontFamily?: string;
  ascent?: number;
  descent?: number;
};

/**
 * Extracts selectable PDF text and its approximate page-space geometry.
 * PDF.js does not expose a reliable per-glyph fill colour in TextContent;
 * colour must not be guessed from these results.
 */
export async function recognizePdfTextBlocks(
  page: PDFPageProxy
): Promise<RecognizedPdfTextBlock[]> {
  const content = await page.getTextContent();
  const blocks: RecognizedPdfTextBlock[] = [];

  content.items.forEach((rawItem, index) => {
    if (!("str" in rawItem)) return;
    const item = rawItem as PdfTextItemLike;
    const text = (item.str ?? "").trim();
    const transform = item.transform;

    if (!text || !transform || transform.length < 6) return;

    const fontName = item.fontName ?? "unknown";
    const style = content.styles[fontName] as PdfTextStyleLike | undefined;
    const x = Number(transform[4]);
    const y = Number(transform[5]);
    const width = Number(item.width ?? 0);
    const height = Math.abs(Number(item.height ?? transform[3] ?? 0));

    if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) {
      return;
    }

    blocks.push({
      id: `p${page.pageNumber}-t${index}`,
      text,
      x,
      y,
      width,
      height,
      fontName,
      fontFamily: style?.fontFamily ?? fontName,
      fontSize: height,
      hasEOL: Boolean(item.hasEOL)
    });
  });

  return blocks;
}
