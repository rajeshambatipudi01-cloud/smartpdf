import React, { useMemo, useRef, useState } from "react";
import { ArrowLeft, FileText, LockKeyhole, Upload, X } from "lucide-react";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import JSZip from "jszip";
import { createWorker } from "tesseract.js";
import "./BulkProcessingWorkspace.css";
import { createConversionJob, updateConversionJob, type ConversionJobOutput } from "./converter/jobHistory";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

type PageResult = { page: number; text: string; wordCount: number; confidence?: number };
type BatchFile = { id: string; file: File; status: "queued" | "processing" | "done" | "error"; pages?: number; text?: string; pageResults?: PageResult[]; error?: string };

export default function BulkProcessingWorkspace({ onBack }: { onBack: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<BatchFile[]>([]);
  const [running, setRunning] = useState(false);
  const cancelRequested = useRef(false);
  const [batchProgress, setBatchProgress] = useState({ fileIndex: 0, fileCount: 0, pageIndex: 0, pageCount: 0 });
  const [progress, setProgress] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [exporting, setExporting] = useState(false);
  const [ocrMode, setOcrMode] = useState(false);
  const [ocrLanguage, setOcrLanguage] = useState("eng");
  const [expandedFileId, setExpandedFileId] = useState<string | null>(null);
  const [previewPage, setPreviewPage] = useState<Record<string, number>>({});
  const done = items.filter(item => item.status === "done" && selected.includes(item.id));
  const totalBytes = useMemo(() => items.reduce((sum, item) => sum + item.file.size, 0), [items]);

  function addFiles(files: FileList | File[]) {
    if (running) return;
    const incoming = Array.from(files);
    const pdfs = incoming.filter(file => file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf"));
    const rejected: string[] = [];
    if (pdfs.length !== incoming.length) rejected.push("Non-PDF files were skipped.");
    const currentKeys = new Set(items.map(item => item.file.name + ":" + item.file.size));
    const batchKeys = new Set<string>();
    const fresh: BatchFile[] = [];
    for (const file of pdfs) {
      const key = file.name + ":" + file.size;
      if (!file.size) { rejected.push(file.name + " is empty."); continue; }
      if (file.size > 50 * 1024 * 1024) { rejected.push(file.name + " exceeds the 50 MB per-file limit."); continue; }
      if (currentKeys.has(key) || batchKeys.has(key)) { rejected.push(file.name + " is already in the queue."); continue; }
      if (items.length + fresh.length >= 20) { rejected.push("The queue is limited to 20 PDFs."); break; }
      const queuedBytes = items.reduce((sum, item) => sum + item.file.size, 0) + fresh.reduce((sum, item) => sum + item.file.size, 0);
      if (queuedBytes + file.size > 200 * 1024 * 1024) { rejected.push("The queue is limited to 200 MB total."); break; }
      batchKeys.add(key);
      fresh.push({ id: crypto.randomUUID(), file, status: "queued" });
    }
    if (fresh.length) setItems(current => [...current, ...fresh]);
    setProgress(rejected.length ? rejected.slice(0, 4).join(" ") + (rejected.length > 4 ? " Additional files were skipped." : "") : fresh.length ? fresh.length + " PDF file(s) added to the queue." : "No new valid PDF files were added.");
  }

  async function extractAll() {
    const snapshot = items.filter(item => item.status !== "done");
    if (running || !snapshot.length) return;
    cancelRequested.current = false;
    setRunning(true); setProgress(ocrMode ? "Starting batch OCR…" : "Starting batch extraction…");
    setBatchProgress({ fileIndex: 0, fileCount: snapshot.length, pageIndex: 0, pageCount: 0 });
    let worker: Awaited<ReturnType<typeof createWorker>> | undefined;
    let historyJobId: string | null = null;
    const historyOutputs: ConversionJobOutput[] = [];
    let failedCount = 0;
    try {
      try {
        historyJobId = await createConversionJob({
          toolId: ocrMode ? "bulk-pdf-ocr" : "bulk-pdf-text-extraction",
          toolName: ocrMode ? "Bulk PDF OCR" : "Bulk PDF Text Extraction",
          inputNames: snapshot.map(item => item.file.name)
        });
        await updateConversionJob(historyJobId, { status: "processing" });
      } catch (historyError) {
        console.error("Could not start bulk conversion history record:", historyError);
      }
      if (ocrMode) worker = await createWorker(ocrLanguage);
      for (let index = 0; index < snapshot.length; index += 1) {
        if (cancelRequested.current) break;
        const item = snapshot[index];
        setItems(current => current.map(entry => entry.id === item.id ? { ...entry, status: "processing", error: undefined } : entry));
        setProgress((ocrMode ? "OCR " : "Extracting ") + (index + 1) + " of " + snapshot.length + ": " + item.file.name);
        setBatchProgress({ fileIndex: index + 1, fileCount: snapshot.length, pageIndex: 0, pageCount: 0 });
        try {
          const bytes = await item.file.arrayBuffer();
          const task = pdfjsLib.getDocument({ data: new Uint8Array(bytes) });
          const doc = await task.promise;
          const pageCount = doc.numPages;
          setBatchProgress({ fileIndex: index + 1, fileCount: snapshot.length, pageIndex: 0, pageCount });
          const pages: string[] = [];
          const pageResults: PageResult[] = [];
          for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
            if (cancelRequested.current) break;
            const page = await doc.getPage(pageNumber);
            let pageText = "";
            if (ocrMode && worker) {
              const viewport = page.getViewport({ scale: 2 });
              const canvas = document.createElement("canvas");
              canvas.width = Math.ceil(viewport.width);
              canvas.height = Math.ceil(viewport.height);
              const context = canvas.getContext("2d");
              if (!context) throw new Error("Could not create a canvas for OCR.");
              await page.render({ canvasContext: context, viewport, canvas }).promise;
              const recognized = await worker.recognize(canvas);
              const ocrData = recognized.data as unknown as { text: string; words?: Array<{ confidence: number }> };
              pageText = ocrData.text.trim();
              const words = ocrData.words ?? [];
              const confidence = words.length ? words.reduce((sum, word) => sum + word.confidence, 0) / words.length : undefined;
              pageResults.push({ page: pageNumber, text: pageText, wordCount: words.length, confidence });
              canvas.width = 0; canvas.height = 0;
            } else {
              const content = await page.getTextContent();
              pageText = content.items.map(entry => "str" in entry ? entry.str : "").filter(Boolean).join(" ");
              pageResults.push({ page: pageNumber, text: pageText, wordCount: pageText.trim() ? pageText.trim().split(/\\s+/).length : 0 });
            }
            pages.push("--- Page " + pageNumber + " ---\n" + pageText);
            page.cleanup();
            setBatchProgress({ fileIndex: index + 1, fileCount: snapshot.length, pageIndex: pageNumber, pageCount });
          }
          if (cancelRequested.current) {
            setItems(current => current.map(entry => entry.id === item.id ? { ...entry, status: "queued", error: "Cancelled by user. Run the batch again to process this file." } : entry));
            break;
          }
          const text = pages.join("\n\n");
          const outputBlob = new Blob([text], { type: "text/plain;charset=utf-8" });
          historyOutputs.push({ fileName: item.file.name.replace(/\.pdf$/i, "") + ".txt", mimeType: "text/plain", size: outputBlob.size, blob: outputBlob });
          setItems(current => current.map(entry => entry.id === item.id ? { ...entry, status: "done", pages: pageCount, text, pageResults } : entry));
        } catch (error) {
          failedCount += 1;
          const message = error instanceof Error ? error.message : "Could not process this PDF.";
          setItems(current => current.map(entry => entry.id === item.id ? { ...entry, status: "error", error: message } : entry));
        }
      }
      if (historyJobId) {
        await updateConversionJob(historyJobId, {
          status: cancelRequested.current ? "cancelled" : failedCount && historyOutputs.length === 0 ? "failed" : "completed",
          outputs: historyOutputs,
          error: failedCount ? `${failedCount} PDF file(s) failed.` : undefined,
          completedAt: Date.now()
        }).catch(historyError => console.error("Could not save bulk conversion history:", historyError));
      }
      if (cancelRequested.current) {
        setProgress("Batch cancelled. Completed files are preserved; the current and remaining files can be processed again.");
      } else {
        setBatchProgress({ fileIndex: snapshot.length, fileCount: snapshot.length, pageIndex: 0, pageCount: 0 });
        setProgress(ocrMode ? "Batch OCR finished. Verify extracted content against every source PDF." : "Batch finished. Review failed files and verify extracted reading order against each PDF.");
      }
    } catch (error) {
      if (historyJobId) {
        await updateConversionJob(historyJobId, { status: "failed", outputs: historyOutputs, error: error instanceof Error ? error.message : "Could not start batch processing.", completedAt: Date.now() }).catch(historyError => console.error("Could not update failed bulk history:", historyError));
      }
      setProgress(error instanceof Error ? error.message : "Could not start batch processing.");
    } finally {
      if (worker) await worker.terminate();
      setRunning(false);
    }
  }
  async function downloadZip() {
    if (!done.length || exporting) return;
    setExporting(true);
    try {
      const zip = new JSZip();
      done.forEach(item => zip.file(item.file.name.replace(/\.pdf$/i, "") + ".txt", item.text || ""));
      zip.file("manifest.json", JSON.stringify({ generatedAt: new Date().toISOString(), processingMode: ocrMode ? "OCR" : "selectable-text extraction", files: done.map(item => ({ name: item.file.name, pages: item.pages ?? 0, status: item.status, pageResults: item.pageResults ?? [] })) }, null, 2));
      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a"); link.href = url; link.download = "smartpdf-bulk-extracted-text.zip"; link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    } finally { setExporting(false); }
  }

  function downloadCsv() {
    if (!done.length) return;
    const quote = (value: string) => { const safe = /^[=+\-@\t\r]/.test(value.trimStart()) ? "'" + value : value; return '"' + safe.replace(/"/g, '""') + '"' };
    const rows = [["File", "Page", "Words", "OCR confidence (%)", "Extracted text"], ...done.flatMap(item => (item.pageResults ?? []).map(page => [item.file.name, String(page.page), String(page.wordCount), page.confidence === undefined ? "" : page.confidence.toFixed(1), page.text]))];
    const csv = rows.map(row => row.map(quote).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "smartpdf-bulk-extraction.csv"; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function downloadPage(item: BatchFile, page: PageResult) {
    const blob = new Blob([page.text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = item.file.name.replace(/\.pdf$/i, "") + "-page-" + page.page + ".txt";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  async function copyPage(page: PageResult) {
    try {
      await navigator.clipboard.writeText(page.text);
      setProgress("Page " + page.page + " text copied.");
    } catch {
      setProgress("Clipboard access was blocked. Use the page TXT download instead.");
    }
  }

  return <main className="bulk-workspace">
    <header className="bulk-header">
      <button type="button" className="bulk-back" onClick={onBack}><ArrowLeft size={17} /> Back</button>
      <div><span className="bulk-eyebrow"><LockKeyhole size={13} /> SMARTPDF PRO · ADVANCED BATCH</span><h1>Bulk PDF Processing</h1><p>Process multiple PDFs in one run and export the results together.</p></div>
      <span className="bulk-pro-pill">PRO</span>
    </header>
    <section className="bulk-plan-note"><LockKeyhole size={17} /><div><strong>Pro feature preview</strong><p>Bulk tools are available in this build without a payment gate. Billing and subscription enforcement are not connected yet.</p></div></section>
    <section className="bulk-plan-note">
      <label style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <input type="checkbox" checked={ocrMode} onChange={event => setOcrMode(event.target.checked)} disabled={running} />
        <strong>Use OCR for scanned PDFs</strong>
        <select value={ocrLanguage} onChange={event => setOcrLanguage(event.target.value)} disabled={running || !ocrMode} aria-label="OCR language">
          <option value="eng">English</option><option value="hin">Hindi</option><option value="tel">Telugu</option><option value="eng+hin">English + Hindi</option><option value="eng+tel">English + Telugu</option>
        </select>
      </label>
      <p>{ocrMode ? "OCR renders each page at 2× resolution and recognizes text in the browser. Processing may take longer." : "Standard mode extracts selectable text. Enable OCR when the PDFs contain scanned pages or image-only content."}</p>
    </section>
    <section className="bulk-upload-panel">
      <input ref={inputRef} type="file" accept="application/pdf,.pdf" multiple hidden onChange={event => { if (event.target.files) addFiles(event.target.files); event.target.value = ""; }} />
      <div className="bulk-dropzone" onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); if (!running) addFiles(event.dataTransfer.files); }}>
        <Upload size={28} /><strong>Add multiple PDF files</strong><span>Drag and drop PDFs here, or browse your device.</span>
        <button type="button" onClick={() => inputRef.current?.click()} disabled={running}>Choose PDFs</button>
      </div>
      <div className="bulk-summary"><span>{items.length}/20 files</span><span>{(totalBytes / (1024 * 1024)).toFixed(2)} / 200 MB queued</span><span>{items.filter(item => item.status === "queued").length} pending</span><span>{items.filter(item => item.status === "done").length} completed</span><span>{items.filter(item => item.status === "error").length} failed</span></div>
    </section>
    <section className="bulk-queue">
      <div className="bulk-section-title"><h2>Batch queue</h2><div><button type="button" className="bulk-secondary" onClick={() => setSelected(items.map(item => item.id))} disabled={!items.length}>Select all</button><button type="button" className="bulk-secondary" onClick={() => setSelected([])} disabled={!selected.length}>Clear</button><button type="button" className="bulk-secondary" onClick={() => { setItems(current => current.map(item => item.status === "error" ? { ...item, status: "queued", error: undefined } : item)); setProgress("Failed files moved back to the queue. Start processing to retry."); }} disabled={running || !items.some(item => item.status === "error")}>Retry failed</button><button type="button" className="bulk-secondary" onClick={() => { const removed = items.filter(item => item.status === "done").map(item => item.id); setItems(current => current.filter(item => item.status !== "done")); setSelected(current => current.filter(id => !removed.includes(id))); setExpandedFileId(null); setProgress("Completed files removed from the queue."); }} disabled={running || !items.some(item => item.status === "done")}>Remove completed</button><button type="button" className="bulk-secondary" onClick={() => { setItems([]); setSelected([]); setExpandedFileId(null); setPreviewPage({}); }} disabled={running || !items.length}>Remove all</button></div></div>
      {!items.length ? <div className="bulk-empty"><FileText size={24} /><p>No PDFs added yet.</p></div> : items.map(item => <React.Fragment key={item.id}><div className="bulk-file-row">
        <input type="checkbox" checked={selected.includes(item.id)} onChange={event => setSelected(current => event.target.checked ? [...current, item.id] : current.filter(id => id !== item.id))} aria-label={"Select " + item.file.name} />
        <FileText size={20} /><div className="bulk-file-info"><strong>{item.file.name}</strong><span>{(item.file.size / 1024).toFixed(1)} KB {item.pages ? "· " + item.pages + " pages" : ""}</span>{item.error && <small>{item.error}</small>}</div>
        <span className={"bulk-status " + item.status}>{item.status}</span>
        {item.status === "done" && <button type="button" className="bulk-secondary" onClick={() => setExpandedFileId(current => current === item.id ? null : item.id)}>{expandedFileId === item.id ? "Hide pages" : "Preview pages"}</button>}
        <button type="button" className="bulk-remove" aria-label={"Remove " + item.file.name} disabled={running} onClick={() => { setItems(current => current.filter(entry => entry.id !== item.id)); setSelected(current => current.filter(id => id !== item.id)); }}><X size={16} /></button>
       </div>
        {expandedFileId === item.id && item.pageResults && <div className="bulk-page-preview">
          <div className="bulk-page-tabs">{item.pageResults.map(page => <button type="button" key={page.page} className={ (previewPage[item.id] ?? 1) === page.page ? "active" : "" } onClick={() => setPreviewPage(current => ({ ...current, [item.id]: page.page }))}>Page {page.page}</button>)}</div>
          {(() => { const page = item.pageResults?.find(entry => entry.page === (previewPage[item.id] ?? 1)); return page ? <div className="bulk-page-content"><div className="bulk-page-metrics"><span>{page.wordCount} words</span>{page.confidence !== undefined && <span>OCR confidence: {page.confidence.toFixed(1)}% · {page.confidence < 70 ? "Review recommended" : page.confidence >= 85 ? "Higher confidence" : "Manual review recommended"}</span>}</div><div className="bulk-page-tools"><button type="button" className="bulk-secondary" onClick={() => void copyPage(page)}>Copy page text</button><button type="button" className="bulk-secondary" onClick={() => downloadPage(item, page)}>Download page TXT</button></div><pre>{page.text || "No text was detected on this page."}</pre></div> : null; })()}
        </div>}
       </React.Fragment>)}
      <div className="bulk-actions"><button type="button" className="bulk-primary" onClick={() => void extractAll()} disabled={running || !items.some(item => item.status !== "done")}>{running ? "Processing batch…" : ocrMode ? "Process pending / failed with OCR" : "Process pending / failed PDFs"}</button>{running && <button type="button" className="bulk-secondary" onClick={() => { cancelRequested.current = true; setProgress("Cancellation requested. The current page will finish before processing stops."); }}>Cancel batch</button>}<button type="button" className="bulk-secondary" onClick={() => void downloadZip()} disabled={!done.length || exporting}>{exporting ? "Preparing ZIP…" : "Download TXT files (ZIP)"}</button><button type="button" className="bulk-secondary" onClick={downloadCsv} disabled={!done.length}>Export combined CSV</button></div>
      {progress && <div className="bulk-progress" role="status"><p>{progress}</p>{running && <><div className="bulk-progress-label"><span>File {batchProgress.fileIndex} of {batchProgress.fileCount}</span>{batchProgress.pageCount > 0 && <span>Page {batchProgress.pageIndex} of {batchProgress.pageCount}</span>}</div><progress className="bulk-progress-bar" max={batchProgress.pageCount || 1} value={batchProgress.pageCount ? batchProgress.pageIndex : 0} /></>}</div>}
      <p className="bulk-disclaimer">Completed files are skipped on subsequent runs; only queued and failed files are processed. Extraction uses selectable PDF text unless OCR mode is enabled. CSV and TXT exports are extraction outputs, not verified table structures; review them against the source documents. Files are processed in this browser and are not uploaded by this feature. Queue limits: 20 PDFs, 50 MB per file and 200 MB total.</p>
    </section>
  </main>;
}
