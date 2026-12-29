import React, { useCallback, useEffect, useRef, useState } from "react";
import "./MediaTools.css";
import {   ImageUp,
  LayoutDashboard,
  FileText,
  Files,
  Scissors,
  FolderOpen,
  ShieldCheck,
  Settings,
  HelpCircle,
  Bell,
  Plus,
  Clock3,
  Sparkles,
  FileUp,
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
  Crop,
  Menu,
  Plug,
} from "lucide-react";

import type * as pdfjsLibTypes from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import type { PDFDocument as PDFDocumentType } from "pdf-lib";

const loadPdfLib = () => import("pdf-lib");
import { detectPdfTextTables, recognizePdfTextBlocks, type RecognizedPdfTextBlock } from "./pdfTextRecognition";
import { verifyFlattenedRedactionPdf } from "./redactionVerification";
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
import "./CloudConvertTheme.css";

const FormatConversionWorkspace = React.lazy(() => import("./FormatConversionWorkspace"));
const PlatformPagesWorkspace = React.lazy(() => import("./PlatformPagesWorkspace"));
const ConverterWorkspace = React.lazy(
  () => import("./ConverterWorkspace")
);
const ConversionHistoryWorkspace = React.lazy(
  () => import("./ConversionHistoryWorkspace")
);
const ImageConverter = React.lazy(
  () => import("./ImageConverter")
);
const ImageCompressor = React.lazy(
  () => import("./image-tools/ImageCompressor")
);
const PDFToImages = React.lazy(
  () => import("./PDFToImages")
);
const PDFPageOrganizer = React.lazy(
  () => import("./PDFPageOrganizer")
);
const PDFMetadataEditor = React.lazy(
  () => import("./PDFMetadataEditor")
);
const AudioCutter = React.lazy(
  () => import("./AudioCutter")
);
const VideoEditor = React.lazy(() => import("./VideoEditor"));
const ResumeAnalyzer = React.lazy(() => import("./ResumeAnalyzer"));
const PDFProtect = React.lazy(
  () => import("./PDFProtect")
);
const PDFUnlock = React.lazy(
  () => import("./PDFUnlock")
);
const PDFOCR = React.lazy(
  () => import("./PDFOCR")
);
const DocumentAnalysis = React.lazy(
  () => import("./DocumentAnalysis")
);
const ReleaseCompletionWorkspace = React.lazy(
  () => import("./ReleaseCompletionWorkspace")
);
const OfficeEditorWorkspace = React.lazy(() => import("./OfficeEditorWorkspace"));
const BulkProcessingWorkspace = React.lazy(() => import("./BulkProcessingWorkspace"));




