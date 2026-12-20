import { useRef, useState } from "react";
import { ArrowLeft, Download, FileImage, LoaderCircle, UploadCloud, X, CheckCircle2 } from "lucide-react";
import JSZip from "jszip";
import { runPdfConversion } from "./converter/pdfEngine";
import type { ConvertedFile, ConversionProgress } from "./converter/types";

type Props = { onBack: () => void };

function saveFile(file: ConvertedFile) {
  const url = URL.createObjectURL(file.blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = file.fileName;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function PDFToImages({ onBack }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [format, setFormat] = useState<"png" | "jpeg">("png");
  const [scale, setScale] = useState(1.5);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<ConversionProgress | null>(null);
  const [results, setResults] = useState<ConvertedFile[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function convert() {
    if (!file) { setError("Select a PDF file first."); return; }
    setBusy(true); setError(""); setMessage(""); setResults([]);
    try {
      const result = await runPdfConversion({
        operation: "pdf-to-images",
        files: [file],
        options: { imageFormat: format, imageScale: scale }
      }, setProgress);
      if (!result.success) throw new Error(result.message);
      setResults(result.files);
      setMessage(result.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "PDF image conversion failed.");
    } finally {
      setBusy(false); setProgress(null);
    }
  }

  async function downloadZip() {
    if (!results.length) return;
    const zip = new JSZip();
    results.forEach(item => zip.file(item.fileName, item.blob));
    const blob = await zip.generateAsync({ type: "blob" });
    saveFile({ blob, fileName: "pdf-pages-images.zip", mimeType: "application/zip", size: blob.size });
  }

  return (
    <main style={{ maxWidth: 1040, margin: "0 auto", padding: "28px 24px", color: "var(--text, #172033)" }}>
      <button className="converter-back" onClick={onBack}><ArrowLeft size={18} /> Dashboard</button>
      <header style={{ margin: "24px 0" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <span style={{ display: "grid", placeItems: "center", width: 52, height: 52, borderRadius: 14, background: "#e9eaff", color: "#5145cd" }}><FileImage size={27} /></span>
          <div><h1 style={{ margin: 0 }}>PDF to Images</h1><p style={{ margin: "6px 0 0", color: "#778198" }}>Convert every PDF page into high-quality PNG or JPG images.</p></div>
        </div>
      </header>

      <section style={{ padding: 24, border: "1px solid var(--border, #dce2ec)", borderRadius: 16, background: "var(--card, #fff)" }}>
        <input ref={inputRef} hidden type="file" accept=".pdf,application/pdf" onChange={event => { const next = event.target.files?.[0]; if (next) { setFile(next); setResults([]); setError(""); setMessage(""); } event.target.value = ""; }} />
        <button type="button" onClick={() => inputRef.current?.click()} style={{ width: "100%", minHeight: 170, border: "2px dashed #b9c4d8", borderRadius: 14, background: "#f8faff", color: "#334155", cursor: "pointer", display: "grid", placeContent: "center", gap: 10 }}>
          <UploadCloud size={34} />
          <strong>{file ? file.name : "Choose a PDF file"}</strong>
          <span style={{ color: "#78849a" }}>{file ? `${(file.size / 1024 / 1024).toFixed(2)} MB · Click to replace` : "Select one PDF to convert all pages"}</span>
        </button>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 18, marginTop: 22 }}>
          <label style={{ display: "grid", gap: 8, fontWeight: 600 }}>Image format
            <select value={format} onChange={event => setFormat(event.target.value as "png" | "jpeg")} style={{ padding: 11, borderRadius: 9, border: "1px solid #cbd5e1" }}><option value="png">PNG · Lossless</option><option value="jpeg">JPG · Smaller files</option></select>
          </label>
          <label style={{ display: "grid", gap: 8, fontWeight: 600 }}>Resolution
            <select value={scale} onChange={event => setScale(Number(event.target.value))} style={{ padding: 11, borderRadius: 9, border: "1px solid #cbd5e1" }}><option value={1}>Standard · 1x</option><option value={1.5}>High · 1.5x</option><option value={2}>Very high · 2x</option><option value={3}>Print · 3x</option></select>
          </label>
        </div>
        <button className="converter-run" onClick={convert} disabled={!file || busy} style={{ marginTop: 22 }}>
          {busy ? <LoaderCircle className="spin" size={18} /> : <FileImage size={18} />} {busy ? "Converting pages..." : "Convert PDF to Images"}
        </button>
        {busy && <p style={{ color: "#64748b" }}>{progress?.message ?? "Preparing PDF..."} {progress ? `(${progress.current}/${progress.total})` : ""}</p>}
        {error && <p role="alert" style={{ color: "#dc2626" }}>{error}</p>}
        {message && <p style={{ color: "#15803d", display: "flex", gap: 8, alignItems: "center" }}><CheckCircle2 size={18} />{message}</p>}
      </section>

      {results.length > 0 && <section style={{ marginTop: 22, padding: 22, border: "1px solid var(--border, #dce2ec)", borderRadius: 16, background: "var(--card, #fff)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}><h2 style={{ margin: 0 }}>Converted pages ({results.length})</h2><button className="converter-download-all" onClick={downloadZip}><Download size={17} /> Download all as ZIP</button></div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(210px,1fr))", gap: 12, marginTop: 16 }}>
          {results.map(item => <div key={item.fileName} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: 12, border: "1px solid #e2e8f0", borderRadius: 10 }}><span style={{ overflowWrap: "anywhere" }}>{item.fileName}</span><button title="Download image" onClick={() => saveFile(item)}><Download size={18} /></button></div>)}
        </div>
      </section>}
    </main>
  );
}
