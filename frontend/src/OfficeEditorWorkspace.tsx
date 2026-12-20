import { useMemo, useRef, useState } from "react";
import { ArrowLeft, Bold, Italic, Underline, List, AlignLeft, AlignCenter, AlignRight, Upload, Download, Plus, Table2, FileText, Sheet } from "lucide-react";
import * as XLSX from "xlsx";
import { Document, Packer, Paragraph, TextRun } from "docx";
import mammoth from "mammoth";
import "./OfficeEditorWorkspace.css";

type Mode = "home" | "word" | "excel";
type WorkbookState = { [sheet: string]: (string | number | boolean | null)[][] };

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function WordEditor({ onBack }: { onBack: () => void }) {
  const editorRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("Untitled document");
  const [status, setStatus] = useState("Ready");
  const [busy, setBusy] = useState(false);

  async function openDocx(file?: File) {
    if (!file || !editorRef.current) return;
    setBusy(true); setStatus("Importing DOCX…");
    try {
      const result = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
      editorRef.current.innerHTML = result.value || "<p></p>";
      setName(file.name.replace(/\\.docx?$/i, ""));
      setStatus(result.messages.length ? "Imported with formatting notices; review the document." : "DOCX imported. Review layout before export.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not import this Word file.");
    } finally { setBusy(false); }
  }

  async function exportDocx() {
    const text = editorRef.current?.innerText ?? "";
    const paragraphs = text.split(/\\n/).map(line => new Paragraph({ children: [new TextRun(line)] }));
    const doc = new Document({ sections: [{ children: paragraphs }] });
    const blob = await Packer.toBlob(doc);
    downloadBlob(blob, (name.trim() || "document") + ".docx");
    setStatus("DOCX exported. Recheck formatting in a desktop word processor.");
  }

  function command(cmd: string, value?: string) {
    editorRef.current?.focus();
    document.execCommand(cmd, false, value);
  }

  return <main className="office-workspace">
    <header className="office-topbar"><button onClick={onBack}><ArrowLeft size={17}/> Office tools</button><div><span>WORD EDITOR</span><input aria-label="Document name" value={name} onChange={e => setName(e.target.value)}/></div><button className="office-primary" disabled={busy} onClick={() => void exportDocx()}><Download size={16}/> Download DOCX</button></header>
    <div className="office-toolbar">
      <button title="Bold" onClick={() => command("bold")}><Bold size={17}/></button><button title="Italic" onClick={() => command("italic")}><Italic size={17}/></button><button title="Underline" onClick={() => command("underline")}><Underline size={17}/></button>
      <span className="office-separator"/>
      <button title="Bulleted list" onClick={() => command("insertUnorderedList")}><List size={17}/></button><button title="Align left" onClick={() => command("justifyLeft")}><AlignLeft size={17}/></button><button title="Center" onClick={() => command("justifyCenter")}><AlignCenter size={17}/></button><button title="Align right" onClick={() => command("justifyRight")}><AlignRight size={17}/></button>
      <span className="office-separator"/><button onClick={() => inputRef.current?.click()}><Upload size={16}/> Open DOCX</button><input ref={inputRef} hidden type="file" accept=".docx" onChange={e => { void openDocx(e.target.files?.[0]); e.currentTarget.value=""; }}/>
    </div>
    <section className="word-page"><div ref={editorRef} className="word-editable" contentEditable suppressContentEditableWarning role="textbox" aria-label="Word document editor" aria-multiline="true"><h1>Untitled document</h1><p>Start typing your document here…</p></div></section>
    <footer className="office-status">{status} · Basic rich-text editing · DOCX import/export · Review formatting after export</footer>
  </main>;
}

