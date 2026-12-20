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


export type RecognizedPdfTextRow = {
  id: string;
  y: number;
  blocks: RecognizedPdfTextBlock[];
};

export type RecognizedPdfTable = {
  rows: RecognizedPdfTextRow[];
  columnAnchors: number[];
};

/**
 * Heuristically groups text items into aligned rows and table-like regions.
 * This is a layout hint only; PDFs without clear alignment may be missed.
 */
export function detectPdfTextTables(
  blocks: RecognizedPdfTextBlock[]
): RecognizedPdfTable[] {
  if (blocks.length < 6) return [];

  const sorted = [...blocks].sort((a, b) => b.y - a.y || a.x - b.x);
  const rows: RecognizedPdfTextRow[] = [];

  for (const block of sorted) {
    const tolerance = Math.max(2, Math.min(8, block.height * 0.55));
    let row = rows.find(candidate =>
      Math.abs(candidate.y - block.y) <= tolerance
    );
    if (!row) {
      row = { id: `row-${rows.length + 1}`, y: block.y, blocks: [] };
      rows.push(row);
    }
    row.blocks.push(block);
    row.y = row.blocks.reduce((sum, item) => sum + item.y, 0) / row.blocks.length;
  }

  const candidates: RecognizedPdfTable[] = [];
  for (let start = 0; start < rows.length; start++) {
    const region: RecognizedPdfTextRow[] = [];
    for (let index = start; index < rows.length; index++) {
      const row = rows[index];
      if (row.blocks.length < 2) {
        if (region.length >= 3) break;
        continue;
      }
      region.push({ ...row, blocks: [...row.blocks].sort((a, b) => a.x - b.x) });
    }
    if (region.length < 3) continue;

    const anchors: number[] = [];
    for (const row of region) {
      for (const block of row.blocks) {
        if (!anchors.some(x => Math.abs(x - block.x) <= 14)) anchors.push(block.x);
      }
    }
    if (anchors.length < 2) continue;

    anchors.sort((a, b) => a - b);
    const multiColumnRows = region.filter(row => row.blocks.length >= 2).length;
    if (multiColumnRows < 3) continue;

    candidates.push({ rows: region, columnAnchors: anchors });
    start += region.length - 1;
  }
  return candidates;
}