type Tool = "select" | "highlight" | "text" | "rectangle" | "redaction" | "replace";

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
  const [toolSearchTerm, setToolSearchTerm] = useState("");
  type ThemeName = "ocean" | "aurora" | "sunset" | "rose" | "slate" | "lavender" | "forest" | "midnight" | "sand" | "graphite";
  const [theme, setTheme] = useState<ThemeName>(() => {
    const saved = window.localStorage.getItem("statementai-theme");
    return saved === "ocean" || saved === "aurora" || saved === "sunset" || saved === "rose" || saved === "slate" || saved === "lavender" || saved === "forest" || saved === "midnight" || saved === "sand" || saved === "graphite" ? saved : "ocean";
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

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [toolsExpanded, setToolsExpanded] = useState(true);
  const [resourcesExpanded, setResourcesExpanded] = useState(true);

  const [activeView, setActiveView] = useState<
    "dashboard" | "format-converter" | "activity" | "security" | "integrations" | "settings" | "history" | "privacy" | "converter" | "compressor" | "pdf-images" | "pdf-merge" | "pdf-split" | "pdf-watermark" | "pdf-organizer" | "pdf-page-numbers" | "pdf-metadata" | "pdf-to-word" | "pdf-to-excel" | "pdf-to-text" | "word-to-pdf" | "excel-to-pdf" | "images-to-pdf" | "pdf-rotate" | "audio-cutter" | "video-editor" | "resume-analyzer" | "pdf-protect" | "pdf-unlock" | "pdf-ocr" | "document-analysis" | "release-tools" | "office-editor" | "bulk-processing" | "image-library" | "pdf-library" | "media-library" | "audio-library" | "document-library"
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

  const toolLibraryItems = activeView === "image-library" ? [
    ["Image Converter", "Choose source and output formats, then convert images.", "format-converter", "🖼️", "blue"],
    ["Image Compressor", "Reduce image file size.", "compressor", "📦", "green"],
  ] : activeView === "pdf-library" ? [
    ["PDF to Text", "Extract selectable text from PDF files.", "pdf-to-text", "📄", "purple"],
    ["PDF to Word", "Extract PDF text into an editable Word document.", "pdf-to-word", "📝", "blue"],
    ["PDF to Excel", "Extract PDF data into an Excel worksheet.", "pdf-to-excel", "📊", "green"],
    ["Word to PDF", "Convert Word documents into PDF files.", "word-to-pdf", "📘", "cyan"],
    ["Excel to PDF", "Convert Excel worksheets into PDF files.", "excel-to-pdf", "📗", "lime"],
    ["PDF to Images", "Convert each PDF page into PNG or JPG.", "pdf-images", "🖼️", "pink"],
    ["Images to PDF", "Combine image files into one PDF.", "images-to-pdf", "🌄", "orange"],
    ["Merge PDF", "Combine multiple PDF documents.", "pdf-merge", "📚", "cyan"],
    ["Split PDF", "Extract selected pages into separate PDFs.", "pdf-split", "✂️", "yellow"],
    ["Rotate PDF", "Rotate all pages by 90, 180 or 270 degrees.", "pdf-rotate", "🔄", "blue"],
    ["PDF Watermark", "Add a watermark to PDF pages.", "pdf-watermark", "🏷️", "purple"],
    ["Page Organizer", "Reorder and manage PDF pages.", "pdf-organizer", "📑", "green"],
    ["Page Numbers", "Add page numbers to a PDF.", "pdf-page-numbers", "🔢", "orange"],
    ["Metadata Editor", "View and edit PDF metadata.", "pdf-metadata", "🧾", "cyan"],
    ["Protect PDF", "Protect a PDF with a password.", "pdf-protect", "🔒", "pink"],
    ["Unlock PDF", "Unlock a PDF you are authorized to access.", "pdf-unlock", "🔓", "lime"],
    ["PDF OCR", "Recognize text in scanned PDF pages.", "pdf-ocr", "🔎", "yellow"],
  ] : activeView === "media-library" ? [
    ["MP3 Cutter", "Trim, extract or remove audio sections and export MP3.", "audio-cutter", "🎵", "pink"],
    ["Video Editor", "Preview and trim video clips in your browser.", "video-editor", "🎬", "purple"],
  ] : [
    ["Document Intelligence", "Compare PDFs, analyze text and review bank transactions.", "release-tools", "🧠", "blue"],
    ["ATS Resume Analyzer", "Score resume structure, inspect keywords and get job-specific recommendations.", "resume-analyzer", "🎯", "purple"],
    ["Online Word & Excel", "Create and edit Word documents and Excel workbooks in your browser.", "office-editor", "📊", "green"],
    ["Document Analysis", "Inspect PDF metadata, text and page statistics.", "document-analysis", "🔍", "blue"],
  ];

  const toolCategory = (target: string) => {
    if (["pdf-protect", "pdf-unlock"].includes(target)) return "Secure";
    if (["pdf-merge", "pdf-split", "pdf-rotate", "pdf-watermark", "pdf-organizer", "pdf-page-numbers"].includes(target)) return "Organize";
    if (["pdf-ocr", "pdf-to-text", "document-analysis"].includes(target)) return "Analyze";
    if (target.includes("compress")) return "Optimize";
    if (["audio-cutter"].includes(target)) return "Audio";
    if (["video-editor"].includes(target)) return "Video";
    return "Convert";
  };
  const [toolCategoryFilter, setToolCategoryFilter] = useState("All");
  const availableToolCategories = ["All", ...Array.from(new Set(toolLibraryItems.map((item) => toolCategory(item[2]))))];
  const visibleToolItems = toolLibraryItems.filter(([name, description, target]) =>
    (toolCategoryFilter === "All" || toolCategory(target) === toolCategoryFilter) &&
    `${name} ${description}`.toLowerCase().includes(toolSearchTerm.trim().toLowerCase())
  );

  function openToolLibrary(view: "image-library" | "pdf-library" | "media-library" | "document-library") {
    setToolCategoryFilter("All");
    setToolSearchTerm("");
    setActiveView(view);
  }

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
      {mobileNavOpen && <button type="button" className="mobile-nav-backdrop" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} />}
      <aside className={`sidebar ${mobileNavOpen ? "mobile-open" : ""}`} onClick={(event) => { if ((event.target as HTMLElement).closest("button")) setMobileNavOpen(false); }}>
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

        <button className={`nav-item ${activeView === "format-converter" ? "active" : ""}`} onClick={() => setActiveView("format-converter")}>
          <RotateCw size={18} />
          Convert files
        </button>
        <button className="nav-item" onClick={() => inputRef.current?.click()}>
          <FolderOpen size={18} />
          My documents
        </button>
        <button className={`nav-item ${activeView === "history" ? "active" : ""}`} onClick={() => setActiveView("history")}>
          <Clock3 size={18} />
          Conversion History
        </button>

        <div className="side-label">TOOL LIBRARY</div>
        <button className="nav-item nav-category" aria-expanded={toolsExpanded} onClick={() => setToolsExpanded(value => !value)}><Files size={18} /> Tools <span style={{marginLeft:"auto"}}>{toolsExpanded ? "⌄" : "›"}</span></button>
        {toolsExpanded && <div style={{paddingLeft:10}}>
          <button className={`nav-item nav-category ${activeView === "image-library" ? "active" : ""}`} onClick={() => openToolLibrary("image-library")}><ImageUp size={18} /> Image tools</button>
          <button className={`nav-item nav-category ${activeView === "pdf-library" ? "active" : ""}`} onClick={() => openToolLibrary("pdf-library")}><FileText size={18} /> PDF & conversion tools</button>
          <button className={`nav-item nav-category ${activeView === "media-library" ? "active" : ""}`} onClick={() => openToolLibrary("media-library")}><Scissors size={18} /> Media tools</button>
          <button className={`nav-item nav-category ${activeView === "document-library" ? "active" : ""}`} onClick={() => openToolLibrary("document-library")}><Files size={18} /> Document tools</button>
        </div>}
        <button className="nav-item nav-category" aria-expanded={resourcesExpanded} onClick={() => setResourcesExpanded(value => !value)}><ShieldCheck size={18} /> Resources <span style={{marginLeft:"auto"}}>{resourcesExpanded ? "⌄" : "›"}</span></button>
        {resourcesExpanded && <div style={{paddingLeft:10}}>
          <button className={`nav-item ${activeView === "activity" ? "active" : ""}`} onClick={() => setActiveView("activity")}><Clock3 size={18}/> Activity dashboard</button>
          <button className={`nav-item ${activeView === "security" ? "active" : ""}`} onClick={() => setActiveView("security")}><ShieldCheck size={18}/> Data security</button>
          <button className={`nav-item ${activeView === "integrations" ? "active" : ""}`} onClick={() => setActiveView("integrations")}><Plug size={18}/> API & integrations</button>
        </div>}
        <div className="sidebar-bottom">
          <button className={`nav-item ${activeView === "settings" ? "active" : ""}`} onClick={() => setActiveView("settings")}>
            <Settings size={18} /> Settings
          </button>
          <button className="nav-item"><HelpCircle size={18} /> Help center</button>
          <div className="privacy-card">
            <ShieldCheck size={20} />
            <strong>Local workspace</strong>
            <span>PDF workspace and conversion history use browser storage. Processing location depends on the tool and deployment.</span>
          </div>
        </div>
      </aside>
      <main className="dashboard-main">
        <header className="topbar">
          <button type="button" className="mobile-menu-button" aria-label="Open navigation" aria-expanded={mobileNavOpen} onClick={() => setMobileNavOpen(value => !value)}><Menu size={20} /></button>
          <div className="topbar-search">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              aria-label="Search recent documents"
              placeholder="Search your documents..."
              value={searchTerm}
              onChange={(event) => {
                setSearchTerm(event.target.value);
                if (event.target.value) setActiveView("dashboard");
              }}
            />
            {searchTerm && (
              <button type="button" aria-label="Clear search" onClick={() => setSearchTerm("")}>×</button>
            )}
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

       {["image-library", "pdf-library", "media-library", "document-library"].includes(activeView) ? (
          <section className="tool-library-page">
            <div className="tool-library-heading">
              <span className="tool-library-eyebrow">TOOL LIBRARY</span>
              <h1>{activeView === "image-library" ? "Image tools" : activeView === "pdf-library" ? "PDF & conversion tools" : activeView === "media-library" ? "Media tools" : "Document tools"}</h1>
              <p>Select a tool, add your files and start working.</p>
              <div className="tool-library-controls">
                <label className="tool-library-search">
                  <Search size={16} />
                  <input
                    type="search"
                    aria-label="Search tools in this category"
                    placeholder="Find a tool..."
                    value={toolSearchTerm}
                    onChange={(event) => setToolSearchTerm(event.target.value)}
                  />
                  {toolSearchTerm && <button type="button" aria-label="Clear tool search" onClick={() => setToolSearchTerm("")}>×</button>}
                </label>
                <span className="tool-library-count">Showing {visibleToolItems.length} of {toolLibraryItems.length} tools</span>
              </div>
            </div>
            <div className="tool-library-filter-row" aria-label="Filter tools by category">
              {availableToolCategories.map((category) => (
                <button
                  type="button"
                  key={category}
                  className={`tool-library-filter ${toolCategoryFilter === category ? "active" : ""}`}
                  onClick={() => setToolCategoryFilter(category)}
                >
                  {category}
                  <span>{category === "All" ? toolLibraryItems.length : toolLibraryItems.filter((item) => toolCategory(item[2]) === category).length}</span>
                </button>
              ))}
            </div>
            <div className="tool-library-grid">
              {visibleToolItems.map(([name, description, target, icon, color]) => (
                <button type="button" className="tool-library-card" key={target} onClick={() => setActiveView(target as typeof activeView)}>
                  <span className={`tool-library-card-icon ${color}`}>{icon}</span>
                  <span className="tool-library-card-arrow">→</span>
                  <strong>{name}</strong>
                  <small>{description}</small>
                </button>
              ))}
              {visibleToolItems.length === 0 && <div className="tool-library-empty">No tools match your filters. Try another category or search term.</div>}
            </div>
          </section>
        ) : activeView === "pdf-to-word" ? (
          <React.Suspense fallback={<div className="loading-screen">Loading PDF to Word...</div>}>
            <ConverterWorkspace initialOperation="pdf-to-docx" onBack={() => setActiveView("dashboard")} />
          </React.Suspense>
        ) : activeView === "pdf-to-excel" ? (
          <React.Suspense fallback={<div className="loading-screen">Loading PDF to Excel...</div>}>
            <ConverterWorkspace initialOperation="pdf-to-xlsx" onBack={() => setActiveView("dashboard")} />
          </React.Suspense>
        ) : activeView === "pdf-to-text" ? (
          <React.Suspense fallback={<div className="loading-screen">Loading PDF to Text...</div>}>
            <ConverterWorkspace initialOperation="pdf-to-txt" onBack={() => setActiveView("dashboard")} />
          </React.Suspense>
        ) : activeView === "word-to-pdf" ? (
          <React.Suspense fallback={<div className="loading-screen">Loading Word to PDF...</div>}>
            <ConverterWorkspace initialOperation="docx-to-pdf" onBack={() => setActiveView("dashboard")} />
          </React.Suspense>
        ) : activeView === "excel-to-pdf" ? (
          <React.Suspense fallback={<div className="loading-screen">Loading Excel to PDF...</div>}>
            <ConverterWorkspace initialOperation="xlsx-to-pdf" onBack={() => setActiveView("dashboard")} />
          </React.Suspense>
        ) : activeView === "images-to-pdf" ? (
          <React.Suspense fallback={<div className="loading-screen">Loading Images to PDF...</div>}>
            <ConverterWorkspace initialOperation="images-to-pdf" onBack={() => setActiveView("dashboard")} />
          </React.Suspense>
        ) : activeView === "pdf-rotate" ? (
          <React.Suspense fallback={<div className="loading-screen">Loading PDF Rotation...</div>}>
            <ConverterWorkspace initialOperation="rotate-pdf" onBack={() => setActiveView("dashboard")} />
          </React.Suspense>
        ) : activeView === "pdf-images" ? (
          <React.Suspense fallback={<div className="loading-screen">Loading PDF to Images...</div>}>
            <PDFToImages onBack={() => setActiveView("dashboard")} />
          </React.Suspense>
        ) : activeView === "pdf-merge" ? (
          <React.Suspense fallback={<div className="loading-screen">Loading PDF Merge...</div>}>
            <ConverterWorkspace initialOperation="merge-pdf" onBack={() => setActiveView("dashboard")} />
          </React.Suspense>
        ) : activeView === "pdf-split" ? (
          <React.Suspense fallback={<div className="loading-screen">Loading PDF Splitter...</div>}>
            <ConverterWorkspace initialOperation="split-pdf" onBack={() => setActiveView("dashboard")} />
          </React.Suspense>
        ) : activeView === "pdf-watermark" ? (
          <React.Suspense fallback={<div className="loading-screen">Loading PDF Watermark...</div>}>
            <ConverterWorkspace initialOperation="watermark-pdf" onBack={() => setActiveView("dashboard")} />
          </React.Suspense>
        ) : activeView === "pdf-organizer" ? (
          <React.Suspense fallback={<div className="loading-screen">Loading PDF Page Organizer...</div>}>
            <PDFPageOrganizer onBack={() => setActiveView("dashboard")} />
          </React.Suspense>
        ) : activeView === "pdf-page-numbers" ? (
          <React.Suspense fallback={<div className="loading-screen">Loading PDF Page Numbers...</div>}>
            <ConverterWorkspace initialOperation="page-numbers" onBack={() => setActiveView("dashboard")} />
          </React.Suspense>
        ) : activeView === "pdf-metadata" ? (
          <React.Suspense fallback={<div className="loading-screen">Loading PDF Metadata Editor...</div>}>
            <PDFMetadataEditor onBack={() => setActiveView("dashboard")} />
          </React.Suspense>
        ) : activeView === "pdf-unlock" ? (
          <React.Suspense fallback={<div className="loading-screen">Loading PDF Unlock...</div>}>
            <PDFUnlock onBack={() => setActiveView("dashboard")} />
          </React.Suspense>
        ) : activeView === "pdf-ocr" ? (
          <React.Suspense fallback={<div className="loading-screen">Loading PDF OCR...</div>}>
            <PDFOCR onBack={() => setActiveView("dashboard")} />
          </React.Suspense>
        ) : activeView === "pdf-protect" ? (
          <React.Suspense fallback={<div className="loading-screen">Loading PDF Protection...</div>}>
            <PDFProtect onBack={() => setActiveView("dashboard")} />
          </React.Suspense>
        ) : activeView === "audio-cutter" ? (
          <React.Suspense fallback={<div className="loading-screen">Loading MP3 Cutter...</div>}>
            <AudioCutter onBack={() => setActiveView("dashboard")} />
          </React.Suspense>
        ) : activeView === "video-editor" ? (
          <React.Suspense fallback={<div className="loading-screen">Loading Video Editor...</div>}>
            <VideoEditor onBack={() => setActiveView("document-library")} />
          </React.Suspense>
        ) : activeView === "resume-analyzer" ? (
          <React.Suspense fallback={<div className="loading-screen">Loading ATS Resume Analyzer...</div>}>
            <ResumeAnalyzer onBack={() => setActiveView("document-library")} />
          </React.Suspense>
        ) : activeView === "format-converter" ? (
          <React.Suspense fallback={<div className="loading-screen">Loading format converter...</div>}>
            <FormatConversionWorkspace onBack={() => setActiveView("dashboard")} />
          </React.Suspense>
      ) : activeView === "converter" ? (
          <React.Suspense fallback={<div className="loading-screen">Loading converter...</div>}>
            <ConverterWorkspace onBack={() => setActiveView("dashboard")} />
          </React.Suspense>
        ) : activeView === "document-analysis" ? (
          <React.Suspense fallback={<div className="loading-screen">Loading Document Analysis...</div>}>
            <DocumentAnalysis onBack={() => setActiveView("document-library")} />
          </React.Suspense>
        ) : activeView === "release-tools" ? (
          <React.Suspense fallback={<div className="loading-screen">Loading document intelligence tools...</div>}>
            <ReleaseCompletionWorkspace onBack={() => setActiveView("document-library")} />
          </React.Suspense>
        ) : activeView === "office-editor" ? (
          <React.Suspense fallback={<div className="loading-screen">Loading Word and Excel editors...</div>}>
            <OfficeEditorWorkspace onBack={() => setActiveView("document-library")} />
          </React.Suspense>
        ) : activeView === "bulk-processing" ? (
          <React.Suspense fallback={<div className="loading-screen">Loading Pro bulk processing...</div>}>
            <BulkProcessingWorkspace onBack={() => setActiveView("dashboard")} />
          </React.Suspense>
        ) : activeView === "compressor" ? (
          <React.Suspense fallback={<div className="loading-screen">Loading image compressor...</div>}>
            <ImageCompressor onBack={() => setActiveView("dashboard")} />
          </React.Suspense>
        ) : activeView === "privacy" ? (
          <React.Suspense fallback={<div className="loading-screen">Loading image tools...</div>}>
            <ImageConverter onBack={() => setActiveView("dashboard")} />
          </React.Suspense>
      ) : activeView === "activity" || activeView === "security" || activeView === "integrations" ? (
          <React.Suspense fallback={<div className="loading-screen">Loading workspace overview...</div>}>
            <PlatformPagesWorkspace mode={activeView} onBack={() => setActiveView("dashboard")} onOpenHistory={() => setActiveView("history")} />
          </React.Suspense>
      ) : activeView === "history" ? (
          <React.Suspense fallback={<div className="loading-screen">Loading conversion history...</div>}>
            <ConversionHistoryWorkspace onBack={() => setActiveView("dashboard")} />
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
                <button type="button" className={`theme-choice theme-ocean ${theme === "ocean" ? "selected" : ""}`} aria-pressed={theme === "ocean"} onClick={() => changeTheme("ocean")}><span className="theme-swatch" />Ocean Blue</button>
                <button type="button" className={`theme-choice theme-aurora ${theme === "aurora" ? "selected" : ""}`} aria-pressed={theme === "aurora"} onClick={() => changeTheme("aurora")}><span className="theme-swatch" />Aurora Mint</button>
                <button type="button" className={`theme-choice theme-sunset ${theme === "sunset" ? "selected" : ""}`} aria-pressed={theme === "sunset"} onClick={() => changeTheme("sunset")}><span className="theme-swatch" />Sunset Glow</button>
                <button type="button" className={`theme-choice theme-rose ${theme === "rose" ? "selected" : ""}`} aria-pressed={theme === "rose"} onClick={() => changeTheme("rose")}><span className="theme-swatch" />Rose Quartz</button>
                <button type="button" className={`theme-choice theme-slate ${theme === "slate" ? "selected" : ""}`} aria-pressed={theme === "slate"} onClick={() => changeTheme("slate")}><span className="theme-swatch" />Midnight Slate</button>
                <button type="button" className={`theme-choice theme-lavender ${theme === "lavender" ? "selected" : ""}`} aria-pressed={theme === "lavender"} onClick={() => changeTheme("lavender")}><span className="theme-swatch" />Lavender Dream</button>
                <button type="button" className={`theme-choice theme-forest ${theme === "forest" ? "selected" : ""}`} aria-pressed={theme === "forest"} onClick={() => changeTheme("forest")}><span className="theme-swatch" />Forest Green</button>
                <button type="button" className={`theme-choice theme-midnight ${theme === "midnight" ? "selected" : ""}`} aria-pressed={theme === "midnight"} onClick={() => changeTheme("midnight")}><span className="theme-swatch" />Midnight Purple</button>
                <button type="button" className={`theme-choice theme-sand ${theme === "sand" ? "selected" : ""}`} aria-pressed={theme === "sand"} onClick={() => changeTheme("sand")}><span className="theme-swatch" />Warm Sand</button>
                <button type="button" className={`theme-choice theme-graphite ${theme === "graphite" ? "selected" : ""}`} aria-pressed={theme === "graphite"} onClick={() => changeTheme("graphite")}><span className="theme-swatch" />Graphite</button>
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

            <section className="dashboard-overview-stats" aria-label="Workspace overview">
              <article className="dashboard-stat-card">
                <span className="dashboard-stat-icon docs"><FileText size={18} /></span>
                <div><small>Saved documents</small><strong>{recentDocuments.length}</strong><span>Stored in this browser</span></div>
              </article>
              <article className="dashboard-stat-card">
                <span className="dashboard-stat-icon storage"><Files size={18} /></span>
                <div><small>Browser storage used</small><strong>{storageUsage ? formatBytes(storageUsage.usage) : "Checking…"}</strong><span>{storageUsage ? `of ${formatBytes(storageUsage.quota)} available quota` : "Reading local storage"}</span></div>
              </article>
              <article className="dashboard-stat-card">
                <span className="dashboard-stat-icon activity"><Clock3 size={18} /></span>
                <div><small>Latest document activity</small><strong>{recentDocuments.length ? formatDate(Math.max(...recentDocuments.map((doc) => doc.lastOpenedAt || doc.updatedAt))).split(",")[0] : "No activity yet"}</strong><span>{recentDocuments.length ? "Most recently opened" : "Upload a PDF to get started"}</span></div>
              </article>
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

            <section className="dashboard-office-shortcuts">
              <div className="office-shortcuts-heading">
                <div>
                  <span className="dashboard-section-kicker">OFFICE WORKSPACE</span>
                  <h2>Create and edit documents</h2>
                  <p>Work with Word documents and Excel spreadsheets online.</p>
                </div>
                <span className="office-online-badge">Online editor</span>
              </div>

              <div className="office-shortcuts-grid">
                <button
                  type="button"
                  className="office-shortcut-card word-shortcut"
                  onClick={() => setActiveView("office-editor")}
                >
                  <span className="office-shortcut-icon">W</span>
                  <span className="office-shortcut-copy">
                    <strong>Word document</strong>
                    <small>Create or edit DOCX documents</small>
                    <b>Open Word workspace →</b>
                  </span>
                </button>

                <button
                  type="button"
                  className="office-shortcut-card excel-shortcut"
                  onClick={() => setActiveView("office-editor")}
                >
                  <span className="office-shortcut-icon">X</span>
                  <span className="office-shortcut-copy">
                    <strong>Excel workbook</strong>
                    <small>Create or edit XLSX spreadsheets</small>
                    <b>Open Excel workspace →</b>
                  </span>
                </button>
              </div>
            </section>

            <section className="dashboard-tools-section">
              <div className="section-heading dashboard-tools-heading">
                <div>
                  <span className="dashboard-section-kicker">GET STARTED</span>
                  <h2>Popular tools</h2>
                  <p>Jump straight into the tools you use most.</p>
                </div>
                <button className="dashboard-view-all" onClick={() => setActiveView("pdf-library")}>
                  Explore all tools <span aria-hidden="true">→</span>
                </button>
              </div>
              <div className="dashboard-tools-grid">
                {([
                  ["Merge PDF", "Combine multiple PDFs", "pdf-merge", "↗", "violet"],
                  ["Split PDF", "Separate pages with control", "pdf-split", "✂", "blue"],
                  ["Compress image", "Reduce image file size", "compressor", "▧", "mint"],
                  ["PDF to Word", "Create an editable document", "pdf-to-word", "W", "amber"],
                  ["PDF OCR", "Recognize scanned text", "pdf-ocr", "⌕", "pink"],
                  ["Document Analysis", "Inspect text and page details", "document-analysis", "⌗", "cyan"],
                  ["Bulk PDF Processing · Pro", "Extract and export multiple PDFs together", "bulk-processing", "⇩", "violet"],
                ] as const).map(([name, description, target, symbol, tone]) => (
                  <button
                    type="button"
                    className="dashboard-tool-card"
                    key={target}
                    onClick={() => setActiveView(target)}
                  >
                    <span className={`dashboard-tool-symbol ${tone}`}>{symbol}</span>
                    <span className="dashboard-tool-copy">
                      <strong>{name}</strong>
                      <small>{description}</small>
                    </span>
                    <span className="dashboard-tool-arrow" aria-hidden="true">↗</span>
                  </button>
                ))}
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
                <div className="recent-document-list">
                  {filteredDocuments.map((doc) => (
                    <article className="recent-document-row" key={doc.id}>
                      <div className="recent-document-identity">
                        <span className="recent-document-icon"><FileText size={21} /></span>
                        <div className="recent-document-details">
                          <strong title={doc.fileName}>{doc.fileName}</strong>
                          <span>{formatBytes(doc.size)} <i>·</i> Last opened {formatDate(doc.lastOpenedAt || doc.updatedAt)}</span>
                        </div>
                      </div>
                      <div className="recent-document-actions">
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
                    </article>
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
const renderTaskRef = useRef<pdfjsLibTypes.RenderTask | null>(null);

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
const imageInputRef = useRef<HTMLInputElement>(null);
const [pdf, setPdf] = useState<pdfjsLibTypes.PDFDocumentProxy | null>(null);
const [page, setPage] = useState(1);
const [pageCount, setPageCount] = useState(0);
const [thumbnailUrls, setThumbnailUrls] = useState<Record<number, string>>({});
const [draggedPageNumber, setDraggedPageNumber] = useState<number | null>(null);
const [zoom, setZoom] = useState(1);
const [tool, setTool] = useState<Tool>("select");
const [pdfSearchTerm, setPdfSearchTerm] = useState("");
const [pdfSearchResults, setPdfSearchResults] = useState<{ page: number; snippet: string }[]>([]);
const [activeSearchResultIndex, setActiveSearchResultIndex] = useState(0);
const [recognizedTextBlocks, setRecognizedTextBlocks] = useState<RecognizedPdfTextBlock[]>([]);
const [selectedTextBlockId, setSelectedTextBlockId] = useState<string | null>(null);
const [selectedTextBlockIds, setSelectedTextBlockIds] = useState<string[]>([]);
const [textBlockFilter, setTextBlockFilter] = useState("");
const [selectedTextRect, setSelectedTextRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
const [sampledTextColor, setSampledTextColor] = useState("#292929");
const [recognitionLoading, setRecognitionLoading] = useState(false);
const [recognitionError, setRecognitionError] = useState("");
const [searchingPdf, setSearchingPdf] = useState(false);
const [extractingAllText, setExtractingAllText] = useState(false);
const [extractingAllTables, setExtractingAllTables] = useState(false);
const [exportingTextBlocksCsv, setExportingTextBlocksCsv] = useState(false);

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
type SidebarTab = "design" | "elements" | "uploads" | "text" | "pages";

const [activeSidebarTab, setActiveSidebarTab] = useState<SidebarTab>("pages");



const pageAnnotations = annotations.filter(item => item.page === page);

const selectedAnnotation = annotations.find(
  item => item.id === selectedId
);
const selectedTextBlock = recognizedTextBlocks.find(item => item.id === selectedTextBlockId) ?? null;
const detectedTextTables = detectPdfTextTables(recognizedTextBlocks);
function sampleSelectedTextColor() {
  const canvas = canvasRef.current;
  if (!canvas || !selectedTextRect || !viewportSize.width || !viewportSize.height) {
    setExportMessage("Select a text block after the page has rendered.");
    return;
  }
  try {
    const scaleX = canvas.width / viewportSize.width;
    const scaleY = canvas.height / viewportSize.height;
    const left = Math.max(0, Math.floor(selectedTextRect.x * scaleX));
    const top = Math.max(0, Math.floor(selectedTextRect.y * scaleY));
    const width = Math.min(canvas.width - left, Math.max(1, Math.ceil(selectedTextRect.w * scaleX)));
    const height = Math.min(canvas.height - top, Math.max(1, Math.ceil(selectedTextRect.h * scaleY)));
    const data = canvas.getContext("2d")?.getImageData(left, top, width, height).data;
    if (!data) throw new Error("Could not read rendered PDF pixels.");
    const counts = new Map<string, number>();
    for (let i = 0; i < data.length; i += 4) {
      const r = Math.min(255, Math.round(data[i] / 16) * 16);
      const g = Math.min(255, Math.round(data[i + 1] / 16) * 16);
      const b = Math.min(255, Math.round(data[i + 2] / 16) * 16);
      if (r > 240 && g > 240 && b > 240) continue;
      const hex = "#" + [r, g, b].map(v => v.toString(16).padStart(2, "0")).join("");
      counts.set(hex, (counts.get(hex) ?? 0) + 1);
    }
    const winner = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    if (!winner) throw new Error("No foreground pixels found in the selected region.");
    setSampledTextColor(winner);
    setExportMessage("Sampled visible color " + winner + ". This is a rendered-pixel estimate, not original PDF color metadata.");
  } catch (error) {
    setExportMessage(error instanceof Error ? error.message : "Color sampling failed.");
  }
}
function exportDetectedPageText() {
  if (!recognizedTextBlocks.length) {
    setExportMessage("No selectable text is available on this page.");
    return;
  }
  const text = [...recognizedTextBlocks]
    .sort((a, b) => b.y - a.y || a.x - b.x)
    .map(block => block.text)
    .join("\\n");
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const link = window.document.createElement("a");
  link.href = url;
  link.download = `pdf-page-${page}-extracted-text.txt`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  setExportMessage("Extracted page text downloaded. Check the reading order against the PDF.");
}

async function exportAllDocumentText() {
  if (!pdf || extractingAllText) return;
  setExtractingAllText(true);
  setExportMessage("");
  try {
    const pageSections: string[] = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const pageProxy = await pdf.getPage(pageNumber);
      const blocks = await recognizePdfTextBlocks(pageProxy);
      const pageText = [...blocks]
        .sort((a, b) => b.y - a.y || a.x - b.x)
        .map(block => block.text)
        .join("\\n");
      pageSections.push(`--- Page ${pageNumber} ---\\n${pageText}`);
    }
    const documentText = pageSections.join("\\n\\n");
    const url = URL.createObjectURL(new Blob([documentText], { type: "text/plain;charset=utf-8" }));
    const link = window.document.createElement("a");
    link.href = url;
    link.download = `${workingFile.name.replace(/\\.pdf$/i, "")}-all-pages-text.txt`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setExportMessage(`Extracted selectable text from ${pdf.numPages} pages. Review page order and formatting against the source PDF.`);
  } catch (error) {
    console.error("Could not extract all PDF pages:", error);
    setExportMessage("Document-wide text extraction failed. Try the current-page export or check the PDF.");
  } finally {
    setExtractingAllText(false);
  }
}

async function exportAllTextBlocksCsv() {
  if (!pdf || exportingTextBlocksCsv) return;
  setExportingTextBlocksCsv(true);
  setExportMessage("");
  try {
    const records: string[][] = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const pageProxy = await pdf.getPage(pageNumber);
      const blocks = await recognizePdfTextBlocks(pageProxy);
      for (const block of blocks) {
        records.push([
          String(pageNumber), block.text, block.fontName, block.fontFamily,
          block.fontSize.toFixed(2), block.x.toFixed(2), block.y.toFixed(2),
          block.width.toFixed(2), block.height.toFixed(2), String(block.hasEOL)
        ]);
      }
    }
    if (!records.length) {
      setExportMessage("No selectable text blocks were found in this document. Scanned pages may require OCR.");
      return;
    }
    const escapeCsv = (value: string) => `"${value.replace(/"/g, '""')}"`;
    const header = ["Page", "Text", "Font name", "Font family", "Font size (pt)", "X (PDF pt)", "Y (PDF pt)", "Width (PDF pt)", "Height (PDF pt)", "End of line"];
    const csv = [header, ...records].map(row => row.map(escapeCsv).join(",")).join("\\r\\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = window.document.createElement("a");
    link.href = url;
    link.download = `${workingFile.name.replace(/\\.pdf$/i, "")}-text-blocks.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setExportMessage(`Exported ${records.length} text blocks from ${pdf.numPages} pages. Geometry and font metadata are approximate; review before using.`);
  } catch (error) {
    console.error("Could not export text blocks as CSV:", error);
    setExportMessage("Text-block CSV export failed. Try the JSON or TXT export instead.");
  } finally {
    setExportingTextBlocksCsv(false);
  }
}

async function exportDocumentTextJson() {
  if (!pdf) return;
  setExportMessage("");
  try {
    const pages: { page: number; width: number; height: number; blocks: RecognizedPdfTextBlock[] }[] = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const pageProxy = await pdf.getPage(pageNumber);
      const viewport = pageProxy.getViewport({ scale: 1 });
      const blocks = await recognizePdfTextBlocks(pageProxy);
      pages.push({
        page: pageNumber,
        width: viewport.width,
        height: viewport.height,
        blocks: [...blocks].sort((a, b) => b.y - a.y || a.x - b.x)
      });
    }
    const payload = {
      sourceFile: workingFile.name,
      pageCount: pdf.numPages,
      coordinateNote: "Text block x/y/width/height values are approximate PDF page-space measurements; y is based on PDF text transforms.",
      pages
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" }));
    const link = window.document.createElement("a");
    link.href = url;
    link.download = `${workingFile.name.replace(/\\.pdf$/i, "")}-text-layout.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setExportMessage(`Exported text and approximate layout metadata for ${pdf.numPages} pages as JSON.`);
  } catch (error) {
    console.error("Could not export PDF text layout:", error);
    setExportMessage("JSON text-layout export failed. Try again or use the TXT export.");
  }
}

function exportDetectedTableCsv(tableIndex: number) {
  const table = detectedTextTables[tableIndex];
  if (!table) return;
  const escapeCsv = (value: string) => `"${value.replace(/"/g, '""')}"`;
  const columnCount = table.columnAnchors.length;
  const rows = table.rows.map(row => {
    const cells = Array.from({ length: columnCount }, () => "");
    for (const block of row.blocks) {
      const column = table.columnAnchors.reduce((best, x, index) =>
        Math.abs(x - block.x) < Math.abs(table.columnAnchors[best] - block.x) ? index : best, 0);
      cells[column] = cells[column] ? `${cells[column]} ${block.text}` : block.text;
    }
    return cells.map(escapeCsv).join(",");
  });
  const csv = [Array.from({ length: columnCount }, (_, index) => escapeCsv(`Column ${index + 1}`)).join(","), ...rows].join("\\r\\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = window.document.createElement("a");
  link.href = url;
  link.download = `pdf-page-${page}-table-${tableIndex + 1}.csv`;
  link.click();
  URL.revokeObjectURL(url);
  setExportMessage("Detected table exported as CSV. Review column assignments before using the data.");
}

async function exportAllDocumentTablesCsv() {
  if (!pdf || extractingAllTables) return;
  setExtractingAllTables(true);
  setExportMessage("");
  try {
    const extracted: { page: number; layout: number; row: number; cells: string[] }[] = [];
    let maxColumns = 0;
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const pageProxy = await pdf.getPage(pageNumber);
      const blocks = await recognizePdfTextBlocks(pageProxy);
      const tables = detectPdfTextTables(blocks);
      tables.forEach((table, tableIndex) => {
        table.rows.forEach((row, rowIndex) => {
          const cells = Array.from({ length: table.columnAnchors.length }, () => "");
          for (const block of row.blocks) {
            const column = table.columnAnchors.reduce((best, x, index) =>
              Math.abs(x - block.x) < Math.abs(table.columnAnchors[best] - block.x) ? index : best, 0);
            cells[column] = cells[column] ? `${cells[column]} ${block.text}` : block.text;
          }
          maxColumns = Math.max(maxColumns, cells.length);
          extracted.push({ page: pageNumber, layout: tableIndex + 1, row: rowIndex + 1, cells });
        });
      });
    }
    if (!extracted.length) {
      setExportMessage("No table-like layouts were detected in this document's selectable text.");
      return;
    }
    const escapeCsv = (value: string) => `"${value.replace(/"/g, '""')}"`;
    const header = ["Page", "Layout", "Row", ...Array.from({ length: maxColumns }, (_, index) => `Column ${index + 1}`)];
    const lines = extracted.map(item => [
      String(item.page), String(item.layout), String(item.row),
      ...Array.from({ length: maxColumns }, (_, index) => item.cells[index] ?? "")
    ]);
    const csv = [header, ...lines].map(row => row.map(escapeCsv).join(",")).join("\\r\\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = window.document.createElement("a");
    link.href = url;
    link.download = `${workingFile.name.replace(/\\.pdf$/i, "")}-detected-tables.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setExportMessage(`Exported ${extracted.length} detected table rows from ${pdf.numPages} pages. Layout detection is heuristic; verify every row and column.`);
  } catch (error) {
    console.error("Could not export document tables:", error);
    setExportMessage("Document-wide table export failed. Try again or export a single page.");
  } finally {
    setExtractingAllTables(false);
  }
}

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
let loadingTask: ReturnType<typeof pdfjsLibTypes.getDocument> | null = null;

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

const pdfjsLib = await import("pdfjs-dist");
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;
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

// Inspect selectable text geometry on the active page for layout-aware editing.
useEffect(() => {
  if (!pdf || page < 1 || page > pdf.numPages) {
    setRecognizedTextBlocks([]);
    return;
  }

  let cancelled = false;
  setRecognitionLoading(true);
  setRecognitionError("");

  async function inspectPage() {
    try {
      const pdfPage = await pdf!.getPage(page);
      const blocks = await recognizePdfTextBlocks(pdfPage);
      if (!cancelled) setRecognizedTextBlocks(blocks);
    } catch (error) {
      if (!cancelled) {
        setRecognizedTextBlocks([]);
        setRecognitionError(error instanceof Error ? error.message : "Could not inspect page text.");
      }
    } finally {
      if (!cancelled) setRecognitionLoading(false);
    }
  }

  void inspectPage();
  return () => { cancelled = true; };
}, [pdf, page]);

// Map the selected PDF text block into the rendered canvas viewport for a visible selection outline.
useEffect(() => {
  let cancelled = false;
  async function updateSelectedTextRect() {
    const block = recognizedTextBlocks.find(item => item.id === selectedTextBlockId);
    if (!pdf || !block) { setSelectedTextRect(null); return; }
    try {
      const pdfPage = await pdf.getPage(page);
      const base = pdfPage.getViewport({ scale: 1 });
      const availableWidth = canvasScrollRef.current?.clientWidth ? canvasScrollRef.current.clientWidth - 16 : 0;
      const isMobile = window.matchMedia("(max-width: 600px)").matches;
      const effectiveZoom = isMobile && availableWidth > 0 ? Math.min(zoom, availableWidth / base.width) : zoom;
      const viewport = pdfPage.getViewport({ scale: effectiveZoom });
      const first = viewport.convertToViewportPoint(block.x, block.y);
      const second = viewport.convertToViewportPoint(block.x + block.width, block.y + block.height);
      if (!cancelled) setSelectedTextRect({
        x: Math.min(first[0], second[0]),
        y: Math.min(first[1], second[1]),
        w: Math.abs(second[0] - first[0]),
        h: Math.abs(second[1] - first[1])
      });
    } catch {
      if (!cancelled) setSelectedTextRect(null);
    }
  }
  void updateSelectedTextRect();
  return () => { cancelled = true; };
}, [pdf, page, zoom, recognizedTextBlocks, selectedTextBlockId]);

function exportPdfSearchResultsCsv() {
  if (!pdfSearchResults.length) return;
  const escapeCsv = (value: string) => '"' + value.replace(/"/g, '""') + '"';
  const rows = [
    ["Search term", "Match number", "Page", "Context"],
    ...pdfSearchResults.map((result, index) => [pdfSearchTerm.trim(), String(index + 1), String(result.page), result.snippet])
  ];
  const csv = rows.map(row => row.map(escapeCsv).join(",")).join("\\r\\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = window.document.createElement("a");
  link.href = url;
  link.download = "pdf-search-results.csv";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  setExportMessage("Exported " + pdfSearchResults.length + " search matches across " + new Set(pdfSearchResults.map(result => result.page)).size + " pages.");
}
// Search selectable text across every page in the loaded PDF.
async function searchPdf() {
  const query = pdfSearchTerm.trim().toLowerCase();
  if (!pdf || !query) { setPdfSearchResults([]); return; }
  setSearchingPdf(true);
  const matches: { page: number; snippet: string }[] = [];
  try {
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const pdfPage = await pdf.getPage(pageNumber);
      const content = await pdfPage.getTextContent();
      const text = content.items.map(item => "str" in item ? item.str : "").join(" ").replace(/\s+/g, " ");
      const lower = text.toLowerCase();
      let position = lower.indexOf(query);
      while (position !== -1) {
        const start = Math.max(0, position - 55);
        const end = Math.min(text.length, position + query.length + 75);
        matches.push({ page: pageNumber, snippet: `${start ? "…" : ""}${text.slice(start, end)}${end < text.length ? "…" : ""}` });
        position = lower.indexOf(query, position + query.length);
      }
    }
    setPdfSearchResults(matches);
    setActiveSearchResultIndex(0);
    if (matches.length) setPage(matches[0].page);
  } catch (error) {
    setExportMessage(error instanceof Error ? error.message : "Could not search this PDF.");
  } finally { setSearchingPdf(false); }
}

// Fit the current page inside the visible canvas area.
const fitPageToCanvas = useCallback(async (mode: "page" | "width") => {
  if (!pdf || !canvasScrollRef.current) return;
  const pdfPage = await pdf.getPage(page);
  const base = pdfPage.getViewport({ scale: 1 });
  const container = canvasScrollRef.current;
  const availableWidth = Math.max(160, container.clientWidth - 40);
  const availableHeight = Math.max(160, container.clientHeight - 40);
  const widthScale = availableWidth / base.width;
  const nextZoom = mode === "width"
    ? widthScale
    : Math.min(widthScale, availableHeight / base.height);
  setZoom(Math.max(0.25, Math.min(4, Number(nextZoom.toFixed(2)))));
}, [pdf, page]);

// Render page
useEffect(() => {
let cancelled = false;
let currentTask: pdfjsLibTypes.RenderTask | null = null;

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
const selected = selectedAnnotation;
if (selected && selected.page === page) {
  const handles = [
    { handle: "nw" as const, x: selected.x, y: selected.y },
    { handle: "ne" as const, x: selected.x + selected.w, y: selected.y },
    { handle: "sw" as const, x: selected.x, y: selected.y + selected.h },
    { handle: "se" as const, x: selected.x + selected.w, y: selected.y + selected.h }
  ];
  const hit = handles.find(item => Math.abs(point.x - item.x) <= 12 && Math.abs(point.y - item.y) <= 12);
  if (hit) {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { startX: point.x, startY: point.y, original: { ...selected }, id: selected.id, mode: "resize", handle: hit.handle };
    return;
  }
}
const target = [...pageAnnotations].reverse().find(item =>
point.x >= item.x && point.x <= item.x + item.w &&
point.y >= item.y && point.y <= item.y + item.h
);
setSelectedId(target?.id ?? null);
if (target) {
  event.currentTarget.setPointerCapture(event.pointerId);
  dragRef.current = { startX: point.x, startY: point.y, original: { ...target }, id: target.id, mode: "move" };
} else { dragRef.current = null; }
return;
}

if (tool === "replace") {
const replacement = window.prompt("Enter replacement text:");
if (replacement?.trim()) {
  event.currentTarget.setPointerCapture(event.pointerId);
  dragRef.current = { startX: point.x, startY: point.y };
  setDrawingRect(null);
  setSelectedId(null);
  // Store the replacement temporarily until the user draws the cover area.
  window.sessionStorage.setItem("statementai-pdf-replacement", replacement.trim());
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
const original = drag.original;
setAnnotations(old => old.map(item => {
  if (item.id !== drag.id) return item;
  if (drag.mode === "resize" && drag.handle) {
    let left = original.x, top = original.y, right = original.x + original.w, bottom = original.y + original.h;
    if (drag.handle.includes("w")) left = Math.min(right - 24, Math.max(0, original.x + dx));
    if (drag.handle.includes("e")) right = Math.max(left + 24, Math.min(viewportSize.width, original.x + original.w + dx));
    if (drag.handle.includes("n")) top = Math.min(bottom - 18, Math.max(0, original.y + dy));
    if (drag.handle.includes("s")) bottom = Math.max(top + 18, Math.min(viewportSize.height, original.y + original.h + dy));
    return { ...item, x: left, y: top, w: right - left, h: bottom - top };
  }
  return {
    ...item,
    x: Math.max(0, Math.min(viewportSize.width - item.w, original.x + dx)),
    y: Math.max(0, Math.min(viewportSize.height - item.h, original.y + dy))
  };
}));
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
(item.x !== drag.original!.x || item.y !== drag.original!.y || item.w !== drag.original!.w || item.h !== drag.original!.h)
);

if (moved) {
setHistory(old => [...old, annotations]);
setFuture([]);
}
} else if (drawingRect && drawingRect.w > 3 && drawingRect.h > 3) {
const replacementText = tool === "replace" ? window.sessionStorage.getItem("statementai-pdf-replacement") ?? "" : undefined;
if (tool === "replace") window.sessionStorage.removeItem("statementai-pdf-replacement");
saveAnnotations([
...annotations,
{
id: makeId(),
page,
type: tool as Exclude<Tool, "select">,
text: replacementText,
color: "#292929",
fontFamily: "Arial",
fontSize: 13,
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
async function applyPdfPageChange(nextPdf: PDFDocumentType, successMessage: string) {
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
    const source = await (await loadPdfLib()).PDFDocument.load(await workingFile.arrayBuffer());
    const order = Array.from({ length: pageCount }, (_, index) => index);
    [order[fromIndex], order[toIndex]] = [order[toIndex], order[fromIndex]];

    const reordered = await (await loadPdfLib()).PDFDocument.create();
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
    const source = await (await loadPdfLib()).PDFDocument.load(await workingFile.arrayBuffer());
    const order = Array.from({ length: pageCount }, (_, index) => index);
    const [movedIndex] = order.splice(fromIndex, 1);
    order.splice(toIndex, 0, movedIndex);

    const output = await (await loadPdfLib()).PDFDocument.create();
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
    const source = await (await loadPdfLib()).PDFDocument.load(await workingFile.arrayBuffer());
    const removedIndex = page - 1;
    const order = Array.from({ length: pageCount }, (_, index) => index).filter(index => index !== removedIndex);
    const output = await (await loadPdfLib()).PDFDocument.create();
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
    const source = await (await loadPdfLib()).PDFDocument.load(await workingFile.arrayBuffer());
    const targetPage = source.getPage(pageNumber - 1);
    targetPage.setRotation((await loadPdfLib()).degrees((targetPage.getRotation().angle + 90) % 360));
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
    const source = await (await loadPdfLib()).PDFDocument.load(await workingFile.arrayBuffer());
    const order = Array.from({ length: pageCount }, (_, index) => index).filter(index => index !== pageNumber - 1);
    const output = await (await loadPdfLib()).PDFDocument.create();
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
    const source = await (await loadPdfLib()).PDFDocument.load(await workingFile.arrayBuffer());
    const targetPage = source.getPage(page - 1);
    const currentAngle = targetPage.getRotation().angle;
    targetPage.setRotation((await loadPdfLib()).degrees((currentAngle + 90) % 360));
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
    try { setBusy(true); const doc = await (await loadPdfLib()).PDFDocument.load(await workingFile.arrayBuffer());
      const current = doc.getPage(Math.max(0, page - 1)); const size = current.getSize();
      doc.insertPage(page, [size.width, size.height]);
      await applyPdfPageChange(doc, "Blank page added after the current page."); setPage(page + 1);
    } catch (error) { setExportMessage(error instanceof Error ? error.message : "Could not add a page."); } finally { setBusy(false); }
  }

  async function addPageNumbers() {
    if (busy || !pageCount) return;
    try { setBusy(true); const doc = await (await loadPdfLib()).PDFDocument.load(await workingFile.arrayBuffer());
      const font = await doc.embedFont("Helvetica");
      doc.getPages().forEach((item, index) => { const size = item.getSize(); item.drawText(`${index + 1} / ${pageCount}`, { x: size.width - 72, y: 18, size: 9, font }); });
      await applyPdfPageChange(doc, "Page numbers added to the working PDF.");
    } catch (error) { setExportMessage(error instanceof Error ? error.message : "Could not add page numbers."); } finally { setBusy(false); }
  }

  async function addWatermark() {
    const label = window.prompt("Watermark text (for example: CONFIDENTIAL):");
    if (!label?.trim() || busy || !pageCount) return;
    try { setBusy(true); const doc = await (await loadPdfLib()).PDFDocument.load(await workingFile.arrayBuffer());
      const font = await doc.embedFont("Helvetica-Bold");
      const watermarkRotation = (await loadPdfLib()).degrees(-32);
      doc.getPages().forEach(item => { const size = item.getSize(); item.drawText(label.trim(), { x: size.width * 0.18, y: size.height * 0.48, size: Math.min(42, size.width / 12), font, opacity: 0.18, rotate: watermarkRotation }); });
      await applyPdfPageChange(doc, "Watermark added to the working PDF.");
    } catch (error) { setExportMessage(error instanceof Error ? error.message : "Could not add watermark."); } finally { setBusy(false); }
  }

  async function mergeSelectedFiles(files: FileList | null) {
    if (!files?.length || busy) return;
    try { setBusy(true); const output = await (await loadPdfLib()).PDFDocument.load(await workingFile.arrayBuffer());
      for (const item of Array.from(files)) {
        if (item.type !== "application/pdf" && !item.name.toLowerCase().endsWith(".pdf")) continue;
        const other = await (await loadPdfLib()).PDFDocument.load(await item.arrayBuffer());
        const copied = await output.copyPages(other, other.getPageIndices()); copied.forEach(itemPage => output.addPage(itemPage));
      }
      await applyPdfPageChange(output, "Selected PDF files merged after the current document.");
    } catch (error) { setExportMessage(error instanceof Error ? error.message : "Could not merge PDFs."); } finally { setBusy(false); if (mergeInputRef.current) mergeInputRef.current.value = ""; }
  }

  async function cropCurrentPage() {
    if (busy || !pageCount) return;
    const raw = window.prompt("Enter crop margin percentage for all four sides (0–40). Example: 5");
    if (raw === null) return;
    const margin = Number(raw);
    if (!Number.isFinite(margin) || margin < 0 || margin > 40) {
      setExportMessage("Enter a crop margin between 0 and 40 percent.");
      return;
    }
    if (margin === 0) return;
    try {
      setBusy(true);
      const doc = await (await loadPdfLib()).PDFDocument.load(await workingFile.arrayBuffer());
      const target = doc.getPage(page - 1);
      const size = target.getSize();
      const x = size.width * margin / 100;
      const y = size.height * margin / 100;
      target.setCropBox(x, y, size.width - x * 2, size.height - y * 2);
      await applyPdfPageChange(doc, `Page ${page} cropped by ${margin}% on each side.`);
    } catch (error) {
      setExportMessage(error instanceof Error ? error.message : "Could not crop this page.");
    } finally { setBusy(false); }
  }

  async function insertImage(file?: File) {
    if (!file || busy || !pageCount) return;
    if (!["image/png", "image/jpeg"].includes(file.type)) {
      setExportMessage("Choose a PNG or JPG image.");
      return;
    }
    try {
      setBusy(true);
      const doc = await (await loadPdfLib()).PDFDocument.load(await workingFile.arrayBuffer());
      const bytes = new Uint8Array(await file.arrayBuffer());
      const image = file.type === "image/png" ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
      const target = doc.getPage(page - 1);
      const size = target.getSize();
      const maxWidth = size.width * 0.35;
      const maxHeight = size.height * 0.35;
      const scale = Math.min(maxWidth / image.width, maxHeight / image.height, 1);
      const width = image.width * scale;
      const height = image.height * scale;
      target.drawImage(image, { x: (size.width - width) / 2, y: (size.height - height) / 2, width, height });
      await applyPdfPageChange(doc, `Inserted ${file.name} on page ${page}.`);
    } catch (error) {
      setExportMessage(error instanceof Error ? error.message : "Could not insert this image.");
    } finally {
      setBusy(false);
      if (imageInputRef.current) imageInputRef.current.value = "";
    }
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
        `You marked ${redactionCount} redaction area(s). Export will render these areas as black pixels in a flattened copy and check that the page count is preserved and no selectable text remains. This check cannot confirm that every sensitive item is fully covered. Inspect every exported page before sharing. The original file will remain unchanged. Continue?`
      );
      if (!confirmed) return;
    }

    try {
      setBusy(true);
      setExportMessage("");

      const output = await (await loadPdfLib()).PDFDocument.create();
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
            context.fillStyle = annotation.color ?? "#292929";
            const scale = Math.min(scaleX, scaleY);
            const fontSize = Math.max(8, (annotation.fontSize ?? 13) * scale);
            const fontFamily = (annotation.fontFamily ?? "Arial").replace(/["\\]/g, "");
            context.font = `${annotation.italic ? "italic " : ""}${annotation.bold ? "bold " : ""}${fontSize}px "${fontFamily}", sans-serif`;
            context.textBaseline = "middle";
            context.textAlign = annotation.textAlign ?? "left";
            const textX = annotation.textAlign === "center" ? x + w / 2 : annotation.textAlign === "right" ? x + w - 5 * scaleX : x + 5 * scaleX;
            context.fillText(annotation.text, textX, y + h / 2, Math.max(20, w - 10 * scaleX));
            context.restore();
          }

          if (annotation.type === "replace" && annotation.text) {
            context.save();
            context.fillStyle = "#ffffff";
            context.fillRect(x, y, w, h);
            context.fillStyle = annotation.color ?? "#292929";
            const scale = Math.min(scaleX, scaleY);
            const fontSize = Math.max(8, (annotation.fontSize ?? 13) * scale);
            const fontFamily = (annotation.fontFamily ?? "Arial").replace(/["\\]/g, "");
            context.font = `${annotation.italic ? "italic " : ""}${annotation.bold ? "bold " : ""}${fontSize}px "${fontFamily}", sans-serif`;
            context.textBaseline = "middle";
            context.textAlign = annotation.textAlign ?? "left";
            const textX = annotation.textAlign === "center" ? x + w / 2 : annotation.textAlign === "right" ? x + w - 5 * scaleX : x + 5 * scaleX;
            context.fillText(annotation.text, textX, y + h / 2, Math.max(10, w - 10 * scaleX));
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
      let verifiedRedactionRegions = 0;
      if (redactionCount > 0) {
        const redactionRegions = annotations
          .filter(item => item.type === "redaction")
          .map(({ page, x, y, w, h, pageWidth, pageHeight }) => ({
            page,
            x,
            y,
            w,
            h,
            pageWidth,
            pageHeight
          }));
        const verification = await verifyFlattenedRedactionPdf(
          result,
          pdf.numPages,
          pdfWorker,
          redactionRegions
        );
        verifiedRedactionRegions = verification.regionsChecked;
      }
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
          ? `Redacted PDF exported and checked: ${verifiedRedactionRegions} marked area(s) passed black-pixel checks; page count preserved and no selectable text layer found. Inspect every page visually to confirm all sensitive content is covered. Original PDF unchanged.`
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
    },
    {
      id: "replace",
      label: "Replace text",
      icon: <Type size={17} />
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
        <input ref={imageInputRef} type="file" accept="image/png,image/jpeg" hidden onChange={event => void insertImage(event.target.files?.[0])} />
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
        <h3>Detected text · Page {page}</h3>
        <p>Selectable PDF text and approximate geometry. Select a block to inspect its text and dimensions.</p>
        {recognitionLoading && <p>Inspecting page text…</p>}
        {recognitionError && <p role="alert">{recognitionError}</p>}
        {!recognitionLoading && !recognitionError && recognizedTextBlocks.length === 0 && (
          <p>No selectable text found. This may be a scanned page; run OCR to recognize its text.</p>
        )}
        <label className="recognized-text-filter">
          <span>Filter detected text</span>
          <input type="search" value={textBlockFilter} onChange={event => setTextBlockFilter(event.target.value)} placeholder="Search this page's text…" />
        </label>
        <p className="inspector-note">{recognizedTextBlocks.filter(block => block.text.toLowerCase().includes(textBlockFilter.trim().toLowerCase())).length} of {recognizedTextBlocks.length} text blocks</p>
        {(() => {
          const filteredBlocks = recognizedTextBlocks.filter(block => block.text.toLowerCase().includes(textBlockFilter.trim().toLowerCase()));
          const selectedBlocks = filteredBlocks.filter(block => selectedTextBlockIds.includes(block.id));
          const downloadSelectedCsv = () => {
            if (!selectedBlocks.length) return;
            const cell = (value: string | number) => '"' + String(value).replace(/"/g, '""') + '"';
            const rows = [
              ["Page", "Text", "Font family", "Font size pt", "X pt", "Y pt", "Width pt", "Height pt"],
              ...selectedBlocks.map(block => [page, block.text, block.fontFamily, block.fontSize, block.x, block.y, block.width, block.height])
            ];
            const csv = rows.map(row => row.map(cell).join(",")).join("\n");
            const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
            const link = window.document.createElement("a");
            link.href = url;
            link.download = "page-" + page + "-selected-text-blocks.csv";
            link.click();
            window.setTimeout(() => URL.revokeObjectURL(url), 1000);
            setExportMessage("Exported " + selectedBlocks.length + " selected text blocks. Review extracted geometry and reading order.");
          };
          return (
            <section className="recognized-text-inspector" aria-label="Bulk text block actions">
              <div className="inspector-heading"><h4>Bulk selection</h4><strong>{selectedBlocks.length} selected</strong></div>
              <div className="recognized-text-bulk-actions">
                <button type="button" className="secondary-button" onClick={() => setSelectedTextBlockIds(filteredBlocks.map(block => block.id))} disabled={!filteredBlocks.length}>Select filtered</button>
                <button type="button" className="secondary-button" onClick={() => setSelectedTextBlockIds([])} disabled={!selectedTextBlockIds.length}>Clear selection</button>
                <button type="button" className="secondary-button" onClick={() => {
                  void navigator.clipboard.writeText(selectedBlocks.map(block => block.text).join("\n")).then(
                    () => setExportMessage("Copied " + selectedBlocks.length + " selected text blocks."),
                    () => setExportMessage("Clipboard access was blocked by the browser.")
                  );
                }} disabled={!selectedBlocks.length}>Copy selected text</button>
                <button type="button" className="secondary-button" onClick={downloadSelectedCsv} disabled={!selectedBlocks.length}>Export selection CSV</button>
              </div>
            </section>
          );
        })()}

        <button type="button" className="secondary-button" onClick={exportDetectedPageText} disabled={!recognizedTextBlocks.length}>Download page text (.txt)</button>
        <button type="button" className="secondary-button" onClick={() => void exportAllDocumentText()} disabled={!pdf || extractingAllText}>{extractingAllText ? "Extracting all pages…" : "Download all document text (.txt)"}</button>
        <button type="button" className="secondary-button" onClick={() => void exportDocumentTextJson()} disabled={!pdf}>Export text layout as JSON</button>
        <button type="button" className="secondary-button" onClick={() => void exportAllTextBlocksCsv()} disabled={!pdf || exportingTextBlocksCsv}>{exportingTextBlocksCsv ? "Exporting text blocks…" : "Export all text blocks (.csv)"}</button>
        <button type="button" className="secondary-button" onClick={() => void exportAllDocumentTablesCsv()} disabled={!pdf || extractingAllTables}>{extractingAllTables ? "Detecting tables across pages…" : "Export all detected tables (.csv)"}</button>
        <div className="recognized-text-list">
          {recognizedTextBlocks.filter(block => block.text.toLowerCase().includes(textBlockFilter.trim().toLowerCase())).map(block => (
            <div className="recognized-text-bulk-item" key={block.id}>
            <label className="recognized-text-checkbox">
              <input type="checkbox" checked={selectedTextBlockIds.includes(block.id)} onChange={event => setSelectedTextBlockIds(current => event.target.checked ? [...current, block.id] : current.filter(id => id !== block.id))} aria-label={"Select text block: " + block.text.slice(0, 80)} />
              <span>Select</span>
            </label>
            <button
              type="button"
              key={block.id}
              onClick={() => { setSelectedTextBlockId(block.id); setExportMessage(""); }}
              aria-pressed={selectedTextBlockId === block.id}
              className={`recognized-text-item ${selectedTextBlockId === block.id ? "selected" : ""}`}
              title={block.text}
            >
              <strong>{block.text}</strong>
              <span>{block.fontFamily} · {block.fontSize.toFixed(1)} pt</span>
              <span>{block.width.toFixed(1)} × {block.height.toFixed(1)} pt</span>
            </button>
            </div>
          ))}
        </div>
        {detectedTextTables.length > 0 && (
          <section className="recognized-text-inspector" aria-label="Detected table-like layouts">
            <h4>Possible table layouts</h4>
            <p className="inspector-note">Heuristic detection from aligned text positions. Review before relying on the structure.</p>
            {detectedTextTables.map((table, index) => (
              <div className="recognized-table-candidate" key={`table-${index}`}>
                <strong>Layout {index + 1}</strong>
                <button type="button" className="secondary-button" onClick={() => exportDetectedTableCsv(index)}>Export CSV</button>
                <span>{table.rows.length} aligned rows · {table.columnAnchors.length} approximate columns</span>
                <div className="recognized-table-preview">
                  {table.rows.slice(0, 6).map(row => (
                    <div className="recognized-table-row" key={row.id}>
                      {row.blocks.map(block => (
                        <button type="button" key={block.id} title={block.text}
                          onClick={() => { setSelectedTextBlockId(block.id); setExportMessage(""); }}>
                          {block.text}
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </section>
        )}
        {selectedTextBlock && (
          <section className="recognized-text-inspector" aria-label="Selected text properties">
            <div className="inspector-heading">
              <h4>Selected text properties</h4>
              <button type="button" className="icon-button" onClick={() => setSelectedTextBlockId(null)} title="Clear text selection" aria-label="Clear text selection"><X size={15} /></button>
            </div>
            <div className="recognized-text-value">{selectedTextBlock.text}</div>
            <dl className="recognized-text-properties">
              <div><dt>Font family</dt><dd>{selectedTextBlock.fontFamily || "Unknown"}</dd></div>
              <div><dt>Font size</dt><dd>{selectedTextBlock.fontSize.toFixed(2)} pt (approx.)</dd></div>
              <div><dt>Text width</dt><dd>{selectedTextBlock.width.toFixed(2)} pt</dd></div>
              <div><dt>Text height</dt><dd>{selectedTextBlock.height.toFixed(2)} pt</dd></div>
              <div><dt>PDF X position</dt><dd>{selectedTextBlock.x.toFixed(2)} pt</dd></div>
              <div><dt>PDF Y position</dt><dd>{selectedTextBlock.y.toFixed(2)} pt</dd></div>
              <div><dt>Line ending</dt><dd>{selectedTextBlock.hasEOL ? "End of line" : "Continues"}</dd></div>
            </dl>
            <p className="inspector-note">These are PDF text-extraction estimates. Original font colour and editable text-object data are not currently exposed.</p>
            <div className="recognized-text-bulk-actions">
              <button type="button" className="secondary-button" onClick={sampleSelectedTextColor} disabled={!selectedTextRect}>Sample visible color</button>
              <span className="inspector-note"><span aria-hidden="true" style={{ display: "inline-block", width: 14, height: 14, backgroundColor: sampledTextColor, border: "1px solid currentColor", verticalAlign: "middle", marginRight: 6 }} />{sampledTextColor}</span>
              <button type="button" className="secondary-button" onClick={() => setSampledTextColor("#292929")}>Reset sample</button>
            </div>
            <button type="button" className="secondary-button" onClick={() => {
              if (!selectedTextRect || !viewportSize.width || !viewportSize.height) {
                setExportMessage("Text position is not ready yet. Select the block again after the page finishes rendering.");
                return;
              }
              const noteWidth = Math.min(viewportSize.width - selectedTextRect.x, Math.max(180, selectedTextRect.w));
              const noteHeight = Math.max(32, Math.min(72, selectedTextBlock.fontSize * 2));
              saveAnnotations([...annotations, {
                id: makeId(),
                page,
                type: "text",
                x: selectedTextRect.x,
                y: Math.min(viewportSize.height - noteHeight, selectedTextRect.y + selectedTextRect.h + 4),
                w: Math.max(40, noteWidth),
                h: noteHeight,
                text: selectedTextBlock.text,
                fontFamily: selectedTextBlock.fontFamily || "Arial",
                fontSize: Math.max(8, Math.min(72, selectedTextBlock.fontSize || 13)),
                color: "#292929",
                pageWidth: viewportSize.width,
                pageHeight: viewportSize.height
              }]);
              setSelectedTextBlockId(null);
              setActiveSidebarTab("design");
              setExportMessage("Created a separate text annotation. The original PDF text was not changed.");
            }}>Add selected text as annotation</button>
            <button type="button" className="secondary-button" onClick={() => {
              void navigator.clipboard.writeText(selectedTextBlock.text).then(
                () => setExportMessage("Selected text copied."),
                () => setExportMessage("Clipboard access was blocked by the browser.")
              );
            }}>Copy detected text</button>
          </section>
        )}
        <button className="primary-button" onClick={() => setTool("text")}>Add text annotation</button>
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
            <div className="pdf-search-controls">
              <Search size={15} />
              <input type="search" aria-label="Find text in PDF" placeholder="Find text in PDF…" value={pdfSearchTerm} onChange={event => setPdfSearchTerm(event.target.value)} onKeyDown={event => { if (event.key === "Enter") void searchPdf(); }} />
              <button type="button" className="zoom-fit-button" onClick={() => void searchPdf()} disabled={searchingPdf || !pdfSearchTerm.trim()}>{searchingPdf ? "Searching…" : "Find"}</button>
              {pdfSearchResults.length > 0 && <span>{pdfSearchResults.length} found</span>}
              {pdfSearchResults.length > 0 && <div className="pdf-search-result-actions">
                <button type="button" className="icon-button" title="Previous match" onClick={() => { const next = (activeSearchResultIndex - 1 + pdfSearchResults.length) % pdfSearchResults.length; setActiveSearchResultIndex(next); setPage(pdfSearchResults[next].page); }}><ChevronLeft size={15} /></button>
                <span>Match {activeSearchResultIndex + 1} / {pdfSearchResults.length}</span>
                <button type="button" className="icon-button" title="Export search results CSV" onClick={exportPdfSearchResultsCsv}><Download size={14} /></button>
                <button type="button" className="icon-button" title="Next match" onClick={() => { const next = (activeSearchResultIndex + 1) % pdfSearchResults.length; setActiveSearchResultIndex(next); setPage(pdfSearchResults[next].page); }}><ChevronRight size={15} /></button>
                <button type="button" className="icon-button" title="Clear search results" onClick={() => { setPdfSearchResults([]); setActiveSearchResultIndex(0); }}><X size={14} /></button>
              </div>}
            </div>
            {pdfSearchResults.length > 0 && <div className="pdf-search-results-list" aria-label="PDF search matches">
              {pdfSearchResults.map((result, index) => <button type="button" key={index} className={activeSearchResultIndex === index ? "active" : ""} onClick={() => { setActiveSearchResultIndex(index); setPage(result.page); }}><strong>Page {result.page}</strong><span>{result.snippet}</span></button>)}
            </div>}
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
              <button className="icon-button" onClick={() => void cropCurrentPage()} disabled={busy || !pdf} title="Crop current page"><Crop size={16} /></button>
              <button className="icon-button" onClick={() => imageInputRef.current?.click()} disabled={busy || !pdf} title="Insert image"><ImageUp size={16} /></button>
            </div>

            <div className="zoom-controls">
              <button className="icon-button" title="Zoom out" aria-label="Zoom out" onClick={() => setZoom(z => Math.max(0.25, +(z - 0.1).toFixed(2)))}>
                <ZoomOut size={17} />
              </button>
              <input
                className="zoom-percentage-input"
                aria-label="Zoom percentage"
                type="number"
                min="25"
                max="400"
                step="5"
                value={Math.round(zoom * 100)}
                onChange={event => {
                  const value = Number(event.target.value);
                  if (Number.isFinite(value) && value >= 25 && value <= 400) setZoom(value / 100);
                }}
                onBlur={event => {
                  const value = Number(event.target.value);
                  if (!Number.isFinite(value) || value < 25 || value > 400) event.currentTarget.value = String(Math.round(zoom * 100));
                }}
              />
              <span>%</span>
              <button className="icon-button" title="Zoom in" aria-label="Zoom in" onClick={() => setZoom(z => Math.min(4, +(z + 0.1).toFixed(2)))}>
                <ZoomIn size={17} />
              </button>
              <button className="zoom-fit-button" onClick={() => void fitPageToCanvas("page")} title="Fit page">Fit page</button>
              <button className="zoom-fit-button" onClick={() => void fitPageToCanvas("width")} title="Fit width">Fit width</button>
            </div>
          </div>
          {pdfSearchResults.length > 0 && (
            <div className="pdf-search-results" aria-label="PDF search results">
              {pdfSearchResults.slice(0, 30).map((result, index) => (
                <button type="button" key={index} onClick={() => setPage(result.page)}><strong>Page {result.page}</strong><span>{result.snippet}</span></button>
              ))}
              {pdfSearchResults.length > 30 && <span className="pdf-search-more">Showing first 30 of {pdfSearchResults.length} matches.</span>}
            </div>
          )}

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
                  {selectedTextRect && <rect x={selectedTextRect.x} y={selectedTextRect.y} width={selectedTextRect.w} height={selectedTextRect.h} fill="#6366f1" fillOpacity="0.16" stroke="#6366f1" strokeWidth="2" strokeDasharray="5 3" pointerEvents="none" />}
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

                      {item.type === "replace" && (
                        <g>
                          <rect x={item.x} y={item.y} width={item.w} height={item.h} fill="#ffffff" stroke="#94a3b8" strokeDasharray="3 2" />
                          <text
                            x={item.textAlign === "center" ? item.x + item.w / 2 : item.textAlign === "right" ? item.x + item.w - 5 : item.x + 5}
                            y={item.y + Math.min(item.h - 3, (item.fontSize ?? 13) + 5)}
                            fill={item.color ?? "#292929"}
                            fontSize={item.fontSize ?? 13}
                            fontFamily={item.fontFamily ?? "Arial"}
                            fontWeight={item.bold ? "bold" : "normal"}
                            fontStyle={item.italic ? "italic" : "normal"}
                            textAnchor={item.textAlign === "center" ? "middle" : item.textAlign === "right" ? "end" : "start"}
                          >{item.text}</text>
                        </g>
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
         {(selectedAnnotation?.type === "text" || selectedAnnotation?.type === "replace") && (
  <>
    <div className="panel-divider" />
    <h3>{selectedAnnotation.type === "replace" ? "Replacement Text Properties" : "Text Properties"}</h3>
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
            {tool === "replace" && "Draw over the old text, then enter replacement text. This creates a visual overlay, not an edit to the original text object."}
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
