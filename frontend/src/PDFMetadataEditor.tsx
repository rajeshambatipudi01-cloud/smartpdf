import { useRef, useState } from "react";
import { ArrowLeft, Download, FilePenLine, LoaderCircle, UploadCloud } from "lucide-react";
import { PDFDocument } from "pdf-lib";

type Props = { onBack: () => void };
type Metadata = { title: string; author: string; subject: string; keywords: string; creator: string; producer: string };

const emptyMetadata: Metadata = { title: "", author: "", subject: "", keywords: "", creator: "", producer: "" };

export default function PDFMetadataEditor({ onBack }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [metadata, setMetadata] = useState<Metadata>(emptyMetadata);
  const [created, setCreated] = useState("");
  const [modified, setModified] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadFile(next?: File) {
    if (!next) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const pdf = await PDFDocument.load(await next.arrayBuffer());
      setMetadata({
        title: pdf.getTitle() ?? "",
        author: pdf.getAuthor() ?? "",
        subject: pdf.getSubject() ?? "",
        keywords: pdf.getKeywords() ?? "",
        creator: pdf.getCreator() ?? "",
        producer: pdf.getProducer() ?? ""
      });
      setCreated(pdf.getCreationDate()?.toLocaleString() ?? "Not set");
      setModified(pdf.getModificationDate()?.toLocaleString() ?? "Not set");
      setFile(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read PDF metadata.");
    } finally { setBusy(false); }
  }

  function change(key: keyof Metadata, value: string) {
    setMetadata(current => ({ ...current, [key]: value }));
  }

  async function exportPdf() {
    if (!file) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const pdf = await PDFDocument.load(await file.arrayBuffer());
      pdf.setTitle(metadata.title);
      pdf.setAuthor(metadata.author);
      pdf.setSubject(metadata.subject);
      pdf.setKeywords(metadata.keywords.split(",").map(value => value.trim()).filter(Boolean));
      pdf.setCreator(metadata.creator);
      pdf.setProducer(metadata.producer);
      pdf.setModificationDate(new Date());
      const bytes = await pdf.save();
      const blob = new Blob([bytes.slice().buffer as ArrayBuffer], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${file.name.replace(/\.pdf$/i, "")}-metadata.pdf`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage("Updated PDF metadata exported successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Metadata export failed.");
    } finally { setBusy(false); }
  }

  const fields: { key: keyof Metadata; label: string; placeholder: string }[] = [
    { key: "title", label: "Title", placeholder: "Document title" },
    { key: "author", label: "Author", placeholder: "Author name" },
    { key: "subject", label: "Subject", placeholder: "Document subject" },
    { key: "keywords", label: "Keywords", placeholder: "Comma-separated keywords" },
    { key: "creator", label: "Creator", placeholder: "Application or creator" },
    { key: "producer", label: "Producer", placeholder: "PDF producer" }
  ];

  return <main style={{ maxWidth: 980, margin: "0 auto", padding: "28px 24px", color: "#e8eef9" }}>
    <button className="converter-back" onClick={onBack}><ArrowLeft size={18} /> Dashboard</button>
    <header style={{ margin: "24px 0", display: "flex", alignItems: "center", gap: 14 }}>
      <span style={{ display: "grid", placeItems: "center", width: 52, height: 52, borderRadius: 14, background: "#e9eaff", color: "#5145cd" }}><FilePenLine size={27} /></span>
      <div><h1 style={{ margin: 0 }}>PDF Metadata Editor</h1><p style={{ margin: "6px 0 0", color: "#9aabc3" }}>View and update document properties without intentionally changing page content.</p></div>
    </header>
    <section style={{ padding: 24, border: "1px solid #293851", borderRadius: 16, background: "#111b2d", color: "#e8eef9", boxShadow: "0 14px 35px rgba(0,0,0,.16)" }}>
      <input ref={inputRef} hidden type="file" accept=".pdf,application/pdf" onChange={event => { void loadFile(event.target.files?.[0]); event.target.value = ""; }} />
      <button type="button" onClick={() => inputRef.current?.click()} disabled={busy} style={{ width: "100%", minHeight: 115, border: "2px dashed #52709a", borderRadius: 14, background: "#15243a", color: "#edf4ff", cursor: "pointer", display: "grid", placeContent: "center", gap: 8 }}>
        <UploadCloud size={30} /><strong>{file ? file.name : "Choose a PDF file"}</strong><span style={{ color: "#93a7c2" }}>Select a PDF to inspect and edit its metadata</span>
      </button>
      {file && <>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: 16, marginTop: 22 }}>
          {fields.map(field => <label key={field.key} style={{ display: "grid", gap: 7, fontWeight: 600 }}>{field.label}<input value={metadata[field.key]} onChange={event => change(field.key, event.target.value)} maxLength={500} placeholder={field.placeholder} style={{ padding: 11, borderRadius: 9, border: "1px solid #344761", background: "#0d1728", color: "#edf3fc", minWidth: 0 }} /></label>)}
        </div>
        <div style={{ marginTop: 20, padding: 14, borderRadius: 10, background: "#152238", border: "1px solid #293851", color: "#b8c5d7" }}>
          <strong>Existing document dates (read-only)</strong><p style={{ margin: "8px 0" }}>Created: {created}</p><p style={{ margin: 0 }}>Modified: {modified}</p>
        </div>
        <button className="converter-run" onClick={exportPdf} disabled={busy} style={{ marginTop: 20 }}>{busy ? <LoaderCircle className="spin" size={18} /> : <Download size={18} />} Export updated PDF</button>
      </>}
      {busy && <p>Processing PDF metadata...</p>}
      {error && <p role="alert" style={{ color: "#ff9ba8" }}>{error}</p>}
      {message && <p role="status" style={{ color: "#8ce8c7" }}>{message}</p>}
    </section>
  </main>;
}
