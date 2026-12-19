import ConverterWorkspace from "./ConverterWorkspace";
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
} from "lucide-react";

import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { PDFDocument } from "pdf-lib";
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
  pageWidth: number;
  pageHeight: number;
};

type RecentDocument = {
  id: string;
  fileName: string;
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
  const privacyInputRef = useRef<HTMLInputElement>(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [activeView, setActiveView] = useState<
    "dashboard" | "settings" | "privacy" | "converter"
  >("dashboard");

  const [privacyFile, setPrivacyFile] = useState<File | null>(null);
  const [privacyScanning] = useState(false);
  const [privacyError, setPrivacyError] = useState("");

  const [privacyResults, setPrivacyResults] = useState<
    Array<{
      id: string;
      page: number;
      category: string;
      masked: string;
      x: number;
      y: number;
      w: number;
      h: number;
      pageWidth: number;
      pageHeight: number;
      selected: boolean;
    }>
  >([]);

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
    setActiveView("dashboard");
    setSearchTerm("");
    setPrivacyFile(null);
    setPrivacyResults([]);
    setPrivacyError("");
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
          Privacy tools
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
    ? "Privacy tools"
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
  <ConverterWorkspace onBack={() => setActiveView("dashboard")} />
) : activeView === "privacy" ? (
          <section className="recent-section" style={{ maxWidth: 900 }}>
            <div className="section-heading">
              <div>
                <h1>Privacy tools</h1>
                <p>
                  Scan a PDF locally for text patterns that may contain
                  sensitive information.
                </p>
              </div>

              <button
                className="secondary-button"
                onClick={() => setActiveView("dashboard")}
              >
                Back to dashboard
              </button>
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
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  marginBottom: 8,
                }}
              >
                <ShieldCheck size={20} />
                <strong>Local sensitive-text scan</strong>
              </div>

              <p>
                Choose a PDF to check for possible PAN, Aadhaar-like
                numbers, IFSC codes, email addresses, Indian mobile numbers
                and long numeric identifiers.
              </p>

              <p style={{ color: "#a16207", fontSize: 13 }}>
                Detection is heuristic and may produce false positives or
                miss sensitive data. It does not modify or redact the PDF.
              </p>

              <input
                ref={privacyInputRef}
                type="file"
                accept="application/pdf,.pdf"
                hidden />

              <button
                className="primary-button"
                disabled={privacyScanning}
                onClick={() => privacyInputRef.current?.click()}
              >
                {privacyScanning ? (
                  <LoaderCircle size={16} className="spin" />
                ) : (
                  <FileUp size={16} />
                )}
                {privacyScanning ? "Scanning PDF..." : "Choose PDF and scan"}
              </button>

              {privacyFile && (
                <p style={{ fontSize: 13 }}>{privacyFile.name}</p>
              )}

              {privacyError && (
                <p role="alert" style={{ color: "#b42318" }}>
                  {privacyError}
                </p>
              )}

              {privacyResults.length > 0 && (
                <p>{privacyResults.length} possible matches found.</p>
              )}
            </div>
          </section>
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
                  <span>Review possible sensitive information.</span>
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
                          <strong>{doc.fileName}</strong>
                          <span
                            style={{
                              display: "block",
                              fontSize: 12,
                              opacity: 0.7,
                            }}
                          >
                            Last opened:{" "}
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
const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);

const dragRef = useRef<{
startX: number;
startY: number;
original?: Annotation;
id?: string;
} | null>(null);

const [pdf, setPdf] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
const [page, setPage] = useState(1);
const [pageCount, setPageCount] = useState(0);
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

const pageAnnotations = annotations.filter(item => item.page === page);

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
}, [file]);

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

const viewport = pdfPage.getViewport({ scale: zoom });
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
          <span>{file.name}</span>
        </div>

        <div className="workspace-actions">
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
        <aside className="properties-panel">
          <h3>Document</h3>
          <div className="file-info">
            <FileText size={22} />
            <strong>{file.name}</strong>
            <span>{pageCount} pages</span>
          </div>

          <div className="panel-divider" />
          <h3>Current tool</h3>
          <div className="current-tool">
            {toolOptions.find(item => item.id === tool)?.icon}
            <span>{toolOptions.find(item => item.id === tool)?.label}</span>
          </div>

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

          {selectedId && (
            <button className="delete-button" onClick={deleteSelected}>
              Delete selected annotation
            </button>
          )}

          <div className="privacy-warning">
            <AlertTriangle size={17} />
            <span>Redaction is applied to the flattened export. Always inspect the exported file before sharing.</span>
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

          <div className="canvas-scroll">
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
                        <g>
                          <rect
                            x={item.x}
                            y={item.y}
                            width={item.w}
                            height={item.h}
                            fill="#fff8d7"
                            stroke="#d6a700"
                          />
                          <text x={item.x + 5} y={item.y + 20} fill="#292929" fontSize="13">
                            {item.text}
                          </text>
                        </g>
                      )}

                      {selectedId === item.id && (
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
