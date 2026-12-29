import { useEffect, useRef, useState } from "react";
import { Archive, Download, ImagePlus, RefreshCw, Trash2 } from "lucide-react";
import JSZip from "jszip";

type Unit = "KB" | "MB";
type Result = { id: string; name: string; url: string; originalSize: number; outputSize: number; width: number; height: number; metTarget: boolean };
type Failure = { id: string; name: string; message: string };

const bytesFor = (value: number, unit: Unit) => value * (unit === "MB" ? 1024 * 1024 : 1024);
const formatBytes = (bytes: number) => bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(2)} MB` : `${(bytes / 1024).toFixed(1)} KB`;

async function loadImage(file: File): Promise<HTMLImageElement> {
  let source: Blob = file;
  if (/\.(heic|heif)$/i.test(file.name) || file.type === "image/heic" || file.type === "image/heif") {
    const heic2any = (await import("heic2any")).default;
    const converted = await heic2any({ blob: file, toType: "image/jpeg" });
    source = Array.isArray(converted) ? converted[0] : converted;
  }
  const url = URL.createObjectURL(source);
  try {
    const image = new Image();
    image.src = url;
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error(`Unable to read ${file.name}`));
    });
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function encode(image: HTMLImageElement, width: number, height: number, quality: number): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is unavailable in this browser.");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(
    result => result ? resolve(result) : reject(new Error("Image encoding failed.")),
    "image/jpeg",
    quality
  ));
  canvas.width = 0;
  canvas.height = 0;
  return blob;
}

async function compressToTarget(image: HTMLImageElement, target: number) {
  let width = image.naturalWidth;
  let height = image.naturalHeight;
  let best: Blob | null = null;
  let bestWidth = width;
  let bestHeight = height;

  // Search JPEG quality first; if needed, progressively reduce dimensions.
  for (let dimensionPass = 0; dimensionPass < 12; dimensionPass++) {
    let low = 0.08;
    let high = 0.95;
    for (let i = 0; i < 9; i++) {
      const quality = (low + high) / 2;
      const blob = await encode(image, width, height, quality);
      if (!best || Math.abs(blob.size - target) < Math.abs(best.size - target)) {
        best = blob; bestWidth = width; bestHeight = height;
      }
      if (blob.size > target) high = quality;
      else low = quality;
    }
    if (best && best.size <= target) break;
    width = Math.max(1, Math.floor(width * 0.82));
    height = Math.max(1, Math.floor(height * 0.82));
  }
  if (!best) throw new Error("Could not compress this image.");
  return { blob: best, width: bestWidth, height: bestHeight, metTarget: best.size <= target };
}

export default function ImageCompressor({ onBack, embedded = false }: { onBack: () => void; embedded?: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [target, setTarget] = useState("500");
  const [unit, setUnit] = useState<Unit>("KB");
  const [results, setResults] = useState<Result[]>([]);
  const [failures, setFailures] = useState<Failure[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState({ done: 0, total: 0, current: "" });
  const cancelRequested = useRef(false);
  const resultUrlsRef = useRef<string[]>([]);

  useEffect(() => () => {
    resultUrlsRef.current.forEach(url => URL.revokeObjectURL(url));
    resultUrlsRef.current = [];
  }, []);
  useEffect(() => {
    const urls = files.map(file => URL.createObjectURL(file));
    setPreviewUrls(urls);
    return () => urls.forEach(url => URL.revokeObjectURL(url));
  }, [files]);

  const clearResults = () => {
    resultUrlsRef.current.forEach(url => URL.revokeObjectURL(url));
    resultUrlsRef.current = [];
    setResults([]);
  };

  const chooseFiles = (selected: File[]) => {
    if (busy) return;
    clearResults();
    setError("");
    const accepted: File[] = [];
    const rejected: Failure[] = [];
    const imageFiles = selected.filter(file => file.type.startsWith("image/") || /\.(heic|heif)$/i.test(file.name));
    if (imageFiles.length > 30) setError("A maximum of 30 images can be selected per batch. The first 30 supported images will be used.");
    imageFiles.slice(0, 30).forEach((file, index) => {
      if (file.size === 0) rejected.push({ id: `empty-${index}-${file.name}`, name: file.name, message: "File is empty." });
      else if (file.size > 25 * 1024 * 1024) rejected.push({ id: `large-${index}-${file.name}`, name: file.name, message: "File exceeds the 25 MB per-image limit." });
      else accepted.push(file);
    });
    const totalBytes = accepted.reduce((sum, file) => sum + file.size, 0);
    if (totalBytes > 100 * 1024 * 1024) {
      setFiles([]);
      setFailures([...rejected, { id: "batch-limit", name: "Selected batch", message: "Combined image size exceeds 100 MB. Select a smaller batch." }]);
      setError("Combined image size exceeds the 100 MB batch limit.");
      return;
    }
    setFiles(accepted);
    setFailures(rejected);
    if (!imageFiles.length && selected.length) setError("No supported image files were found.");
  };

  const compress = async () => {
    const amount = Number(target);
    if (!files.length) { setError("Choose at least one image."); return; }
    if (!Number.isFinite(amount) || amount <= 0 || bytesFor(amount, unit) < 10 * 1024) { setError("Minimum target size is 10 KB."); return; }
    cancelRequested.current = false;
    setBusy(true); setError("");
    setProgress({ done: 0, total: files.length, current: files[0]?.name || "" });
    const next: Result[] = [];
    const failed: Failure[] = [];
    const targetBytes = bytesFor(amount, unit);
    try {
      for (const [index, file] of files.entries()) {
        if (cancelRequested.current) break;
        setProgress({ done: index, total: files.length, current: file.name });
        try {
          const image = await loadImage(file);
          const output = await compressToTarget(image, targetBytes);
          next.push({
          id: `${Date.now()}-${Math.random()}`,
          name: `${file.name.replace(/\.[^.]+$/, "")}-compressed.jpg`,
          url: URL.createObjectURL(output.blob),
          originalSize: file.size,
          outputSize: output.blob.size,
          width: output.width,
          height: output.height,
          metTarget: output.metTarget
          });
        } catch (cause) {
          failed.push({ id: `${file.name}-${file.lastModified}-${index}`, name: file.name, message: cause instanceof Error ? cause.message : "Unsupported or unreadable image." });
        }
        setProgress({ done: index + 1, total: files.length, current: file.name });
        if (cancelRequested.current) break;
      }
      clearResults();
      resultUrlsRef.current = next.map(item => item.url);
      setResults(next);
      setFailures(failed);
    } catch (cause) {
      next.forEach(item => URL.revokeObjectURL(item.url));
      setError(cause instanceof Error ? cause.message : "Compression failed.");
    } finally { setBusy(false); setProgress(current => ({ ...current, current: "" })); }
  };

  const download = (item: Result) => {
    const anchor = document.createElement("a");
    anchor.href = item.url; anchor.download = item.name; anchor.click();
  };

  const downloadZip = async () => {
    if (!results.length) return;
    try {
      const zip = new JSZip();
      for (const item of results) {
        const response = await fetch(item.url);
        if (!response.ok) throw new Error(`Unable to package ${item.name}.`);
        zip.file(item.name, await response.blob());
      }
      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url; anchor.download = "compressed-images.zip"; anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ZIP download failed.");
    }
  };

  const removeResult = (id: string) => {
    const item = results.find(result => result.id === id);
    if (item) {
      URL.revokeObjectURL(item.url);
      resultUrlsRef.current = resultUrlsRef.current.filter(url => url !== item.url);
    }
    setResults(current => current.filter(result => result.id !== id));
  };

  return (
    <section className="recent-section image-converter-page">
      <div className="section-heading">
        <div><h1>Image Compressor</h1><p>Reduce image file size to a custom KB or MB target.</p></div>
        <button className="secondary-button" onClick={onBack}>Back to dashboard</button>
      </div>
      <div className="image-converter-card">
        <h3>Choose images</h3>
        <p>Images are processed locally in your browser. Output is JPEG. Up to 30 files, 25 MB each and 100 MB total per batch.</p>
        <input ref={inputRef} type="file" accept="image/*,.heic,.heif" multiple hidden
          onChange={event => { chooseFiles(Array.from(event.target.files || [])); event.target.value = ""; }} />
        <div
          role="region"
          aria-label="Image upload drop area"
          onDragOver={event => { event.preventDefault(); }}
          onDrop={event => { event.preventDefault(); if (!busy) chooseFiles(Array.from(event.dataTransfer.files)); }}
          style={{ border: "1.5px dashed var(--border, #cbd5e1)", borderRadius: 12, padding: "clamp(14px, 4vw, 22px)", textAlign: "center", margin: "12px 0", minWidth: 0 }}
        >
          <p style={{ marginTop: 0 }}>Drag and drop images here</p>
          <button className="secondary-button" type="button" disabled={busy} onClick={() => inputRef.current?.click()}><ImagePlus size={16} /> Select images</button>
        </div>
        <p>{files.length} image(s) selected · Total: {formatBytes(files.reduce((sum, file) => sum + file.size, 0))}</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(min(100%, 145px),1fr))", gap: 12 }}>
          {files.map((file, index) => <article key={`${file.name}-${file.lastModified}-${index}`} style={{ border: "1px solid var(--border,#ddd)", borderRadius: 10, padding: 8, minWidth: 0 }}>
            {previewUrls[index] && <img src={previewUrls[index]} alt={file.name} style={{ width: "100%", height: 90, objectFit: "contain" }} />}
            <p style={{ fontSize: 12, overflowWrap: "anywhere" }}>{file.name}<br />{formatBytes(file.size)}</p>
            <button type="button" className="secondary-button" disabled={busy} onClick={() => setFiles(current => current.filter((_, i) => i !== index))}><Trash2 size={14} /> Remove</button>
          </article>)}
        </div>
        <div className="image-converter-options" style={{ marginTop: 20 }}>
          <label className="image-converter-field">Target file size
            <input type="number" min={unit === "KB" ? "10" : "0.01"} step="any" value={target} onChange={event => setTarget(event.target.value)}
              style={{ display: "block", padding: 10, marginTop: 6, width: 150 }} />
          </label>
          <label className="image-converter-field">Unit
            <select value={unit} onChange={event => setUnit(event.target.value as Unit)}
              style={{ display: "block", padding: 10, marginTop: 6 }}>
              <option value="KB">KB</option><option value="MB">MB</option>
            </select>
          </label>
        </div>
        <p style={{ fontSize: 13, opacity: .75 }}>Minimum target: 10 KB. No fixed maximum is imposed by this tool. The compressor adjusts JPEG quality first, then dimensions if required. Exact targets cannot be guaranteed for every image.</p>
        <button className="primary-button" disabled={busy || !files.length} onClick={compress} style={{ marginTop: 18 }}>
          {busy ? "Compressing…" : "Compress images"}
        </button>
        {busy && <>
          <div role="status" aria-live="polite" style={{ marginTop: 14, fontSize: 13 }}>
            {progress.current ? `Processing ${progress.current}` : "Preparing images"} — {progress.done} of {progress.total} complete
          </div>
          <progress aria-label="Image compression progress" value={progress.done} max={Math.max(progress.total, 1)} style={{ width: "100%", marginTop: 8 }} />
          <button type="button" className="secondary-button" onClick={() => { cancelRequested.current = true; }} style={{ marginTop: 8 }}>Stop after current image</button>
        </>}
        <button className="secondary-button" disabled={busy} onClick={() => { chooseFiles([]); setFailures([]); if (inputRef.current) inputRef.current.value = ""; }} style={{ marginLeft: 8 }}><RefreshCw size={15} /> Clear selection &amp; reset</button>
        {error && <p role="alert" style={{ color: "#b42318" }}>{error}</p>}
        {results.length > 0 && <div style={{ marginTop: 26 }}>
          <h3>Compression results</h3>
          <p>Reduced total: {formatBytes(results.reduce((sum, item) => sum + item.outputSize, 0))} from {formatBytes(results.reduce((sum, item) => sum + item.originalSize, 0))}.</p>
          <button type="button" className="primary-button" onClick={downloadZip}><Archive size={15} /> Download all as ZIP</button>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(min(100%, 220px),1fr))", gap: 16 }}>
            {results.map(item => <article key={item.id} style={{ border: "1px solid var(--border,#ddd)", borderRadius: 10, padding: 12 }}>
              <img src={item.url} alt={item.name} style={{ width: "100%", height: 150, objectFit: "contain" }} />
              <strong style={{ overflowWrap: "anywhere" }}>{item.name}</strong>
              <p style={{ fontSize: 13 }}>Original: {formatBytes(item.originalSize)}<br />Output: {formatBytes(item.outputSize)}<br />Dimensions: {item.width} × {item.height}</p>
              <p style={{ color: item.metTarget ? "#15803d" : "#b45309", fontSize: 13 }}>{item.metTarget ? "Target reached" : "Closest result; target not reached"}</p>
              <button className="secondary-button" onClick={() => download(item)}><Download size={15} /> Download</button>
              <button className="secondary-button" aria-label={`Remove ${item.name} from results`} onClick={() => removeResult(item.id)} style={{ marginLeft: 6 }}><Trash2 size={14} /> Remove</button>
            </article>)}
          </div>
        </div>}
        {failures.length > 0 && <div role="alert" style={{ marginTop: 18 }}>
          <h3>Files that could not be compressed ({failures.length})</h3>
          {failures.map(item => <p key={item.id} style={{ fontSize: 13 }}>{item.name}: {item.message}</p>)}
        </div>}
      </div>
    </section>
  );
}
