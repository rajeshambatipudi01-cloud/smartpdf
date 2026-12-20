import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Download, FileStack, LoaderCircle, RotateCw, Trash2, UploadCloud } from "lucide-react";
import { PDFDocument, degrees } from "pdf-lib";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

type Props = { onBack: () => void };
type PageItem = { id: number; rotation: number; thumbnail: string };

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

export default function PDFPageOrganizer({ onBack }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<File | null>(null);
  const [pages, setPages] = useState<PageItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [dragged, setDragged] = useState<number | null>(null);

  useEffect(() => () => pages.forEach(page => URL.revokeObjectURL(page.thumbnail)), [pages]);

  async function loadFile(file?: File) {
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setError("Please select a PDF file."); return;
    }
    setBusy(true); setError(""); setMessage("");
    try {
      const data = new Uint8Array(await file.arrayBuffer());
      const task = pdfjsLib.getDocument({ data });
      const pdf = await task.promise;
      const rendered: PageItem[] = [];
      for (let number = 1; number <= pdf.numPages; number++) {
        const page = await pdf.getPage(number);
        const viewport = page.getViewport({ scale: 0.42 });
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Could not render PDF page preview.");
        await page.render({ canvas, canvasContext: context, viewport }).promise;
        const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error("Thumbnail creation failed.")), "image/jpeg", 0.75));
        rendered.push({ id: number - 1, rotation: 0, thumbnail: URL.createObjectURL(blob) });
        canvas.width = 1; canvas.height = 1;
      }
      await task.destroy();
      setPages(rendered); setSource(file);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read this PDF.");
    } finally { setBusy(false); }
  }

  function movePage(from: number, to: number) {
    if (from === to) return;
    setPages(current => {
      const next = [...current];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  }

  function rotatePage(id: number) {
    setPages(current => current.map(page => page.id === id ? { ...page, rotation: (page.rotation + 90) % 360 } : page));
  }

  function deletePage(id: number) {
    setPages(current => current.filter(page => page.id !== id));
  }

  async function exportPdf() {
    if (!source || pages.length === 0) { setError("Keep at least one page before exporting."); return; }
    setBusy(true); setError(""); setMessage("");
    try {
      const original = await PDFDocument.load(await source.arrayBuffer());
      const output = await PDFDocument.create();
      const copied = await output.copyPages(original, pages.map(page => page.id));
      copied.forEach((page, index) => {
        page.setRotation(degrees((page.getRotation().angle + pages[index].rotation) % 360));
        output.addPage(page);
      });
      const bytes = await output.save();
      const blob = new Blob([bytes], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${source.name.replace(/\.pdf$/i, "")}-organized.pdf`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage("Organized PDF exported successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "PDF export failed.");
    } finally { setBusy(false); }
  }

  return <main style={{ maxWidth: 1160, margin: "0 auto", padding: "28px 24px", color: "var(--text, #172033)" }}>
    <button className="converter-back" onClick={onBack}><ArrowLeft size={18} /> Dashboard</button>
    <header style={{ margin: "24px 0" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <span style={{ display: "grid", placeItems: "center", width: 52, height: 52, borderRadius: 14, background: "#e9eaff", color: "#5145cd" }}><FileStack size={27} /></span>
        <div><h1 style={{ margin: 0 }}>PDF Page Organizer</h1><p style={{ margin: "6px 0 0", color: "#778198" }}>Reorder, rotate or remove pages, then export a new PDF.</p></div>
      </div>
    </header>
    <section style={{ padding: 22, border: "1px solid var(--border, #dce2ec)", borderRadius: 16, background: "var(--card, #fff)" }}>
      <input ref={inputRef} hidden type="file" accept=".pdf,application/pdf" onChange={event => { void loadFile(event.target.files?.[0]); event.target.value = ""; }} />
      <button onClick={() => inputRef.current?.click()} disabled={busy} style={{ width: "100%", minHeight: 120, border: "2px dashed #b9c4d8", borderRadius: 14, background: "#f8faff", color: "#334155", cursor: "pointer", display: "grid", placeContent: "center", gap: 8 }}>
        <UploadCloud size={30} /><strong>{source ? source.name : "Choose a PDF to organize"}</strong><span style={{ color: "#78849a" }}>Select one PDF file. Existing pages will appear below.</span>
      </button>
      {pages.length > 0 && <><div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, margin: "20px 0" }}><strong>{pages.length} page(s) · Drag cards to reorder</strong><button className="converter-run" onClick={exportPdf} disabled={busy || pages.length === 0}><Download size={18} /> Export organized PDF</button></div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(160px,1fr))", gap: 14 }}>
          {pages.map((page, index) => <article key={page.id} draggable onDragStart={() => setDragged(index)} onDragOver={event => event.preventDefault()} onDrop={() => { if (dragged !== null) movePage(dragged, index); setDragged(null); }} onDragEnd={() => setDragged(null)} style={{ border: "1px solid #dbe2ec", borderRadius: 12, padding: 10, background: "#fff", opacity: dragged === index ? 0.55 : 1 }}>
            <div style={{ height: 190, display: "grid", placeItems: "center", overflow: "hidden", background: "#f3f5f9", borderRadius: 8 }}><img src={page.thumbnail} alt={`Page ${page.id + 1} preview`} style={{ maxWidth: "100%", maxHeight: "100%", transform: `rotate(${page.rotation}deg)`, objectFit: "contain" }} /></div>
            <strong style={{ display: "block", margin: "10px 0" }}>Page {page.id + 1} · Order {index + 1}</strong>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 6 }}>
              <button title="Rotate page 90 degrees" onClick={() => rotatePage(page.id)}><RotateCw size={17} /></button>
              <button title="Delete page" onClick={() => deletePage(page.id)}><Trash2 size={17} /></button>
            </div>
          </article>)}
        </div>
      </>}
      {busy && <p style={{ color: "#64748b" }}><LoaderCircle className="spin" size={17} /> Processing PDF...</p>}
      {error && <p role="alert" style={{ color: "#dc2626" }}>{error}</p>}
      {message && <p style={{ color: "#15803d" }}>{message}</p>}
    </section>
  </main>;
}
