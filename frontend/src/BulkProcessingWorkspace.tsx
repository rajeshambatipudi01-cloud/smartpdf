import { useMemo, useRef, useState } from "react";
import { ArrowLeft, FileArchive, FileText, LockKeyhole, Upload, X } from "lucide-react";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import JSZip from "jszip";
import "./BulkProcessingWorkspace.css";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

type BatchFile = { id: string; file: File; status: "queued" | "processing" | "done" | "error"; pages?: number; text?: string; error?: string };

export default function BulkProcessingWorkspace({ onBack }: { onBack: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<BatchFile[]>([]);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [exporting, setExporting] = useState(false);
  const done = items.filter(item => item.status === "done" && selected.includes(item.id));
  const selectedCount = selected.length;
  const totalBytes = useMemo(() => items.reduce((sum, item) => sum + item.file.size, 0), [items]);

  function addFiles(files: FileList | File[]) {
    const incoming = Array.from(files).filter(file => file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf"));
    setItems(current => {
      const known = new Set(current.map(item => item.file.name + ":" + item.file.size));
      const fresh = incoming.filter(file => !known.has(file.name + ":" + file.size)).map(file => ({ id: crypto.randomUUID(), file, status: "queued" as const }));
      return [...current, ...fresh];
    });
    if (incoming.length !== files.length) setProgress("Only PDF files are accepted. Unsupported files were skipped.");
  }

  async function extractAll() {
    if (running || !items.length) return;
    setRunning(true); setProgress("Starting batch extraction…");
    const snapshot = [...items];
    for (let index = 0; index < snapshot.length; index += 1) {
      const item = snapshot[index];
      setItems(current => current.map(entry => entry.id === item.id ? { ...entry, status: "processing", error: undefined } : entry));
      setProgress("Extracting " + (index + 1) + " of " + snapshot.length + ": " + item.file.name);
      try {
        const bytes = await item.file.arrayBuffer();
        const task = pdfjsLib.getDocument({ data: new Uint8Array(bytes) });
        const doc = await task.promise;
        const pages: string[] = [];
        for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
          const page = await doc.getPage(pageNumber);
          const content = await page.getTextContent();
          const lines = content.items.map(entry => "str" in entry ? entry.str : "").filter(Boolean);
          pages.push("--- Page " + pageNumber + " ---\n" + lines.join(" "));
        }
        const text = pages.join("\n\n");
        await doc.destroy();
        setItems(current => current.map(entry => entry.id === item.id ? { ...entry, status: "done", pages: doc.numPages, text } : entry));
      } catch (error) {
        const message = error instanceof Error ? error.message : "Could not read this PDF.";
        setItems(current => current.map(entry => entry.id === item.id ? { ...entry, status: "error", error: message } : entry));
      }
    }
    setRunning(false); setProgress("Batch finished. Review failed files and verify extracted reading order against each PDF.");
  }

  async function downloadZip() {
    if (!done.length || exporting) return;
    setExporting(true);
    try {
      const zip = new JSZip();
      done.forEach(item => zip.file(item.file.name.replace(/\.pdf$/i, "") + ".txt", item.text || ""));
      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a"); link.href = url; link.download = "smartpdf-bulk-extracted-text.zip"; link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    } finally { setExporting(false); }
  }

  function downloadCsv() {
    if (!done.length) return;
    const quote = (value: string) => '"' + value.replace(/"/g, '""') + '"';
    const rows = [["File", "Pages", "Extracted text"], ...done.map(item => [item.file.name, String(item.pages || 0), item.text || ""])];
    const csv = rows.map(row => row.map(quote).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "smartpdf-bulk-extraction.csv"; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  return <main className="bulk-workspace">
    <header className="bulk-header">
      <button type="button" className="bulk-back" onClick={onBack}><ArrowLeft size={17} /> Back</button>
      <div><span className="bulk-eyebrow"><LockKeyhole size={13} /> SMARTPDF PRO · ADVANCED BATCH</span><h1>Bulk PDF Processing</h1><p>Process multiple PDFs in one run and export the results together.</p></div>
      <span className="bulk-pro-pill">PRO</span>
    </header>
    <section className="bulk-plan-note"><LockKeyhole size={17} /><div><strong>Pro feature preview</strong><p>Bulk tools are available in this build without a payment gate. Billing and subscription enforcement are not connected yet.</p></div></section>
    <section className="bulk-upload-panel">
      <input ref={inputRef} type="file" accept="application/pdf,.pdf" multiple hidden onChange={event => { if (event.target.files) addFiles(event.target.files); event.target.value = ""; }} />
      <div className="bulk-dropzone" onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); addFiles(event.dataTransfer.files); }}>
        <Upload size={28} /><strong>Add multiple PDF files</strong><span>Drag and drop PDFs here, or browse your device.</span>
        <button type="button" onClick={() => inputRef.current?.click()} disabled={running}>Choose PDFs</button>
      </div>
      <div className="bulk-summary"><span>{items.length} files</span><span>{(totalBytes / (1024 * 1024)).toFixed(2)} MB queued</span><span>{items.filter(item => item.status === "done").length} completed</span><span>{items.filter(item => item.status === "error").length} failed</span></div>
    </section>
    <section className="bulk-queue">
      <div className="bulk-section-title"><h2>Batch queue</h2><div><button type="button" className="bulk-secondary" onClick={() => setSelected(items.map(item => item.id))} disabled={!items.length}>Select all</button><button type="button" className="bulk-secondary" onClick={() => setSelected([])} disabled={!selected.length}>Clear</button><button type="button" className="bulk-secondary" onClick={() => setItems([])} disabled={running || !items.length}>Remove all</button></div></div>
      {!items.length ? <div className="bulk-empty"><FileText size={24} /><p>No PDFs added yet.</p></div> : items.map(item => <div className="bulk-file-row" key={item.id}>
        <input type="checkbox" checked={selected.includes(item.id)} onChange={event => setSelected(current => event.target.checked ? [...current, item.id] : current.filter(id => id !== item.id))} aria-label={"Select " + item.file.name} />
        <FileText size={20} /><div className="bulk-file-info"><strong>{item.file.name}</strong><span>{(item.file.size / 1024).toFixed(1)} KB {item.pages ? "· " + item.pages + " pages" : ""}</span>{item.error && <small>{item.error}</small>}</div>
        <span className={"bulk-status " + item.status}>{item.status}</span>
        <button type="button" className="bulk-remove" aria-label={"Remove " + item.file.name} disabled={running} onClick={() => { setItems(current => current.filter(entry => entry.id !== item.id)); setSelected(current => current.filter(id => id !== item.id)); }}><X size={16} /></button>
      </div>)}
      <div className="bulk-actions"><button type="button" className="bulk-primary" onClick={() => void extractAll()} disabled={running || !items.length}>{running ? "Processing batch…" : "Extract text from all PDFs"}</button><button type="button" className="bulk-secondary" onClick={() => void downloadZip()} disabled={!done.length || exporting}>{exporting ? "Preparing ZIP…" : "Download TXT files (ZIP)"}</button><button type="button" className="bulk-secondary" onClick={downloadCsv} disabled={!done.length}>Export combined CSV</button></div>
      {progress && <p className="bulk-progress" role="status">{progress}</p>}
      <p className="bulk-disclaimer">Extraction uses selectable PDF text. Scanned pages need OCR. CSV and TXT exports are text-extraction outputs, not verified table structures; review them against the source documents. Files are processed in this browser and are not uploaded by this feature.</p>
    </section>
  </main>;
}
