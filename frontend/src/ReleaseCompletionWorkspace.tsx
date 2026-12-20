import { useMemo, useRef, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { ArrowLeft, GitCompareArrows, FileSearch, Landmark, UploadCloud, Download, LoaderCircle, ShieldCheck } from "lucide-react";
import "./ReleaseCompletionWorkspace.css";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

type PageText = { page: number; text: string };
type ReadPdf = { file: File; pages: PageText[] };
type Tx = { date: string; description: string; amount: number; category: string; page: number; sourceLine: string };

const datePattern = /\b(?:\d{1,2}[/-]\d{1,2}[/-](?:\d{2,4})|\d{4}[/-]\d{1,2}[/-]\d{1,2}|\d{1,2}\s+[A-Za-z]{3,9}\s+\d{2,4})\b/;
const moneyPattern = /(?:₹|INR\s*)\s*([+-]?\d[\d,]*(?:\.\d{1,2})?)|([+-]?\d[\d,]*\.\d{2})/i;
const categoryFor = (value: string) => {
  const s = value.toLowerCase();
  if (/salary|payroll|interest credited|refund|cash deposit/.test(s)) return "Income";
  if (/atm|withdrawal|cash wdl/.test(s)) return "Cash";
  if (/upi|phonepe|gpay|paytm|imps|neft|rtgs/.test(s)) return "Transfer";
  if (/grocery|supermarket|mart|restaurant|swiggy|zomato|food/.test(s)) return "Food & shopping";
  if (/electricity|water bill|recharge|broadband|utility/.test(s)) return "Utilities";
  if (/emi|loan|interest debit/.test(s)) return "Loan / EMI";
  return "Uncategorized";
};

async function readPdf(file: File): Promise<ReadPdf> {
  if (!(file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf"))) throw new Error(file.name + " is not a PDF.");
  if (file.size === 0) throw new Error(file.name + " is empty.");
  const task = pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const doc = await task.promise;
  const pages: PageText[] = [];
  try {
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      const text = content.items.map(item => "str" in item ? item.str : "").join(" ").replace(/\s+/g, " ").trim();
      pages.push({ page: n, text });
      page.cleanup();
    }
  } finally { await task.destroy(); }
  return { file, pages };
}

function summarize(text: string): string[] {
  const sentences = text.split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(s => s.length > 35);
  if (!sentences.length) return ["No readable sentence structure was detected. This may be a scanned PDF; run OCR first."];
  const stop = new Set("the a an and or but to of in on for from with by is are was were be this that as at it".split(" "));
  const freq = new Map<string, number>();
  sentences.forEach(sentence => sentence.toLowerCase().match(/[a-z]{3,}/g)?.forEach(word => { if (!stop.has(word)) freq.set(word, (freq.get(word) ?? 0) + 1); }));
  return sentences.map((sentence, index) => {
    const words: string[] = sentence.toLowerCase().match(/[a-z]{3,}/g) ?? [];
    const score = words.reduce<number>((total, word) => total + (freq.get(word) ?? 0), 0) / Math.sqrt(sentence.length);
    return { sentence, index, score };
  })
    .sort((a, b) => b.score - a.score).slice(0, 5).sort((a, b) => a.index - b.index).map(item => item.sentence);
}

function extractTransactions(pages: PageText[]): Tx[] {
  const output: Tx[] = [];
  pages.forEach(({ page, text }) => text.split(/\n|(?<=\s{2,})/).map(line => line.trim()).filter(Boolean).forEach(line => {
    const date = line.match(datePattern);
    if (!date) return;
    const amount = line.replace(date[0], " ").match(moneyPattern);
    if (!amount) return;
    const value = Number((amount[1] ?? amount[2]).replace(/,/g, ""));
    const description = line.replace(date[0], "").replace(amount[0], "").replace(/\s+/g, " ").trim();
    if (description.length < 2) return;
    output.push({ date: date[0], description, amount: /\bDR\b/i.test(line) ? -Math.abs(value) : value, category: categoryFor(description), page, sourceLine: line });
  }));
  return output;
}

function downloadText(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement("a"); anchor.href = url; anchor.download = name; anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}

export default function ReleaseCompletionWorkspace({ onBack }: { onBack: () => void }) {
  const [tab, setTab] = useState<"compare" | "analysis" | "bank" | "batch" | "quality">("compare");
  const [left, setLeft] = useState<ReadPdf | null>(null);
  const [right, setRight] = useState<ReadPdf | null>(null);
  const [analysis, setAnalysis] = useState<ReadPdf | null>(null);
  const [bank, setBank] = useState<ReadPdf | null>(null);
  const [batch, setBatch] = useState<Array<{ name: string; pages: number; words: number; status: string; error?: string }>>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState("");
  const leftRef = useRef<HTMLInputElement>(null);
  const rightRef = useRef<HTMLInputElement>(null);
  const analysisRef = useRef<HTMLInputElement>(null);
  const bankRef = useRef<HTMLInputElement>(null);
  const batchRef = useRef<HTMLInputElement>(null);

  async function load(file: File | undefined, setter: (value: ReadPdf) => void) {
    if (!file) return;
    setBusy(true); setError(""); setProgress("Reading PDF locally…");
    try { setter(await readPdf(file)); setProgress("PDF loaded. Extracted text remains in this browser."); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not read PDF."); }
    finally { setBusy(false); }
  }

  const leftText = left?.pages.map(p => p.text).join("\n") ?? "";
  const rightText = right?.pages.map(p => p.text).join("\n") ?? "";
  const leftLines = useMemo(() => leftText.split(/\n/).map(s => s.trim()).filter(Boolean), [leftText]);
  const rightLines = useMemo(() => rightText.split(/\n/).map(s => s.trim()).filter(Boolean), [rightText]);
  const leftSet = useMemo(() => new Set(leftLines), [leftLines]);
  const rightSet = useMemo(() => new Set(rightLines), [rightLines]);
  const removed = leftLines.filter(line => !rightSet.has(line));
  const added = rightLines.filter(line => !leftSet.has(line));
  const analysisText = analysis?.pages.map(p => p.text).join("\n") ?? "";
  const summary = useMemo(() => summarize(analysisText), [analysisText]);
  const transactions = useMemo(() => extractTransactions(bank?.pages ?? []), [bank]);
  const income = transactions.filter(t => t.amount > 0).reduce((n, t) => n + t.amount, 0);
  const expenses = transactions.filter(t => t.amount < 0).reduce((n, t) => n + Math.abs(t.amount), 0);

  async function runBatch(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true); setError(""); setBatch([]);
    const results: typeof batch = [];
    for (const file of Array.from(files)) {
      try {
        setProgress("Processing " + file.name);
        const pdf = await readPdf(file);
        results.push({ name: file.name, pages: pdf.pages.length, words: pdf.pages.reduce((n, p) => n + (p.text.match(/\S+/g)?.length ?? 0), 0), status: "Completed" });
      } catch (e) { results.push({ name: file.name, pages: 0, words: 0, status: "Failed", error: e instanceof Error ? e.message : "Read failed" }); }
      setBatch([...results]);
    }
    setProgress("Batch complete. Check each file status; this is text extraction, not semantic validation.");
    setBusy(false);
  }

  function exportTransactions() {
    const quote = (v: string | number) => '"' + String(v).replace(/"/g, '""') + '"';
    const rows = [["Date", "Description", "Amount", "Category", "Source page"], ...transactions.map(t => [t.date, t.description, t.amount.toFixed(2), t.category, t.page])];
    downloadText("statement-transactions-review.csv", rows.map(row => row.map(quote).join(",")).join("\r\n"), "text/csv;charset=utf-8");
  }

  const tabs = [
    ["compare", "Compare PDFs", GitCompareArrows],
    ["analysis", "Document analysis", FileSearch],
    ["bank", "Statement analysis", Landmark],
    ["batch", "Batch processing", UploadCloud],
    ["quality", "Release checks", ShieldCheck]
  ] as const;

  return <main className="release-workspace">
    <button className="release-back" onClick={onBack}><ArrowLeft size={17}/> Tool Library</button>
    <header className="release-header"><div><span>SMARTPDF · WORKSPACE</span><h1>Document intelligence & release tools</h1><p>Local-first PDF comparison, extraction and review. No document is uploaded by this workspace.</p></div><span className="release-local"><ShieldCheck size={15}/> Local processing</span></header>
    <nav className="release-tabs" aria-label="Workspace tools">{tabs.map(([key, label, Icon]) => <button key={key} className={tab === key ? "active" : ""} onClick={() => setTab(key)}><Icon size={16}/>{label}</button>)}</nav>
    {error && <div className="release-error" role="alert">{error}</div>}
    {progress && <p className="release-progress" role="status">{busy && <LoaderCircle className="release-spin" size={15}/>} {progress}</p>}
    {tab === "compare" && <section className="release-panel">
      <h2>Compare two PDF versions</h2><p>Text-level comparison only. Layout, images, signatures and visual changes are not detected.</p>
      <div className="release-upload-grid">
        <button onClick={() => leftRef.current?.click()}><UploadCloud/> <strong>{left?.file.name ?? "Choose original PDF"}</strong><small>{left ? left.pages.length + " pages" : "Original version"}</small></button>
        <button onClick={() => rightRef.current?.click()}><UploadCloud/> <strong>{right?.file.name ?? "Choose revised PDF"}</strong><small>{right ? right.pages.length + " pages" : "Revised version"}</small></button>
      </div>
      <input ref={leftRef} hidden type="file" accept=".pdf,application/pdf" onChange={e => { void load(e.target.files?.[0], setLeft); e.currentTarget.value = ""; }}/>
      <input ref={rightRef} hidden type="file" accept=".pdf,application/pdf" onChange={e => { void load(e.target.files?.[0], setRight); e.currentTarget.value = ""; }}/>
      {left && right && <><div className="release-metrics"><span><b>{removed.length}</b> removed lines</span><span><b>{added.length}</b> added lines</span><span><b>{left.pages.length} / {right.pages.length}</b> pages</span></div><div className="release-diff-grid"><article><h3>Removed from original</h3>{removed.length ? removed.map((line, i) => <p className="removed" key={i}>− {line}</p>) : <p>No removed text lines detected.</p>}</article><article><h3>Added in revised</h3>{added.length ? added.map((line, i) => <p className="added" key={i}>+ {line}</p>) : <p>No added text lines detected.</p>}</article></div></>}
    </section>}
    {tab === "analysis" && <section className="release-panel"><h2>Document summary & extraction</h2><p>Extractive summary ranks sentences from selectable PDF text. This is not a generative AI model and may miss meaning or context.</p><button className="release-upload" onClick={() => analysisRef.current?.click()}><UploadCloud/> {analysis?.file.name ?? "Choose PDF for analysis"}</button><input ref={analysisRef} hidden type="file" accept=".pdf,application/pdf" onChange={e => { void load(e.target.files?.[0], setAnalysis); e.currentTarget.value = ""; }}/>{analysis && <><div className="release-metrics"><span><b>{analysis.pages.length}</b> pages</span><span><b>{analysisText.match(/\S+/g)?.length ?? 0}</b> words</span><span><b>{(analysis.file.size / 1048576).toFixed(2)} MB</b> source size</span></div><h3>Key sentences for review</h3><ol className="release-summary">{summary.map((s, i) => <li key={i}>{s}</li>)}</ol><button className="release-action" onClick={() => downloadText("document-extracted-text.txt", analysis.pages.map(p => "PAGE " + p.page + "\n" + p.text).join("\n\n"), "text/plain;charset=utf-8")}><Download size={16}/> Download extracted text</button></>}</section>}
    {tab === "bank" && <section className="release-panel"><h2>Bank statement transaction extraction</h2><p>Heuristic parser for common date/amount text patterns. It is not bank-format certified. Verify every row and balance against the original statement.</p><button className="release-upload" onClick={() => bankRef.current?.click()}><UploadCloud/> {bank?.file.name ?? "Choose bank statement PDF"}</button><input ref={bankRef} hidden type="file" accept=".pdf,application/pdf" onChange={e => { void load(e.target.files?.[0], setBank); e.currentTarget.value = ""; }}/>{bank && <><div className="release-metrics"><span><b>{transactions.length}</b> candidate transactions</span><span><b>₹{income.toLocaleString("en-IN",{maximumFractionDigits:2})}</b> positive amounts</span><span><b>₹{expenses.toLocaleString("en-IN",{maximumFractionDigits:2})}</b> negative amounts</span></div><div className="release-table-wrap"><table className="release-table"><thead><tr><th>Date</th><th>Description</th><th>Amount</th><th>Category</th><th>Page</th></tr></thead><tbody>{transactions.map((t, i) => <tr key={i}><td>{t.date}</td><td title={t.sourceLine}>{t.description}</td><td>{t.amount.toFixed(2)}</td><td>{t.category}</td><td>{t.page}</td></tr>)}</tbody></table></div><button className="release-action" onClick={exportTransactions} disabled={!transactions.length}><Download size={16}/> Export review CSV</button>{!transactions.length && <p>No candidate transactions found. The PDF may be scanned; run PDF OCR first.</p>}</>}</section>}
    {tab === "batch" && <section className="release-panel"><h2>Batch PDF text extraction</h2><p>Select multiple PDFs. Files are processed sequentially in this browser. Existing Bulk PDF Processing remains available for OCR and richer exports.</p><button className="release-upload" disabled={busy} onClick={() => batchRef.current?.click()}><UploadCloud/> Choose multiple PDFs</button><input ref={batchRef} hidden multiple type="file" accept=".pdf,application/pdf" onChange={e => { void runBatch(e.target.files); e.currentTarget.value = ""; }}/>{batch.length > 0 && <><div className="release-metrics"><span><b>{batch.filter(x => x.status === "Completed").length}</b> completed</span><span><b>{batch.filter(x => x.status === "Failed").length}</b> failed</span><span><b>{batch.reduce((n, x) => n + x.pages, 0)}</b> pages read</span></div><div className="release-batch-list">{batch.map((item, i) => <article key={i}><strong>{item.name}</strong><span>{item.status} · {item.pages} pages · {item.words} words</span>{item.error && <small>{item.error}</small>}</article>)}</div><button className="release-action" onClick={() => downloadText("batch-extraction-manifest.json", JSON.stringify(batch, null, 2), "application/json")}><Download size={16}/> Download batch manifest</button></>}</section>}
    {tab === "quality" && <section className="release-panel"><h2>Release acceptance checklist</h2><p>These are manual/automated verification tasks, not claims that checks have already passed.</p><ul className="release-checks"><li>Build: run <code>npm run build</code> from frontend.</li><li>PDF integrity: open valid, empty, corrupt and password-protected PDFs.</li><li>Operations: verify merge, split, rotate, crop, reorder and exports reopen correctly.</li><li>OCR: compare extracted text with source pages; review low-confidence results.</li><li>Redaction: test rendered pages, text extraction, search and copy/paste; inspect coverage manually.</li><li>Privacy: verify no document contents or secrets appear in logs; clear saved files and temporary resources.</li><li>UX: test narrow mobile widths, keyboard navigation, labels and error states.</li></ul><p className="release-warning">Automated checks cannot establish that every redaction rectangle covers all sensitive content. Human visual review remains mandatory.</p></section>}
  </main>;
}