function ExcelEditor({ onBack }: { onBack: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("Untitled workbook");
  const [sheets, setSheets] = useState<WorkbookState>({ Sheet1: Array.from({length:20}, () => Array(10).fill("")) });
  const [activeSheet, setActiveSheet] = useState("Sheet1");
  const [selected, setSelected] = useState({ row: 0, col: 0 });
  const [status, setStatus] = useState("Ready");
  const data = sheets[activeSheet] ?? [];
  const cellValue = data[selected.row]?.[selected.col] ?? "";

  const address = useMemo(() => {
    let n = selected.col + 1, col = "";
    while (n) { const rem = (n - 1) % 26; col = String.fromCharCode(65 + rem) + col; n = Math.floor((n - 1) / 26); }
    return col + (selected.row + 1);
  }, [selected]);

  function updateCell(row: number, col: number, value: string) {
    setSheets(prev => {
      const next = { ...prev, [activeSheet]: prev[activeSheet].map(r => [...r]) };
      while (next[activeSheet].length <= row) next[activeSheet].push(Array(10).fill(""));
      while (next[activeSheet][row].length <= col) next[activeSheet][row].push("");
      next[activeSheet][row][col] = value;
      return next;
    });
  }

  async function openXlsx(file?: File) {
    if (!file) return;
    try {
      const wb = XLSX.read(await file.arrayBuffer(), { type: "array", cellFormula: true });
      const next: WorkbookState = {};
      wb.SheetNames.forEach(sheet => {
        const rows = XLSX.utils.sheet_to_json<(string | number | boolean | null)[]>(wb.Sheets[sheet], { header: 1, defval: "" });
        next[sheet] = rows.length ? rows.map(row => [...row]) : [Array(10).fill("")];
      });
      setSheets(next); setActiveSheet(wb.SheetNames[0] ?? "Sheet1"); setName(file.name.replace(/\\.xlsx?$/i, ""));
      setStatus("Workbook loaded. Check formulas and formatting after editing.");
    } catch (error) { setStatus(error instanceof Error ? error.message : "Could not open workbook."); }
  }

  function exportXlsx() {
    const wb = XLSX.utils.book_new();
    Object.entries(sheets).forEach(([sheet, rows]) => XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), sheet.slice(0,31)));
    const bytes = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    downloadBlob(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), (name.trim() || "workbook") + ".xlsx");
    setStatus("XLSX exported. Formula recalculation and advanced formatting are not provided by this editor.");
  }

  function addSheet() {
    let i = Object.keys(sheets).length + 1, sheet = "Sheet" + i;
    while (sheets[sheet]) { i++; sheet = "Sheet" + i; }
    setSheets(prev => ({ ...prev, [sheet]: Array.from({length:20}, () => Array(10).fill("")) }));
    setActiveSheet(sheet);
  }

  const rows = Math.max(20, data.length + 5), cols = Math.max(10, ...data.map(r => r.length)) + 2;
  return <main className="office-workspace">
    <header className="office-topbar"><button onClick={onBack}><ArrowLeft size={17}/> Office tools</button><div><span>EXCEL EDITOR</span><input aria-label="Workbook name" value={name} onChange={e => setName(e.target.value)}/></div><button className="office-primary" onClick={exportXlsx}><Download size={16}/> Download XLSX</button></header>
    <div className="excel-toolbar"><button onClick={() => inputRef.current?.click()}><Upload size={16}/> Open XLSX</button><input ref={inputRef} hidden type="file" accept=".xlsx,.xls,.csv" onChange={e => { void openXlsx(e.target.files?.[0]); e.currentTarget.value=""; }}/><label>Cell <input readOnly value={address}/></label><input aria-label="Selected cell value" value={String(cellValue)} onChange={e => updateCell(selected.row, selected.col, e.target.value)} placeholder="Enter value or formula (formula calculation not supported)"/></div>
    <div className="excel-grid-wrap"><table className="excel-grid"><thead><tr><th></th>{Array.from({length:cols}, (_,c)=><th key={c}>{String.fromCharCode(65+c)}</th>)}</tr></thead><tbody>{Array.from({length:rows}, (_,r)=><tr key={r}><th>{r+1}</th>{Array.from({length:cols},(_,c)=><td key={c} className={selected.row===r && selected.col===c ? "selected" : ""} onClick={()=>setSelected({row:r,col:c})}><input aria-label={`Cell ${String.fromCharCode(65+c)}${r+1}`} value={String(data[r]?.[c] ?? "")} onFocus={()=>setSelected({row:r,col:c})} onChange={e=>updateCell(r,c,e.target.value)}/></td>)}</tr>)}</tbody></table></div>
    <div className="excel-sheetbar">{Object.keys(sheets).map(sheet=><button key={sheet} className={sheet===activeSheet?"active":""} onClick={()=>setActiveSheet(sheet)}>{sheet}</button>)}<button onClick={addSheet}><Plus size={15}/> Add sheet</button></div>
    <footer className="office-status">{status} · XLSX/CSV import · XLSX export · Basic cell editing · Formula calculation and advanced formatting not supported yet</footer>
  </main>;
}

export default function OfficeEditorWorkspace({ onBack }: { onBack: () => void }) {
  const [mode, setMode] = useState<Mode>("home");
  if (mode === "word") return <WordEditor onBack={() => setMode("home")} />;
  if (mode === "excel") return <ExcelEditor onBack={() => setMode("home")} />;
  return <main className="office-home">
    <header><button onClick={onBack}><ArrowLeft size={17}/> Document tools</button><span>SMARTPDF · OFFICE EDITOR</span><h1>Create and edit documents online</h1><p>Work with Word documents and Excel workbooks in your browser. Files stay on this device unless you choose to export them.</p></header>
    <div className="office-choice-grid">
      <button onClick={() => setMode("word")}><FileText size={32}/><h2>Word Editor</h2><p>Create a document or import an existing DOCX file.</p><strong>Create or edit Word document →</strong></button>
      <button onClick={() => setMode("excel")}><Sheet size={32}/><h2>Excel Editor</h2><p>Create a workbook or import an existing XLSX or CSV file.</p><strong>Create or edit spreadsheet →</strong></button>
    </div>
  </main>;
}
