import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft, ArrowRight, CheckCircle2, Download, FileText,
  Files, Image as ImageIcon, LoaderCircle, RotateCw,
  Scissors, Stamp, ListOrdered, UploadCloud, X, Search, Grid3X3, List,
  Trash2, CheckSquare, Square, RefreshCw
} from "lucide-react";
import JSZip from "jszip";

import { conversionOptions } from "./converter/conversionRegistry";
import {
  downloadConvertedFile,
  formatFileSize,
  validateFiles
} from "./converter/fileUtils";

import { createConversionJob, updateConversionJob } from "./converter/jobHistory";

import type {
  ConversionId,
  ConversionProgress,
  ConvertedFile
} from "./converter/types";

type Props = { onBack: () => void; initialOperation?: ConversionId };
type FileStatus = "pending" | "processing" | "success" | "failed";

type ManagedFile = {
  id: string;
  file: File;
  status: FileStatus;
  error?: string;
  progress?: number;
};

const icons = {
  "pdf-to-txt": FileText,
  "pdf-to-docx": FileText,
  "pdf-to-xlsx": Files,
  "docx-to-pdf": FileText,
  "xlsx-to-pdf": Files,
  "images-to-pdf": ImageIcon,
  "merge-pdf": Files,
  "split-pdf": Scissors,
  "rotate-pdf": RotateCw,
  "watermark-pdf": Stamp,
  "page-numbers": ListOrdered
};

const acceptedTypes: Record<ConversionId, string[]> = {
  "pdf-to-txt": ["pdf"],
  "pdf-to-docx": ["pdf"],
  "pdf-to-xlsx": ["pdf"],
  "pdf-to-images": ["pdf"],
  "docx-to-pdf": ["docx"],
  "xlsx-to-pdf": ["xlsx"],
  "images-to-pdf": ["jpg", "jpeg", "png"],
  "merge-pdf": ["pdf"],
  "split-pdf": ["pdf"],
  "rotate-pdf": ["pdf"],
  "watermark-pdf": ["pdf"],
  "page-numbers": ["pdf"]
};

