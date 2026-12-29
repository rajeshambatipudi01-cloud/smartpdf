import { useRef, useState } from "react";

type OutputFormat = "image/jpeg" | "image/png" | "image/webp";

type ConvertedImage = {
  id: string;
  name: string;
  url: string;
  size: number;
};

export default function ImageConverter({
  onBack,
  initialFormat,
  sourceFormat,
}: {
  onBack: () => void;
  initialFormat?: OutputFormat;
  sourceFormat?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [format, setFormat] = useState<OutputFormat>(initialFormat ?? "image/jpeg");
  const [quality, setQuality] = useState(90);
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");
  const [results, setResults] = useState<ConvertedImage[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const formatName = (value: OutputFormat) =>
    value === "image/jpeg" ? "JPG" :
    value === "image/png" ? "PNG" : "WEBP";

  const convert = async () => {
    if (!files.length) {
      setError("Please select one or more images.");
      return;
    }

    setBusy(true);
    setError("");
    setResults([]);

    const converted: ConvertedImage[] = [];

    try {
      for (const file of files) {
        let source: Blob = file;

        if (/\.heic$/i.test(file.name) ||
            /\.heif$/i.test(file.name) ||
            file.type === "image/heic" ||
            file.type === "image/heif") {
          const heic2any = (await import("heic2any")).default;
          const decoded = await heic2any({
            blob: file,
            toType: "image/jpeg",
            quality: quality / 100,
          });
          source = Array.isArray(decoded) ? decoded[0] : decoded;
        }

        const sourceUrl = URL.createObjectURL(source);

        try {
          const image = new Image();
          image.src = sourceUrl;

          await new Promise<void>((resolve, reject) => {
            image.onload = () => resolve();
            image.onerror = () => reject(
              new Error(`Cannot read ${file.name}`)
            );
          });

          const targetWidth = width ? Number(width) : image.naturalWidth;
          const targetHeight = height ? Number(height) : image.naturalHeight;

          if (
            !Number.isFinite(targetWidth) ||
            !Number.isFinite(targetHeight) ||
            targetWidth < 1 ||
            targetHeight < 1
          ) {
            throw new Error("Enter valid resize dimensions.");
          }

          const canvas = document.createElement("canvas");
          canvas.width = targetWidth;
          canvas.height = targetHeight;

          const context = canvas.getContext("2d");
          if (!context) throw new Error("Canvas is unavailable.");

          if (format === "image/jpeg") {
            context.fillStyle = "#ffffff";
            context.fillRect(0, 0, targetWidth, targetHeight);
          }

          context.drawImage(image, 0, 0, targetWidth, targetHeight);

          const blob = await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob(
              result => result
                ? resolve(result)
                : reject(new Error(`Conversion failed: ${file.name}`)),
              format,
              quality / 100
            );
          });

          const extension =
            format === "image/jpeg" ? "jpg" :
            format === "image/png" ? "png" : "webp";

          converted.push({
            id: `${Date.now()}-${Math.random()}`,
            name: `${file.name.replace(/\.[^.]+$/, "")}.${extension}`,
            url: URL.createObjectURL(blob),
            size: blob.size,
          });

          canvas.width = 0;
          canvas.height = 0;
        } finally {
          URL.revokeObjectURL(sourceUrl);
        }
      }

      setResults(converted);
    } catch (err) {
      converted.forEach(item => URL.revokeObjectURL(item.url));
      setError(err instanceof Error ? err.message : "Conversion failed.");
    } finally {
      setBusy(false);
    }
  };


  const createImagePdf = async () => {
    if (!files.length) {
      setError("Select images before creating a PDF.");
      return;
    }

    setBusy(true);
    setError("");

    try {
      const { PDFDocument } = await import("pdf-lib");
      const pdf = await PDFDocument.create();

      for (const file of files) {
        let source: Blob = file;

        if (/\\.(heic|heif)$/i.test(file.name) ||
            file.type === "image/heic" || file.type === "image/heif") {
          const heic2any = (await import("heic2any")).default;
          const decoded = await heic2any({
            blob: file,
            toType: "image/png",
          });
          source = Array.isArray(decoded) ? decoded[0] : decoded;
        }

        const url = URL.createObjectURL(source);

        try {
          const image = new Image();
          image.src = url;

          await new Promise<void>((resolve, reject) => {
            image.onload = () => resolve();
            image.onerror = () => reject(
              new Error("Cannot read " + file.name)
            );
          });

          const canvas = document.createElement("canvas");
          canvas.width = image.naturalWidth;
          canvas.height = image.naturalHeight;

          const context = canvas.getContext("2d");
          if (!context) throw new Error("Canvas unavailable.");

          context.drawImage(image, 0, 0);

          const blob = await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob(result => result
              ? resolve(result)
              : reject(new Error("Image conversion failed.")), "image/png");
          });

          const bytes = await blob.arrayBuffer();
          const embedded = await pdf.embedPng(bytes);
          const page = pdf.addPage([
            embedded.width * 0.75,
            embedded.height * 0.75
          ]);

          page.drawImage(embedded, {
            x: 0,
            y: 0,
            width: page.getWidth(),
            height: page.getHeight()
          });

          canvas.width = 0;
          canvas.height = 0;
        } finally {
          URL.revokeObjectURL(url);
        }
      }

      const bytes = await pdf.save();
      const pdfBuffer = new ArrayBuffer(bytes.byteLength);
      new Uint8Array(pdfBuffer).set(bytes);
      const pdfBlob = new Blob([pdfBuffer], { type: "application/pdf" });
      const url = URL.createObjectURL(pdfBlob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "SmartPDF-Images.pdf";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "PDF creation failed.");
    } finally {
      setBusy(false);
    }
  };

  const downloadAll = () => {
    results.forEach(item => {
      const link = document.createElement("a");
      link.href = item.url;
      link.download = item.name;
      link.click();
    });
  };

  return (
    <section className="recent-section image-converter-page">
      <div className="section-heading">
        <div>
          <h1>Image Converter</h1>
          <p>Convert images between JPG, PNG, WEBP and HEIC formats.</p>
        </div>
        <button className="secondary-button" onClick={onBack}>
          Back to dashboard
        </button>
      </div>

      <div className="image-converter-card">
        <h3>Select images</h3>
        <p>Supports JPG, JPEG, PNG, WEBP, BMP, HEIC and HEIF.</p>

        <input
          ref={inputRef}
          type="file"
          accept={sourceFormat ? `.${sourceFormat.toLowerCase()}` : "image/*,.heic,.heif,.bmp"}
          multiple
          hidden
          onChange={event => {
            setFiles(Array.from(event.target.files || []));
            setResults(previous => {
              previous.forEach(item => URL.revokeObjectURL(item.url));
              return [];
            });
            setError("");
          }}
        />

        <button
          className="secondary-button"
          onClick={() => inputRef.current?.click()}
        >
          Choose images
        </button>

        <p>{files.length} image(s) selected</p>

        {files.map(file => (
          <div key={`${file.name}-${file.lastModified}`}>
            {file.name} — {(file.size / 1024).toFixed(1)} KB
          </div>
        ))}

        <div className="image-converter-options">
          <label className="image-converter-field">
            Output format
            <select
              value={format}
              onChange={event =>
                setFormat(event.target.value as OutputFormat)
              }
              style={{ display: "block", padding: 10, marginTop: 6 }}
            >
              <option value="image/jpeg">JPG</option>
              <option value="image/png">PNG</option>
              <option value="image/webp">WEBP</option>
            </select>
          </label>

          <label className="image-converter-field image-quality-field">
            Quality: {quality}%
            <input
              type="range"
              min="10"
              max="100"
              value={quality}
              onChange={event => setQuality(Number(event.target.value))}
              style={{ display: "block", marginTop: 12 }}
            />
          </label>

          <label className="image-converter-field">
            Width (optional)
            <input
              type="number"
              min="1"
              placeholder="Original"
              value={width}
              onChange={event => setWidth(event.target.value)}
              style={{ display: "block", padding: 9, marginTop: 6, width: 120 }}
            />
          </label>

          <label className="image-converter-field">
            Height (optional)
            <input
              type="number"
              min="1"
              placeholder="Original"
              value={height}
              onChange={event => setHeight(event.target.value)}
              style={{ display: "block", padding: 9, marginTop: 6, width: 120 }}
            />
          </label>
        </div>

        <button
          className="primary-button image-converter-action"
          disabled={busy || files.length === 0}
          onClick={convert}
          style={{ marginTop: 24 }}
        >
          {busy ? "Converting..." : `Convert to ${formatName(format)}`}
        </button>

        <button
          className="secondary-button image-converter-action image-pdf-action"
          disabled={busy || files.length === 0}
          onClick={createImagePdf}
          style={{ marginTop: 12, marginLeft: 10 }}
        >
          Create PDF from images
        </button>

        {error && (
          <p role="alert" style={{ color: "#b42318" }}>{error}</p>
        )}

        {results.length > 0 && (
          <div style={{ marginTop: 26 }}>
            <h3>Converted images ({results.length})</h3>

            <button className="secondary-button" onClick={downloadAll}>
              Download all
            </button>

            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))",
              gap: 16,
              marginTop: 16
            }}>
              {results.map(item => (
                <div key={item.id} style={{
                  border: "1px solid var(--border, #ddd)",
                  borderRadius: 10,
                  padding: 12
                }}>
                  <img
                    src={item.url}
                    alt={item.name}
                    style={{
                      width: "100%",
                      height: 150,
                      objectFit: "contain"
                    }}
                  />
                  <p style={{ overflowWrap: "anywhere" }}>{item.name}</p>
                  <small>{(item.size / 1024).toFixed(1)} KB</small>
                  <p>
                    <a href={item.url} download={item.name}>Download</a>
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
