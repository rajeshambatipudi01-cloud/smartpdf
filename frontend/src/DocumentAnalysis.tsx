import { useMemo, useRef, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { ArrowLeft, Download, FileSearch, FileText, LoaderCircle, Search, UploadCloud } from "lucide-react";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

type Props = { onBack: () => void };
type PageResult = { page: number; text: string; words: number; characters: number };

export default function DocumentAnalysis({ onBack }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState<PageResult[]>([]);
  const [metadata, setMetadata] = useState({ title: "", author: "", subject: "", creator: "" });
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function analyze(next?: File) {
    if (!next) return;
    setError("");
    setBusy(true);
    setPages([]);
    setFile(null);
    try {
      if (next.type !== "application/pdf" && !next.name.toLowerCase().endsWith(".pdf")) {
        throw new Error("Choose a valid PDF file.");
      }
      const task = pdfjsLib.getDocument({ data: new Uint8Array(await next.arrayBuffer()) });
      const pdf = await task.promise;
      const info = await pdf.getMetadata();
      const raw = (info.info ?? {}) as Record<string, unknown>;
      setMetadata({
        title: typeof raw.Title === "string" ? raw.Title : "",
        author: typeof raw.Author === "string" ? raw.Author : "",
        subject: typeof raw.Subject === "string" ? raw.Subject : "",
        creator: typeof raw.Creator === "string" ? raw.Creator : ""
      });
      const output: PageResult[] = [];
      for (let pageNo = 1; pageNo <= pdf.numPages; pageNo++) {
        const page = await pdf.getPage(pageNo);
        const content = await page.getTextContent();
        const text = content.items
          .map(item => "str" in item ? item.str : "")
          .join(" ")
          .replace(/\\s+/g, " ")
          .trim();
        output.push({
          page: pageNo,
          text,
          words: text ? text.split(/\\s+/).length : 0,
          characters: text.length
        });
        page.cleanup();
      }
      await task.destroy();
      setFile(next);
      setPages(output);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not analyze this PDF.");
    } finally {
      setBusy(false);
    }
  }

  const totalWords = pages.reduce((sum, page) => sum + page.words, 0);
  const totalCharacters = pages.reduce((sum, page) => sum + page.characters, 0);
  const matches = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return [];
    return pages.filter(page => page.text.toLowerCase().includes(term));
  }, [pages, query]);

  function exportReport() {
    if (!file || !pages.length) return;
    const report = [
      "DOCUMENT ANALYSIS REPORT",
      `File: ${file.name}`,
      `Size: ${(file.size / 1024).toFixed(1)} KB`,
      `Pages: ${pages.length}`,
      `Words: ${totalWords}`,
      `Characters: ${totalCharacters}`,
      `Title: ${metadata.title || "Not set"}`,
      `Author: ${metadata.author || "Not set"}`,
      `Subject: ${metadata.subject || "Not set"}`,
      `Creator: ${metadata.creator || "Not set"}`,
      "",
      ...pages.map(page => `PAGE ${page.page} (words: ${page.words}, characters: ${page.characters})\\n${page.text || "[No selectable text found]"}`)
    ].join("\\n");
    const url = URL.createObjectURL(new Blob([report], { type: "text/plain;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${file.name.replace(/\\.pdf$/i, "")}-analysis.txt`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <main className="document-analysis-page">
    <button className="converter-back" onClick={onBack}><ArrowLeft size={18} /> Tool Library</button>
    <header className="document-analysis-header">
      <span className="document-analysis-icon"><FileSearch size={27} /></span>
      <div><h1>Document Analysis</h1><p>Inspect PDF metadata, page text and document statistics locally in your browser.</p></div>
    </header>
    <section className="document-analysis-panel">
      <input ref={inputRef} hidden type="file" accept=".pdf,application/pdf" onChange={event => { void analyze(event.target.files?.[0]); event.target.value = ""; }} />
      <button className="document-analysis-upload" onClick={() => inputRef.current?.click()} disabled={busy}>
        {busy ? <LoaderCircle className="spin" size={28} /> : <UploadCloud size={28} />}
        <strong>{busy ? "Analyzing PDF..." : file ? file.name : "Choose a PDF to analyze"}</strong>
        <span>Text-based PDF analysis. Scanned pages may require OCR.</span>
      </button>
      {error && <p role="alert" className="document-analysis-error">{error}</p>}
      {pages.length > 0 && file && <>
        <div className="document-analysis-stats">
          <article><span>Pages</span><strong>{pages.length}</strong></article>
          <article><span>Words</span><strong>{totalWords.toLocaleString()}</strong></article>
          <article><span>Characters</span><strong>{totalCharacters.toLocaleString()}</strong></article>
          <article><span>File size</span><strong>{(file.size / 1024 / 1024).toFixed(2)} MB</strong></article>
        </div>
        <section className="document-analysis-metadata">
          <h2><FileText size={18} /> PDF metadata</h2>
          <dl>
            <div><dt>Title</dt><dd>{metadata.title || "Not set"}</dd></div>
            <div><dt>Author</dt><dd>{metadata.author || "Not set"}</dd></div>
            <div><dt>Subject</dt><dd>{metadata.subject || "Not set"}</dd></div>
            <div><dt>Creator</dt><dd>{metadata.creator || "Not set"}</dd></div>
          </dl>
        </section>
        <section className="document-analysis-search">
          <h2><Search size={18} /> Search document text</h2>
          <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Enter a keyword or phrase..." />
          {query.trim() && <p>{matches.length} page(s) contain “{query.trim()}”.</p>}
          {query.trim() && matches.map(page => <div className="document-analysis-match" key={page.page}><strong>Page {page.page}</strong><p>{page.text.slice(0, 320)}{page.text.length > 320 ? "…" : ""}</p></div>)}
        </section>
        <section className="document-analysis-pages">
          <h2>Page-by-page analysis</h2>
          {pages.map(page => <article key={page.page}><div><strong>Page {page.page}</strong><span>{page.words} words · {page.characters} characters</span></div><p>{page.text || "No selectable text found. This page may be scanned or image-only."}</p></article>)}
        </section>
        <button className="converter-run" onClick={exportReport}><Download size={18} /> Export analysis report</button>
      </>}
    </section>
  </main>;
}