const makeId = () =>
  `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export default function ConverterWorkspace({ onBack, initialOperation }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [operation, setOperation] = useState<ConversionId>(initialOperation ?? "pdf-to-txt");
  const [showToolWorkspace, setShowToolWorkspace] = useState(initialOperation !== undefined);
  const isDedicatedTool = initialOperation !== undefined;
  const workspaceOptions = conversionOptions.filter(option =>
    !["merge-pdf", "split-pdf", "watermark-pdf", "page-numbers"].includes(option.id)
  );
  const [items, setItems] = useState<ManagedFile[]>([]);
  const [rotation, setRotation] = useState(90);
  const [watermarkText, setWatermarkText] = useState("CONFIDENTIAL");
  const [watermarkFontSize, setWatermarkFontSize] = useState(42);
  const [watermarkOpacity, setWatermarkOpacity] = useState(0.2);
  const [watermarkRotation, setWatermarkRotation] = useState(-45);
  const [watermarkColor, setWatermarkColor] = useState("#777777");
  const [watermarkPosition, setWatermarkPosition] = useState<"center" | "top" | "bottom">("center");
  const [pageNumbers, setPageNumbers] = useState("");
  const [pageNumberStart, setPageNumberStart] = useState(1);
  const [pageNumberPrefix, setPageNumberPrefix] = useState("");
  const [pageNumberSuffix, setPageNumberSuffix] = useState("");
  const [pageNumberFontSize, setPageNumberFontSize] = useState(12);
  const [pageNumberColor, setPageNumberColor] = useState("#333333");
  const [pageNumberVertical, setPageNumberVertical] = useState<"top" | "bottom">("bottom");
  const [pageNumberAlign, setPageNumberAlign] = useState<"left" | "center" | "right">("center");
  const [progress, setProgress] = useState<ConversionProgress | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [results, setResults] = useState<ConvertedFile[]>([]);
  const [dragging, setDragging] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"name" | "size" | "date">("name");
  const [view, setView] = useState<"grid" | "list">("list");
  const [previewUrls, setPreviewUrls] = useState<Record<string, string>>({});
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);

  const files = items.map(item => item.file);
  const selectedOption = conversionOptions.find(item => item.id === operation);
  const isMultiple = operation === "merge-pdf" || operation === "images-to-pdf" || operation === "watermark-pdf";

  const visibleItems = useMemo(() => {
    const filtered = items.filter(item =>
      item.file.name.toLowerCase().includes(search.toLowerCase())
    );
    if (operation === "merge-pdf") return filtered;
    return filtered.sort((a, b) => {
      if (sortBy === "size") return b.file.size - a.file.size;
      if (sortBy === "date") return b.file.lastModified - a.file.lastModified;
      return a.file.name.localeCompare(b.file.name);
    });
  }, [items, search, sortBy, operation]);

  useEffect(() => {
    let cancelled = false;
    const urls: Record<string, string> = {};

    async function createPreviews() {
      for (const item of items) {
        if (cancelled) break;

        if (item.file.type.startsWith("image/")) {
          urls[item.id] = URL.createObjectURL(item.file);
          continue;
        }

        if (item.file.name.toLowerCase().endsWith(".pdf")) {
          try {
            const pdfjs = await import("pdfjs-dist");
            const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
            pdfjs.GlobalWorkerOptions.workerSrc = worker.default;

            const data = new Uint8Array(await item.file.arrayBuffer());
            const task = pdfjs.getDocument({ data });
            const pdf = await task.promise;
            const page = await pdf.getPage(1);
            const viewport = page.getViewport({ scale: 0.35 });
            const canvas = document.createElement("canvas");
            canvas.width = Math.ceil(viewport.width);
            canvas.height = Math.ceil(viewport.height);
            const context = canvas.getContext("2d");

            if (context) {
              await page.render({ canvas, canvasContext: context, viewport }).promise;
              urls[item.id] = canvas.toDataURL("image/jpeg", 0.75);
            }

            canvas.width = 1;
            canvas.height = 1;
            await task.destroy().catch(() => undefined);
          } catch {
            // Keep the document icon when a PDF cannot be previewed.
          }
        }
      }

      if (!cancelled) setPreviewUrls(urls);
      else Object.values(urls).forEach(url => {
        if (url.startsWith("blob:")) URL.revokeObjectURL(url);
      });
    }

    createPreviews();

    return () => {
      cancelled = true;
      Object.values(urls).forEach(url => {
        if (url.startsWith("blob:")) URL.revokeObjectURL(url);
      });
    };
  }, [items]);

  function clearResults() {
    setResults([]);
    setMessage("");
  }

  function selectOperation(id: ConversionId) {
    setOperation(id);
    setShowToolWorkspace(true);
    setItems([]);
    setSelected([]);
    setError("");
    setMessage("");
    setResults([]);
    setProgress(null);
    setPageNumbers("");
  }

  function handleFiles(selectedFiles: FileList | File[] | null) {
    if (!selectedFiles) return;

    const incoming = Array.from(selectedFiles);
    const existing = isMultiple ? items.map(item => item.file) : [];

    const unique = incoming.filter(file =>
      !existing.some(old =>
        old.name === file.name &&
        old.size === file.size &&
        old.lastModified === file.lastModified
      )
    );

    const combined = isMultiple
      ? [...existing, ...unique]
      : unique.slice(0, 1);

    const validation = validateFiles(combined, acceptedTypes[operation], 100);

    if (validation) {
      setError(validation);
      return;
    }

    setItems(combined.map(file => ({
      id: makeId(),
      file,
      status: "pending"
    })));
    setSelected([]);
    clearResults();
    setError("");
  }

  function reorderFile(sourceId: string, targetId: string) {
    if (sourceId === targetId) return;
    setItems(old => {
      const next = [...old];
      const from = next.findIndex(item => item.id === sourceId);
      const to = next.findIndex(item => item.id === targetId);
      if (from < 0 || to < 0) return old;
      const moved = next.splice(from, 1)[0];
      next.splice(to, 0, moved);
      return next;
    });
    clearResults();
  }

  function removeFile(id: string) {
    setItems(old => old.filter(item => item.id !== id));
    setSelected(old => old.filter(value => value !== id));
    clearResults();
  }

  function removeSelected() {
    setItems(old => old.filter(item => !selected.includes(item.id)));
    setSelected([]);
    clearResults();
  }

  function toggleAll() {
    setSelected(
      selected.length === visibleItems.length
        ? []
        : visibleItems.map(item => item.id)
    );
  }

  function resetWorkspace() {
    setItems([]);
    setSelected([]);
    setResults([]);
    setError("");
    setMessage("");
    setSearch("");
    setPageNumbers("");
    setProgress(null);
  }

  async function convertSingle(item: ManagedFile) {
    const validation = validateFiles(
      [item.file],
      acceptedTypes[operation],
      100
    );

    if (validation) throw new Error(validation);

    let selectedPages: number[] | undefined;

    if (operation === "split-pdf" && pageNumbers.trim()) {
      const parsed: number[] = [];
      const tokens = pageNumbers.split(",").map(value => value.trim()).filter(Boolean);
      for (const token of tokens) {
        const parts = token.split("-").map(value => value.trim());
        if (parts.length === 2 && parts.every(value => /^\\d+$/.test(value))) {
          const start = Number(parts[0]);
          const end = Number(parts[1]);
          if (start < 1 || end < start) throw new Error(`Invalid page range: ${token}`);
          for (let page = start; page <= end; page++) parsed.push(page);
        } else if (parts.length === 1 && /^\\d+$/.test(parts[0]) && Number(parts[0]) >= 1) {
          parsed.push(Number(parts[0]));
        } else {
          throw new Error(`Invalid page selection: ${token}. Use values like 1-3,5,8-10.`);
        }
      }
      selectedPages = [...new Set(parsed)];
    }

    const { runPdfConversion } = await import("./converter/pdfEngine");

    const result = await runPdfConversion(
      {
        operation,
        files: [item.file],
        options: { rotation, pageNumbers: selectedPages, watermarkText, watermarkFontSize, watermarkOpacity, watermarkRotation, watermarkColor, watermarkPosition, pageNumberStart, pageNumberPrefix, pageNumberSuffix, pageNumberFontSize, pageNumberColor, pageNumberVertical, pageNumberAlign }
      },
      update => {
        setProgress(update);
        setItems(old => old.map(current =>
          current.id === item.id
            ? {
                ...current,
                status: "processing",
                progress: update.total
                  ? Math.round(update.current / update.total * 100)
                  : 0
              }
            : current
        ));
      }
    );

    if (!result.success) throw new Error(result.message);
    return result.files;
  }

  async function handleConvert(retryIds?: string[]) {
    setError("");
    setMessage("");
    setResults([]);

    const targets = items.filter(item =>
      retryIds ? retryIds.includes(item.id) : true
    );

    if (!targets.length) {
      setError("Add files before converting.");
      return;
    }

    if (isMultiple && !retryIds && operation !== "watermark-pdf") {
      const validation = validateFiles(files, acceptedTypes[operation], 100);
      if (validation) {
        setError(validation);
        return;
      }
    }

    setBusy(true);
    const completed: ConvertedFile[] = [];
    let failures = 0;
    let historyJobId: string | null = null;

    try {
      try {
        historyJobId = await createConversionJob({
          toolId: operation,
          toolName: selectedOption?.name ?? operation,
          inputNames: targets.map(item => item.file.name)
        });
        await updateConversionJob(historyJobId, { status: "processing" });
      } catch (historyError) {
        console.error("Could not start conversion history record:", historyError);
      }
      if (isMultiple && !retryIds) {
        setItems(old => old.map(item => ({ ...item, status: "processing", progress: 0 })));
        const { runPdfConversion } = await import("./converter/pdfEngine");

        const result = await runPdfConversion(
          {
            operation,
            files,
            options: { rotation, watermarkText, watermarkFontSize, watermarkOpacity, watermarkRotation, watermarkColor, watermarkPosition }
          },
          update => {
            setProgress(update);
            setItems(old => old.map(item => ({
              ...item,
              status: "processing",
              progress: update.total
                ? Math.round(update.current / update.total * 100)
                : 0
            })));
          }
        );

        if (!result.success) throw new Error(result.message);
        completed.push(...result.files);
        setItems(old => old.map(item => ({
          ...item, status: "success", progress: 100
        })));
      } else {
        for (const item of targets) {
          setItems(old => old.map(current =>
            current.id === item.id
              ? { ...current, status: "processing", progress: 0, error: undefined }
              : current
          ));

          try {
            const output = await convertSingle(item);
            completed.push(...output);
            setItems(old => old.map(current =>
              current.id === item.id
                ? { ...current, status: "success", progress: 100 }
                : current
            ));
          } catch (err) {
            failures++;
            setItems(old => old.map(current =>
              current.id === item.id
                ? {
                    ...current,
                    status: "failed",
                    error: err instanceof Error ? err.message : "Conversion failed."
                  }
                : current
            ));
          }
        }
      }

      setResults(old => [...old, ...completed]);
      if (historyJobId) {
        await updateConversionJob(historyJobId, {
          status: failures ? (completed.length ? "completed" : "failed") : "completed",
          outputs: completed.map(file => ({
            fileName: file.fileName,
            mimeType: file.mimeType,
            size: file.size,
            blob: file.blob
          })),
          error: failures ? `${failures} input file(s) failed.` : undefined,
          completedAt: Date.now()
        }).catch(historyError => console.error("Could not save conversion outputs to history:", historyError));
      }

      if (failures) {
        setMessage(`${completed.length} output(s) created. ${failures} file(s) failed. Retry is available.`);
      } else {
        setMessage(`Conversion completed. ${completed.length} output file(s) created.`);
      }
    } catch (err) {
      if (historyJobId) {
        await updateConversionJob(historyJobId, {
          status: "failed",
          error: err instanceof Error ? err.message : "Conversion failed.",
          completedAt: Date.now()
        }).catch(historyError => console.error("Could not update failed conversion history:", historyError));
      }
      setError(err instanceof Error ? err.message : "Conversion failed.");
      setItems(old => old.map(item =>
        item.status === "processing"
          ? { ...item, status: "failed", error: "Conversion failed." }
          : item
      ));
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  async function downloadAllZip() {
    if (!results.length) return;

    const zip = new JSZip();
    results.forEach((file, index) => {
      zip.file(file.fileName || `converted-${index + 1}`, file.blob);
    });

    const blob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "StatementAI-Converted-Files.zip";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const failedItems = items.filter(item => item.status === "failed");

  return (
    <div className="converter-page">
      <style>{`
        .sa-file-manager{margin:22px 0;padding:18px;border:1px solid var(--sa-border,#34364a);border-radius:16px;background:var(--sa-card,#1b1d34);color:var(--sa-text,#f5f5fa)}
        .sa-manager-heading,.sa-manager-tools,.sa-bulk-tools{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:14px}
        .sa-manager-heading h3{margin:0 0 4px}.sa-muted{color:var(--sa-muted,#a7a9ba);font-size:12px}
        .sa-manager-tools button,.sa-manager-tools select,.sa-manager-heading button,.sa-bulk-tools button{min-height:38px;padding:8px 11px;border:1px solid var(--sa-border,#45475d);border-radius:9px;background:transparent;color:inherit;cursor:pointer}
        .sa-search{display:flex;align-items:center;gap:8px;flex:1;min-width:170px;padding:0 10px;border:1px solid var(--sa-border,#45475d);border-radius:9px}
        .sa-search input{width:100%;min-height:38px;border:0;outline:0;background:transparent;color:inherit}
        .sa-file-list,.sa-file-grid{display:grid;gap:10px}.sa-file-grid{grid-template-columns:repeat(auto-fill,minmax(190px,1fr))}
        .sa-file-card{display:flex;align-items:center;gap:10px;min-width:0;padding:11px;border:1px solid var(--sa-border,#45475d);border-radius:12px;background:var(--sa-bg,#111323)}
        .sa-file-grid .sa-file-card{flex-direction:column;align-items:stretch;position:relative;min-height:190px}
        .sa-file-preview{display:grid;place-items:center;width:58px;height:58px;overflow:hidden;border-radius:8px;background:var(--sa-card,#24263d);flex:0 0 auto}
        .sa-file-preview img{width:100%;height:100%;object-fit:contain}
        .sa-file-check,.sa-file-remove{display:grid;place-items:center;border:0;background:transparent;color:inherit;cursor:pointer;flex:0 0 auto}
        .sa-file-details{display:flex;flex:1;min-width:0;flex-direction:column;gap:3px}
        .sa-file-details strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        .sa-file-grid .sa-file-details strong{white-space:normal;overflow-wrap:anywhere}
        .sa-status{font-size:11px;font-weight:700}.sa-status.success{color:#22c55e}.sa-status.failed{color:#ef4444}.sa-status.processing{color:#a78bfa}
        .sa-progress{height:5px;background:#7773;border-radius:8px;overflow:hidden;margin-top:5px}.sa-progress span{display:block;height:100%;background:var(--sa-accent,#8b5cf6)}
        .sa-file-grid .sa-file-check{position:absolute;top:10px;left:10px}.sa-file-grid .sa-file-remove{position:absolute;top:10px;right:10px}
        .converter-dropzone.dragging{border-color:var(--sa-accent,#8b5cf6);background:var(--sa-accent-soft,rgba(139,92,246,.12))}
        @media(max-width:600px){.sa-file-manager{padding:12px}.sa-manager-tools{display:grid;grid-template-columns:1fr 1fr}.sa-search{grid-column:1/-1}.sa-file-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.sa-file-card{gap:7px;padding:8px}.sa-file-preview{width:42px;height:42px}.sa-file-details strong{font-size:12px}}
      `}</style>

      <header className="converter-header">
        <button className="converter-back" onClick={onBack}>
          <ArrowLeft size={18} /> Dashboard
        </button>
        <div className="converter-heading">
          <div className="converter-logo"><FileText size={23} /></div>
          <div>
            <h1>{isDedicatedTool ? selectedOption?.name : "StatementAI Converter"}</h1>
            <p>{isDedicatedTool ? selectedOption?.description : "Convert and manage documents in your browser."}</p>
          </div>
        </div>
        <button className="converter-reset" onClick={resetWorkspace} disabled={busy}>
          <X size={16} /> Clear
        </button>
      </header>

      <main className="converter-main">
        {!isDedicatedTool && !showToolWorkspace && <section className="converter-intro">
          <span className="converter-eyebrow">DOCUMENT CONVERSION</span>
          <h2>What would you like to convert?</h2>
          <p>Select a conversion, add your files and start converting.</p>
        </section>}

        {!isDedicatedTool && !showToolWorkspace && <section className="converter-grid">
          {workspaceOptions.map(option => {
            const Icon = icons[option.id];
            return (
              <button
                key={option.id}
                className={`converter-card tone-${option.id} ${operation === option.id ? "active" : ""}`}
                onClick={() => selectOperation(option.id)}
                disabled={busy}
              >
                <span className="converter-card-icon"><Icon size={23} /></span>
                <strong>{option.name}</strong>
                <span>{option.description}</span>
                <ArrowRight size={17} className="converter-card-arrow" />
              </button>
            );
          })}
        </section>}

        {(isDedicatedTool || showToolWorkspace) && <section className="converter-work-area">
          <div className="converter-work-heading">
            <div>
              <span className="converter-eyebrow">SELECTED TOOL</span>
              <h2>{selectedOption?.name}</h2>
              <p>{selectedOption?.description}</p>
            </div>
          </div>

          <input
            ref={inputRef}
            type="file"
            hidden
            multiple={isMultiple}
            accept={acceptedTypes[operation].map(type => `.${type}`).join(",")}
            onChange={event => {
              handleFiles(event.target.files);
              event.target.value = "";
            }}
          />

          <div
            className={`converter-dropzone ${dragging ? "dragging" : ""}`}
            role="button"
            tabIndex={0}
            onClick={() => inputRef.current?.click()}
            onKeyDown={event => {
              if (event.key === "Enter" || event.key === " ") inputRef.current?.click();
            }}
            onDragOver={event => { event.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={event => {
              event.preventDefault();
              setDragging(false);
              handleFiles(event.dataTransfer.files);
            }}
          >
            <span className="converter-upload-icon"><UploadCloud size={30} /></span>
            <strong>Drag and drop files here</strong>
            <span>or choose files from your device</span>
            <span>Supported: {acceptedTypes[operation].join(", ").toUpperCase()}</span>
            <span className="converter-browse">Browse files</span>
          </div>

          {items.length > 0 && (
            <section className="sa-file-manager">
              <div className="sa-manager-heading">
                <div>
                  <h3>Files ({items.length})</h3>
                  <span className="sa-muted">
                    {formatFileSize(items.reduce((sum, item) => sum + item.file.size, 0))} total
                  </span>
                </div>
                <button onClick={resetWorkspace} disabled={busy}>Clear all</button>
              </div>

              {operation === "merge-pdf" && <p className="sa-muted">Drag PDF cards to set the merge order. The first file becomes the first section of the merged PDF.</p>}{operation === "watermark-pdf" && <p className="sa-muted">Batch mode: the same watermark settings will be applied to every selected PDF. Each file produces its own watermarked PDF.</p>}
              <div className="sa-manager-tools">
                <label className="sa-search">
                  <Search size={17} />
                  <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search files..." />
                </label>
                <select value={sortBy} onChange={event => setSortBy(event.target.value as "name" | "size" | "date")}>
                  <option value="name">Sort: Name</option>
                  <option value="size">Sort: Size</option>
                  <option value="date">Sort: Date</option>
                </select>
                <button onClick={() => setView("grid")} title="Grid view"><Grid3X3 size={17} /></button>
                <button onClick={() => setView("list")} title="List view"><List size={17} /></button>
              </div>

              <div className="sa-bulk-tools">
                <button onClick={toggleAll} disabled={busy}>
                  {selected.length === visibleItems.length ? <CheckSquare size={17} /> : <Square size={17} />}
                  Select all ({selected.length})
                </button>
                <button onClick={removeSelected} disabled={busy || selected.length === 0}>
                  <Trash2 size={17} /> Remove selected
                </button>
              </div>

              <div className={view === "grid" ? "sa-file-grid" : "sa-file-list"}>
                {visibleItems.map(item => (
                  <div className="sa-file-card" key={item.id} draggable={operation === "merge-pdf" && !busy} onDragStart={() => setDraggedItemId(item.id)} onDragOver={event => { if (operation === "merge-pdf") event.preventDefault(); }} onDrop={event => { event.preventDefault(); if (operation === "merge-pdf" && draggedItemId) reorderFile(draggedItemId, item.id); setDraggedItemId(null); }} onDragEnd={() => setDraggedItemId(null)}>
                    <button className="sa-file-check" onClick={() =>
                      setSelected(old => old.includes(item.id)
                        ? old.filter(id => id !== item.id)
                        : [...old, item.id])
                    } disabled={busy} title="Select file">
                      {selected.includes(item.id) ? <CheckSquare size={19} /> : <Square size={19} />}
                    </button>

                    <div className="sa-file-preview">
                      {previewUrls[item.id]
                        ? <img src={previewUrls[item.id]} alt={`Preview of ${item.file.name}`} />
                        : <FileText size={27} />}
                    </div>

                    <div className="sa-file-details">
                      <strong title={item.file.name}>{item.file.name}</strong>
                      <span className="sa-muted">{formatFileSize(item.file.size)}</span>
                      <span className={`sa-status ${item.status}`}>
                        {item.status === "pending" ? "Ready" : item.status.toUpperCase()}
                      </span>
                      {item.status === "processing" && (
                        <div className="sa-progress"><span style={{ width: `${item.progress ?? 0}%` }} /></div>
                      )}
                      {item.error && <span className="sa-status failed">{item.error}</span>}
                    </div>

                    {item.status === "failed" && !isMultiple && (
                      <button className="sa-file-remove" disabled={busy} title="Retry conversion" onClick={() => handleConvert([item.id])}>
                        <RefreshCw size={17} />
                      </button>
                    )}
                    <button className="sa-file-remove" onClick={() => removeFile(item.id)} disabled={busy} title="Remove file">
                      <X size={17} />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {operation === "rotate-pdf" && (
            <div className="converter-option">
              <label htmlFor="rotation">Rotation angle</label>
              <select id="rotation" value={rotation} onChange={event => setRotation(Number(event.target.value))}>
                <option value={90}>90 degrees</option>
                <option value={180}>180 degrees</option>
                <option value={270}>270 degrees</option>
              </select>
            </div>
          )}

          {operation === "watermark-pdf" && (
            <div className="converter-option">
              <label htmlFor="watermark-text">Watermark text</label>
              <input id="watermark-text" value={watermarkText} onChange={event => setWatermarkText(event.target.value)} maxLength={100} placeholder="Example: CONFIDENTIAL" />
              <label htmlFor="watermark-size">Font size: {watermarkFontSize}px</label>
              <input id="watermark-size" type="range" min={12} max={100} value={watermarkFontSize} onChange={event => setWatermarkFontSize(Number(event.target.value))} />
              <label htmlFor="watermark-opacity">Opacity: {Math.round(watermarkOpacity * 100)}%</label>
              <input id="watermark-opacity" type="range" min={5} max={80} value={Math.round(watermarkOpacity * 100)} onChange={event => setWatermarkOpacity(Number(event.target.value) / 100)} />
              <label htmlFor="watermark-rotation">Rotation</label>
              <select id="watermark-rotation" value={watermarkRotation} onChange={event => setWatermarkRotation(Number(event.target.value))}>
                <option value={0}>Horizontal</option><option value={-45}>Diagonal -45°</option><option value={45}>Diagonal 45°</option>
              </select>
              <label htmlFor="watermark-color">Text color</label>
              <input id="watermark-color" type="color" value={watermarkColor} onChange={event => setWatermarkColor(event.target.value)} />
              <label htmlFor="watermark-position">Position</label>
              <select id="watermark-position" value={watermarkPosition} onChange={event => setWatermarkPosition(event.target.value as "center" | "top" | "bottom")}>
                <option value="center">Center</option><option value="top">Top</option><option value="bottom">Bottom</option>
              </select>
            </div>
          )}

          {operation === "page-numbers" && (
            <div className="converter-option">
              <label htmlFor="number-start">Starting number</label>
              <input id="number-start" type="number" min={1} max={999999} value={pageNumberStart} onChange={event => setPageNumberStart(Math.max(1, Number(event.target.value) || 1))} />
              <label htmlFor="number-prefix">Prefix (optional)</label>
              <input id="number-prefix" value={pageNumberPrefix} maxLength={20} onChange={event => setPageNumberPrefix(event.target.value)} placeholder="Example: Page " />
              <label htmlFor="number-suffix">Suffix (optional)</label>
              <input id="number-suffix" value={pageNumberSuffix} maxLength={20} onChange={event => setPageNumberSuffix(event.target.value)} placeholder="Example:  / 20" />
              <label htmlFor="number-size">Font size</label>
              <input id="number-size" type="number" min={8} max={48} value={pageNumberFontSize} onChange={event => setPageNumberFontSize(Math.min(48, Math.max(8, Number(event.target.value) || 12)))} />
              <label htmlFor="number-color">Text color</label>
              <input id="number-color" type="color" value={pageNumberColor} onChange={event => setPageNumberColor(event.target.value)} />
              <label htmlFor="number-vertical">Vertical position</label>
              <select id="number-vertical" value={pageNumberVertical} onChange={event => setPageNumberVertical(event.target.value as "top" | "bottom")}><option value="bottom">Bottom</option><option value="top">Top</option></select>
              <label htmlFor="number-align">Alignment</label>
              <select id="number-align" value={pageNumberAlign} onChange={event => setPageNumberAlign(event.target.value as "left" | "center" | "right")}><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></select>
            </div>
          )}

          {operation === "split-pdf" && (
            <div className="converter-option">
              <label htmlFor="pages">Page numbers (optional)</label>
              <input id="pages" value={pageNumbers} onChange={event => setPageNumbers(event.target.value)} placeholder="Example: 1-3, 5, 8-10" />
              <span>Enter page numbers and ranges. Leave blank to export every page separately.</span>
            </div>
          )}

          {error && <div className="converter-alert error">{error}</div>}
          {message && <div className="converter-alert success"><CheckCircle2 size={18} />{message}</div>}

          {busy && (
            <div className="converter-progress">
              <LoaderCircle className="spin" size={20} />
              <span>{progress?.message ?? "Preparing conversion..."}</span>
              {progress && <strong>{progress.current} / {progress.total}</strong>}
            </div>
          )}

          <button className="converter-run" onClick={() => handleConvert()} disabled={busy || items.length === 0}>
            {busy ? <LoaderCircle className="spin" size={18} /> : <ArrowRight size={18} />}
            {busy ? "Processing..." : operation === "merge-pdf" ? "Merge PDFs" : operation === "watermark-pdf" ? (items.length > 1 ? "Watermark all PDFs" : "Add watermark") : operation === "page-numbers" ? "Add page numbers" : "Convert now"}
          </button>

          {failedItems.length > 0 && (!isMultiple || operation === "watermark-pdf") && (
            <button className="converter-download-all" disabled={busy} onClick={() => handleConvert(failedItems.map(item => item.id))}>
              <RefreshCw size={17} /> Retry failed files ({failedItems.length})
            </button>
          )}

          {results.length > 0 && (
            <div className="converter-results">
              <h3>Converted files ({results.length})</h3>
              {results.map((file, index) => (
                <div className="converter-file" key={`${file.fileName}-${index}`}>
                  <CheckCircle2 size={20} />
                  <div><strong>{file.fileName}</strong><span>{formatFileSize(file.size)}</span></div>
                  <button onClick={() => downloadConvertedFile(file)} title="Download file"><Download size={18} /></button>
                </div>
              ))}
              <button className="converter-download-all" onClick={downloadAllZip}>
                <Download size={17} /> Download all as ZIP
              </button>
              <button className="converter-download-all" onClick={() => results.forEach(downloadConvertedFile)}>
                <Download size={17} /> Download files individually
              </button>
            </div>
          )}

          <p className="converter-privacy-note">
            <CheckCircle2 size={15} />
            Files are processed locally in your browser by this converter.
          </p>
        </section>}
      </main>
    </div>
  );
}
