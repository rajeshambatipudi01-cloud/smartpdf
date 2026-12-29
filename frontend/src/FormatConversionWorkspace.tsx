import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, RefreshCw, Search, UploadCloud } from "lucide-react";
import ConverterWorkspace from "./ConverterWorkspace";
import ImageConverter from "./ImageConverter";
import type { ConversionId } from "./converter/types";

type Props = { onBack: () => void };
type Pair = { source: string; target: string; operation?: ConversionId; image?: boolean };

const imageSources = ["HEIC", "HEIF", "BMP", "JPG", "PNG", "WEBP"];
const imageTargets = ["JPG", "PNG", "WEBP"];
const documentPairs: Pair[] = [
  { source: "PDF", target: "TXT", operation: "pdf-to-txt" },
  { source: "PDF", target: "DOCX", operation: "pdf-to-docx" },
  { source: "PDF", target: "XLSX", operation: "pdf-to-xlsx" },
  { source: "DOCX", target: "PDF", operation: "docx-to-pdf" },
  { source: "XLSX", target: "PDF", operation: "xlsx-to-pdf" },
  { source: "JPG", target: "PDF", operation: "images-to-pdf" },
  { source: "PNG", target: "PDF", operation: "images-to-pdf" },
];

export default function FormatConversionWorkspace({ onBack }: Props) {
  const [source, setSource] = useState("HEIC");
  const [target, setTarget] = useState("JPG");
  const [category, setCategory] = useState("Image");
  const [search, setSearch] = useState("");
  const [active, setActive] = useState(false);

  const pairs = useMemo<Pair[]>(() => [
    ...imageSources.flatMap(from => imageTargets.filter(to => from !== to).map(to => ({ source: from, target: to, image: true }))),
    ...documentPairs,
  ], []);
  const categoryPairs = pairs.filter(pair => category === "Image" ? pair.image : !pair.image);
  const visibleSources = [...new Set(categoryPairs.map(pair => pair.source))].filter(value => value.toLowerCase().includes(search.toLowerCase()));
  const visibleTargets = [...new Set(pairs.filter(pair => pair.source === source).map(pair => pair.target))];
  const selectedPair = pairs.find(pair => pair.source === source && pair.target === target);
  const selectSource = (value: string) => {
    setSource(value);
    const next = pairs.find(pair => pair.source === value);
    if (next) setTarget(next.target);
  };

  if (active && selectedPair?.image) {
    const outputFormat = target === "JPG" ? "image/jpeg" : target === "PNG" ? "image/png" : "image/webp";
    return <ImageConverter onBack={() => setActive(false)} initialFormat={outputFormat} sourceFormat={source} />;
  }
  if (active && selectedPair?.operation) {
    return <ConverterWorkspace onBack={() => setActive(false)} initialOperation={selectedPair.operation} />;
  }

  return (
    <section className="recent-section" style={{ maxWidth: 1120, margin: "0 auto" }}>
      <div className="section-heading">
        <div><span className="dashboard-section-kicker">SMARTPDF CONVERTER</span><h1>Convert your files</h1><p>Choose a source format and an output format to get started.</p></div>
        <button className="secondary-button" onClick={onBack}><ArrowLeft size={16} /> Dashboard</button>
      </div>
      <div style={{ background: "#202123", border: "1px solid #37383b", borderRadius: 16, padding: "clamp(18px, 3vw, 32px)", marginTop: 22 }}>
        <div style={{ textAlign: "center", marginBottom: 26 }}>
          <h2 style={{ margin: "0 0 8px", color: "#f5f5f5" }}>{source} Converter</h2>
          <p style={{ margin: 0, color: "#aaa" }}>Select formats supported by SmartPDF. Your files are processed using existing local conversion tools.</p>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 56px minmax(0,1fr)", gap: 12, alignItems: "center", maxWidth: 650, margin: "0 auto 22px" }}>
          <label style={{ color: "#aaa", fontSize: 12 }}>FROM
            <select value={source} onChange={event => selectSource(event.target.value)} style={{ display: "block", width: "100%", marginTop: 8, padding: 15, background: "#292a2d", border: "1px solid #48494c", borderRadius: 10, color: "#fff", fontSize: 17 }}>
              {visibleSources.map(value => <option key={value}>{value}</option>)}
            </select>
          </label>
          <RefreshCw color="#d46a6d" size={23} style={{ margin: "22px auto 0" }} />
          <label style={{ color: "#aaa", fontSize: 12 }}>TO
            <select value={target} onChange={event => setTarget(event.target.value)} style={{ display: "block", width: "100%", marginTop: 8, padding: 15, background: "#292a2d", border: "1px solid #884447", borderRadius: 10, color: "#fff", fontSize: 17 }}>
              {visibleTargets.map(value => <option key={value}>{value}</option>)}
            </select>
          </label>
        </div>
        <div style={{ maxWidth: 650, margin: "0 auto 24px" }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
            {["Image", "Document"].map(value => <button key={value} className={category === value ? "primary-button" : "secondary-button"} onClick={() => { setCategory(value); selectSource(value === "Image" ? "HEIC" : "PDF"); setSearch(""); }}>{value}</button>)}
          </div>
          <div style={{ position: "relative" }}>
            <Search size={17} style={{ position: "absolute", left: 12, top: 13, color: "#999" }} />
            <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search source format" style={{ width: "100%", boxSizing: "border-box", padding: "12px 12px 12px 38px", background: "#171819", color: "#eee", border: "1px solid #3b3c3f", borderRadius: 8 }} />
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 14 }}>
            {visibleSources.map(value => <button key={value} onClick={() => selectSource(value)} className={source === value ? "primary-button" : "secondary-button"}>{value}</button>)}
          </div>
          <p style={{ color: "#999", fontSize: 12, marginTop: 14 }}>Available output formats for {source}: {visibleTargets.join(", ") || "None"}</p>
        </div>
        <div style={{ textAlign: "center", padding: "24px 12px", border: "1px dashed #555", borderRadius: 12, background: "#191a1c" }}>
          <UploadCloud size={32} color="#d46a6d" />
          <h3 style={{ color: "#f4f4f4", margin: "10px 0 6px" }}>{source} to {target}</h3>
          <p style={{ color: "#999", margin: "0 0 18px" }}>Continue to upload files and configure conversion options.</p>
          <button className="primary-button" disabled={!selectedPair} onClick={() => setActive(true)}>Select files <ArrowRight size={16} /></button>
        </div>
      </div>
      <div style={{ marginTop: 28 }}>
        <span className="dashboard-section-kicker">SUPPORTED CONVERSION TYPES</span>
        <h2 style={{ color: "#eee", fontSize: 18 }}>Available conversions</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(130px,1fr))", gap: 8 }}>
          {categoryPairs.map(pair => <button key={pair.source + pair.target} className="secondary-button" style={{ fontSize: 12 }} onClick={() => { setSource(pair.source); setTarget(pair.target); }}>{pair.source} TO {pair.target}</button>)}
        </div>
      </div>
    </section>
  );
}
