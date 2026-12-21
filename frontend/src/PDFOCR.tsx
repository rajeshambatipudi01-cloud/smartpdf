import { useRef, useState } from "react";
import { createWorker } from "tesseract.js";
import * as pdfjsLib from "pdfjs-dist";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { ArrowLeft, Download, FileSearch, LoaderCircle, UploadCloud } from "lucide-react";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

type Props = { onBack: () => void };
type OcrWord = { text: string; confidence: number; bbox: { x0: number; y0: number; x1: number; y1: number } };
type OcrPage = { width: number; height: number; words: OcrWord[] };

export default function PDFOCR({ onBack }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("");
  const [result, setResult] = useState("");
  const [ocrPages, setOcrPages] = useState<OcrPage[]>([]);
  const [error, setError] = useState("");
  const [language, setLanguage] = useState("eng");
  const [quality, setQuality] = useState("2");
  const [searchQuery, setSearchQuery] = useState("");
  const [pageFilter, setPageFilter] = useState("all");
  const [lowConfidenceOnly, setLowConfidenceOnly] = useState(false);
  const [activeMatch, setActiveMatch] = useState(0);

  function chooseFile(next?: File) {
    if (busy) return;
    setError("");
    setResult("");
    setOcrPages([]);
    setSearchQuery("");
    setPageFilter("all");
    setLowConfidenceOnly(false);
    setActiveMatch(0);
    if (!next) return;
    if (next.type !== "application/pdf" && !next.name.toLowerCase().endsWith(".pdf")) {
      setError("Choose a valid PDF file.");
      return;
    }
    if (next.size === 0) { setError("The selected PDF is empty."); return; }
    if (next.size > 50 * 1024 * 1024) { setError("PDF OCR is limited to 50 MB per file."); return; }
    setFile(next);
  }

  async function runOcr() {
    if (!file || busy) return;
    setBusy(true);
    setProgress(0);
    setError("");
    setResult("");
    setOcrPages([]);
    let worker: Awaited<ReturnType<typeof createWorker>> | undefined;
    try {
      setStatus("Opening PDF...");
      const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
      if (pdf.numPages > 100) throw new Error("PDF OCR is limited to 100 pages per file. Split the PDF and process smaller files.");
      worker = await createWorker(language, 1, {
        logger: event => {
          if (event.status === "recognizing text") setStatus("Recognizing text...");
        }
      });
      const pages: string[] = [];
      const pageData: OcrPage[] = [];
      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
        setStatus(`Recognizing page ${pageNumber} of ${pdf.numPages}...`);
        const page = await pdf.getPage(pageNumber);
        const viewport = page.getViewport({ scale: Number(quality) });
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Could not create a canvas for OCR.");
        await page.render({ canvasContext: context, viewport, canvas }).promise;
        const recognized = await worker.recognize(canvas);
        const pageResult = recognized.data as unknown as {
          text: string;
          words?: OcrWord[];
          lines?: Array<{ words?: OcrWord[] }>;
        };
        const detectedWords = pageResult.words ?? pageResult.lines?.flatMap(line => line.words ?? []) ?? [];
        const words = detectedWords
          .filter(word => word.text.trim())
          .map(word => ({
            text: word.text.trim(),
            confidence: word.confidence,
            bbox: { x0: word.bbox.x0, y0: word.bbox.y0, x1: word.bbox.x1, y1: word.bbox.y1 }
          }));
        pages.push(`--- Page ${pageNumber} ---\n${recognized.data.text.trim()}`);
        pageData.push({ width: canvas.width, height: canvas.height, words });
        setProgress(Math.round((pageNumber / pdf.numPages) * 100));
        canvas.width = 0;
        canvas.height = 0;
        page.cleanup();
      }
      setResult(pages.join("\n\n"));
      setOcrPages(pageData);
      setStatus("OCR completed.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "OCR failed. Try another PDF.");
      setStatus("");
    } finally {
      if (worker) await worker.terminate();
      setBusy(false);
    }
  }

  function downloadText() {
    if (!result) return;
    const blob = new Blob([result], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${file?.name.replace(/\.pdf$/i, "") ?? "document"}-ocr.txt`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function downloadWord() {
    if (!result || !file || busy) return;
    setBusy(true);
    setError("");
    setStatus("Creating Word document...");
    try {
      const { Document, Packer, Paragraph, TextRun, HeadingLevel } = await import("docx");
      const paragraphs = result.split("\\n").map(line => {
        if (line.startsWith("--- Page ") && line.endsWith(" ---")) {
          return new Paragraph({ text: line.replace(/^--- | ---$/g, ""), heading: HeadingLevel.HEADING_2 });
        }
        return new Paragraph({ children: [new TextRun(line || " ")] });
      });
      const doc = new Document({ sections: [{ children: paragraphs }] });
      const blob = await Packer.toBlob(doc);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${file.name.replace(/\\.pdf$/i, "")}-ocr.docx`;
      anchor.click();
      URL.revokeObjectURL(url);
      setStatus("Word document exported.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create Word document.");
      setStatus("");
    } finally {
      setBusy(false);
    }
  }

  async function downloadExcel() {
    if (!result || !file || busy) return;
    setBusy(true);
    setError("");
    setStatus("Creating Excel workbook...");
    try {
      const XLSX = await import("xlsx");
      const rows: (string | number)[][] = [["Page", "Line", "Extracted text"]];
      let pageNumber = 0;
      let lineNumber = 0;

      for (const line of result.split(/\\r?\\n/)) {
        const pageHeader = line.match(/^--- Page (\\d+) ---$/);
        if (pageHeader) {
          pageNumber = Number(pageHeader[1]);
          lineNumber = 0;
          continue;
        }
        if (!line.trim()) continue;
        lineNumber += 1;
        rows.push([pageNumber || 1, lineNumber, line]);
      }

      const worksheet = XLSX.utils.aoa_to_sheet(rows);
      worksheet["!cols"] = [{ wch: 10 }, { wch: 10 }, { wch: 100 }];
      const confidenceRows: (string | number)[][] = [["Page", "Word", "Confidence (%)", "Review flag"]];
      ocrPages.forEach((page, index) => page.words.forEach(word => {
        confidenceRows.push([index + 1, word.text, Number(word.confidence.toFixed(1)), word.confidence < 70 ? "Review" : "OK"]);
      }));
      const confidenceSheet = XLSX.utils.aoa_to_sheet(confidenceRows);
      confidenceSheet["!cols"] = [{ wch: 10 }, { wch: 35 }, { wch: 18 }, { wch: 15 }];
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "OCR Text");
      XLSX.utils.book_append_sheet(workbook, confidenceSheet, "OCR Confidence");
      XLSX.writeFile(workbook, `${file.name.replace(/\\.pdf$/i, "")}-ocr.xlsx`);
      setStatus("Excel workbook exported.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create Excel workbook.");
      setStatus("");
    } finally {
      setBusy(false);
    }
  }

  async function downloadSearchablePdf() {
    if (!file || !ocrPages.length || language !== "eng" || busy) return;
    setBusy(true);
    setError("");
    setStatus("Creating searchable PDF...");
    try {
      const source = await PDFDocument.load(await file.arrayBuffer());
      const font = await source.embedFont(StandardFonts.Helvetica);
      const sourcePages = source.getPages();
      for (let index = 0; index < Math.min(sourcePages.length, ocrPages.length); index++) {
        const page = sourcePages[index];
        const data = ocrPages[index];
        const pageSize = page.getSize();
        const scaleX = pageSize.width / data.width;
        const scaleY = pageSize.height / data.height;
        for (const word of data.words) {
          // Invisible text is placed over the scanned page to make OCR content searchable.
          const fontSize = Math.max(4, Math.min(24, (word.bbox.y1 - word.bbox.y0) * scaleY * 0.78));
          const x = word.bbox.x0 * scaleX;
          const y = pageSize.height - word.bbox.y1 * scaleY;
          page.drawText(word.text, {
            x,
            y,
            size: fontSize,
            font,
            color: rgb(0, 0, 0),
            opacity: 0
          });
        }
      }
      const bytes = await source.save();
      const blob = new Blob([bytes.slice().buffer as ArrayBuffer], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${file.name.replace(/\.pdf$/i, "")}-searchable.pdf`;
      anchor.click();
      URL.revokeObjectURL(url);
      setStatus("Searchable PDF exported.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create searchable PDF.");
      setStatus("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main style={{ maxWidth: 980, margin: "0 auto", padding: "28px 24px", color: "var(--text, #172033)" }}>
      <button className="converter-back" onClick={onBack}><ArrowLeft size={18} /> Dashboard</button>
      <header style={{ display: "flex", alignItems: "center", gap: 14, margin: "24px 0" }}>
        <span style={{ display: "grid", placeItems: "center", width: 52, height: 52, borderRadius: 14, background: "#e9eaff", color: "#5145cd" }}><FileSearch size={26} /></span>
        <div>
          <h1 style={{ margin: 0 }}>PDF OCR</h1>
          <p style={{ margin: "6px 0 0", color: "#778198" }}>Extract text from scanned PDFs and export TXT, Word, Excel, or searchable English PDF.</p>
        </div>
      </header>
      <section style={{ padding: 24, border: "1px solid var(--border, #dce2ec)", borderRadius: 16, background: "var(--card, #fff)", display: "grid", gap: 18 }}>
        <input ref={inputRef} hidden type="file" accept="application/pdf,.pdf" onChange={event => { chooseFile(event.target.files?.[0]); event.target.value = ""; }} />
        <button type="button" onClick={() => inputRef.current?.click()} disabled={busy} style={{ width: "100%", minHeight: 115, border: "2px dashed #b9c4d8", borderRadius: 14, background: "#f8faff", color: "#334155", cursor: "pointer", display: "grid", placeContent: "center", gap: 8 }}>
          <UploadCloud size={29} />
          <strong>{file ? file.name : "Choose a scanned PDF"}</strong>
          <span style={{ color: "#78849a" }}>OCR runs locally · Maximum 50 MB and 100 pages</span>
        </button>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14 }}>
          <label style={{ display: "grid", gap: 7, fontWeight: 600, fontSize: 14 }}>
            OCR language
            <select value={language} onChange={event => setLanguage(event.target.value)} disabled={busy} style={{ minHeight: 42, padding: "8px 10px", border: "1px solid var(--border, #cbd5e1)", borderRadius: 9, background: "var(--card, #fff)", color: "inherit" }}>
              <option value="eng">English</option>
              <option value="hin">Hindi</option>
              <option value="tel">Telugu</option>
              <option value="eng+hin">English + Hindi</option>
              <option value="eng+tel">English + Telugu</option>
            </select>
          </label>
          <label style={{ display: "grid", gap: 7, fontWeight: 600, fontSize: 14 }}>
            OCR quality
            <select value={quality} onChange={event => setQuality(event.target.value)} disabled={busy} style={{ minHeight: 42, padding: "8px 10px", border: "1px solid var(--border, #cbd5e1)", borderRadius: 9, background: "var(--card, #fff)", color: "inherit" }}>
              <option value="1.5">Fast (1.5×)</option>
              <option value="2">Balanced (2×)</option>
              <option value="3">High detail (3×)</option>
            </select>
          </label>
        </div>
        <button className="converter-run" onClick={runOcr} disabled={!file || busy}>
          {busy ? <LoaderCircle className="spin" size={18} /> : <FileSearch size={18} />}
          {busy ? "Running OCR..." : "Extract text with OCR"}
        </button>
        {busy && <div style={{ display: "grid", gap: 8 }}>
          <div style={{ height: 8, borderRadius: 8, background: "#e2e8f0", overflow: "hidden" }}><div style={{ width: `${progress}%`, height: "100%", background: "#6257d9", transition: "width .2s" }} /></div>
          <span style={{ color: "#64748b", fontSize: 13 }}>{status} {progress}%</span>
        </div>}
        {status && !busy && <p style={{ margin: 0, color: "#64748b", fontSize: 13 }}>{status}</p>}
        {error && <p role="alert" style={{ color: "#dc2626", margin: 0 }}>{error}</p>}
        {result && <>
          {(() => {
            const allWords = ocrPages.flatMap(page => page.words);
            const overall = allWords.length ? allWords.reduce((sum, word) => sum + word.confidence, 0) / allWords.length : 0;
            return <section aria-label="OCR confidence report" style={{ display: "grid", gap: 12, padding: 16, border: "1px solid var(--border, #dce2ec)", borderRadius: 12, background: "var(--card, #fff)" }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 8 }}>
                <strong>OCR confidence report</strong>
                <strong style={{ color: overall < 70 ? "#b45309" : "#15803d" }}>Overall average: {overall.toFixed(1)}%</strong>
              </div>
              <p style={{ margin: 0, color: "#9a6700", fontSize: 13 }}>Confidence is Tesseract's recognition score, not a guarantee of correctness. Verify all financial figures against the original PDF, especially words below 70%.</p>
              <div style={{ display: "grid", gap: 7 }}>
                {ocrPages.map((page, index) => {
                  const average = page.words.length ? page.words.reduce((sum, word) => sum + word.confidence, 0) / page.words.length : 0;
                  const low = page.words.filter(word => word.confidence < 70).length;
                  return <div key={index} style={{ display: "grid", gridTemplateColumns: "minmax(90px, 1fr) 2fr auto", alignItems: "center", gap: 10, fontSize: 13 }}>
                    <span>Page {index + 1}</span>
                    <div style={{ height: 8, borderRadius: 8, background: "#e2e8f0", overflow: "hidden" }}><div style={{ width: `${average}%`, height: "100%", background: average < 70 ? "#d97706" : "#16a34a" }} /></div>
                    <span>{average.toFixed(1)}% · {low} low</span>
                  </div>;
                })}
              </div>
            </section>;
          })()}
          {(() => {
            const flagged = ocrPages.flatMap((page, pageIndex) =>
              page.words
                .filter(word => word.confidence < 70)
                .map((word, wordIndex) => ({ ...word, pageNumber: pageIndex + 1, key: `${pageIndex}-${wordIndex}` }))
            );
            if (!flagged.length) return <p style={{ margin: 0, padding: 12, borderRadius: 9, background: "#ecfdf5", color: "#166534", fontSize: 13 }}>No words fell below the 70% review threshold. Still verify important values against the source PDF.</p>;
            return <section aria-label="Low-confidence words to review" style={{ display: "grid", gap: 10, padding: 14, border: "1px solid #f2c879", borderRadius: 12, background: "#fffbeb" }}>
              <strong style={{ color: "#92400e" }}>Review highlighted words ({flagged.length})</strong>
              <p style={{ margin: 0, color: "#92400e", fontSize: 13 }}>These words have OCR confidence below 70%. Compare each one with the original PDF. This is a review aid, not an accuracy guarantee.</p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {flagged.map(word => <span key={word.key} title={`Page ${word.pageNumber}; OCR confidence ${word.confidence.toFixed(1)}%`} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 9px", border: "1px solid #f2c879", borderRadius: 7, background: "#fef3c7", color: "#78350f", fontSize: 13 }}>
                  <strong>{word.text}</strong>
                  <span style={{ fontSize: 11 }}>P{word.pageNumber} · {word.confidence.toFixed(0)}%</span>
                </span>)}
              </div>
            </section>;
          })()}
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
            <strong>Extracted text</strong>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <button className="secondary-button" onClick={downloadText}><Download size={16} /> Download TXT</button>
              <button className="secondary-button" onClick={downloadWord} disabled={busy}><Download size={16} /> Word DOCX</button>
              <button className="secondary-button" onClick={downloadExcel} disabled={busy}><Download size={16} /> Excel XLSX</button>
              <button className="converter-run" onClick={downloadSearchablePdf} disabled={busy || language !== "eng"}><Download size={16} /> Searchable PDF</button>
            </div>
          </div>
          {language !== "eng" && <p style={{ margin: 0, color: "#9a6700", fontSize: 13 }}>Searchable PDF export currently supports English only. Hindi and Telugu OCR text can still be downloaded as TXT.</p>}
          <section aria-label="Search and filter OCR text" style={{ display: "grid", gap: 10, padding: 14, border: "1px solid var(--border, #dce2ec)", borderRadius: 12 }}>
            <strong>Search & filter extracted text</strong>
            <input value={searchQuery} onChange={event => { setSearchQuery(event.target.value); setActiveMatch(0); }} placeholder="Search words or phrases..." aria-label="Search OCR text" style={{ minHeight: 40, padding: "8px 11px", border: "1px solid var(--border, #cbd5e1)", borderRadius: 8, background: "var(--card, #fff)", color: "inherit" }} />
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
              <label style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 13 }}>
                Page
                <select value={pageFilter} onChange={event => { setPageFilter(event.target.value); setActiveMatch(0); }} style={{ minHeight: 34, padding: "5px 8px", border: "1px solid var(--border, #cbd5e1)", borderRadius: 7, background: "var(--card, #fff)", color: "inherit" }}>
                  <option value="all">All pages</option>
                  {ocrPages.map((_, index) => <option key={index} value={String(index + 1)}>Page {index + 1}</option>)}
                </select>
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 13 }}>
                <input type="checkbox" checked={lowConfidenceOnly} onChange={event => setLowConfidenceOnly(event.target.checked)} />
                Show low-confidence words only (&lt;70%)
              </label>
              <button type="button" className="secondary-button" onClick={() => { setSearchQuery(""); setPageFilter("all"); setLowConfidenceOnly(false); setActiveMatch(0); }}>Clear filters</button>
            </div>
            {lowConfidenceOnly ? (() => {
              const words = ocrPages.flatMap((page, index) => page.words
                .filter(word => word.confidence < 70 && (pageFilter === "all" || pageFilter === String(index + 1)) && (!searchQuery || word.text.toLowerCase().includes(searchQuery.toLowerCase())))
                .map((word, wordIndex) => ({ ...word, pageNumber: index + 1, key: `${index}-${wordIndex}` })));
              return <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <span style={{ width: "100%", color: "#64748b", fontSize: 12 }}>{words.length} matching low-confidence words</span>
                {words.map(word => <span key={word.key} title={`Page ${word.pageNumber}; confidence ${word.confidence.toFixed(1)}%`} style={{ padding: "6px 9px", borderRadius: 7, background: "#fef3c7", color: "#78350f", border: "1px solid #f2c879", fontSize: 13 }}>{word.text} · P{word.pageNumber} · {word.confidence.toFixed(0)}%</span>)}
                {!words.length && <span style={{ color: "#64748b", fontSize: 13 }}>No matching low-confidence words.</span>}
              </div>;
            })() : (() => {
              const lines = result.split("\n");
              let currentPage = 1;
              const filtered = lines.flatMap((line, index) => {
                const header = line.match(/^--- Page (\\d+) ---$/);
                if (header) {
                  currentPage = Number(header[1]);
                  return pageFilter === "all" || pageFilter === String(currentPage) ? [{ line, page: currentPage, index, header: true }] : [];
                }
                if (pageFilter !== "all" && pageFilter !== String(currentPage)) return [];
                if (searchQuery && !line.toLowerCase().includes(searchQuery.toLowerCase())) return [];
                if (!line.trim()) return [];
                return [{ line, page: currentPage, index, header: false }];
              });
              const matchCount = filtered.filter(item => !item.header && searchQuery).length;
              const selectedMatch = matchCount ? Math.min(activeMatch, matchCount - 1) : 0;
              const escaped = searchQuery.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
              const matcher = searchQuery ? new RegExp(`(${escaped})`, "ig") : null;
              return <div style={{ maxHeight: 420, overflow: "auto", padding: 14, border: "1px solid var(--border, #cbd5e1)", borderRadius: 10, background: "var(--card, #fff)", fontFamily: "monospace", lineHeight: 1.7 }}>
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 10 }}>
                  <span style={{ color: "#64748b", fontSize: 12 }}>{filtered.filter(item => !item.header).length} matching text lines</span>
                  {searchQuery && <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                    <span aria-live="polite" style={{ color: "#64748b", fontSize: 12 }}>{matchCount ? `Match ${selectedMatch + 1} of ${matchCount}` : "No matches"}</span>
                    <button type="button" className="secondary-button" disabled={!matchCount} onClick={() => { const next = (selectedMatch - 1 + matchCount) % matchCount; setActiveMatch(next); document.getElementById(`ocr-match-${next}`)?.scrollIntoView({ block: "center", behavior: "smooth" }); }}>Previous</button>
                    <button type="button" className="secondary-button" disabled={!matchCount} onClick={() => { const next = (selectedMatch + 1) % matchCount; setActiveMatch(next); document.getElementById(`ocr-match-${next}`)?.scrollIntoView({ block: "center", behavior: "smooth" }); }}>Next</button>
                  </div>}
                </div>
                {filtered.map(item => <div id={!item.header && searchQuery && item.line.toLowerCase().includes(searchQuery.toLowerCase()) ? `ocr-match-${filtered.filter(entry => !entry.header && entry.index <= item.index).length - 1}` : undefined} key={item.index} style={{ margin: "4px 0", padding: !item.header && searchQuery && item.line.toLowerCase().includes(searchQuery.toLowerCase()) && filtered.filter(entry => !entry.header && entry.index <= item.index).length - 1 === selectedMatch ? "4px 7px" : "4px 0", borderRadius: 5, background: !item.header && searchQuery && item.line.toLowerCase().includes(searchQuery.toLowerCase()) && filtered.filter(entry => !entry.header && entry.index <= item.index).length - 1 === selectedMatch ? "#fef3c7" : "transparent", fontWeight: item.header ? 700 : 400, color: item.header ? "#5145cd" : "inherit" }}>
                  {matcher && !item.header ? item.line.split(matcher).map((part, partIndex) => part.toLowerCase() === searchQuery.toLowerCase() ? <mark key={partIndex} style={{ background: "#fde68a", color: "#713f12", borderRadius: 2 }}>{part}</mark> : part) : item.line}
                </div>)}
                {!filtered.length && <span style={{ color: "#64748b", fontSize: 13 }}>No matching OCR text found.</span>}
              </div>;
            })()}
          </section>
        </>}
        <p style={{ margin: 0, color: "#778198", fontSize: 13, lineHeight: 1.6 }}>OCR is language- and image-quality-dependent. The first run may download the selected language model. Higher quality uses more memory and takes longer. Review extracted text before relying on it; OCR can misread numbers and characters in financial statements. Searchable PDF uses an invisible English text layer over the original scanned pages; verify search and text alignment in your PDF viewer.</p>
      </section>
    </main>
  );
}
