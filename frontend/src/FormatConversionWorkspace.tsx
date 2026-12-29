import { useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Download, File, LoaderCircle, RefreshCw, Search, Trash2, UploadCloud, X } from "lucide-react";
import JSZip from "jszip";
import type { ConversionId, ConvertedFile } from "./converter/types";
import { createConvertedFile, formatFileSize, getFileExtension } from "./converter/fileUtils";
import { createConversionJob, updateConversionJob } from "./converter/jobHistory";
import "./FormatConversionWorkspace.css";

import { convertSpreadsheet, type SpreadsheetConversion } from "./converter/spreadsheetEngine";

type Props = { onBack: () => void };
type Pair = { source: string; target: string; operation?: ConversionId; image?: boolean; spreadsheet?: SpreadsheetConversion };
type Picker = "source" | "target" | null;
type QueueItem = { id: string; file: File; status: "queued" | "processing" | "completed" | "failed"; error?: string; output?: ConvertedFile };

const imagePairs: Pair[] = ["HEIC","HEIF","BMP","JPG","PNG","WEBP"].flatMap(source =>
  ["JPG","PNG","WEBP"].filter(target => source !== target).map(target => ({ source, target, image: true }))
);
const documentPairs: Pair[] = [
  { source: "PDF", target: "TXT", operation: "pdf-to-txt" },
  { source: "PDF", target: "DOCX", operation: "pdf-to-docx" },
  { source: "PDF", target: "XLSX", operation: "pdf-to-xlsx" },
  { source: "DOCX", target: "PDF", operation: "docx-to-pdf" },
  { source: "XLSX", target: "PDF", operation: "xlsx-to-pdf" },
  { source: "JPG", target: "PDF", operation: "images-to-pdf" },
  { source: "PNG", target: "PDF", operation: "images-to-pdf" }
];
const spreadsheetPairs: Pair[] = [
  { source: "XLSX", target: "CSV", spreadsheet: "xlsx-to-csv" },
  { source: "CSV", target: "XLSX", spreadsheet: "csv-to-xlsx" },
  { source: "XLSX", target: "ODS", spreadsheet: "xlsx-to-ods" }
];
const categories = [
  { name: "Image", formats: ["HEIC","HEIF","BMP","JPG","PNG","WEBP"] },
  { name: "Document", formats: ["PDF","DOCX","TXT"] },
  { name: "Spreadsheet", formats: ["XLSX","CSV","ODS"] }
];
const makeId = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;

