import { useState } from "react";
import { DocumentEditor } from "@onlyoffice/document-editor-react";
import { Document, Packer, Paragraph } from "docx";
import * as XLSX from "xlsx";
import { ArrowLeft, FileText, Sheet, Upload, LoaderCircle, AlertTriangle } from "lucide-react";
import "./OfficeEditorWorkspace.css";

type OfficeConfig = Record<string, unknown> & { documentType?: string };

const API_URL = (import.meta.env.VITE_OFFICE_API_URL || "http://localhost:3001").replace(/\/$/, "");
const DOCUMENT_SERVER_URL = import.meta.env.VITE_DOCUMENT_SERVER_URL as string | undefined;

async function createBlankFile(kind: "word" | "excel"): Promise<File> {
  if (kind === "word") {
    const doc = new Document({ sections: [{ children: [new Paragraph("Start writing your document here.")] }] });
    return new File([await Packer.toBlob(doc)], "Untitled document.docx", { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
  }
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([[""]]), "Sheet1");
  const bytes = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
  return new File([bytes], "Untitled workbook.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

export default function OfficeEditorWorkspace({ onBack }: { onBack: () => void }) {
  const [config, setConfig] = useState<OfficeConfig | null>(null);
  const [mode, setMode] = useState<"word" | "excel" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("Choose Word or Excel to create a file, or open an existing Office document.");

  async function openFile(file: File) {
    setBusy(true); setError(""); setConfig(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const upload = await fetch(API_URL + "/api/documents", { method: "POST", body: form });
      if (!upload.ok) throw new Error((await upload.json()).error || "Upload failed.");
      const saved = await upload.json() as { id: string; editorType: string; name: string };
      const response = await fetch(API_URL + "/api/documents/" + encodeURIComponent(saved.id) + "/config");
      if (!response.ok) throw new Error((await response.json()).error || "Could not create editor configuration.");
      const next = await response.json() as OfficeConfig;
      setMode(saved.editorType === "cell" ? "excel" : "word");
      setConfig(next);
      setStatus("Document opened in ONLYOFFICE. Changes are saved by the document server callback.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not open the document.");
    } finally { setBusy(false); }
  }

  async function create(kind: "word" | "excel") {
    setMode(kind);
    setBusy(true);
    try { await openFile(await createBlankFile(kind)); }
    finally { setBusy(false); }
  }

  if (config) {
    if (!DOCUMENT_SERVER_URL) return <main className="office-home"><p className="office-error">Set VITE_DOCUMENT_SERVER_URL in frontend/.env.local and restart Vite.</p></main>;
    return <main className="office-live-editor">
      <header className="office-live-header"><button onClick={() => { setConfig(null); setMode(null); }}><ArrowLeft size={17}/> Office files</button><strong>{mode === "excel" ? "SmartPDF Excel" : "SmartPDF Word"}</strong><span>Powered by ONLYOFFICE Docs</span></header>
      <div className="office-live-frame">
        <DocumentEditor id="smartpdf-office-editor" documentServerUrl={DOCUMENT_SERVER_URL} config={config as never} onLoadComponentError={(code, description) => setError("Editor load error " + code + ": " + description)} />
      </div>
      {error && <div className="office-error" role="alert">{error}</div>}
    </main>;
  }

  return <main className="office-home">
    <header>
      <button onClick={onBack}><ArrowLeft size={17}/> Document tools</button>
      <span>SMARTPDF · OFFICE SUITE</span>
      <h1>Word and Excel online</h1>
      <p>Full document editing is provided by your configured ONLYOFFICE Document Server. Create a new file or open an existing Office document.</p>
    </header>
    <div className="office-choice-grid">
      <button disabled={busy} onClick={() => void create("word")}><FileText size={32}/><h2>Create Word document</h2><p>Start a new DOCX document with the full editor ribbon.</p><strong>Create Word →</strong></button>
      <button disabled={busy} onClick={() => void create("excel")}><Sheet size={32}/><h2>Create Excel workbook</h2><p>Start a new XLSX workbook with spreadsheet tools.</p><strong>Create Excel →</strong></button>
      <label className="office-upload-card"><Upload size={30}/><h2>Open existing file</h2><p>Import DOCX, XLSX, PPTX, ODT, ODS and other supported formats.</p><strong>Select Office file →</strong><input hidden type="file" accept=".docx,.xlsx,.pptx,.doc,.xls,.ppt,.odt,.ods,.csv,.rtf,.txt" disabled={busy} onChange={e => { const file=e.target.files?.[0]; if(file) void openFile(file); e.currentTarget.value=""; }}/></label>
    </div>
    {busy && <p className="office-status"><LoaderCircle className="office-spin" size={16}/> Preparing document…</p>}
    {error && <div className="office-error" role="alert"><AlertTriangle size={17}/>{error}</div>}
    {!DOCUMENT_SERVER_URL && <div className="office-warning"><AlertTriangle size={17}/> ONLYOFFICE Document Server is not configured yet. Set VITE_DOCUMENT_SERVER_URL and start the backend and Document Server before opening files.</div>}
    <p className="office-status">{status}</p>
  </main>;
}
