
import { useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  FileText,
  Files,
  Image as ImageIcon,
  LoaderCircle,
  RotateCw,
  Scissors,
  UploadCloud,
  X
} from "lucide-react";

import { conversionOptions } from "./converter/conversionRegistry";

import {
  downloadConvertedFile,
  formatFileSize,
  validateFiles
} from "./converter/fileUtils";

import type {
  ConversionId,
  ConversionProgress,
  ConvertedFile
} from "./converter/types";

type Props = {
  onBack: () => void;
};

const icons = {
  "pdf-to-txt": FileText,
  "pdf-to-docx": FileText,
  "pdf-to-xlsx": Files,
  "pdf-to-images": ImageIcon,
  "docx-to-pdf": FileText,
  "xlsx-to-pdf": Files,
  "images-to-pdf": ImageIcon,
  "merge-pdf": Files,
  "split-pdf": Scissors,
  "rotate-pdf": RotateCw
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
  "rotate-pdf": ["pdf"]
};

export default function ConverterWorkspace({ onBack }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);

  const [operation, setOperation] = useState<ConversionId>("pdf-to-txt");
  const [files, setFiles] = useState<File[]>([]);
  const [imageFormat, setImageFormat] = useState<"png" | "jpeg">("png");
  const [rotation, setRotation] = useState(90);
  const [pageNumbers, setPageNumbers] = useState("");
  const [progress, setProgress] = useState<ConversionProgress | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [results, setResults] = useState<ConvertedFile[]>([]);

  const selectedOption = conversionOptions.find(
    item => item.id === operation
  );

  const isMultiple = operation === "merge-pdf" || operation === "images-to-pdf";

  function selectOperation(id: ConversionId) {
    setOperation(id);
    setFiles([]);
    setResults([]);
    setError("");
    setMessage("");
    setProgress(null);
    setPageNumbers("");
  }

  function handleFiles(selected: FileList | null) {
    if (!selected) return;

    const incoming = Array.from(selected);
    const combined = isMultiple ? [...files, ...incoming] : incoming.slice(0, 1);
    const validation = validateFiles(
      combined,
      acceptedTypes[operation],
      100
    );

    if (validation) {
      setError(validation);
      return;
    }

    setFiles(combined);
    setResults([]);
    setError("");
    setMessage("");
  }

  function removeFile(index: number) {
    setFiles(old => old.filter((_, i) => i !== index));
    setResults([]);
  }

  async function handleConvert() {
    setError("");
    setMessage("");
    setResults([]);

    const validation = validateFiles(
      files,
      acceptedTypes[operation],
      100
    );

    if (validation) {
      setError(validation);
      return;
    }

    let selectedPages: number[] | undefined;

    if (operation === "split-pdf" && pageNumbers.trim()) {
      const parsed = pageNumbers
        .split(",")
        .map(value => Number(value.trim()));

      if (
        parsed.some(value => !Number.isInteger(value) || value < 1)
      ) {
        setError("Enter valid page numbers, separated by commas. Example: 1,2,4");
        return;
      }

      selectedPages = parsed;
    }

    try {
      setBusy(true);
      setProgress(null);

      const { runPdfConversion } = await import("./converter/pdfEngine");

      const result = await runPdfConversion(
        {
          operation,
          files,
          options: {
            imageFormat,
            rotation,
            pageNumbers: selectedPages
          }
        },
        update => setProgress(update)
      );

      if (!result.success) {
        setError(result.message);
        return;
      }

      setResults(result.files);
      setMessage(result.message);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Conversion failed."
      );
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  function resetWorkspace() {
    setFiles([]);
    setResults([]);
    setError("");
    setMessage("");
    setPageNumbers("");
    setProgress(null);
  }

  return (
    <div className="converter-page">
      <header className="converter-header">
        <button className="converter-back" onClick={onBack}>
          <ArrowLeft size={18} />
          Dashboard
        </button>

        <div className="converter-heading">
          <div className="converter-logo">
            <FileText size={23} />
          </div>
          <div>
            <h1>StatementAI Converter</h1>
            <p>Convert and manage documents in your browser.</p>
          </div>
        </div>

        <button className="converter-reset" onClick={resetWorkspace}>
          <X size={16} />
          Clear
        </button>
      </header>

      <main className="converter-main">
        <section className="converter-intro">
          <span className="converter-eyebrow">DOCUMENT CONVERSION</span>
          <h2>What would you like to convert?</h2>
          <p>Select a tool, add your files and start converting.</p>
        </section>

        <section className="converter-grid">
          {conversionOptions.map(option => {
            const Icon = icons[option.id];

            return (
              <button
                key={option.id}
                className={`converter-card tone-${option.id} ${
  operation === option.id ? "active" : ""
}`}
                onClick={() => selectOperation(option.id)}
              >
                <span className="converter-card-icon">
                  <Icon size={23} />
                </span>
                <strong>{option.name}</strong>
                <span>{option.description}</span>
                <ArrowRight size={17} className="converter-card-arrow" />
              </button>
            );
          })}
        </section>

        <section className="converter-work-area">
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

          <button
            className="converter-dropzone"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
          >
            <span className="converter-upload-icon">
              <UploadCloud size={30} />
            </span>
            <strong>Choose your files</strong>
            <span>
              Supported: {acceptedTypes[operation].join(", ").toUpperCase()}
            </span>
            <span className="converter-browse">Browse files</span>
          </button>

          {files.length > 0 && (
            <div className="converter-file-list">
              <h3>Selected files ({files.length})</h3>

              {files.map((file, index) => (
                <div className="converter-file" key={`${file.name}-${index}`}>
                  <FileText size={20} />
                  <div>
                    <strong>{file.name}</strong>
                    <span>{formatFileSize(file.size)}</span>
                  </div>
                  <button
                    onClick={() => removeFile(index)}
                    disabled={busy}
                    title="Remove file"
                  >
                    <X size={17} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {operation === "pdf-to-images" && (
            <div className="converter-option">
              <label htmlFor="image-format">Image format</label>
              <select
                id="image-format"
                value={imageFormat}
                onChange={event =>
                  setImageFormat(event.target.value as "png" | "jpeg")
                }
              >
                <option value="png">PNG</option>
                <option value="jpeg">JPG</option>
              </select>
            </div>
          )}

          {operation === "rotate-pdf" && (
            <div className="converter-option">
              <label htmlFor="rotation">Rotation angle</label>
              <select
                id="rotation"
                value={rotation}
                onChange={event => setRotation(Number(event.target.value))}
              >
                <option value={90}>90 degrees</option>
                <option value={180}>180 degrees</option>
                <option value={270}>270 degrees</option>
              </select>
            </div>
          )}

          {operation === "split-pdf" && (
            <div className="converter-option">
              <label htmlFor="pages">Page numbers (optional)</label>
              <input
                id="pages"
                value={pageNumbers}
                onChange={event => setPageNumbers(event.target.value)}
                placeholder="Example: 1,2,4"
              />
              <span>Leave blank to export every page separately.</span>
            </div>
          )}

          {error && (
            <div className="converter-alert error">
              {error}
            </div>
          )}

          {message && (
            <div className="converter-alert success">
              <CheckCircle2 size={18} />
              {message}
            </div>
          )}

          {busy && (
            <div className="converter-progress">
              <LoaderCircle className="spin" size={20} />
              <span>
                {progress?.message ?? "Preparing conversion..."}
              </span>
              {progress && (
                <strong>
                  {progress.current} / {progress.total}
                </strong>
              )}
            </div>
          )}

          <button
            className="converter-run"
            onClick={handleConvert}
            disabled={busy || files.length === 0}
          >
            {busy ? (
              <LoaderCircle className="spin" size={18} />
            ) : (
              <ArrowRight size={18} />
            )}
            {busy ? "Converting..." : "Convert now"}
          </button>

          {results.length > 0 && (
            <div className="converter-results">
              <h3>Converted files ({results.length})</h3>

              {results.map((file, index) => (
                <div className="converter-file" key={`${file.fileName}-${index}`}>
                  <CheckCircle2 size={20} />
                  <div>
                    <strong>{file.fileName}</strong>
                    <span>{formatFileSize(file.size)}</span>
                  </div>
                  <button
                    onClick={() => downloadConvertedFile(file)}
                    title="Download file"
                  >
                    <Download size={18} />
                  </button>
                </div>
              ))}

              <button
                className="converter-download-all"
                onClick={() => results.forEach(downloadConvertedFile)}
              >
                <Download size={17} />
                Download all files
              </button>
            </div>
          )}

          <p className="converter-privacy-note">
            <CheckCircle2 size={15} />
            Files are processed locally in your browser by this converter.
          </p>
        </section>
      </main>
    </div>
  );
}
