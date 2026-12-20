import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  LayoutDashboard,
  FileText,
  FolderOpen,
  ShieldCheck,
  Settings,
  HelpCircle,
  Bell,
  Plus,
  ArrowUpRight,
  Clock3,
  Sparkles,
  FileUp,
  ScanText,
  Search,
  Pencil,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Home,
  LoaderCircle,
  MousePointer2,
  Highlighter,
  Type,
  Square,
  Eraser,
  Undo2,
  Redo2,
  Download,
  X,
  AlertTriangle,
  ArrowUp,
  ArrowDown,
  RotateCw,
  Trash2,
} from "lucide-react";

import * as pdfjsLib from "pdfjs-dist";
import { createWorker } from "tesseract.js";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { PDFDocument, degrees } from "pdf-lib";
import {
  clearSavedSession,
  loadSavedSession,
  listRecentDocuments,
  loadRecentDocument,
  removeRecentDocument,
  renameRecentDocument,
  getStorageUsage,
  saveSession,
  updateSavedAnnotations,
  startNewWorkspace,
} from "./sessionStorage";

import "./App.css";

const ConverterWorkspace = React.lazy(
  () => import("./ConverterWorkspace")
);
const ImageConverter = React.lazy(
  () => import("./ImageConverter")
);


pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

type Tool = "select" | "highlight" | "text" | "rectangle" | "redaction";

type Annotation = {
  id: string;
  page: number;
  type: Exclude<Tool, "select">;
  x: number;
  y: number;
  w: number;
  h: number;
  text?: string;
  fontFamily?: string;
  fontSize?: number;
  color?: string;
  bold?: boolean;
  italic?: boolean;
  textAlign?: "left" | "center" | "right";
  pageWidth: number;
  pageHeight: number;
};

type RecentDocument = {
  id: string;
  fileName: string;
  size: number;
  updatedAt: number;
  lastOpenedAt: number;
};

function makeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function Dashboard({
  onOpen,
  recentDocuments,
  onOpenRecent,
  onRemoveRecent,
  onRenameRecent,
  onNewWorkspace,
}: {
  onOpen: (file: File, annotations?: Annotation[]) => void;
  recentDocuments: RecentDocument[];
  onOpenRecent: (id: string) => void;
  onRemoveRecent: (id: string) => void;
  onRenameRecent: (id: string, name: string) => void;
  onNewWorkspace: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  const [searchTerm, setSearchTerm] = useState("");
  type ThemeName = "midnight" | "emerald" | "corporate" | "modern";
  const [theme, setTheme] = useState<ThemeName>(() => {
    const saved = window.localStorage.getItem("statementai-theme");
    return saved === "midnight" || saved === "emerald" || saved === "corporate" || saved === "modern" ? saved : "corporate";
  });

  const changeTheme = (nextTheme: ThemeName) => {
  setTheme(nextTheme);

  document.documentElement.setAttribute(
    "data-statement-theme",
    nextTheme
  );

  window.localStorage.setItem("statementai-theme", nextTheme);
};

useEffect(() => {
  document.documentElement.setAttribute(
    "data-statement-theme",
    theme
  );

  window.localStorage.setItem("statementai-theme", theme);
}, [theme]);

  const [activeView, setActiveView] = useState<
    "dashboard" | "settings" | "privacy" | "converter"
  >("dashboard");

  const [storageUsage, setStorageUsage] = useState<{
    usage: number;
    quota: number;
  } | null>(null);

  useEffect(() => {
    let active = true;

    getStorageUsage()
      .then((value) => {
        if (active) setStorageUsage(value);
      })
      .catch((error) => {
        console.error("Could not read browser storage usage:", error);
      });

    return () => {
      active = false;
    };
  }, [recentDocuments]);

  function formatBytes(bytes: number) {
    if (bytes < 1024) return `${bytes} B`;

    const units = ["KB", "MB", "GB", "TB"];
    let value = bytes / 1024;
    let unit = 0;

    while (value >= 1024 && unit < units.length - 1) {
      value /= 1024;
      unit++;
    }

    return `${value.toFixed(1)} ${units[unit]}`;
  }

  function formatDate(timestamp: number) {
    if (!timestamp) return "Date unavailable";
    return new Date(timestamp).toLocaleString();
  }

  const filteredDocuments = recentDocuments.filter((doc) =>
    doc.fileName.toLowerCase().includes(searchTerm.trim().toLowerCase())
  );

  function handleFile(file?: File) {
    if (!file) return;

    if (
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      alert("Please select a PDF file.");
      return;
    }

    onOpen(file);
  }

  function handleNewWorkspaceClick() {
    console.log("New Workspace button clicked");
    setActiveView("dashboard");
    setSearchTerm("");
    onNewWorkspace();
  }

  return (
    <><div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <FileText size={22} />
          </div>
          <div>
            <strong>StatementAI</strong>
            <span>PDF Workspace</span>
          </div>
        </div>

        <div className="side-label">WORKSPACE</div>

        <button
          className={`nav-item ${activeView === "dashboard" ? "active" : ""}`}
          onClick={() => setActiveView("dashboard")}
        >
          <LayoutDashboard size={18} />
          Dashboard
        </button>

        <button
          className="nav-item"
          onClick={() => inputRef.current?.click()}
        >
          <FolderOpen size={18} />
          My documents
        </button>

        <div className="side-label">TOOLS</div>

        <button
          className={`nav-item ${activeView === "privacy" ? "active" : ""}`}
          onClick={() => setActiveView("privacy")}
        >
          <ShieldCheck size={18} />
          Image Converter
        </button>

        <button className="nav-item">
          <ScanText size={18} />
          Document analysis
        </button>

        <button
          className={`nav-item ${activeView === "converter" ? "active" : ""}`}
          onClick={() => setActiveView("converter")}
        >
          <FileText size={18} />
          Converter workspace
        </button>
      <div className="sidebar-bottom">
        <button
          className={`nav-item ${activeView === "settings" ? "active" : ""}`}
          onClick={() => setActiveView("settings")}
        >
          <Settings size={18} />
          Settings
        </button>

        <button className="nav-item">
          <HelpCircle size={18} />
          Help center
        </button>

        <div className="privacy-card">
          <ShieldCheck size={20} />
          <strong>Local workspace</strong>
          <span>
            Your PDFs are stored in this browser on this device. They are
            not uploaded to a server.
          </span>
        </div>
      </div>
    </aside><main className="dashboard-main">
        <header className="topbar">
          <div>
            <span className="muted">Workspace / </span>
            {activeView === "settings"
  ? "Settings"
  : activeView === "privacy"
    ? "Image Converter"
    : activeView === "converter"
      ? "Converter workspace"
      : "Dashboard"}
          </div>

          <div className="top-actions">
            <button
              className="secondary-button"
              onClick={handleNewWorkspaceClick}
            >
              <Plus size={16} />
              New Workspace
            </button>

            <button className="icon-button">
              <Bell size={19} />
            </button>

            <div className="avatar">J</div>
          </div>
        </header>

       {activeView === "converter" ? (
          <React.Suspense fallback={<div className="loading-screen">Loading converter...</div>}>
            <ConverterWorkspace onBack={() => setActiveView("dashboard")} />
          </React.Suspense>
        ) : activeView === "privacy" ? (
          <React.Suspense fallback={<div className="loading-screen">Loading image tools...</div>}>
            <ImageConverter onBack={() => setActiveView("dashboard")} />
          </React.Suspense>
        ) : activeView === "settings" ? (
          <section className="recent-section" style={{ maxWidth: 900 }}>
            <div className="section-heading">
              <div>
                <h1>Settings</h1>
                <p>
                  Manage local workspace information and review browser
                  storage.
                </p>
              </div>
            </div>

            <div
              style={{
                padding: 20,
                marginTop: 20,
                border: "1px solid var(--border, #e5e7eb)",
                borderRadius: 12,
                background: "var(--card, #fff)",
              }}
            >
              <h3>Appearance</h3>
              <p>Choose a color theme for the dashboard, converter and PDF editor.</p>
              <div className="theme-picker" role="group" aria-label="Color theme">
                <button type="button" className={`theme-choice theme-midnight ${theme === "midnight" ? "selected" : ""}`} aria-pressed={theme === "midnight"} onClick={() => changeTheme("midnight")}><span className="theme-swatch" />Midnight Purple</button>
                <button type="button" className={`theme-choice theme-emerald ${theme === "emerald" ? "selected" : ""}`} aria-pressed={theme === "emerald"} onClick={() => changeTheme("emerald")}><span className="theme-swatch" />Emerald Professional</button>
                <button type="button" className={`theme-choice theme-corporate ${theme === "corporate" ? "selected" : ""}`} aria-pressed={theme === "corporate"} onClick={() => changeTheme("corporate")}><span className="theme-swatch" />Corporate Premium</button>
                <button type="button" className={`theme-choice theme-modern ${theme === "modern" ? "selected" : ""}`} aria-pressed={theme === "modern"} onClick={() => changeTheme("modern")}><span className="theme-swatch" />Modern Dark</button>
              </div>
              <div className="panel-divider" />
              <h3>Local privacy</h3>
              <p>
                Your PDFs and annotations are stored in this browser on
                this device.
              </p>

              <p style={{ color: "#a16207" }}>
                Browser storage is not encrypted. Do not use sensitive real
                bank statements until the application has undergone a
                security review.
              </p>

              <h3>Browser storage</h3>

              {storageUsage ? (
                <p>
                  Used: {formatBytes(storageUsage.usage)} /{" "}
                  {formatBytes(storageUsage.quota)}
                </p>
              ) : (
                <p>Storage details unavailable.</p>
              )}

              <button
                className="secondary-button"
                onClick={() => getStorageUsage().then(setStorageUsage).catch(console.error)}
              >
                Refresh usage
              </button>

              <button
                className="primary-button"
                onClick={() => setActiveView("dashboard")}
              >
                Back to dashboard
              </button>
            </div>
          </section>
        ) : (
          <>
            <section className="welcome dashboard-hero">
              <div>
                <div className="eyebrow">
                  <Sparkles size={15} />
                  YOUR DOCUMENT WORKSPACE
                </div>
                <h1>Welcome to StatementAI</h1>
                <p>Convert, manage, review and organize your documents in one workspace.</p>
                <div className="dashboard-hero-tags">
                  <span><ShieldCheck size={14} /> Local processing</span>
                  <span><FileText size={14} /> PDF workspace</span>
                  <span><Sparkles size={14} /> Smart tools</span>
                </div>
              </div>
              <button
                className="primary-button"
                onClick={() => inputRef.current?.click()}
              >
                <Plus size={18} /> Upload PDF
              </button>
            </section>

            <section
              className="upload-panel dashboard-upload"
              role="button"
              tabIndex={0}
              onClick={() => inputRef.current?.click()}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  inputRef.current?.click();
                }
              }}
              onDragOver={(event) => {
                event.preventDefault();
                event.currentTarget.classList.add("drag-active");
              }}
              onDragLeave={(event) => {
                event.currentTarget.classList.remove("drag-active");
              }}
              onDrop={(event) => {
                event.preventDefault();
                event.currentTarget.classList.remove("drag-active");
                handleFile(event.dataTransfer.files?.[0]);
              }}
            >
              <div className="upload-icon">
                <FileUp size={30} />
              </div>
              <h2>Drop your PDF here</h2>
              <p>Drag and drop a PDF file or browse your device.</p>
              <span className="primary-button dashboard-browse">
                <FolderOpen size={17} /> Browse files
              </span>
              <span className="upload-hint">Supported format: PDF</span>
            </section>

            <section className="quick-section">
              <div className="section-heading">
                <div>
                  <h2>Explore your workspace</h2>
                  <p>Choose what you want to do next.</p>
                </div>
              </div>

              <div className="quick-grid dashboard-quick-grid">
                <button
                  type="button"
                  className="quick-card dashboard-action-card"
                  onClick={() => inputRef.current?.click()}
                >
                  <div className="quick-icon blue"><FileText size={21} /></div>
                  <strong>View PDF</strong>
                  <span>Open and navigate PDF documents.</span>
                  <ArrowUpRight size={18} />
                </button>

                <button
                  type="button"
                  className="quick-card dashboard-action-card"
                  onClick={() => inputRef.current?.click()}
                >
                  <div className="quick-icon purple"><Highlighter size={21} /></div>
                  <strong>PDF Editor</strong>
                  <span>Highlight, annotate and add notes.</span>
                  <ArrowUpRight size={18} />
                </button>

                <button
                  type="button"
                  className="quick-card dashboard-action-card"
                  onClick={() => setActiveView("converter")}
                >
                  <div className="quick-icon orange"><FileUp size={21} /></div>
                  <strong>Convert Documents</strong>
                  <span>Convert documents between formats.</span>
                  <ArrowUpRight size={18} />
                </button>

                <button
                  type="button"
                  className="quick-card dashboard-action-card"
                  onClick={() => setActiveView("privacy")}
                >
                  <div className="quick-icon green"><ShieldCheck size={21} /></div>
                  <strong>Privacy Tools</strong>
                  <span>Convert JPG, PNG, HEIC and WEBP images.</span>
                  <ArrowUpRight size={18} />
                </button>
              </div>
            </section>

            <section className="recent-section">
              <div className="section-heading">
                <div>
                  <h2>Recent documents</h2>
                  <p>
                    Saved on this browser only. Select a document to
                    continue.
                  </p>
                </div>

                {storageUsage && (
                  <div style={{ fontSize: 12, opacity: 0.75 }}>
                    Browser storage used:{" "}
                    <strong>{formatBytes(storageUsage.usage)}</strong>
                  </div>
                )}
              </div>

              {recentDocuments.length > 0 && (
                <div
                  style={{
                    position: "relative",
                    margin: "12px 0 16px",
                    maxWidth: 440,
                  }}
                >
                  <Search
                    size={17}
                    style={{
                      position: "absolute",
                      left: 12,
                      top: 12,
                      opacity: 0.55,
                    }} />

                  <input
                    aria-label="Search recent documents"
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                    placeholder="Search documents by filename..."
                    style={{
                      width: "100%",
                      boxSizing: "border-box",
                      padding: "10px 12px 10px 38px",
                      border: "1px solid var(--border, #e5e7eb)",
                      borderRadius: 10,
                      background: "var(--card, #fff)",
                    }} />
                </div>
              )}

              {recentDocuments.length === 0 ? (
                <div className="empty-state">
                  <Clock3 size={25} />
                  <strong>No recent documents</strong>
                  <span>Upload a PDF to begin.</span>
                </div>
              ) : filteredDocuments.length === 0 ? (
                <div className="empty-state">
                  <Search size={25} />
                  <strong>No matching documents</strong>
                  <span>Try another filename.</span>
                </div>
              ) : (
                <div style={{ display: "grid", gap: 12 }}>
                  {filteredDocuments.map((doc) => (
                    <div
                      key={doc.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 12,
                        padding: 16,
                        border: "1px solid var(--border, #e5e7eb)",
                        borderRadius: 12,
                        background: "var(--card, #fff)",
                        flexWrap: "wrap",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 12,
                          minWidth: 0,
                          flex: 1,
                        }}
                      >
                        <FileText size={22} />

                        <div style={{ minWidth: 0 }}>
                          <strong
                            style={{
                              display: "block",
                              overflowWrap: "anywhere",
                            }}
                          >
                            {doc.fileName}
                          </strong>
                          <span
                            style={{
                              display: "block",
                              fontSize: 12,
                              opacity: 0.75,
                              marginTop: 5,
                            }}
                          >
                            {formatBytes(doc.size)} · Last opened:{" "}
                            {formatDate(doc.lastOpenedAt || doc.updatedAt)}
                          </span>
                        </div>
                      </div>

                      <div
                        style={{
                          display: "flex",
                          gap: 8,
                          flexWrap: "wrap",
                        }}
                      >
                        <button
                          className="primary-button"
                          onClick={() => onOpenRecent(doc.id)}
                        >
                          Open
                        </button>

                        <button
                          className="secondary-button"
                          onClick={() => {
                            const proposed = window.prompt(
                              "Rename this document:",
                              doc.fileName.replace(/\.pdf$/i, "")
                            );

                            if (proposed?.trim()) {
                              onRenameRecent(doc.id, proposed.trim());
                            }
                          } }
                        >
                          <Pencil size={15} />
                          Rename
                        </button>

                        <button
                          className="secondary-button"
                          onClick={() => {
                            if (window.confirm(
                              `Remove "${doc.fileName}" from Recent Documents?`
                            )) {
                              onRemoveRecent(doc.id);
                            }
                          } }
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        hidden
        onChange={(event) => {
          handleFile(event.target.files?.[0]);
          event.currentTarget.value = "";
        } }
      />
    </div>
    </>
  );
}
// ==================================================
// PDF EDITOR
// ==================================================

function PdfWorkspace({
file,
documentId,
initialAnnotations,
onBack,
onClearSession,
}: {
file: File;
documentId: string;
initialAnnotations: Annotation[];
onBack: () => void;
onClearSession: () => void;
}) {
const canvasRef = useRef<HTMLCanvasElement>(null);
const canvasScrollRef = useRef<HTMLDivElement>(null);
const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);

type ResizeHandle = "nw" | "ne" | "sw" | "se";

const dragRef = useRef<{
  startX: number;
  startY: number;
  original?: Annotation;
  id?: string;
  mode?: "move" | "resize";
  handle?: ResizeHandle;
} | null>(null);
const [workingFile, setWorkingFile] = useState<File>(file);
const mergeInputRef = useRef<HTMLInputElement>(null);
const [pdf, setPdf] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
const [page, setPage] = useState(1);
const [pageCount, setPageCount] = useState(0);
const [thumbnailUrls, setThumbnailUrls] = useState<Record<number, string>>({});
const [draggedPageNumber, setDraggedPageNumber] = useState<number | null>(null);
const [zoom, setZoom] = useState(1);
const [tool, setTool] = useState<Tool>("select");

const [annotations, setAnnotations] = useState<Annotation[]>(initialAnnotations);
const [selectedId, setSelectedId] = useState<string | null>(null);
const [history, setHistory] = useState<Annotation[][]>([]);
const [future, setFuture] = useState<Annotation[][]>([]);

const [viewportSize, setViewportSize] = useState({ width: 0, height: 0 });

const [drawingRect, setDrawingRect] = useState<{
x: number; y: number; w: number; h: number;
} | null>(null);

const [loadingError, setLoadingError] = useState("");
const [busy, setBusy] = useState(false);
const [exportMessage, setExportMessage] = useState("");
type SidebarTab = "design" | "elements" | "uploads" | "text" | "pages" | "inspect";

type InspectedText = {
  id: string;
  text: string;
  fontName: string;
  direction: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

const [activeSidebarTab, setActiveSidebarTab] = useState<SidebarTab>("pages");
const [inspectedText, setInspectedText] = useState<InspectedText[]>([]);
const [inspectorSearch, setInspectorSearch] = useState("");
const [inspectorLoading, setInspectorLoading] = useState(false);
const [inspectorError, setInspectorError] = useState("");
const [selectedTextObject, setSelectedTextObject] = useState<string | null>(null);
const [inspectedImages, setInspectedImages] = useState<Array<{
  id: string;
  kind: string;
  width: number | null;
  height: number | null;
}>>([]);
const [selectedImageObject, setSelectedImageObject] = useState<string | null>(null);

const [ocrText, setOcrText] = useState("");
const [ocrProgress, setOcrProgress] = useState(0);
const [ocrRunning, setOcrRunning] = useState(false);
const [ocrError, setOcrError] = useState("");
const [ocrConfidence, setOcrConfidence] = useState<number | null>(null);

const pageAnnotations = annotations.filter(item => item.page === page);

const selectedAnnotation = annotations.find(
  item => item.id === selectedId
);
// Persist annotation changes locally.
useEffect(() => {
const timer = window.setTimeout(() => {
void updateSavedAnnotations(annotations, documentId).catch(error => {
console.error("Could not save annotations locally:", error);
});
}, 400);

return () => window.clearTimeout(timer);
}, [annotations, documentId]);

const saveAnnotations = useCallback((next: Annotation[]) => {
setHistory(old => [...old, annotations]);
setFuture([]);
setAnnotations(next);
}, [annotations]);

// Load PDF
useEffect(() => {
let cancelled = false;
let loadingTask: ReturnType<typeof pdfjsLib.getDocument> | null = null;

async function loadPdf() {
try {
setLoadingError("");
setPdf(null);
setPageCount(0);
setPage(1);
setViewportSize({ width: 0, height: 0 });
setHistory([]);
setFuture([]);
setSelectedId(null);

const data = await file.arrayBuffer();
if (cancelled) return;

loadingTask = pdfjsLib.getDocument({ data });
const loadedPdf = await loadingTask.promise;

if (cancelled) return;

setPdf(loadedPdf);
setPageCount(loadedPdf.numPages);
} catch (error) {
console.error("PDF loading error:", error);
if (!cancelled) {
setLoadingError(error instanceof Error ? error.message : "Unable to load PDF.");
}
}
}

void loadPdf();

return () => {
cancelled = true;
renderTaskRef.current?.cancel();
if (loadingTask) void loadingTask.destroy();
};
}, [workingFile]);

// Render lightweight page previews for the thumbnail navigation panel.
useEffect(() => {
  if (!pdf || !pageCount) {
    setThumbnailUrls({});
    return;
  }

  let cancelled = false;
  const generated: Record<number, string> = {};

  async function renderThumbnails() {
    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber++) {
      if (cancelled) return;
      try {
        const pdfPage = await pdf!.getPage(pageNumber);
        const viewport = pdfPage.getViewport({ scale: 0.22 });
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.ceil(viewport.width));
        canvas.height = Math.max(1, Math.ceil(viewport.height));
        const context = canvas.getContext("2d");
        if (!context) continue;
        await pdfPage.render({ canvas, canvasContext: context, viewport }).promise;
        if (cancelled) return;
        generated[pageNumber] = canvas.toDataURL("image/jpeg", 0.72);
        setThumbnailUrls({ ...generated });
        canvas.width = 1;
        canvas.height = 1;
      } catch (error) {
        if (!cancelled) console.warn(`Could not render thumbnail for page ${pageNumber}:`, error);
      }
    }
  }

  void renderThumbnails();
  return () => { cancelled = true; };
}, [pdf, pageCount]);

// Extract searchable text objects from the currently selected PDF page.
useEffect(() => {
  if (!pdf) {
    setInspectedText([]);
    setInspectorError("");
    return;
  }

  let cancelled = false;

  async function inspectPage() {
    setInspectorLoading(true);
    setInspectorError("");
    setSelectedTextObject(null);

    try {
      const pdfPage = await pdf!.getPage(page);
      const content = await pdfPage.getTextContent();

      const objects: InspectedText[] = content.items
        .filter((item): item is import("pdfjs-dist/types/src/display/api").TextItem =>
          "str" in item && typeof item.str === "string" && item.str.trim().length > 0
        )
        .map((item, index) => ({
          id: `${page}-${index}`,
          text: item.str,
          fontName: item.fontName || "Unknown",
          direction: item.dir || "ltr",
          x: Number(item.transform[4].toFixed(2)),
          y: Number(item.transform[5].toFixed(2)),
          width: Number(item.width.toFixed(2)),
          height: Number(item.height.toFixed(2))
        }));

      if (!cancelled) setInspectedText(objects);
    } catch (error) {
      if (!cancelled) {
        setInspectorError(
          error instanceof Error ? error.message : "Could not inspect this page."
        );
        setInspectedText([]);
      }
    } finally {
      if (!cancelled) setInspectorLoading(false);
    }
  }

  void inspectPage();
  return () => { cancelled = true; };
}, [pdf, page]);

// Detect image drawing operations on the current PDF page.
useEffect(() => {
  if (!pdf) {
    setInspectedImages([]);
    setSelectedImageObject(null);
    return;
  }

  let cancelled = false;

  async function inspectImages() {
    try {
      const pdfPage = await pdf!.getPage(page);
      const operatorList = await pdfPage.getOperatorList();
      const OPS = pdfjsLib.OPS;

      const imageOps = new Map<number, string>([
        [OPS.paintImageXObject, "Image XObject"],
        [OPS.paintInlineImageXObject, "Inline image"],
        [OPS.paintXObject, "Image XObject"],
        [OPS.paintImageMaskXObject, "Image mask"],
        [OPS.paintImageMaskXObjectGroup, "Image mask group"],
        [OPS.paintImageXObjectRepeat, "Repeated image"],
        [OPS.paintImageMaskXObjectRepeat, "Repeated image mask"]
      ]);

      const found: Array<{
        id: string;
        kind: string;
        width: number | null;
        height: number | null;
      }> = [];

      for (let index = 0; index < operatorList.fnArray.length; index++) {
        const operation = operatorList.fnArray[index];
        const kind = imageOps.get(operation);
        if (!kind) continue;

        const args = operatorList.argsArray[index] as unknown[] | null;
        const first = args?.[0] as {
          width?: number;
          height?: number;
        } | string | undefined;

        const width = typeof first === "object" && first
          ? first.width ?? null
          : typeof args?.[1] === "number" ? args[1] : null;

        const height = typeof first === "object" && first
          ? first.height ?? null
          : typeof args?.[2] === "number" ? args[2] : null;

        const objectId = typeof first === "string"
          ? first
          : `page-${page}-image-${found.length + 1}`;

        found.push({
          id: `${page}-${index}-${objectId}`,
          kind,
          width,
          height
        });
      }

      if (!cancelled) {
        setInspectedImages(found);
        setSelectedImageObject(null);
      }
    } catch (error) {
      console.error("PDF image inspection failed:", error);
      if (!cancelled) setInspectedImages([]);
    }
  }

  void inspectImages();
  return () => { cancelled = true; };
}, [pdf, page]);

// Run English OCR against the currently selected PDF page.
async function runPageOcr() {
  if (!pdf || ocrRunning) return;

  setOcrRunning(true);
  setOcrProgress(0);
  setOcrText("");
  setOcrError("");
  setOcrConfidence(null);

  let worker: Awaited<ReturnType<typeof createWorker>> | null = null;
  let canvas: HTMLCanvasElement | null = null;

  try {
    const pdfPage = await pdf.getPage(page);
    const viewport = pdfPage.getViewport({ scale: 1.8 });

    canvas = document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);

    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Could not create the OCR canvas.");
    }

    await pdfPage.render({
      canvas,
      canvasContext: context,
      viewport
    }).promise;

    worker = await createWorker("eng", 1, {
      logger: message => {
        if (message.status === "recognizing text") {
          setOcrProgress(Math.round((message.progress || 0) * 100));
        }
      }
    });

    const result = await worker.recognize(canvas);
    const recognized = result.data.text.trim();

    setOcrText(recognized);
    setOcrConfidence(Math.round(result.data.confidence));

    if (!recognized) {
      setOcrError("No readable text was detected on this page.");
    } else {
      setOcrProgress(100);
    }
  } catch (error) {
    console.error("OCR failed:", error);
    setOcrError(
      error instanceof Error ? error.message : "OCR could not process this page."
    );
  } finally {
    if (worker) {
      try {
        await worker.terminate();
      } catch (error) {
        console.warn("Could not terminate OCR worker:", error);
      }
    }

    if (canvas) {
      canvas.width = 1;
      canvas.height = 1;
    }

    setOcrRunning(false);
  }
}

// Render page
useEffect(() => {
let cancelled = false;
let currentTask: pdfjsLib.RenderTask | null = null;

async function renderPage() {
if (!pdf || !canvasRef.current) return;

try {
const previousTask = renderTaskRef.current;
if (previousTask) {
previousTask.cancel();
try {
await previousTask.promise;
} catch {
// Previous render was cancelled.
}
}

if (cancelled || !canvasRef.current) return;

const pdfPage = await pdf.getPage(page);
if (cancelled || !canvasRef.current) return;

const baseViewport = pdfPage.getViewport({ scale: 1 });
const availableWidth =
  canvasScrollRef.current?.clientWidth
    ? canvasScrollRef.current.clientWidth - 16
    : 0;

const isMobile = window.matchMedia("(max-width: 600px)").matches;

const effectiveZoom =
  isMobile && availableWidth > 0
    ? Math.min(zoom, availableWidth / baseViewport.width)
    : zoom;

const viewport = pdfPage.getViewport({ scale: effectiveZoom });
const canvas = canvasRef.current;
const context = canvas.getContext("2d");

if (!context) throw new Error("Cannot create canvas context.");

const dpr = window.devicePixelRatio || 1;
canvas.width = Math.floor(viewport.width * dpr);
canvas.height = Math.floor(viewport.height * dpr);
canvas.style.width = `${viewport.width}px`;
canvas.style.height = `${viewport.height}px`;

setViewportSize({ width: viewport.width, height: viewport.height });

const task = pdfPage.render({
canvas,
canvasContext: context,
viewport,
transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined
});

currentTask = task;
renderTaskRef.current = task;
await task.promise;

if (!cancelled) setLoadingError("");
} catch (error) {
if (error instanceof Error && error.name === "RenderingCancelledException") return;
console.error("PDF rendering error:", error);

if (!cancelled) {
setLoadingError(error instanceof Error ? error.message : "PDF rendering failed.");
}
}
}

void renderPage();

return () => {
cancelled = true;
currentTask?.cancel();
};
}, [pdf, page, zoom]);

// Keyboard shortcuts: Ctrl/Cmd+Z, Ctrl/Cmd+Y, Delete, and page navigation.
useEffect(() => {
  function onKeyDown(event: KeyboardEvent) {
    const target = event.target as HTMLElement | null;
    if (target && (target.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(target.tagName))) return;
    const mod = event.ctrlKey || event.metaKey;
    if (mod && event.key.toLowerCase() === "z") { event.preventDefault(); if (event.shiftKey) redo(); else undo(); return; }
    if (mod && event.key.toLowerCase() === "y") { event.preventDefault(); redo(); return; }
    if (event.key === "Delete" || event.key === "Backspace") { if (selectedId) { event.preventDefault(); deleteSelected(); } return; }
    if (event.key === "ArrowLeft") setPage(value => Math.max(1, value - 1));
    if (event.key === "ArrowRight") setPage(value => Math.min(pageCount, value + 1));
  }
  window.addEventListener("keydown", onKeyDown);
  return () => window.removeEventListener("keydown", onKeyDown);
}, [pageCount, selectedId, history, future, annotations]);

// Convert screen coordinates to SVG coordinates.
function pointerPosition(event: React.PointerEvent<SVGSVGElement>) {
const rect = event.currentTarget.getBoundingClientRect();

const scaleX = viewportSize.width / rect.width;
const scaleY = viewportSize.height / rect.height;

return {
x: Math.max(0, Math.min(viewportSize.width, (event.clientX - rect.left) * scaleX)),
y: Math.max(0, Math.min(viewportSize.height, (event.clientY - rect.top) * scaleY))
};
}

// Start annotation interaction.
function handlePointerDown(event: React.PointerEvent<SVGSVGElement>) {
if (!viewportSize.width || !viewportSize.height) return;

const point = pointerPosition(event);

if (tool === "select") {
const target = [...pageAnnotations].reverse().find(item =>
point.x >= item.x &&
point.x <= item.x + item.w &&
point.y >= item.y &&
point.y <= item.y + item.h
);

setSelectedId(target?.id ?? null);

if (target) {
event.currentTarget.setPointerCapture(event.pointerId);
dragRef.current = {
startX: point.x,
startY: point.y,
original: { ...target },
id: target.id
};
} else {
dragRef.current = null;
}

return;
}

if (tool === "text") {
const note = window.prompt("Enter your note:");

if (note?.trim()) {
saveAnnotations([
...annotations,
{
id: makeId(),
page,
type: "text",
x: point.x,
y: point.y,
w: 180,
h: 32,
text: note.trim(),
pageWidth: viewportSize.width,
pageHeight: viewportSize.height
}
]);
}
return;
}

event.currentTarget.setPointerCapture(event.pointerId);
dragRef.current = { startX: point.x, startY: point.y };
setDrawingRect(null);
setSelectedId(null);
}

// Move annotation or draw shape.
function handlePointerMove(event: React.PointerEvent<SVGSVGElement>) {
const drag = dragRef.current;
if (!drag) return;

const point = pointerPosition(event);

if (tool === "select" && drag.original && drag.id) {
const dx = point.x - drag.startX;
const dy = point.y - drag.startY;

setAnnotations(old => old.map(item =>
item.id === drag.id
? {
...item,
x: Math.max(0, Math.min(viewportSize.width - item.w, drag.original!.x + dx)),
y: Math.max(0, Math.min(viewportSize.height - item.h, drag.original!.y + dy))
}
: item
));

return;
}

setDrawingRect({
x: Math.min(drag.startX, point.x),
y: Math.min(drag.startY, point.y),
w: Math.abs(point.x - drag.startX),
h: Math.abs(point.y - drag.startY)
});
}

// Finish annotation interaction.
function handlePointerUp() {
const drag = dragRef.current;
if (!drag) return;

if (tool === "select" && drag.original && drag.id) {
const moved = annotations.some(item =>
item.id === drag.id &&
(item.x !== drag.original!.x || item.y !== drag.original!.y)
);

if (moved) {
setHistory(old => [...old, annotations]);
setFuture([]);
}
} else if (drawingRect && drawingRect.w > 3 && drawingRect.h > 3) {
saveAnnotations([
...annotations,
{
id: makeId(),
page,
type: tool as Exclude<Tool, "select">,
...drawingRect,
pageWidth: viewportSize.width,
pageHeight: viewportSize.height
}
]);
}

dragRef.current = null;
setDrawingRect(null);
}

function undo() {
if (!history.length) return;
const previous = history[history.length - 1];
setFuture(old => [...old, annotations]);
setHistory(old => old.slice(0, -1));
setAnnotations(previous);
setSelectedId(null);
}

function redo() {
if (!future.length) return;
const next = future[future.length - 1];
setHistory(old => [...old, annotations]);
setFuture(old => old.slice(0, -1));
setAnnotations(next);
setSelectedId(null);
}

function deleteSelected() {
if (!selectedId) return;
saveAnnotations(annotations.filter(item => item.id !== selectedId));
setSelectedId(null);
}

// Save a changed PDF as the new working document and reload the viewer.
async function applyPdfPageChange(nextPdf: PDFDocument, successMessage: string) {
  const savedBytes = await nextPdf.save();
  const nextFile = new File(
    [new Uint8Array(savedBytes)],
    workingFile.name,
    { type: "application/pdf", lastModified: Date.now() }
  );
  setWorkingFile(nextFile);
  setExportMessage(successMessage);
}

// Move the current page one position up or down in the PDF.
async function movePage(direction: -1 | 1, pageNumber: number = page) {
  if (busy || !pageCount) return;
  const fromIndex = pageNumber - 1;
  const toIndex = fromIndex + direction;
  if (toIndex < 0 || toIndex >= pageCount) return;

  try {
    setBusy(true);
    const source = await PDFDocument.load(await workingFile.arrayBuffer());
    const order = Array.from({ length: pageCount }, (_, index) => index);
    [order[fromIndex], order[toIndex]] = [order[toIndex], order[fromIndex]];

    const reordered = await PDFDocument.create();
    const copiedPages = await reordered.copyPages(source, order);
    copiedPages.forEach(item => reordered.addPage(item));
    await applyPdfPageChange(reordered, `Page ${fromIndex + 1} moved ${direction < 0 ? "up" : "down"}.`);

    // Keep annotations attached to the page that moved.
    setAnnotations(old => old.map(item => {
      if (item.page === fromIndex + 1) return { ...item, page: toIndex + 1 };
      if (item.page === toIndex + 1) return { ...item, page: fromIndex + 1 };
      return item;
    }));
    setPage(toIndex + 1);
  } catch (error) {
    console.error("Page reorder failed:", error);
    setExportMessage(error instanceof Error ? error.message : "Could not reorder page.");
  } finally {
    setBusy(false);
  }
}

// Reorder a page by dropping its thumbnail onto another page.
async function reorderPage(fromPageNumber: number, toPageNumber: number) {
  if (busy || fromPageNumber === toPageNumber || !pageCount) return;
  const fromIndex = fromPageNumber - 1;
  const toIndex = toPageNumber - 1;
  if (fromIndex < 0 || toIndex < 0 || fromIndex >= pageCount || toIndex >= pageCount) return;

  try {
    setBusy(true);
    const source = await PDFDocument.load(await workingFile.arrayBuffer());
    const order = Array.from({ length: pageCount }, (_, index) => index);
    const [movedIndex] = order.splice(fromIndex, 1);
    order.splice(toIndex, 0, movedIndex);

    const output = await PDFDocument.create();
    const copiedPages = await output.copyPages(source, order);
    copiedPages.forEach(item => output.addPage(item));
    await applyPdfPageChange(output, `Page ${fromPageNumber} moved to position ${toPageNumber}.`);

    // Keep annotations attached to their original PDF page as its position changes.
    const oldToNewPage = new Map<number, number>();
    order.forEach((oldIndex, newIndex) => oldToNewPage.set(oldIndex + 1, newIndex + 1));
    setAnnotations(old => old.map(item => ({ ...item, page: oldToNewPage.get(item.page) ?? item.page })));
    setPage(toPageNumber);
  } catch (error) {
    console.error("Drag-and-drop page reorder failed:", error);
    setExportMessage(error instanceof Error ? error.message : "Could not reorder page.");
  } finally {
    setBusy(false);
    setDraggedPageNumber(null);
  }
}

// Delete the current page. A PDF must retain at least one page.
async function deleteCurrentPage() {
  if (busy || pageCount <= 1) {
    if (pageCount <= 1) setExportMessage("A PDF must contain at least one page.");
    return;
  }
  if (!window.confirm(`Delete page ${page} from this working PDF? This change will be included in the next export.`)) return;

  try {
    setBusy(true);
    const source = await PDFDocument.load(await workingFile.arrayBuffer());
    const removedIndex = page - 1;
    const order = Array.from({ length: pageCount }, (_, index) => index).filter(index => index !== removedIndex);
    const output = await PDFDocument.create();
    const copiedPages = await output.copyPages(source, order);
    copiedPages.forEach(item => output.addPage(item));
    await applyPdfPageChange(output, `Page ${page} deleted from the working PDF.`);

    setAnnotations(old => old
      .filter(item => item.page !== page)
      .map(item => item.page > page ? { ...item, page: item.page - 1 } : item));
    setSelectedId(null);
    setPage(Math.min(page, pageCount - 1));
  } catch (error) {
    console.error("Page deletion failed:", error);
    setExportMessage(error instanceof Error ? error.message : "Could not delete page.");
  } finally {
    setBusy(false);
  }
}

// Page-specific wrappers used by the thumbnail action buttons.
async function rotateCurrentPageFor(pageNumber: number) {
  setPage(pageNumber);
  if (busy) return;
  try {
    setBusy(true);
    const source = await PDFDocument.load(await workingFile.arrayBuffer());
    const targetPage = source.getPage(pageNumber - 1);
    targetPage.setRotation(degrees((targetPage.getRotation().angle + 90) % 360));
    await applyPdfPageChange(source, `Page ${pageNumber} rotated 90° clockwise.`);
  } catch (error) {
    console.error("Page rotation failed:", error);
    setExportMessage(error instanceof Error ? error.message : "Could not rotate page.");
  } finally {
    setBusy(false);
  }
}

async function deletePageNumber(pageNumber: number) {
  setPage(pageNumber);
  if (busy || pageCount <= 1) return;
  if (!window.confirm(`Delete page ${pageNumber} from this working PDF? This change will be included in the next export.`)) return;
  try {
    setBusy(true);
    const source = await PDFDocument.load(await workingFile.arrayBuffer());
    const order = Array.from({ length: pageCount }, (_, index) => index).filter(index => index !== pageNumber - 1);
    const output = await PDFDocument.create();
    const copiedPages = await output.copyPages(source, order);
    copiedPages.forEach(item => output.addPage(item));
    await applyPdfPageChange(output, `Page ${pageNumber} deleted from the working PDF.`);
    setAnnotations(old => old.filter(item => item.page !== pageNumber).map(item => item.page > pageNumber ? { ...item, page: item.page - 1 } : item));
    setSelectedId(null);
    setPage(Math.min(pageNumber, pageCount - 1));
  } catch (error) {
    console.error("Page deletion failed:", error);
    setExportMessage(error instanceof Error ? error.message : "Could not delete page.");
  } finally {
    setBusy(false);
  }
}

// Rotate the current PDF page clockwise by 90 degrees.
async function rotateCurrentPage() {
  if (busy || !pageCount) return;
  try {
    setBusy(true);
    const source = await PDFDocument.load(await workingFile.arrayBuffer());
    const targetPage = source.getPage(page - 1);
    const currentAngle = targetPage.getRotation().angle;
    targetPage.setRotation(degrees((currentAngle + 90) % 360));
    await applyPdfPageChange(source, `Page ${page} rotated 90° clockwise.`);
  } catch (error) {
    console.error("Page rotation failed:", error);
    setExportMessage(error instanceof Error ? error.message : "Could not rotate page.");
  } finally {
    setBusy(false);
  }
}
  async function addBlankPage() {
    if (busy) return;
    try { setBusy(true); const doc = await PDFDocument.load(await workingFile.arrayBuffer());
      const current = doc.getPage(Math.max(0, page - 1)); const size = current.getSize();
      doc.insertPage(page, [size.width, size.height]);
      await applyPdfPageChange(doc, "Blank page added after the current page."); setPage(page + 1);
    } catch (error) { setExportMessage(error instanceof Error ? error.message : "Could not add a page."); } finally { setBusy(false); }
  }

  async function duplicateCurrentPage() {
    if (busy || !pageCount) return;
    try { setBusy(true); const doc = await PDFDocument.load(await workingFile.arrayBuffer());
      const [copy] = await doc.copyPages(doc, [page - 1]); doc.insertPage(page, copy);
      await applyPdfPageChange(doc, `Page ${page} duplicated.`); setPage(page + 1);
    } catch (error) { setExportMessage(error instanceof Error ? error.message : "Could not duplicate page."); } finally { setBusy(false); }
  }

  async function addPageNumbers() {
    if (busy || !pageCount) return;
    try { setBusy(true); const doc = await PDFDocument.load(await workingFile.arrayBuffer());
      const font = await doc.embedFont("Helvetica");
      doc.getPages().forEach((item, index) => { const size = item.getSize(); item.drawText(`${index + 1} / ${pageCount}`, { x: size.width - 72, y: 18, size: 9, font }); });
      await applyPdfPageChange(doc, "Page numbers added to the working PDF.");
    } catch (error) { setExportMessage(error instanceof Error ? error.message : "Could not add page numbers."); } finally { setBusy(false); }
  }

  async function addWatermark() {
    const label = window.prompt("Watermark text (for example: CONFIDENTIAL):");
    if (!label?.trim() || busy || !pageCount) return;
    try { setBusy(true); const doc = await PDFDocument.load(await workingFile.arrayBuffer());
      const font = await doc.embedFont("Helvetica-Bold");
      doc.getPages().forEach(item => { const size = item.getSize(); item.drawText(label.trim(), { x: size.width * 0.18, y: size.height * 0.48, size: Math.min(42, size.width / 12), font, opacity: 0.18, rotate: degrees(-32) }); });
      await applyPdfPageChange(doc, "Watermark added to the working PDF.");
    } catch (error) { setExportMessage(error instanceof Error ? error.message : "Could not add watermark."); } finally { setBusy(false); }
  }

  async function mergeSelectedFiles(files: FileList | null) {
    if (!files?.length || busy) return;
    try { setBusy(true); const output = await PDFDocument.load(await workingFile.arrayBuffer());
      for (const item of Array.from(files)) {
        if (item.type !== "application/pdf" && !item.name.toLowerCase().endsWith(".pdf")) continue;
        const other = await PDFDocument.load(await item.arrayBuffer());
        const copied = await output.copyPages(other, other.getPageIndices()); copied.forEach(itemPage => output.addPage(itemPage));
      }
      await applyPdfPageChange(output, "Selected PDF files merged after the current document.");
    } catch (error) { setExportMessage(error instanceof Error ? error.message : "Could not merge PDFs."); } finally { setBusy(false); if (mergeInputRef.current) mergeInputRef.current.value = ""; }
  }

  async function downloadCurrentPage() {
    if (busy || !pageCount) return;
    try { setBusy(true); const source = await PDFDocument.load(await workingFile.arrayBuffer());
      const output = await PDFDocument.create(); const [copy] = await output.copyPages(source, [page - 1]); output.addPage(copy);
      const bytes = await output.save(); const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }));
      const link = document.createElement("a"); link.href = url; link.download = `${workingFile.name.replace(/\.pdf$/i, "")}-page-${page}.pdf`; link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500); setExportMessage(`Page ${page} downloaded as a separate PDF.`);
    } catch (error) { setExportMessage(error instanceof Error ? error.message : "Could not split page."); } finally { setBusy(false); }
  }

  // Export a flattened PDF.
  async function exportPdf() {
    if (!pdf) {
      setExportMessage("PDF is not ready.");
      return;
    }

    const redactionCount = annotations.filter(
      item => item.type === "redaction"
    ).length;

    if (redactionCount > 0) {
      const confirmed = window.confirm(
        `You marked ${redactionCount} redaction area(s). Export will permanently burn these black areas into a flattened copy. The exported PDF will not have searchable/selectable text. The original file will remain unchanged. Continue?`
      );
      if (!confirmed) return;
    }

    try {
      setBusy(true);
      setExportMessage("");

      const output = await PDFDocument.create();
      const renderScale = 1.75;

      // Process one page at a time to limit memory use.
      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
        const pdfPage = await pdf.getPage(pageNumber);
        const baseViewport = pdfPage.getViewport({ scale: 1 });
        const renderViewport = pdfPage.getViewport({ scale: renderScale });

        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(renderViewport.width);
        canvas.height = Math.ceil(renderViewport.height);

        const context = canvas.getContext("2d");
        if (!context) {
          throw new Error(`Could not create a canvas for page ${pageNumber}.`);
        }

        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);

        await pdfPage.render({
          canvas,
          canvasContext: context,
          viewport: renderViewport
        }).promise;

        const pageItems = annotations.filter(
          item => item.page === pageNumber
        );

        for (const annotation of pageItems) {
          const sourceWidth = annotation.pageWidth || baseViewport.width;
          const sourceHeight = annotation.pageHeight || baseViewport.height;
          const scaleX = renderViewport.width / sourceWidth;
          const scaleY = renderViewport.height / sourceHeight;

          const x = annotation.x * scaleX;
          const y = annotation.y * scaleY;
          const w = annotation.w * scaleX;
          const h = annotation.h * scaleY;

          if (annotation.type === "highlight") {
            context.save();
            context.fillStyle = "rgba(255, 228, 92, 0.38)";
            context.fillRect(x, y, w, h);
            context.strokeStyle = "rgba(224, 173, 0, 0.9)";
            context.lineWidth = Math.max(1, renderScale);
            context.strokeRect(x, y, w, h);
            context.restore();
          }

          if (annotation.type === "rectangle") {
            context.save();
            context.strokeStyle = "#2463eb";
            context.lineWidth = Math.max(2, 2 * renderScale);
            context.strokeRect(x, y, w, h);
            context.restore();
          }

          if (annotation.type === "text" && annotation.text) {
            context.save();
            context.fillStyle = "#fff8d7";
            context.strokeStyle = "#d6a700";
            context.lineWidth = Math.max(1, renderScale);
            context.fillRect(x, y, w, h);
            context.strokeRect(x, y, w, h);
            context.fillStyle = "#292929";
            context.font = `${Math.max(12, 13 * Math.min(scaleX, scaleY))}px Arial, sans-serif`;
            context.textBaseline = "middle";
            context.fillText(
              annotation.text,
              x + 5 * scaleX,
              y + h / 2,
              Math.max(20, w - 10 * scaleX)
            );
            context.restore();
          }

          if (annotation.type === "redaction") {
            context.save();
            context.globalAlpha = 1;
            context.fillStyle = "#000000";
            context.fillRect(x, y, w, h);
            context.restore();
          }
        }

        const pngBlob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(blob => {
            if (blob) resolve(blob);
            else reject(
              new Error(`Could not encode page ${pageNumber} as PNG.`)
            );
          }, "image/png");
        });

        const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
        const embeddedPage = await output.embedPng(pngBytes);
        const outputPage = output.addPage([
          baseViewport.width,
          baseViewport.height
        ]);

        outputPage.drawImage(embeddedPage, {
          x: 0,
          y: 0,
          width: baseViewport.width,
          height: baseViewport.height
        });

        canvas.width = 1;
        canvas.height = 1;
      }

      const result = await output.save();
      const blob = new Blob(
        [new Uint8Array(result)],
        { type: "application/pdf" }
      );

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = redactionCount > 0
        ? `redacted-${file.name}`
        : `annotated-${file.name}`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.setTimeout(() => URL.revokeObjectURL(url), 1500);

      setExportMessage(
        redactionCount > 0
          ? "Redacted PDF exported as a flattened copy. The original PDF was not changed. Text in the exported copy is not searchable."
          : "Annotated PDF exported as a flattened copy. The original PDF was not changed. Text in the exported copy is not searchable."
      );
    } catch (error) {
      console.error("PDF export error:", error);
      setExportMessage(
        error instanceof Error ? error.message : "Export failed."
      );
    } finally {
      setBusy(false);
    }
  }

  const toolOptions: {
    id: Tool;
    label: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: "select",
      label: "Select / Move",
      icon: <MousePointer2 size={17} />
    },
    {
      id: "highlight",
      label: "Highlight",
      icon: <Highlighter size={17} />
    },
    {
      id: "text",
      label: "Text note",
      icon: <Type size={17} />
    },
    {
      id: "rectangle",
      label: "Rectangle",
      icon: <Square size={17} />
    },
    {
      id: "redaction",
      label: "Redaction area",
      icon: <Eraser size={17} />
    }
  ];
    return (
    <div className="workspace">
      <style>{`
        .page-thumbnail-wrap { display: flex; flex-direction: column; gap: 5px; padding: 5px; border: 1px solid #e5e7eb; border-radius: 10px; background: #fff; }
        .page-thumbnail-wrap.active { border-color: #5b5fef; background: #f5f5ff; }
        .page-thumbnail-wrap .page-thumbnail { border: 0; background: transparent; padding: 2px; }
        .page-thumbnail-actions { display: flex; justify-content: center; flex-wrap: wrap; gap: 3px; }
        .page-thumbnail-actions .icon-button { width: 27px; height: 27px; min-width: 27px; padding: 4px; }
        .page-thumbnail-actions .icon-button:disabled { opacity: .35; cursor: not-allowed; }
        .icon-button.danger { color: #dc2626; }
        @media (max-width: 600px) { .page-thumbnail-actions .icon-button { width: 25px; height: 25px; min-width: 25px; } }
      `}</style>
      <header className="workspace-topbar">
        <div className="workspace-brand">
          <button className="icon-button" onClick={onBack} title="Back to dashboard">
            <Home size={19} />
          </button>
          <div className="brand-icon small"><FileText size={19} /></div>
          <div>
            <strong>StatementAI</strong>
            <span>PDF Editor</span>
          </div>
        </div>

        <div className="document-title">
          <FileText size={17} />
          <span>{workingFile.name}</span>
        </div>

        <input ref={mergeInputRef} type="file" accept="application/pdf,.pdf" multiple hidden onChange={event => void mergeSelectedFiles(event.target.files)} />
        <div className="workspace-actions">
          <button className="secondary-button" onClick={() => mergeInputRef.current?.click()} disabled={busy}>Merge PDF</button>
          <button className="secondary-button" onClick={() => void addWatermark()} disabled={busy || !pdf}>Watermark</button>
          <button className="secondary-button" onClick={() => void addPageNumbers()} disabled={busy || !pdf}>Page numbers</button>
          <button className="secondary-button" onClick={onBack}>Close</button>
          <button className="secondary-button" onClick={onClearSession}>
            Clear saved session
          </button>
          <button className="primary-button" onClick={exportPdf} disabled={busy || !pdf}>
            {busy ? <LoaderCircle className="spin" size={17} /> : <Download size={17} />}
            Export PDF
          </button>
        </div>
      </header>

      <div className="editor-toolbar">
        <div className="tool-group">
          {toolOptions.map(item => (
            <button
              key={item.id}
              className={`tool-button ${tool === item.id ? "selected" : ""}`}
              onClick={() => setTool(item.id)}
              title={item.label}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        <div className="tool-group history-group">
          <button className="tool-button compact" onClick={undo} disabled={!history.length} title="Undo">
            <Undo2 size={17} />
          </button>
          <button className="tool-button compact" onClick={redo} disabled={!future.length} title="Redo">
            <Redo2 size={17} />
          </button>
          <button className="tool-button compact danger" onClick={deleteSelected} disabled={!selectedId} title="Delete selected">
            <X size={17} />
          </button>
        </div>
      </div>

      <div className="editor-content">
        <aside className="page-thumbnails-panel canva-sidebar" aria-label="Editor navigation">
  <div className="canva-sidebar-tabs">
    {([
      ["design", "Design"],
      ["elements", "Elements"],
      ["uploads", "Uploads"],
      ["text", "Text"],
      ["pages", "Pages"],
      ["inspect", "Inspect"],
    ] as const).map(([id, label]) => (
      <button
        key={id}
        type="button"
        className={`canva-sidebar-tab ${activeSidebarTab === id ? "active" : ""}`}
        onClick={() => setActiveSidebarTab(id)}
      >
        {label}
      </button>
    ))}
  </div>

  <div className="canva-sidebar-content">
    {activeSidebarTab === "design" && (
      <div className="canva-panel-section">
        <h3>Design</h3>
        <p>Document design tools will be available here.</p>
      </div>
    )}

    {activeSidebarTab === "elements" && (
      <div className="canva-panel-section">
        <h3>Elements</h3>
        <p>Add shapes and visual elements to your document.</p>
        <button className="secondary-button" onClick={() => setTool("rectangle")}>
          Add rectangle
        </button>
      </div>
    )}

    {activeSidebarTab === "uploads" && (
      <div className="canva-panel-section">
        <h3>Uploads</h3>
        <p>Upload support for images and other assets will be added next.</p>
      </div>
    )}

    {activeSidebarTab === "text" && (
      <div className="canva-panel-section">
        <h3>Text</h3>
        <p>Select the text tool to add a text annotation.</p>
        <button className="primary-button" onClick={() => setTool("text")}>
          Add text
        </button>
      </div>
    )}

    {activeSidebarTab === "inspect" && (
      <div className="canva-panel-section pdf-inspector">
        <h3>PDF Object Inspector</h3>
        <p>Text objects extracted from page {page}.</p>

        <input
          type="search"
          value={inspectorSearch}
          onChange={event => setInspectorSearch(event.target.value)}
          placeholder="Search text on this page..."
          aria-label="Search extracted PDF text"
          style={{
            width: "100%",
            padding: "9px 10px",
            margin: "10px 0",
            border: "1px solid #dce2ec",
            borderRadius: 8
          }}
        />

        <div style={{
          margin: "14px 0",
          padding: 12,
          border: "1px solid #dce2ec",
          borderRadius: 9,
          background: "#f8faff"
        }}>
          <h3>Scanned PDF OCR</h3>
          <p style={{ fontSize: 11, color: "#718096" }}>
            Recognize text from the rendered image of page {page}.
            English language is enabled.
          </p>

          <button
            type="button"
            className="primary-button"
            onClick={() => void runPageOcr()}
            disabled={ocrRunning || !pdf}
          >
            {ocrRunning ? "Recognizing text..." : "Run OCR on this page"}
          </button>

          {ocrRunning && (
            <div style={{ marginTop: 10 }}>
              <div style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: 11,
                marginBottom: 5
              }}>
                <span>OCR progress</span>
                <strong>{ocrProgress}%</strong>
              </div>
              <div style={{
                height: 7,
                background: "#e5e9f0",
                borderRadius: 8,
                overflow: "hidden"
              }}>
                <div style={{
                  width: `${ocrProgress}%`,
                  height: "100%",
                  background: "#315de8",
                  transition: "width 150ms"
                }} />
              </div>
            </div>
          )}

          {ocrError && (
            <p role="alert" style={{ color: "#b42318", fontSize: 11 }}>
              {ocrError}
            </p>
          )}

          {ocrText && (
            <div style={{ marginTop: 12 }}>
              <div style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 8
              }}>
                <strong style={{ fontSize: 11 }}>Recognized text</strong>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => {
                    void navigator.clipboard.writeText(ocrText)
                      .catch(error => {
                        console.error("Could not copy OCR text:", error);
                        setOcrError("Clipboard access failed. Select and copy the text manually.");
                      });
                  }}
                >
                  Copy text
                </button>
              </div>

              {ocrConfidence !== null && (
                <p style={{ fontSize: 10, color: "#718096" }}>
                  OCR confidence: {ocrConfidence}%
                </p>
              )}

              <textarea
                readOnly
                value={ocrText}
                aria-label="Recognized OCR text"
                rows={9}
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  marginTop: 8,
                  padding: 10,
                  border: "1px solid #dce2ec",
                  borderRadius: 7,
                  fontSize: 11,
                  lineHeight: 1.5,
                  resize: "vertical",
                  background: "#fff"
                }}
              />
            </div>
          )}
        </div>

        {inspectorLoading && <p>Reading page text...</p>}
        {inspectorError && <p role="alert" style={{ color: "#b42318" }}>{inspectorError}</p>}

        {!inspectorLoading && !inspectorError && (
          <>
            <div style={{ fontSize: 11, color: "#718096", marginBottom: 8 }}>
              {inspectedText.length} text objects found
            </div>

            {inspectedText
              .filter(item => item.text.toLowerCase().includes(inspectorSearch.trim().toLowerCase()))
              .map(item => (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => setSelectedTextObject(item.id)}
                  aria-pressed={selectedTextObject === item.id}
                  style={{
                    display: "block",
                    width: "100%",
                    textAlign: "left",
                    padding: 10,
                    marginBottom: 7,
                    border: selectedTextObject === item.id
                      ? "1px solid #315de8"
                      : "1px solid #e5e9f0",
                    borderRadius: 8,
                    background: selectedTextObject === item.id ? "#edf2ff" : "#fff",
                    color: "#253047",
                    cursor: "pointer"
                  }}
                >
                  <span style={{
                    display: "block",
                    fontSize: 11,
                    lineHeight: 1.45,
                    overflowWrap: "anywhere"
                  }}>
                    {item.text}
                  </span>
                  <span style={{
                    display: "block",
                    marginTop: 5,
                    fontSize: 9,
                    color: "#8792a4"
                  }}>
                    Object {item.id.split("-").pop()} · {item.fontName}
                  </span>
                </button>
              ))}

            {inspectedText.length === 0 && (
              <p>No selectable text was found. This page may contain scanned images.</p>
            )}

            {inspectedText.length > 0 &&
              inspectedText.filter(item =>
                item.text.toLowerCase().includes(inspectorSearch.trim().toLowerCase())
              ).length === 0 && (
                <p>No text matches your search.</p>
              )}

            <div style={{
              borderTop: "1px solid #e5e9f0",
              marginTop: 14,
              paddingTop: 12
            }}>
              <h3>Images on this page</h3>
              <p>{inspectedImages.length} image drawing operations detected</p>

              {inspectedImages.map((item, index) => (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => setSelectedImageObject(item.id)}
                  aria-pressed={selectedImageObject === item.id}
                  style={{
                    display: "block",
                    width: "100%",
                    textAlign: "left",
                    padding: 10,
                    marginBottom: 7,
                    border: selectedImageObject === item.id
                      ? "1px solid #315de8"
                      : "1px solid #e5e9f0",
                    borderRadius: 8,
                    background: selectedImageObject === item.id ? "#edf2ff" : "#fff",
                    color: "#253047"
                  }}
                >
                  <strong style={{ fontSize: 11 }}>Image {index + 1}</strong>
                  <span style={{
                    display: "block",
                    fontSize: 10,
                    color: "#8792a4",
                    marginTop: 4
                  }}>
                    {item.kind}
                  </span>
                  <span style={{
                    display: "block",
                    fontSize: 10,
                    color: "#8792a4",
                    marginTop: 3
                  }}>
                    {item.width && item.height
                      ? `${item.width} × ${item.height} px`
                      : "Dimensions unavailable"}
                  </span>
                </button>
              ))}

              {inspectedImages.length === 0 && (
                <p>No image drawing operations detected on this page.</p>
              )}

              {selectedImageObject && (() => {
                const item = inspectedImages.find(value => value.id === selectedImageObject);
                if (!item) return null;

                return (
                  <div style={{
                    padding: 10,
                    border: "1px solid #dce2ec",
                    borderRadius: 8,
                    background: "#f8faff",
                    fontSize: 11
                  }}>
                    <strong>Image properties</strong>
                    <p>{item.kind}</p>
                    <div>Object: {item.id}</div>
                    <div>
                      Dimensions: {item.width && item.height
                        ? `${item.width} × ${item.height} px`
                        : "Not exposed by this operation"}
                    </div>
                    <p style={{ color: "#718096" }}>
                      This is operation-level metadata. It is not yet an extracted image preview or exact page position.
                    </p>
                  </div>
                );
              })()}
            </div>
          </>
        )}

        {selectedTextObject && (() => {
          const item = inspectedText.find(value => value.id === selectedTextObject);
          if (!item) return null;

          return (
            <div style={{
              marginTop: 12,
              padding: 10,
              border: "1px solid #dce2ec",
              borderRadius: 8,
              background: "#f8faff",
              fontSize: 11
            }}>
              <strong>Selected text properties</strong>
              <p style={{ overflowWrap: "anywhere" }}>{item.text}</p>
              <div>Font: {item.fontName}</div>
              <div>Direction: {item.direction}</div>
              <div>PDF X: {item.x} · Y: {item.y}</div>
              <div>Width: {item.width} · Height: {item.height}</div>
              <p style={{ color: "#718096" }}>
                Coordinates are PDF page coordinates, not screen pixels.
              </p>
            </div>
          );
        })()}
      </div>
    )}

    {activeSidebarTab === "pages" && (
      <>
        <div className="thumbnail-panel-heading">
          <strong>Pages</strong>
          <span>{pageCount}</span>
        </div>

        <div className="thumbnail-list">
          {Array.from({ length: pageCount }, (_, index) => {
            const pageNumber = index + 1;

            return (
              <div
                key={pageNumber}
                className={`page-thumbnail-wrap ${page === pageNumber ? "active" : ""} ${draggedPageNumber === pageNumber ? "dragging" : ""}`}
                draggable={!busy}
                onDragStart={event => {
                  setDraggedPageNumber(pageNumber);
                  event.dataTransfer.effectAllowed = "move";
                  event.dataTransfer.setData("text/plain", String(pageNumber));
                }}
                onDragOver={event => {
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                }}
                onDrop={event => {
                  event.preventDefault();
                  const from = Number(event.dataTransfer.getData("text/plain")) || draggedPageNumber;
                  if (from) void reorderPage(from, pageNumber);
                }}
                onDragEnd={() => setDraggedPageNumber(null)}
              >
                <button
                  type="button"
                  className={`page-thumbnail ${page === pageNumber ? "active" : ""}`}
                  onClick={() => setPage(pageNumber)}
                  aria-label={`Go to page ${pageNumber}`}
                  aria-current={page === pageNumber ? "page" : undefined}
                >
                  <span className="thumbnail-preview">
                    {thumbnailUrls[pageNumber] ? (
                      <img src={thumbnailUrls[pageNumber]} alt={`Page ${pageNumber} preview`} />
                    ) : (
                      <span className="thumbnail-loading">{pageNumber}</span>
                    )}
                  </span>
                  <span className="thumbnail-page-number">Page {pageNumber}</span>
                </button>

                <div className="page-thumbnail-actions">
                  <button type="button" className="icon-button"
                    onClick={() => void movePage(-1, pageNumber)}
                    disabled={busy || pageNumber === 1}
                    title="Move page up">
                    <ArrowUp size={14} />
                  </button>
                  <button type="button" className="icon-button"
                    onClick={() => void movePage(1, pageNumber)}
                    disabled={busy || pageNumber === pageCount}
                    title="Move page down">
                    <ArrowDown size={14} />
                  </button>
                  <button type="button" className="icon-button"
                    onClick={() => {
                      setPage(pageNumber);
                      void rotateCurrentPageFor(pageNumber);
                    }}
                    disabled={busy}
                    title="Rotate page">
                    <RotateCw size={14} />
                  </button>
                  <button type="button" className="icon-button danger"
                    onClick={() => {
                      setPage(pageNumber);
                      void deletePageNumber(pageNumber);
                    }}
                    disabled={busy || pageCount <= 1}
                    title="Delete page">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </>
    )}
  </div>
</aside>
        <main className="document-area">
          <div className="document-controls">
            <div className="page-controls">
              <button className="icon-button" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1}>
                <ChevronLeft size={18} />
              </button>
              <span>Page <strong>{page}</strong> of {pageCount || "—"}</span>
              <button className="icon-button" onClick={() => setPage(p => Math.min(pageCount, p + 1))} disabled={page >= pageCount}>
                <ChevronRight size={18} />
              </button>
              <button className="icon-button" onClick={() => void rotateCurrentPage()} disabled={busy || !pdf} title="Rotate current page"><RotateCw size={16} /></button>
              <button className="icon-button danger" onClick={() => void deleteCurrentPage()} disabled={busy || pageCount <= 1} title="Delete current page"><Trash2 size={16} /></button>
              <button className="icon-button" onClick={() => void addBlankPage()} disabled={busy || !pdf} title="Add blank page">＋</button>
              <button className="icon-button" onClick={() => void duplicateCurrentPage()} disabled={busy || !pdf} title="Duplicate current page">▣</button>
              <button className="icon-button" onClick={() => void downloadCurrentPage()} disabled={busy || !pdf} title="Download current page separately">⇩</button>
            </div>

            <div className="zoom-controls">
              <button className="icon-button" onClick={() => setZoom(z => Math.max(0.5, +(z - 0.1).toFixed(2)))}>
                <ZoomOut size={17} />
              </button>
              <span>{Math.round(zoom * 100)}%</span>
              <button className="icon-button" onClick={() => setZoom(z => Math.min(2.5, +(z + 0.1).toFixed(2)))}>
                <ZoomIn size={17} />
              </button>
            </div>
          </div>

          <div className="canvas-scroll" ref={canvasScrollRef}>
            {loadingError ? (
              <div className="empty-state">
                <AlertTriangle size={28} />
                <strong>{loadingError}</strong>
              </div>
            ) : !pdf ? (
              <div className="loading-state">
                <LoaderCircle className="spin" size={25} />
                Loading PDF...
              </div>
            ) : (
              <div
                className="pdf-page"
                style={{
                  width: viewportSize.width || "auto",
                  height: viewportSize.height || "auto"
                }}
              >
                <canvas ref={canvasRef} />

                <svg
                  className={`annotation-overlay ${tool === "select" ? "select-mode" : "draw-mode"}`}
                  width={viewportSize.width}
                  height={viewportSize.height}
                  viewBox={`0 0 ${viewportSize.width} ${viewportSize.height}`}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                >
                  {pageAnnotations.map(item => (
                    <g key={item.id}>
                      {item.type === "highlight" && (
                        <rect
                          x={item.x}
                          y={item.y}
                          width={item.w}
                          height={item.h}
                          fill="#ffe45c"
                          fillOpacity="0.38"
                          stroke="#e0ad00"
                          strokeWidth="1"
                        />
                      )}

                      {item.type === "rectangle" && (
                        <rect
                          x={item.x}
                          y={item.y}
                          width={item.w}
                          height={item.h}
                          fill="none"
                          stroke="#2463eb"
                          strokeWidth="2"
                        />
                      )}

                      {item.type === "redaction" && (
                        <g>
                          <rect
                            x={item.x}
                            y={item.y}
                            width={item.w}
                            height={item.h}
                            fill="#171717"
                            fillOpacity="0.85"
                            stroke="#dc2626"
                            strokeWidth="2"
                            strokeDasharray="5 3"
                          />
                          <text x={item.x + 5} y={item.y + 15} fill="white" fontSize="11">
                            REDACTION PREVIEW ONLY
                          </text>
                        </g>
                      )}

                      {item.type === "text" && (
                        <text
  x={
    item.textAlign === "center"
      ? item.x + item.w / 2
      : item.textAlign === "right"
        ? item.x + item.w - 5
        : item.x + 5
  }
  y={item.y + (item.fontSize ?? 13) + 5}
  fill={item.color ?? "#292929"}
  fontSize={item.fontSize ?? 13}
  fontFamily={item.fontFamily ?? "Arial"}
  fontWeight={item.bold ? "bold" : "normal"}
  fontStyle={item.italic ? "italic" : "normal"}
  textAnchor={
    item.textAlign === "center"
      ? "middle"
      : item.textAlign === "right"
        ? "end"
        : "start"
  }
>
  {item.text}
</text>
                      )}

                      
{selectedId === item.id && (
  <g>
    <rect
      x={item.x - 3}
      y={item.y - 3}
      width={item.w + 6}
      height={item.h + 6}
      fill="none"
      stroke="#2563eb"
      strokeWidth="1.5"
      strokeDasharray="4 3"
      pointerEvents="none"
    />

    {([
      ["nw", item.x, item.y],
      ["ne", item.x + item.w, item.y],
      ["sw", item.x, item.y + item.h],
      ["se", item.x + item.w, item.y + item.h],
    ] as const).map(([handle, x, y]) => (
      <rect
        key={handle}
        x={x - 5}
        y={y - 5}
        width={10}
        height={10}
        fill="#ffffff"
        stroke="#2563eb"
        strokeWidth={1.5}
        style={{ cursor: `${handle}-resize` }}
        pointerEvents="none"
      />
    ))}
  </g>
)}

                    </g>
                  ))}

                  {drawingRect && (
                    <rect
                      x={drawingRect.x}
                      y={drawingRect.y}
                      width={drawingRect.w}
                      height={drawingRect.h}
                      fill={tool === "highlight" ? "#ffe45c" : tool === "redaction" ? "#171717" : "none"}
                      fillOpacity="0.35"
                      stroke={tool === "redaction" ? "#dc2626" : "#2563eb"}
                      strokeWidth="2"
                      strokeDasharray={tool === "redaction" ? "5 3" : "none"}
                      pointerEvents="none"
                    />
                  )}
                </svg>
              </div>
            )}
          </div>

          {exportMessage && (
            <div className="export-message">
              <span>{exportMessage}</span>
              <button onClick={() => setExportMessage("")}>
                <X size={16} />
              </button>
            </div>
          )}
        </main>

        <aside className="properties-panel">
          <h3>Document</h3>
          <div className="file-info"><FileText size={22} /><strong>{workingFile.name}</strong><span>{pageCount} pages</span></div>
         {selectedAnnotation?.type === "text" && (
  <>
    <div className="panel-divider" />
    <h3>Text Properties</h3>
    <div className="text-properties-form">
    <label>Text content</label>
    <textarea
      value={selectedAnnotation.text ?? ""}
      onChange={event =>
        saveAnnotations(
          annotations.map(item =>
            item.id === selectedId
              ? { ...item, text: event.target.value }
              : item
          )
        )
      }
    />

    <label>Font family</label>
    <select
      value={selectedAnnotation.fontFamily ?? "Arial"}
      onChange={event =>
        saveAnnotations(
          annotations.map(item =>
            item.id === selectedId
              ? { ...item, fontFamily: event.target.value }
              : item
          )
        )
      }
    >
      <option value="Arial">Arial</option>
      <option value="Georgia">Georgia</option>
      <option value="Verdana">Verdana</option>
      <option value="Times New Roman">Times New Roman</option>
    </select>

    <label>Font size</label>
    <input
      type="number"
      min="8"
      max="72"
      value={selectedAnnotation.fontSize ?? 13}
      onChange={event =>
        saveAnnotations(
          annotations.map(item =>
            item.id === selectedId
              ? { ...item, fontSize: Number(event.target.value) }
              : item
          )
        )
      }
    />

    <label>Text color</label>
    <input
      type="color"
      value={selectedAnnotation.color ?? "#292929"}
      onChange={event =>
        saveAnnotations(
          annotations.map(item =>
            item.id === selectedId
              ? { ...item, color: event.target.value }
              : item
          )
        )
      }
    />

    <button
      onClick={() =>
        saveAnnotations(
          annotations.map(item =>
            item.id === selectedId
              ? { ...item, bold: !item.bold }
              : item
          )
        )
      }
    >
      Bold {selectedAnnotation.bold ? "ON" : "OFF"}
    </button>

    <button
      onClick={() =>
        saveAnnotations(
          annotations.map(item =>
            item.id === selectedId
              ? { ...item, italic: !item.italic }
              : item
          )
        )
      }
    >
      Italic {selectedAnnotation.italic ? "ON" : "OFF"}
    </button>

    <label>Alignment</label>
    <select
      value={selectedAnnotation.textAlign ?? "left"}
      onChange={event =>
        saveAnnotations(
          annotations.map(item =>
            item.id === selectedId
              ? {
                  ...item,
                  textAlign: event.target.value as "left" | "center" | "right"
                }
              : item
          )
        )
      }
    >
      <option value="left">Left</option>
      <option value="center">Center</option>
      <option value="right">Right</option>
    </select>
    </div>
  </>
)} 
          <div className="panel-divider" />
          <h3>Current tool</h3>
          <div className="current-tool">{toolOptions.find(item => item.id === tool)?.icon}<span>{toolOptions.find(item => item.id === tool)?.label}</span></div>
          <p className="tool-help">
            {tool === "select" && "Click an annotation and drag to move it."}
            {tool === "highlight" && "Drag across an area to highlight it."}
            {tool === "text" && "Click the document to add a text note."}
            {tool === "rectangle" && "Drag to draw a rectangle."}
            {tool === "redaction" && "Draw over sensitive content. Inspect the flattened exported copy before sharing."}
          </p>
          <div className="panel-divider" />
          <h3>Page annotations</h3>
          <div className="annotation-count">{pageAnnotations.length} on this page</div>
          {selectedId && <button className="delete-button" onClick={deleteSelected}>Delete selected annotation</button>}
          <div className="privacy-warning"><AlertTriangle size={17} /><span>Redaction is applied to the flattened export. Always inspect the exported file before sharing.</span></div>
        </aside>
      </div>
    </div>
  );
}

// ==================================================
// MAIN APP
// ==================================================

export default function App() {
  const [activeFile, setActiveFile] = useState<File | null>(null);
  const [activeDocumentId, setActiveDocumentId] = useState<string | null>(null);
  const [initialAnnotations, setInitialAnnotations] = useState<Annotation[]>([]);
  const [recentDocuments, setRecentDocuments] = useState<RecentDocument[]>([]);
  const [restoring, setRestoring] = useState(true);

  const refreshRecentDocuments = useCallback(async () => {
    try {
      const documents = await listRecentDocuments();
      setRecentDocuments(documents);
    } catch (error) {
      console.error("Could not load recent documents:", error);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      try {
        const saved = await loadSavedSession();
        const documents = await listRecentDocuments();

        if (!cancelled) {
          setRecentDocuments(documents);

          if (saved) {
            setInitialAnnotations(saved.annotations as Annotation[]);
            setActiveDocumentId(saved.documentId);
            setActiveFile(saved.file);
          }
        }
      } catch (error) {
        console.error("Could not restore the saved workspace:", error);
      } finally {
        if (!cancelled) setRestoring(false);
      }
    }

    void restoreSession();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleOpen(file: File) {
    try {
      const documentId = await saveSession(file, []);
      setActiveDocumentId(documentId);
      setInitialAnnotations([]);
      setActiveFile(file);
      await refreshRecentDocuments();
    } catch (error) {
      console.error("Could not save the PDF locally:", error);
      alert("The PDF can still be opened, but this browser could not save it for restoration after refresh.");
      setActiveDocumentId(null);
      setInitialAnnotations([]);
      setActiveFile(file);
    }
  }

  async function handleOpenRecent(id: string) {
    try {
      const saved = await loadRecentDocument(id);

      if (!saved) {
        alert("This recent document is no longer available. It may have been removed or cleared by the browser.");
        await refreshRecentDocuments();
        return;
      }

      setActiveDocumentId(saved.documentId);
      setInitialAnnotations(saved.annotations as Annotation[]);
      setActiveFile(saved.file);
      await refreshRecentDocuments();
    } catch (error) {
      console.error("Could not open the recent document:", error);
      alert("Could not open this saved document. The browser may have cleared its local storage.");
    }
  }

  async function handleRemoveRecent(id: string) {
    try {
      await removeRecentDocument(id);
      await refreshRecentDocuments();
    } catch (error) {
      console.error("Could not remove the recent document:", error);
      alert("Could not remove this document from Recent Documents.");
    }
  }

  async function handleRenameRecent(id: string, name: string) {
    try {
      await renameRecentDocument(id, name);
      await refreshRecentDocuments();
    } catch (error) {
      console.error("Could not rename the recent document:", error);
      alert(error instanceof Error ? error.message : "Could not rename this document.");
    }
  }

  async function handleClearSession() {
    const confirmed = window.confirm(
      "Remove this PDF and its saved annotations from StatementAI on this browser? The original file on your computer will not be deleted."
    );
    if (!confirmed) return;

    try {
      await clearSavedSession(activeDocumentId ?? undefined);
      setInitialAnnotations([]);
      setActiveDocumentId(null);
      setActiveFile(null);
      await refreshRecentDocuments();
    } catch (error) {
      console.error("Could not clear the saved session:", error);
      alert("Could not clear the saved session. Please try again.");
    }
  }

  async function handleNewWorkspace() {
    try {
      await startNewWorkspace();
      setActiveFile(null);
      setActiveDocumentId(null);
      setInitialAnnotations([]);
      await refreshRecentDocuments();
    } catch (error) {
      console.error("Could not start a new workspace:", error);
      alert("Could not start a new workspace. Please try again.");
    }
  }

  if (restoring) {
    return (
      <div className="loading-state">
        <LoaderCircle className="spin" size={25} />
        Restoring your saved workspace...
      </div>
    );
  }

  return activeFile && activeDocumentId ? (
    <PdfWorkspace
      file={activeFile}
      documentId={activeDocumentId}
      initialAnnotations={initialAnnotations}
      onBack={() => setActiveFile(null)}
      onClearSession={handleClearSession}
    />
  ) : (
    <Dashboard
      onOpen={handleOpen}
      recentDocuments={recentDocuments}
      onOpenRecent={handleOpenRecent}
      onRemoveRecent={handleRemoveRecent}
      onRenameRecent={handleRenameRecent}
      onNewWorkspace={handleNewWorkspace}
    />
  );
}
