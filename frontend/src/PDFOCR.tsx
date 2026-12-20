import { useRef, useState } from "react";
import { createWorker } from "tesseract.js";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { ArrowLeft, Download, FileSearch, LoaderCircle, UploadCloud } from "lucide-react";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

type Props = { onBack: () => void };

export default function PDFOCR({ onBack }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("");
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [language, setLanguage] = useState("eng");
  const [quality, setQuality] = useState("2");

  function chooseFile(next?: File) {
    setError("");
    setResult("");
    if (!next) return;
    if (next.type !== "application/pdf" && !next.name.toLowerCase().endsWith(".pdf")) {
      setError("Choose a valid PDF file.");
      return;
    }
    setFile(next);
  }

  async function runOcr() {
    if (!file || busy) return;
    setBusy(true);
    setProgress(0);
    setError("");
    setResult("");
    let worker: Awaited<ReturnType<typeof createWorker>> | undefined;
    try {
      setStatus("Opening PDF...");
      const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
      worker = await createWorker(language, 1, {
        logger: event => {
          if (event.status === "recognizing text") {
            setStatus("Recognizing text...");
          }
        }
      });
      const pages: string[] = [];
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
        pages.push(`--- Page ${pageNumber} ---\n${recognized.data.text.trim()}`);
        setProgress(Math.round((pageNumber / pdf.numPages) * 100));
        canvas.width = 0;
        canvas.height = 0;
        page.cleanup();
      }
      setResult(pages.join("\n\n"));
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

  return (
    <main style={{ maxWidth: 980, margin: "0 auto", padding: "28px 24px", color: "var(--text, #172033)" }}>
      <button className="converter-back" onClick={onBack}><ArrowLeft size={18} /> Dashboard</button>
      <header style={{ display: "flex", alignItems: "center", gap: 14, margin: "24px 0" }}>
        <span style={{ display: "grid", placeItems: "center", width: 52, height: 52, borderRadius: 14, background: "#e9eaff", color: "#5145cd" }}><FileSearch size={26} /></span>
        <div>
          <h1 style={{ margin: 0 }}>PDF OCR</h1>
          <p style={{ margin: "6px 0 0", color: "#778198" }}>Extract text from scanned PDFs with selectable language and render quality.</p>
        </div>
      </header>
      <section style={{ padding: 24, border: "1px solid var(--border, #dce2ec)", borderRadius: 16, background: "var(--card, #fff)", display: "grid", gap: 18 }}>
        <input ref={inputRef} hidden type="file" accept="application/pdf,.pdf" onChange={event => { chooseFile(event.target.files?.[0]); event.target.value = ""; }} />
        <button type="button" onClick={() => inputRef.current?.click()} style={{ width: "100%", minHeight: 115, border: "2px dashed #b9c4d8", borderRadius: 14, background: "#f8faff", color: "#334155", cursor: "pointer", display: "grid", placeContent: "center", gap: 8 }}>
          <UploadCloud size={29} />
          <strong>{file ? file.name : "Choose a scanned PDF"}</strong>
          <span style={{ color: "#78849a" }}>OCR runs locally in your browser</span>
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
        {error && <p role="alert" style={{ color: "#dc2626", margin: 0 }}>{error}</p>}
        {result && <>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
            <strong>Extracted text</strong>
            <button className="secondary-button" onClick={downloadText}><Download size={16} /> Download TXT</button>
          </div>
          <textarea readOnly value={result} rows={16} style={{ width: "100%", boxSizing: "border-box", padding: 14, border: "1px solid var(--border, #cbd5e1)", borderRadius: 10, background: "var(--card, #fff)", color: "inherit", resize: "vertical", fontFamily: "monospace", lineHeight: 1.5 }} />
        </>}
        <p style={{ margin: 0, color: "#778198", fontSize: 13, lineHeight: 1.6 }}>OCR is language- and image-quality-dependent. The first run may download the selected language model. Higher quality uses more memory and takes longer. Review extracted text before relying on it; OCR can misread numbers and characters in financial statements.</p>
      </section>
    </main>
  );
}
