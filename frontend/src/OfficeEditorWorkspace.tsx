
import { useCallback, useEffect, useState } from "react";
import { DocumentEditor } from "@onlyoffice/document-editor-react";
import { Document, Packer, Paragraph } from "docx";
import * as XLSX from "xlsx";
import {
  ArrowLeft,
  FileText,
  Sheet,
  Upload,
  LoaderCircle,
  AlertTriangle,
  RefreshCw,
  Clock,
  HardDrive,
  Search,
  Download,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import "./OfficeEditorWorkspace.css";

type OfficeConfig = Record<string, unknown> & {
  documentType?: string;
};

type OfficeVersion = { id: string; createdAt: string; reason: string; size: number; name: string };

type OfficeDocument = {
  id: string;
  name: string;
  size: number;
  editorType: string;
  createdAt: string;
  updatedAt: string;
};

const API_URL = (
  import.meta.env.VITE_OFFICE_API_URL || "http://localhost:3001"
).replace(/\/$/, "");

const DOCUMENT_SERVER_URL = import.meta.env
  .VITE_DOCUMENT_SERVER_URL as string | undefined;

async function createBlankFile(kind: "word" | "excel"): Promise<File> {
  if (kind === "word") {
    const doc = new Document({
  sections: [
    {
      children: [
        new Paragraph("Start writing your document here."),
      ],
    },
  ],
});

    return new File(
      [await Packer.toBlob(doc)],
      "Untitled document.docx",
      {
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      },
    );
  }

  const workbook = XLSX.utils.book_new();

  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet([[""]]),
    "Sheet1",
  );

  const bytes = XLSX.write(workbook, {
    bookType: "xlsx",
    type: "array",
  });

  return new File(
    [bytes],
    "Untitled workbook.xlsx",
    {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    },
  );
}