async function convertImage(file: File, target: string, quality: number): Promise<ConvertedFile> {
  let source: Blob = file;
  if (/\.(heic|heif)$/i.test(file.name) || /image\/(heic|heif)/i.test(file.type)) {
    const heic2any = (await import("heic2any")).default;
    const decoded = await heic2any({ blob: file, toType: "image/jpeg", quality: quality / 100 });
    source = Array.isArray(decoded) ? decoded[0] : decoded;
  }
  const url = URL.createObjectURL(source);
  try {
    const image = new Image();
    image.src = url;
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error(`Cannot decode ${file.name}. This image format may not be supported by this browser.`));
    });
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image canvas is unavailable.");
    if (target === "JPG") {
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    context.drawImage(image, 0, 0);
    const mime = target === "JPG" ? "image/jpeg" : target === "PNG" ? "image/png" : "image/webp";
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error(`Could not convert ${file.name}.`)), mime, quality / 100));
    canvas.width = 0;
    canvas.height = 0;
    const extension = target.toLowerCase();
    return createConvertedFile(blob, `${file.name.replace(/\.[^.]+$/, "")}.${extension}`, mime);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function FormatConversionWorkspace({ onBack }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState("HEIC");
  const [target, setTarget] = useState("JPG");
  const [category, setCategory] = useState("Image");
  const [search, setSearch] = useState("");
  const [picker, setPicker] = useState<Picker>(null);
  const [items, setItems] = useState<QueueItem[]>([]);
  const [quality, setQuality] = useState(90);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const pairs = useMemo(() => [...imagePairs, ...documentPairs, ...spreadsheetPairs], []);
  const selectedPair = pairs.find(pair => pair.source === source && pair.target === target);
  const availableTargets = [...new Set(pairs.filter(pair => pair.source === source).map(pair => pair.target))];
  const formats = categories.find(item => item.name === category)?.formats ?? [];
  const availableFormats = picker === "target" ? availableTargets : formats.filter(format => pairs.some(pair => pair.source === format));
  const visibleFormats = availableFormats.filter(format => format.toLowerCase().includes(search.trim().toLowerCase()));
  const outputs = items.flatMap(item => item.output ? [item.output] : []);
  const failedItems = items.filter(item => item.status === "failed");
  const completedCount = items.filter(item => item.status === "completed").length;

  const chooseFormat = (format: string) => {
    if (picker === "source") {
      setSource(format);
      const first = pairs.find(pair => pair.source === format);
      if (first) setTarget(first.target);
      const nextCategory = categories.find(item => item.formats.includes(format))?.name;
      if (nextCategory) setCategory(nextCategory);
      setItems([]);
    } else {
      setTarget(format);
      setItems([]);
    }
    setSearch("");
    setPicker(null);
    setError("");
    setMessage("");
  };

  const addFiles = (incoming: FileList | File[]) => {
    const files = Array.from(incoming);
    const allowed = new Set([source.toLowerCase(), ...(source === "JPG" ? ["jpeg"] : [])]);
    const valid = files.filter(file => allowed.has(getFileExtension(file.name)));
    const invalid = files.filter(file => !allowed.has(getFileExtension(file.name)));
    if (invalid.length) setError(`Skipped ${invalid.length} file(s). Select only .${source.toLowerCase()} files.`);
    else setError("");
    setItems(current => {
      const existing = new Set(current.map(item => `${item.file.name}:${item.file.size}:${item.file.lastModified}`));
      const additions = valid.filter(file => !existing.has(`${file.name}:${file.size}:${file.lastModified}`))
        .map(file => ({ id: makeId(), file, status: "queued" as const }));
      return [...current, ...additions];
    });
    setMessage("");
  };

  const runConversion = async (retryOnly = false) => {
    if (!selectedPair || busy) return;
    const targets = items.filter(item => retryOnly ? item.status === "failed" : item.status === "queued" || item.status === "failed");
    if (!targets.length) {
      setError("Add files before converting.");
      return;
    }
    if (selectedPair.operation === "images-to-pdf" && targets.length < 1) return;
    setBusy(true);
    setError("");
    setMessage("");
    let jobId: string | null = null;
    const created: ConvertedFile[] = [];
    let failed = 0;
    try {
      try {
        jobId = await createConversionJob({ toolId: `bulk-${source}-to-${target}`, toolName: `Bulk ${source} to ${target}`, inputNames: targets.map(item => item.file.name) });
        await updateConversionJob(jobId, { status: "processing" });
      } catch (historyError) {
        console.error("Could not start conversion history record:", historyError);
      }

      if (selectedPair.operation === "images-to-pdf") {
        setItems(current => current.map(item => targets.some(targetItem => targetItem.id === item.id) ? { ...item, status: "processing", error: undefined } : item));
        const { runPdfConversion } = await import("./converter/pdfEngine");
        const result = await runPdfConversion({ operation: "images-to-pdf", files: targets.map(item => item.file) });
        if (!result.success) throw new Error(result.message);
        created.push(...result.files);
        setItems(current => current.map(item => targets.some(targetItem => targetItem.id === item.id) ? { ...item, status: "completed" } : item));
      } else {
        for (const item of targets) {
          setItems(current => current.map(row => row.id === item.id ? { ...row, status: "processing", error: undefined } : row));
          try {
            let output: ConvertedFile;
            if (selectedPair.image) {
              output = await convertImage(item.file, target, quality);
            } else if (selectedPair.spreadsheet) {
              output = await convertSpreadsheet(item.file, selectedPair.spreadsheet);
            } else if (selectedPair.operation) {
              const { runPdfConversion } = await import("./converter/pdfEngine");
              const result = await runPdfConversion({ operation: selectedPair.operation, files: [item.file] });
              if (!result.success || !result.files.length) throw new Error(result.message || "No output was produced.");
              output = result.files[0];
            } else {
              throw new Error("This conversion is not implemented.");
            }
            created.push(output);
            setItems(current => current.map(row => row.id === item.id ? { ...row, status: "completed", output } : row));
          } catch (itemError) {
            failed++;
            setItems(current => current.map(row => row.id === item.id ? { ...row, status: "failed", error: itemError instanceof Error ? itemError.message : "Conversion failed." } : row));
          }
        }
      }
      const savedOutputs = selectedPair.operation === "images-to-pdf" ? created : created;
      if (jobId) await updateConversionJob(jobId, {
        status: failed && !created.length ? "failed" : "completed",
        outputs: savedOutputs.map(file => ({ fileName: file.fileName, mimeType: file.mimeType, size: file.size, blob: file.blob })),
        error: failed ? `${failed} file(s) failed.` : undefined,
        completedAt: Date.now()
      }).catch(historyError => console.error("Could not save conversion history:", historyError));
      setMessage(`${created.length} output file(s) created. ${failed} file(s) failed.`);
    } catch (conversionError) {
      const detail = conversionError instanceof Error ? conversionError.message : "Conversion failed.";
      setError(detail);
      if (jobId) await updateConversionJob(jobId, { status: "failed", error: detail, completedAt: Date.now() }).catch(() => undefined);
      setItems(current => current.map(item => item.status === "processing" ? { ...item, status: "failed", error: detail } : item));
    } finally {
      setBusy(false);
    }
  };

  const downloadZip = async () => {
    if (!outputs.length) return;
    const zip = new JSZip();
    outputs.forEach((file, index) => zip.file(file.fileName || `converted-${index + 1}`, file.blob));
    const blob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `SmartPDF-${source}-to-${target}.zip`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  const downloadFile = (file: ConvertedFile) => {
    const url = URL.createObjectURL(file.blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = file.fileName;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  return <section className="format-converter-page">
    <header className="format-page-heading">
      <div><span className="format-eyebrow">SMARTPDF · BULK FILE CONVERSION</span><h1>{target} Converter</h1><p>Queue multiple files, convert locally, and download results individually or together.</p></div>
      <button className="format-back" onClick={onBack}><ArrowLeft size={16}/> Dashboard</button>
    </header>
    <div className="format-hero">
      <div className="format-pair-row">
        <button className="format-card" onClick={() => { setPicker("source"); setSearch(""); }} aria-expanded={picker === "source"}><span className="format-card-label">FROM</span><strong>{source}</strong><small>Choose source format</small></button>
        <div className="format-pair-arrow"><RefreshCw size={22}/><span>TO</span></div>
        <button className="format-card format-card-target" onClick={() => { setPicker("target"); setSearch(""); }} aria-expanded={picker === "target"}><span className="format-card-label">TO</span><strong>{target}</strong><small>Choose output format</small></button>
      </div>
      {picker && <div className="format-picker-backdrop" onClick={() => setPicker(null)}>
        <section className="format-picker" role="dialog" aria-modal="true" aria-label={picker === "source" ? "Choose source format" : "Choose output format"} onClick={event => event.stopPropagation()}>
          <div className="format-picker-header"><strong>{picker === "source" ? "Select source format" : "Select output format"}</strong><button onClick={() => setPicker(null)} aria-label="Close format picker"><X size={19}/></button></div>
          <label className="format-search"><Search size={17}/><input autoFocus value={search} onChange={event => setSearch(event.target.value)} placeholder="Search format"/></label>
          <div className="format-picker-body">
            {picker === "source" && <nav className="format-category-list" aria-label="Format categories">{categories.map(item => <button key={item.name} className={category === item.name ? "selected" : ""} onClick={() => setCategory(item.name)}>{item.name}<span>›</span></button>)}</nav>}
            <div className="format-options-grid">{visibleFormats.length ? visibleFormats.map(format => <button key={format} className={(picker === "source" ? source : target) === format ? "selected" : ""} onClick={() => chooseFormat(format)}>{format}</button>) : <p className="format-empty">No supported formats match your search.</p>}</div>
          </div>
          <p className="format-picker-note">Spreadsheet exports preserve worksheet data where the format supports it. CSV export uses the first worksheet only.</p>
        </section>
      </div>}
      <div className="format-upload-panel" onDragOver={event => { event.preventDefault(); }} onDrop={event => { event.preventDefault(); addFiles(event.dataTransfer.files); }}>
        <UploadCloud size={34}/><h2>{source} to {target}</h2><p>Drag and drop multiple .{source.toLowerCase()} files here, or browse your device.</p>
        <input ref={inputRef} type="file" multiple hidden accept={`.${source.toLowerCase()},${source === "JPG" ? ".jpeg" : ""}`} onChange={event => { if (event.target.files) addFiles(event.target.files); event.target.value = ""; }}/>
        <button disabled={!selectedPair || busy} onClick={() => inputRef.current?.click()}>Select files <ArrowRight size={16}/></button>
      </div>
    </div>
    {error && <p role="alert" className="format-error">{error}</p>}
    {message && <p role="status" className="format-message">{message}</p>}
    <section className="format-directory">
      <span className="format-eyebrow">BULK QUEUE</span><h2>Files {items.length ? `(${items.length})` : ""}</h2>
      {items.length === 0 ? <p>Add files to start a bulk conversion.</p> : <>
        <div className="format-queue-actions"><span>{completedCount} completed · {failedItems.length} failed · {items.length - completedCount - failedItems.length} pending</span><button onClick={() => setItems([])} disabled={busy}>Clear queue</button></div>
        <div className="format-queue-list">{items.map(item => <article className="format-queue-item" key={item.id}>
          <File size={20}/><div className="format-queue-details"><strong>{item.file.name}</strong><small>{formatFileSize(item.file.size)} · {item.status}</small>{item.error && <small className="format-error">{item.error}</small>}</div>
          {item.status === "completed" && item.output ? <button aria-label={`Download ${item.output.fileName}`} onClick={() => downloadFile(item.output!)}><Download size={17}/></button> : item.status === "processing" ? <LoaderCircle className="spin" size={18}/> : null}
          <button aria-label={`Remove ${item.file.name}`} disabled={busy} onClick={() => setItems(current => current.filter(row => row.id !== item.id))}><Trash2 size={17}/></button>
        </article>)}</div>
        <div className="format-run-actions"><button disabled={busy || !items.some(item => item.status === "queued" || item.status === "failed")} onClick={() => void runConversion(false)}>{busy ? <LoaderCircle className="spin" size={17}/> : <RefreshCw size={17}/>} Convert queued files</button>{failedItems.length > 0 && <button disabled={busy} onClick={() => void runConversion(true)}>Retry failed ({failedItems.length})</button>}{outputs.length > 0 && <button onClick={() => void downloadZip()}><Download size={17}/> Download outputs ZIP ({outputs.length})</button>}</div>
      </>}
    </section>
    <section className="format-directory">
      <span className="format-eyebrow">CONVERSION SETTINGS</span><h2>Image quality</h2>
      <p>Used for JPG, PNG and WEBP image output. PNG is lossless; quality may not affect its result.</p>
      <label className="format-quality">Quality: {quality}% <input type="range" min="10" max="100" value={quality} onChange={event => setQuality(Number(event.target.value))}/></label>
    </section>
    <section className="format-directory">
      <span className="format-eyebrow">CONVERSION TYPES</span><h2>Supported conversions</h2><p>Choose an implemented image, document or spreadsheet conversion.</p>
      <div className="format-directory-grid">{pairs.map(pair => <button key={pair.source + pair.target} onClick={() => { setSource(pair.source); setTarget(pair.target); setCategory(pair.image ? "Image" : pair.spreadsheet ? "Spreadsheet" : "Document"); setItems([]); }}>{pair.source}<span>TO</span>{pair.target}</button>)}</div>
    </section>
  </section>;
}