type OfficeTemplate = { id: string; title: string; description: string; kind: "word" | "excel"; rows?: (string | number)[][]; paragraphs?: string[]; };
const OFFICE_TEMPLATES: OfficeTemplate[] = [
{ id:"resume",title:"Professional resume",description:"A structured CV with experience and skills sections.",kind:"word",paragraphs:["YOUR NAME","Professional title | email@example.com | +91 00000 00000","PROFESSIONAL SUMMARY","Write a concise summary of your experience and strengths.","WORK EXPERIENCE","Job title — Company | Month Year – Present","• Describe responsibilities and measurable achievements.","EDUCATION","Degree — Institution | Graduation year","SKILLS","Add technical skills, tools and certifications."]},
{ id:"letter",title:"Business letter",description:"A clean business correspondence layout.",kind:"word",paragraphs:["YOUR NAME","Your address | email@example.com","Date: [Insert date]","To: [Recipient name and title]","Subject: [Enter subject]","Dear [Recipient name],","I am writing regarding [state the purpose].","Provide relevant details, context and requested action.","Sincerely,","[Your name]"]},
{ id:"minutes",title:"Meeting minutes",description:"Capture attendees, decisions and action items.",kind:"word",paragraphs:["MEETING MINUTES","Meeting: [Meeting title]","Date and time: [Date / time]","Attendees: [Names]","AGENDA","1. [Agenda item]","DISCUSSION NOTES","• [Key discussion point]","DECISIONS","• [Decision and owner]","ACTION ITEMS","• Task: [Description] | Owner: [Name] | Due: [Date]"]},
{ id:"report",title:"Project report",description:"A report structure for status, risks and milestones.",kind:"word",paragraphs:["PROJECT STATUS REPORT","Project: [Project name]","Reporting period: [Date range]","EXECUTIVE SUMMARY","Summarize overall progress and current project health.","PROGRESS THIS PERIOD","• [Completed milestone or deliverable]","UPCOMING MILESTONES","• [Milestone] — [Target date]","RISKS AND ISSUES","• Risk: [Description] | Impact: [Impact] | Mitigation: [Action]","NEXT STEPS","List next actions, owners and target dates."]},
{ id:"budget",title:"Monthly budget",description:"Track planned and actual income and expenses.",kind:"excel",rows:[["Category","Planned (₹)","Actual (₹)","Variance (₹)"],["Income",0,0,"=C2-B2"],["Housing",0,0,"=B3-C3"],["Food",0,0,"=B4-C4"],["Transport",0,0,"=B5-C5"],["Utilities",0,0,"=B6-C6"],["Other",0,0,"=B7-C7"],["Total","=SUM(B2:B7)","=SUM(C2:C7)","=C8-B8"]]},
{ id:"expenses",title:"Expense tracker",description:"Log spending by date, category and payment method.",kind:"excel",rows:[["Date","Description","Category","Payment method","Amount (₹)"],["","","Food","UPI",0],["","","Travel","Card",0],["","","Bills","UPI",0],["","","Shopping","Card",0],["","","Other","Cash",0],["","","","Total","=SUM(E2:E6)"]]},
{ id:"invoice",title:"Sales invoice",description:"Prepare an itemized invoice with totals.",kind:"excel",rows:[["INVOICE","","",""],["Invoice number","[Enter number]","Date","[Enter date]"],["Bill to","[Customer name]","Due date","[Enter date]"],["Description","Quantity","Unit price (₹)","Amount (₹)"],["Item 1",1,0,"=B5*C5"],["Item 2",1,0,"=B6*C6"],["Item 3",1,0,"=B7*C7"],["","","Subtotal","=SUM(D5:D7)"],["","","Tax (₹)",0],["","","Total (₹)","=D8+D9"]]},
{ id:"tracker",title:"Project tracker",description:"Monitor tasks, owners, priorities and due dates.",kind:"excel",rows:[["Task","Owner","Priority","Status","Start date","Due date","Notes"],["Define scope","","High","Not started","","",""],["Plan milestones","","High","Not started","","",""],["Implementation","","Medium","Not started","","",""],["Testing","","Medium","Not started","","",""],["Release","","High","Not started","","",""]]}
];
async function createOfficeTemplate(template: OfficeTemplate, customName = template.title): Promise<File> {
 const name=customName.replace(/[^a-z0-9]+/gi," ").trim() || template.title;
 if(template.kind==="word"){
  const doc=new Document({sections:[{children:(template.paragraphs||[]).map((line,index)=>new Paragraph({text:line,heading:index===0?"Title":undefined}))}]});
  return new File([await Packer.toBlob(doc)],name+".docx",{type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"});
 }
 const workbook=XLSX.utils.book_new(); const sheet=XLSX.utils.aoa_to_sheet(template.rows||[[""]]);
 sheet["!cols"]=(template.rows?.[0]||[]).map(()=>({wch:22}));
 XLSX.utils.book_append_sheet(workbook,sheet,"Sheet1");
 const bytes=XLSX.write(workbook,{bookType:"xlsx",type:"array"});
 return new File([bytes],name+".xlsx",{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Unknown date"
    : date.toLocaleString();
}

export default function OfficeEditorWorkspace({
  onBack,
}: {
  onBack: () => void;
}) {
  const [config, setConfig] = useState<OfficeConfig | null>(null);
  const [mode, setMode] = useState<"word" | "excel" | null>(null);
  const [documents, setDocuments] = useState<OfficeDocument[]>([]);
  const [busy, setBusy] = useState(false);
  const [loadingLibrary, setLoadingLibrary] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "word" | "excel">("all");
  const [sortBy, setSortBy] = useState<"date" | "name" | "size">("date");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [renaming, setRenaming] = useState<OfficeDocument | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState(
    "Create a Word or Excel file, or open a saved document.",
  );
  const [activeDocumentId, setActiveDocumentId] = useState<string | null>(null);
  const [activeDocumentName, setActiveDocumentName] = useState("");
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState("Waiting for save confirmation");
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [versionPanelOpen, setVersionPanelOpen] = useState(false);
  const [formulaPanelOpen, setFormulaPanelOpen] = useState(false);
  const [formulaSearch, setFormulaSearch] = useState("");

  const [versions, setVersions] = useState<OfficeVersion[]>([]);
  const [loadingVersions, setLoadingVersions] = useState(false);
  const [restoringVersion, setRestoringVersion] = useState<string | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<OfficeTemplate | null>(null);
  const [templateFileName, setTemplateFileName] = useState("");
  const [templateCategory, setTemplateCategory] = useState<"all" | "word" | "excel">("all");
  const [templateSearch, setTemplateSearch] = useState("");
  const [favoriteTemplateIds, setFavoriteTemplateIds] = useState<string[]>(() => {
    try {
      const saved = window.localStorage.getItem("smartpdf.office.templateFavorites");
      const parsed: unknown = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string" && OFFICE_TEMPLATES.some((template) => template.id === id)) : [];
    } catch {
      return [];
    }
  });
  const [showFavoriteTemplatesOnly, setShowFavoriteTemplatesOnly] = useState(false);
  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);
  const [pendingDownloadFormat, setPendingDownloadFormat] = useState("");



  const startEditorDownload = (format: string) => {
    const editor = (
      window as typeof window & {
        DocEditor?: {
          instances?: Record<string, {
            downloadAs: (format?: string) => void;
          }>;
        };
      }
    ).DocEditor?.instances?.["smartpdf-office-editor"];

    if (!editor) {
      setError("ONLYOFFICE editor is not ready. Please try again.");
      return;
    }

    setPendingDownloadFormat(format);
    setError("");
    editor.downloadAs(format);
  };

  const loadDocuments = useCallback(async () => {
    setLoadingLibrary(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/api/documents`);

      if (!response.ok) {
        throw new Error("Unable to load saved documents.");
      }

      const data = await response.json() as {
        documents: OfficeDocument[];
      };

      setDocuments(
        data.documents.filter(
          (doc) =>
            doc.editorType === "word" ||
            doc.editorType === "cell",
        ),
      );
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not load document library.",
      );
    } finally {
      setLoadingLibrary(false);
    }
  }, []);

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  useEffect(() => {
    try {
      window.localStorage.setItem("smartpdf.office.templateFavorites", JSON.stringify(favoriteTemplateIds));
    } catch {
      // Favorites remain available for the current session when storage is blocked.
    }
  }, [favoriteTemplateIds]);


  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const warnBeforeExit = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeExit);
    return () => window.removeEventListener("beforeunload", warnBeforeExit);
  }, [hasUnsavedChanges]);

  useEffect(() => {
    if (!activeDocumentId) return;

    let cancelled = false;

    const checkSaveStatus = async () => {
      try {
        const response = await fetch(
          `${API_URL}/api/documents/${encodeURIComponent(activeDocumentId)}/status`,
        );
        if (!response.ok) throw new Error("Save status unavailable");

        const data = await response.json() as { updatedAt: string };
        if (cancelled || !data.updatedAt) return;

        if (lastSavedAt && data.updatedAt !== lastSavedAt) {
          setLastSavedAt(data.updatedAt);
          setSaveStatus("Saved");
          void loadDocuments();
        }
      } catch {
        if (!cancelled) setSaveStatus("Save status unavailable");
      }
    };

    const timer = window.setInterval(() => {
      void checkSaveStatus();
    }, 2500);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [activeDocumentId, lastSavedAt, loadDocuments]);

  async function openExistingDocument(id: string) {
    setBusy(true);
    setError("");

    try {
      const response = await fetch(
        `${API_URL}/api/documents/${encodeURIComponent(id)}/config`,
      );

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Could not open document.");
      }

      const next = await response.json() as OfficeConfig;
      const statusResponse = await fetch(
        `${API_URL}/api/documents/${encodeURIComponent(id)}/status`,
      );
      if (!statusResponse.ok) throw new Error("Could not read initial save status.");
      const initialSave = await statusResponse.json() as { updatedAt: string };
      const selected = documents.find((doc) => doc.id === id);
      setActiveDocumentId(id);
      setActiveDocumentName(selected?.name || (typeof (next as { document?: { title?: unknown } }).document?.title === "string" ? (next as { document: { title: string } }).document.title : ""));
      setLastSavedAt(initialSave.updatedAt);
      setSaveStatus("Saved");

      setMode(selected?.editorType === "cell" ? "excel" : "word");
      setConfig(next);
      setStatus("Saved document opened in ONLYOFFICE.");
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not open document.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function openFile(file: File) {
    setBusy(true);
    setError("");

    try {
      const form = new FormData();
      form.append("file", file);

      const upload = await fetch(`${API_URL}/api/documents`, {
        method: "POST",
        body: form,
      });

      if (!upload.ok) {
        const data = await upload.json();
        throw new Error(data.error || "Upload failed.");
      }

      const saved = await upload.json() as {
        id: string;
        name: string;
        editorType: string;
      };

      const response = await fetch(
        `${API_URL}/api/documents/${encodeURIComponent(saved.id)}/config`,
      );

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Could not create editor configuration.");
      }

      const next = await response.json() as OfficeConfig;
      const statusResponse = await fetch(
        `${API_URL}/api/documents/${encodeURIComponent(saved.id)}/status`,
      );
      if (!statusResponse.ok) throw new Error("Could not read initial save status.");
      const initialSave = await statusResponse.json() as { updatedAt: string };
      setActiveDocumentId(saved.id);
      setActiveDocumentName(saved.name);
      setLastSavedAt(initialSave.updatedAt);
      setSaveStatus("Saved");

      setMode(saved.editorType === "cell" ? "excel" : "word");
      setConfig(next);
      setStatus(`${saved.name} uploaded and opened.`);

      void loadDocuments();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not open document.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function create(kind: "word" | "excel") {
    await openFile(await createBlankFile(kind));
  }

  async function createFromTemplate(template: OfficeTemplate) {
    setSelectedTemplate(template);
    setTemplateFileName(template.title);
  }

  async function confirmTemplateCreation() {
    if (!selectedTemplate || !templateFileName.trim()) return;
    const template = selectedTemplate;
    const fileName = templateFileName.trim();
    setSelectedTemplate(null);
    setStatus(`Preparing ${fileName}…`);
    await openFile(await createOfficeTemplate(template, fileName));
  }


  const visibleDocuments = documents
    .filter((doc) => {
      const matchesSearch = doc.name.toLowerCase().includes(search.toLowerCase());
      const matchesFilter =
        filter === "all" ||
        (filter === "word" && doc.editorType === "word") ||
        (filter === "excel" && doc.editorType === "cell");
      return matchesSearch && matchesFilter;
    })
    .sort((a, b) => {
      if (sortBy === "name") return a.name.localeCompare(b.name);
      if (sortBy === "size") return b.size - a.size;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

  const toggleSelected = (id: string) => {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id]
    );
  };

  const toggleSelectAll = () => {
    const visibleIds = visibleDocuments.map((doc) => doc.id);
    const allSelected = visibleIds.length > 0 &&
      visibleIds.every((id) => selectedIds.includes(id));

    setSelectedIds((current) =>
      allSelected
        ? current.filter((id) => !visibleIds.includes(id))
        : [...new Set([...current, ...visibleIds])]
    );
  };

  const downloadDocument = async (id: string) => {
    try {
      setError("");
      setStatus("Preparing download...");

      const response = await fetch(
        `${API_URL}/api/documents/${encodeURIComponent(id)}/download`
      );

      if (!response.ok) {
        throw new Error(`Download failed: HTTP ${response.status}`);
      }

      const blob = await response.blob();

      if (blob.size === 0) {
        throw new Error("Downloaded file is empty.");
      }

      const disposition = response.headers.get("content-disposition");
      const filename =
        disposition?.match(/filename="?([^"]+)"?/i)?.[1] || "document";

      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();

      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);

      setStatus("Document downloaded successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed.");
      setStatus("");
    }
  };

  const requestSave = async () => {
    if (!activeDocumentId) return;
    setSaveStatus("Saving…");
    setError("");
    try {
      const response = await fetch(`${API_URL}/api/documents/${encodeURIComponent(activeDocumentId)}/force-save`, { method: "POST" });
      const data = await response.json();
      if (!response.ok && data.errorCode === 4) {
        setSaveStatus("No new changes to save");
        setHasUnsavedChanges(false);
        setStatus("ONLYOFFICE reports there are no new changes pending for force-save.");
        return true;
      }
      if (!response.ok) {
        const code = data.errorCode !== undefined && data.errorCode !== null ? ` (error code ${data.errorCode})` : "";
        throw new Error((data.error || "Save request failed.") + code);
      }
      if (data.errorCode && data.errorCode !== 0) throw new Error(`ONLYOFFICE save error: ${data.errorCode}`);
      setSaveStatus("Save requested · waiting for confirmation");
      const before = lastSavedAt;
      for (let attempt = 0; attempt < 20; attempt += 1) {
        await new Promise((resolve) => window.setTimeout(resolve, 1000));
        const statusResponse = await fetch(`${API_URL}/api/documents/${encodeURIComponent(activeDocumentId)}/status`);
        if (!statusResponse.ok) continue;
        const current = await statusResponse.json() as { updatedAt: string };
        if (current.updatedAt && current.updatedAt !== before) {
          setLastSavedAt(current.updatedAt);
          setSaveStatus("Saved");
          setHasUnsavedChanges(false);
          await loadDocuments();
          return true;
        }
      }
      setSaveStatus("Save requested · confirmation pending");
      return false;
    } catch (err) {
      setSaveStatus("Save failed");
      setError(err instanceof Error ? err.message : "Could not save document.");
      return false;
    }
  };

  const loadVersions = async () => {
    if (!activeDocumentId) return;
    setLoadingVersions(true);
    setError("");
    try {
      const response = await fetch(`${API_URL}/api/documents/${encodeURIComponent(activeDocumentId)}/versions`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load version history.");
      setVersions(Array.isArray(data.versions) ? data.versions : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load version history.");
    } finally {
      setLoadingVersions(false);
    }
  };

  const restoreVersion = async (version: OfficeVersion) => {
    if (!activeDocumentId || !window.confirm(`Restore the version saved ${new Date(version.createdAt).toLocaleString()}? The current document will first be preserved as a recovery version.`)) return;
    setRestoringVersion(version.id);
    setError("");
    try {
      const response = await fetch(`${API_URL}/api/documents/${encodeURIComponent(activeDocumentId)}/versions/${encodeURIComponent(version.id)}/restore`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Restore failed.");
      const configResponse = await fetch(`${API_URL}/api/documents/${encodeURIComponent(activeDocumentId)}/config`);
      const nextConfig = await configResponse.json();
      if (!configResponse.ok) throw new Error(nextConfig.error || "Restored, but the editor could not reload.");
      setConfig(nextConfig);
      setLastSavedAt(data.updatedAt || null);
      setSaveStatus("Previous version restored");
      await loadVersions();
      await loadDocuments();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not restore version.");
    } finally {
      setRestoringVersion(null);
    }
  };

  const renameActiveDocument = async () => {
    if (!activeDocumentId) return;
    const current = documents.find((doc) => doc.id === activeDocumentId);
    const extension = current?.name.match(/\.[^.]+$/)?.[0] || (mode === "excel" ? ".xlsx" : ".docx");
    const proposed = window.prompt("Rename document", current?.name || `Untitled${extension}`);
    if (!proposed || proposed.trim() === current?.name) return;
    try {
      const name = proposed.trim().toLowerCase().endsWith(extension) ? proposed.trim() : proposed.trim() + extension;
      const response = await fetch(`${API_URL}/api/documents/${encodeURIComponent(activeDocumentId)}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Rename failed.");
      setActiveDocumentName(data.name);
      setStatus(`Renamed to ${data.name}.`);
      await loadDocuments();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Rename failed.");
    }
  };

  const saveAs = async () => {
    if (!activeDocumentId) return;
    const current = documents.find((doc) => doc.id === activeDocumentId);
    const extension = current?.name.match(/\.[^.]+$/)?.[0] || (mode === "excel" ? ".xlsx" : ".docx");
    const proposed = window.prompt("Save a copy as", `Copy of ${current?.name || `Untitled${extension}`}`);
    if (!proposed?.trim()) return;
    try {
      const saved = await requestSave();
      if (!saved) throw new Error("Save confirmation is still pending. Retry Save As after the document is saved.");
      const name = proposed.trim().toLowerCase().endsWith(extension) ? proposed.trim() : proposed.trim() + extension;
      const response = await fetch(`${API_URL}/api/documents/${encodeURIComponent(activeDocumentId)}/copy`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Save As failed.");
      await loadDocuments();
      setStatus(`Copy created: ${data.name}. Open it from My Office documents.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save As failed.");
    }
  };

  const saveRename = async () => {
    if (!renaming || !renameValue.trim()) return;

    setBusy(true);
    setError("");

    try {
      const response = await fetch(
        `${API_URL}/api/documents/${renaming.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: renameValue.trim() }),
        }
      );

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Rename failed.");

      setRenaming(null);
      setRenameValue("");
      await loadDocuments();
      setStatus("Document renamed successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Rename failed.");
    } finally {
      setBusy(false);
    }
  };

  const deleteDocument = async (doc: OfficeDocument) => {
    if (!window.confirm(`Delete "${doc.name}" permanently?`)) return;

    setBusy(true);
    setError("");

    try {
      const response = await fetch(
        `${API_URL}/api/documents/${doc.id}`,
        { method: "DELETE" }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Delete failed.");

      setSelectedIds((current) => current.filter((id) => id !== doc.id));
      await loadDocuments();
      setStatus("Document deleted.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setBusy(false);
    }
  };

  const deleteSelectedDocuments = async () => {
    if (!selectedIds.length) return;
    if (!window.confirm(`Permanently delete ${selectedIds.length} selected document(s)?`)) return;

    setBusy(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/api/documents/bulk-delete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selectedIds }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Bulk delete failed.");

      setSelectedIds([]);
      await loadDocuments();
      setStatus(`${data.deleted ?? 0} document(s) deleted.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bulk delete failed.");
    } finally {
      setBusy(false);
    }
  };

  if (config) {
    if (!DOCUMENT_SERVER_URL) {
      return (
        <main className="office-home">
          <p className="office-error">
            Set VITE_DOCUMENT_SERVER_URL in frontend/.env and restart Vite.
          </p>
        </main>
      );
    }

    return (
      <main className="office-live-editor">
        <header className="office-live-header">
          <button
            onClick={() => {
              if (hasUnsavedChanges && !window.confirm("You have unsaved changes. Leave the editor anyway?")) return;
              setConfig(null);
              setMode(null);
              setHasUnsavedChanges(false);
              setActiveDocumentId(null);
              setLastSavedAt(null);
              setSaveStatus("No document open");
              void loadDocuments();
            }}
          >
            <ArrowLeft size={17} />
            Office files
          </button>

          <div className="office-document-heading">
            <strong>{mode === "excel" ? "SmartPDF Excel" : "SmartPDF Word"}</strong>
            <span className="office-document-name" title={activeDocumentName}>
              {activeDocumentName || (mode === "excel" ? "Untitled workbook.xlsx" : "Untitled document.docx")}
            </span>
          </div>

          <span className="office-save-status">
            {saveStatus}
            {lastSavedAt ? ` · ${new Date(lastSavedAt).toLocaleTimeString()}` : ""}
          </span>
          <div className="office-editor-actions">
            {mode === "excel" && (
              <button
                type="button"
                aria-expanded={formulaPanelOpen}
                onClick={() => setFormulaPanelOpen((open) => !open)}
              >
                {formulaPanelOpen ? "Close formula help" : "Formula assistant"}
              </button>
            )}
            <button type="button" onClick={() => void requestSave()} disabled={busy || !activeDocumentId}>Save</button>
            <button type="button" onClick={() => void saveAs()} disabled={busy || !activeDocumentId}>Save As</button>
            <button type="button" onClick={() => { setVersionPanelOpen((open) => !open); if (!versionPanelOpen) void loadVersions(); }} disabled={!activeDocumentId}>Version history</button>
            <button type="button" onClick={() => void renameActiveDocument()} disabled={busy || !activeDocumentId}>Rename</button>
            <div className="office-download-wrapper">
              <button
                type="button"
                onClick={() => setDownloadMenuOpen(open => !open)}
                disabled={busy || !activeDocumentId}
                aria-expanded={downloadMenuOpen}
              >
                <Download size={16} /> Download ▼
              </button>

              {downloadMenuOpen && (
                <div className="office-download-menu">
                  {(mode === "excel"
                    ? ["xlsx", "xls", "csv", "ods", "pdf"]
                    : ["docx", "pdf", "odt", "txt"]
                  ).map(format => (
                    <button
                      type="button"
                      key={format}
                      onClick={() => startEditorDownload(format)}
                      disabled={pendingDownloadFormat !== ""}
                    >
                      {pendingDownloadFormat === format
                        ? "Preparing..."
                        : format.toUpperCase()}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
          <span>Powered by ONLYOFFICE Docs</span>
        </header>

        <div className="office-live-frame">
          <DocumentEditor
            id="smartpdf-office-editor"
            documentServerUrl={DOCUMENT_SERVER_URL}
            config={config as never}
            events_onDocumentReady={() => {
              setError("");
              setSaveStatus("Editor ready");
            }}
            // @ts-expect-error supported at runtime by ONLYOFFICE DocumentEditor
          events_onDownloadAs={(event: {
              data: { fileType?: string; url?: string };
            }) => {
              const url = event.data.url;
              if (!url) {
                setError("ONLYOFFICE could not generate the download.");
                return;
              }

              const link = document.createElement("a");
              link.href = url;
              link.download = `SmartPDF.${event.data.fileType || "file"}`;
              link.target = "_blank";
              link.rel = "noopener noreferrer";
              document.body.appendChild(link);
              link.click();
              link.remove();

              setDownloadMenuOpen(false);
              setPendingDownloadFormat("");
            }}
            events_onDocumentStateChange={(event: object) => {
              const state = event as { data?: boolean };
              if (state.data === true) {
                setHasUnsavedChanges(true);
                setSaveStatus("Unsaved changes");
              } else if (state.data === false) {
                setHasUnsavedChanges(false);
                setSaveStatus("No pending editor changes");
              }
            }}
            events_onError={(event: object) => {
              console.error("[SmartPDF ONLYOFFICE error]", event);
              setError("The document editor reported an error. Check the browser console.");
            }}
            events_onWarning={(event: object) => {
              console.warn("[SmartPDF ONLYOFFICE warning]", event);
            }}
            onLoadComponentError={(code, description) =>
              setError(`Editor load error ${code}: ${description}`)
            }
          />
        </div>

        {formulaPanelOpen && mode === "excel" && (
          <aside className="office-formula-panel" aria-label="Excel formula assistant">
            <div className="office-formula-heading">
              <div>
                <strong>Excel Formula Assistant</strong>
                <p>Search functions, syntax and examples.</p>
              </div>
              <button type="button" onClick={() => setFormulaPanelOpen(false)} aria-label="Close formula assistant">×</button>
            </div>
            <input
              type="search"
              value={formulaSearch}
              onChange={(event) => setFormulaSearch(event.target.value)}
              placeholder="Search SUM, IF, XLOOKUP..."
              aria-label="Search Excel functions"
            />
            <div className="office-formula-list">
              {[
                { name: "SUM", category: "Math", syntax: "=SUM(A1:A10)", example: "Adds all numbers in the selected range." },
                { name: "AVERAGE", category: "Statistics", syntax: "=AVERAGE(B2:B10)", example: "Calculates the arithmetic mean." },
                { name: "COUNT", category: "Statistics", syntax: "=COUNT(A1:A20)", example: "Counts cells containing numbers." },
                { name: "COUNTA", category: "Statistics", syntax: "=COUNTA(A1:A20)", example: "Counts non-empty cells." },
                { name: "IF", category: "Logical", syntax: '=IF(A1>=50,"Pass","Fail")', example: "Returns one value when a condition is true and another when false." },
                { name: "IFERROR", category: "Logical", syntax: '=IFERROR(A1/B1,0)', example: "Returns a fallback value when a formula produces an error." },
                { name: "SUMIF", category: "Math", syntax: '=SUMIF(A2:A10,"Food",B2:B10)', example: "Adds values that match one condition." },
                { name: "COUNTIF", category: "Statistics", syntax: '=COUNTIF(A2:A20,"Completed")', example: "Counts cells matching a condition." },
                { name: "XLOOKUP", category: "Lookup", syntax: '=XLOOKUP(E2,A2:A20,B2:B20,"Not found")', example: "Finds a value and returns a corresponding result." },
                { name: "VLOOKUP", category: "Lookup", syntax: "=VLOOKUP(E2,A2:C20,3,FALSE)", example: "Looks up a value in the first column of a range." },
                { name: "INDEX", category: "Lookup", syntax: "=INDEX(B2:B20,3)", example: "Returns a value at a specified position." },
                { name: "MATCH", category: "Lookup", syntax: "=MATCH(E2,A2:A20,0)", example: "Returns the relative position of a matching value." },
                { name: "LEFT", category: "Text", syntax: "=LEFT(A2,5)", example: "Extracts characters from the beginning of text." },
                { name: "CONCAT", category: "Text", syntax: '=CONCAT(A2," ",B2)', example: "Combines text from multiple values." },
                { name: "TODAY", category: "Date", syntax: "=TODAY()", example: "Returns the current date." },
                { name: "ROUND", category: "Math", syntax: "=ROUND(A2,2)", example: "Rounds a number to a specified number of digits." }
              ].filter((item) =>
                `${item.name} ${item.category} ${item.syntax} ${item.example}`
                  .toLowerCase()
                  .includes(formulaSearch.trim().toLowerCase())
              ).map((item) => (
                <article className="office-formula-item" key={item.name}>
                  <div><strong>{item.name}</strong><span>{item.category}</span></div>
                  <code>{item.syntax}</code>
                  <p>{item.example}</p>
                </article>
              ))}
            </div>
          </aside>
        )}

        {versionPanelOpen && (
          <aside className="office-version-panel" aria-label="Document version history">
            <div className="office-version-heading">
              <div><strong>Version history</strong><p>Saved document snapshots</p></div>
              <button type="button" onClick={() => setVersionPanelOpen(false)} aria-label="Close version history">×</button>
            </div>
            {loadingVersions ? <p>Loading versions…</p> : versions.length === 0 ? (
              <p className="office-version-empty">No saved snapshots yet. A snapshot is created when ONLYOFFICE saves a document.</p>
            ) : (
              <div className="office-version-list">
                {versions.map((version) => (
                  <article className="office-version-item" key={version.id}>
                    <div><strong>{new Date(version.createdAt).toLocaleString()}</strong><span>{version.reason} · {(version.size / 1024).toFixed(1)} KB</span></div>
                    <button type="button" disabled={restoringVersion !== null} onClick={() => void restoreVersion(version)}>{restoringVersion === version.id ? "Restoring…" : "Restore"}</button>
                  </article>
                ))}
              </div>
            )}
          </aside>
        )}
        {error && (
          <div className="office-error" role="alert">
            {error}
          </div>
        )}
      </main>
    );
  }

  return (
    <main className="office-home">
      <nav className="office-nav" aria-label="Office navigation">
        <button className="office-brand" type="button" onClick={onBack}>
          <span className="office-brand-mark">S</span>
          <span>SmartPDF <small>OFFICE</small></span>
        </button>

        <div className="office-nav-links">
          <button type="button" className="active">Workspace</button>
          <button type="button" onClick={() => void create("word")}>
            New Word
          </button>
          <button type="button" onClick={() => void create("excel")}>
            New Excel
          </button>
        </div>

        <button
          type="button"
          className="office-nav-back"
          onClick={onBack}
        >
          <ArrowLeft size={16} />
          All tools
        </button>
      </nav>

      <header className="office-dashboard-heading">
        <button onClick={onBack}>

          <ArrowLeft size={17} />
          Document tools
        </button>

        <span>SMARTPDF · OFFICE SUITE</span>
        <h1>Word and Excel online</h1>
        <p>
          Create new files, upload Office documents, or continue
          editing your saved documents.
        </p>
      </header>

      <div className="office-choice-grid">
        <button disabled={busy} onClick={() => void create("word")}>
          <FileText size={32} />
          <h2>Create Word document</h2>
          <p>Start a new DOCX document.</p>
          <strong>Create Word →</strong>
        </button>

        <button disabled={busy} onClick={() => void create("excel")}>
          <Sheet size={32} />
          <h2>Create Excel workbook</h2>
          <p>Start a new XLSX workbook.</p>
          <strong>Create Excel →</strong>
        </button>

        <label className="office-upload-card">
          <Upload size={30} />
          <h2>Open existing file</h2>
          <p>Import DOCX, XLSX, PPTX, ODT, ODS and other supported formats.</p>
          <strong>Select Office file →</strong>

          <input
            hidden
            type="file"
            accept=".docx,.xlsx,.pptx,.doc,.xls,.ppt,.odt,.ods,.csv,.rtf"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void openFile(file);
              e.currentTarget.value = "";
            }}
          />
        </label>
      </div>

      <section className="office-templates" aria-labelledby="office-templates-title">
        <div className="office-templates-heading"><div><span>START FASTER</span><h2 id="office-templates-title">Template gallery</h2><p>Choose a ready-made Word document or Excel workbook to customize.</p></div></div>
        <div className="office-template-toolbar">
          <div className="office-template-tabs" role="group" aria-label="Template category">
            {(["all","word","excel"] as const).map((category)=><button type="button" key={category} className={templateCategory===category?"active":""} onClick={()=>setTemplateCategory(category)}>{category==="all"?"All templates":category==="word"?"Word":"Excel"}</button>)}
          </div>
          <button type="button" className="office-template-favorites-filter" aria-pressed={showFavoriteTemplatesOnly} onClick={()=>setShowFavoriteTemplatesOnly((value)=>!value)}>★ Favorites {showFavoriteTemplatesOnly?"✓":""}</button>
          <input type="search" value={templateSearch} onChange={(event)=>setTemplateSearch(event.target.value)} placeholder="Search templates…" aria-label="Search templates"/>
        </div>
        <div className="office-template-grid">
          {OFFICE_TEMPLATES.filter((template)=>(templateCategory==="all"||template.kind===templateCategory)&&(!showFavoriteTemplatesOnly||favoriteTemplateIds.includes(template.id))&&(`${template.title} ${template.description}`.toLowerCase().includes(templateSearch.toLowerCase()))).map((template)=><article className="office-template-card" key={template.id}>
            <button className="office-template-favorite" type="button" aria-label={favoriteTemplateIds.includes(template.id)?"Remove from favorites":"Add to favorites"} aria-pressed={favoriteTemplateIds.includes(template.id)} onClick={()=>setFavoriteTemplateIds((current)=>current.includes(template.id)?current.filter((id)=>id!==template.id):[...current,template.id])}>{favoriteTemplateIds.includes(template.id)?"★":"☆"}</button>
            <span className={`office-template-icon ${template.kind}`}>{template.kind==="word"?<FileText size={22}/>:<Sheet size={22}/>}</span>
            <strong>{template.title}</strong><small>{template.description}</small>
            <span className="office-template-kind">{template.kind==="word"?"Word document":"Excel workbook"}</span>
            <button className="office-template-use" type="button" disabled={busy} onClick={()=>createFromTemplate(template)}>Preview template →</button>
          </article>)}
          {OFFICE_TEMPLATES.filter((template)=>(templateCategory==="all"||template.kind===templateCategory)&&(!showFavoriteTemplatesOnly||favoriteTemplateIds.includes(template.id))&&(`${template.title} ${template.description}`.toLowerCase().includes(templateSearch.toLowerCase()))).length===0&&<p className="office-template-no-results">No templates match this search.</p>}
        </div>
      </section>

      {selectedTemplate && (
        <div className="office-template-overlay" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setSelectedTemplate(null);
        }}>
          <section className="office-template-dialog" role="dialog" aria-modal="true" aria-labelledby="office-template-dialog-title">
            <header className="office-template-dialog-heading">
              <div><span>{selectedTemplate.kind === "word" ? "WORD DOCUMENT" : "EXCEL WORKBOOK"}</span><h2 id="office-template-dialog-title">{selectedTemplate.title}</h2><p>{selectedTemplate.description}</p></div>
              <button type="button" aria-label="Close preview" onClick={() => setSelectedTemplate(null)}><X size={20}/></button>
            </header>
            <label className="office-template-name-label" htmlFor="office-template-name">File name</label>
            <input id="office-template-name" className="office-template-name-input" value={templateFileName} maxLength={100} onChange={(event) => setTemplateFileName(event.target.value)} />
            <div className="office-template-preview">
              {selectedTemplate.kind === "word" ? (
                <div className="office-template-paper">
                  {(selectedTemplate.paragraphs || []).map((line,index)=><p className={index===0?"office-preview-title":/^[A-Z][A-Z ]+$/.test(line)?"office-preview-heading":""} key={index}>{line}</p>)}
                </div>
              ) : (
                <div className="office-template-sheet-wrap"><table className="office-template-sheet"><tbody>
                  {(selectedTemplate.rows || []).map((row,rowIndex)=><tr key={rowIndex}>{row.map((cell,cellIndex)=><td key={cellIndex} className={rowIndex===0?"office-preview-cell-heading":""}>{String(cell)}</td>)}</tr>)}
                </tbody></table></div>
              )}
            </div>
            <footer className="office-template-dialog-actions">
              <button type="button" className="office-template-cancel" onClick={() => setSelectedTemplate(null)}>Cancel</button>
              <button type="button" className="office-template-create" disabled={!templateFileName.trim() || busy} onClick={() => void confirmTemplateCreation()}>Create and open {selectedTemplate.kind === "word" ? "Word" : "Excel"} file</button>
            </footer>
          </section>
        </div>
      )}

      <section className="office-library">
        <div className="office-library-heading">
          <div>
            <h2>My Office documents</h2>
            <p>{documents.length} saved documents</p>
          </div>

          <button
            onClick={() => void loadDocuments()}
            disabled={loadingLibrary || busy}
            title="Refresh documents"
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>

        <div className="office-library-controls">
          <div className="office-library-search">
            <Search size={17} />
            <input
              type="search"
              placeholder="Search documents..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search documents"
            />
            {search && (
              <button
                type="button"
                title="Clear search"
                onClick={() => setSearch("")}
              >
                <X size={15} />
              </button>
            )}
          </div>

          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as typeof filter)}
            aria-label="Filter document type"
          >
            <option value="all">All files</option>
            <option value="word">Word documents</option>
            <option value="excel">Excel workbooks</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Sort documents"
          >
            <option value="date">Recently updated</option>
            <option value="name">Name</option>
            <option value="size">File size</option>
          </select>
        </div>

        {!loadingLibrary && documents.length > 0 && (
          <div className="office-bulk-actions">
            <label>
              <input
                type="checkbox"
                checked={
                  visibleDocuments.length > 0 &&
                  visibleDocuments.every((doc) => selectedIds.includes(doc.id))
                }
                onChange={toggleSelectAll}
                aria-label="Select all visible documents"
              />
              Select all ({visibleDocuments.length})
            </label>

            <span>{selectedIds.length} selected</span>

            <button
              type="button"
              disabled={busy || selectedIds.length === 0}
              onClick={() => void deleteSelectedDocuments()}
            >
              <Trash2 size={15} />
              Delete selected
            </button>
          </div>
        )}

        {loadingLibrary ? (
          <p className="office-status">
            <LoaderCircle className="office-spin" size={16} />
            Loading documents…
          </p>
        ) : documents.length === 0 ? (
          <div className="office-empty-library">
            <FileText size={30} />
            <p>No saved Word or Excel documents yet.</p>
          </div>
        ) : visibleDocuments.length === 0 ? (
          <div className="office-empty-library">
            <Search size={28} />
            <p>No documents match your search or filter.</p>
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setFilter("all");
              }}
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="office-document-list">
            {visibleDocuments.map((doc) => (
              <article className="office-document-item" key={doc.id}>
                <input
                  className="office-document-checkbox"
                  type="checkbox"
                  checked={selectedIds.includes(doc.id)}
                  onChange={() => toggleSelected(doc.id)}
                  aria-label={`Select ${doc.name}`}
                />

                <div
                  className={`office-document-icon ${
                    doc.editorType === "cell" ? "excel" : "word"
                  }`}
                >
                  {doc.editorType === "cell" ? (
                    <Sheet size={23} />
                  ) : (
                    <FileText size={23} />
                  )}
                </div>

                <div className="office-document-info">
                  <strong title={doc.name}>{doc.name}</strong>

                  <div className="office-document-meta">
                    <span>
                      {doc.editorType === "cell"
                        ? "Excel workbook"
                        : "Word document"}
                    </span>
                    <span>
                      <HardDrive size={13} />
                      {formatSize(doc.size)}
                    </span>
                    <span>
                      <Clock size={13} />
                      {formatDate(doc.updatedAt)}
                    </span>
                  </div>
                </div>

                <div className="office-document-actions">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void openExistingDocument(doc.id)}
                    title="Open document"
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => downloadDocument(doc.id)}
                    title="Download document"
                  >
                    <Download size={16} />
                    <span>Download</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setRenaming(doc);
                      setRenameValue(doc.name);
                    }}
                    title="Rename document"
                  >
                    <Pencil size={16} />
                    <span>Rename</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void deleteDocument(doc)}
                    title="Delete document"
                  >
                    <Trash2 size={16} />
                    <span>Delete</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {renaming && (
        <div className="office-rename-overlay">
          <form
            className="office-rename-dialog"
            onSubmit={(e) => {
              e.preventDefault();
              void saveRename();
            }}
          >
            <h3>Rename document</h3>
            <label htmlFor="office-rename-input">File name</label>
            <input
              id="office-rename-input"
              autoFocus
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              maxLength={150}
              required
            />
            <p>The existing file extension must remain unchanged.</p>
            <div>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setRenaming(null);
                  setRenameValue("");
                }}
              >
                Cancel
              </button>
              <button type="submit" disabled={busy || !renameValue.trim()}>
                Save name
              </button>
            </div>
          </form>
        </div>
      )}

      {busy && (
        <p className="office-status">
          <LoaderCircle className="office-spin" size={16} />
          Preparing document…
        </p>
      )}

      {error && (
        <div className="office-error" role="alert">
          <AlertTriangle size={17} />
          {error}
        </div>
      )}

      {!DOCUMENT_SERVER_URL && (
        <div className="office-warning">
          <AlertTriangle size={17} />
          ONLYOFFICE Document Server is not configured.
        </div>
      )}

      <p className="office-status">{status}</p>
    </main>
  );
}
