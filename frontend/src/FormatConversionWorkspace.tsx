import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, RefreshCw, Search, UploadCloud, X } from "lucide-react";
import ConverterWorkspace from "./ConverterWorkspace";
import ImageConverter from "./ImageConverter";
import type { ConversionId } from "./converter/types";
import "./FormatConversionWorkspace.css";

type Props = { onBack: () => void };
type Pair = { source: string; target: string; operation?: ConversionId; image?: boolean };
type Picker = "source" | "target" | null;

const imagePairs: Pair[] = ["HEIC","HEIF","BMP","JPG","PNG","WEBP"].flatMap(source =>
  ["JPG","PNG","WEBP"].filter(target => source !== target).map(target => ({source,target,image:true}))
);
const documentPairs: Pair[] = [
  {source:"PDF",target:"TXT",operation:"pdf-to-txt"},
  {source:"PDF",target:"DOCX",operation:"pdf-to-docx"},
  {source:"PDF",target:"XLSX",operation:"pdf-to-xlsx"},
  {source:"DOCX",target:"PDF",operation:"docx-to-pdf"},
  {source:"XLSX",target:"PDF",operation:"xlsx-to-pdf"},
  {source:"JPG",target:"PDF",operation:"images-to-pdf"},
  {source:"PNG",target:"PDF",operation:"images-to-pdf"},
];

const categories = [
  {name:"Image",formats:["HEIC","HEIF","BMP","JPG","PNG","WEBP"]},
  {name:"Document",formats:["PDF","DOCX","XLSX","TXT"]},
];

export default function FormatConversionWorkspace({onBack}:Props) {
  const [source,setSource] = useState("HEIC");
  const [target,setTarget] = useState("JPG");
  const [category,setCategory] = useState("Image");
  const [search,setSearch] = useState("");
  const [picker,setPicker] = useState<Picker>(null);
  const [active,setActive] = useState(false);
  const pairs = useMemo(() => [...imagePairs,...documentPairs],[]);
  const selectedPair = pairs.find(pair => pair.source===source && pair.target===target);
  const availableTargets = [...new Set(pairs.filter(pair=>pair.source===source).map(pair=>pair.target))];
  const formats = categories.find(item=>item.name===category)?.formats ?? [];
  const availableFormats = picker==="target" ? availableTargets : formats.filter(format=>pairs.some(pair=>pair.source===format));
  const visibleFormats = availableFormats.filter(format=>format.toLowerCase().includes(search.trim().toLowerCase()));

  const chooseFormat = (format:string) => {
    if(picker==="source") {
      setSource(format);
      const first = pairs.find(pair=>pair.source===format);
      if(first) setTarget(first.target);
      const nextCategory = categories.find(item=>item.formats.includes(format))?.name;
      if(nextCategory) setCategory(nextCategory);
    } else {
      setTarget(format);
    }
    setSearch("");
    setPicker(null);
  };

  if(active && selectedPair?.image) {
    const outputFormat = target==="JPG" ? "image/jpeg" : target==="PNG" ? "image/png" : "image/webp";
    return <ImageConverter onBack={()=>setActive(false)} initialFormat={outputFormat} sourceFormat={source}/>;
  }
  if(active && selectedPair?.operation) {
    return <ConverterWorkspace onBack={()=>setActive(false)} initialOperation={selectedPair.operation}/>;
  }

  return <section className="format-converter-page">
    <header className="format-page-heading">
      <div><span className="format-eyebrow">SMARTPDF · FILE CONVERSION</span><h1>{target} Converter</h1>
      <p>Convert images and documents using SmartPDF's supported tools.</p></div>
      <button className="format-back" onClick={onBack}><ArrowLeft size={16}/> Dashboard</button>
    </header>

    <div className="format-hero">
      <div className="format-pair-row">
        <button className="format-card" onClick={()=>{setPicker("source");setSearch("");}} aria-expanded={picker==="source"}>
          <span className="format-card-label">FROM</span><strong>{source}</strong><small>Choose source format</small>
        </button>
        <div className="format-pair-arrow"><RefreshCw size={22}/><span>TO</span></div>
        <button className="format-card format-card-target" onClick={()=>{setPicker("target");setSearch("");}} aria-expanded={picker==="target"}>
          <span className="format-card-label">TO</span><strong>{target}</strong><small>Choose output format</small>
        </button>
      </div>

      {picker && <div className="format-picker-backdrop" onClick={()=>setPicker(null)}>
        <section className="format-picker" role="dialog" aria-modal="true" aria-label={picker==="source"?"Choose source format":"Choose output format"} onClick={event=>event.stopPropagation()}>
          <div className="format-picker-header"><strong>{picker==="source"?"Select source format":"Select output format"}</strong><button onClick={()=>setPicker(null)} aria-label="Close format picker"><X size={19}/></button></div>
          <label className="format-search"><Search size={17}/><input autoFocus value={search} onChange={event=>setSearch(event.target.value)} placeholder="Search format"/></label>
          <div className="format-picker-body">
            {picker==="source" && <nav className="format-category-list" aria-label="Format categories">
              {categories.map(item=><button key={item.name} className={category===item.name?"selected":""} onClick={()=>setCategory(item.name)}>{item.name}<span>›</span></button>)}
            </nav>}
            <div className="format-options-grid">
              {visibleFormats.length ? visibleFormats.map(format=><button key={format} className={(picker==="source"?source:target)===format?"selected":""} onClick={()=>chooseFormat(format)}>{format}</button>) : <p className="format-empty">No supported formats match your search.</p>}
            </div>
          </div>
          <p className="format-picker-note">Only formats supported by the selected SmartPDF conversion workflow are listed.</p>
        </section>
      </div>}

      <div className="format-upload-panel">
        <UploadCloud size={34}/>
        <h2>{source} to {target}</h2>
        <p>Select files to continue with the existing SmartPDF conversion engine.</p>
        <button disabled={!selectedPair} onClick={()=>setActive(true)}>Select files <ArrowRight size={16}/></button>
      </div>
    </div>

    <section className="format-directory">
      <span className="format-eyebrow">CONVERSION TYPES</span><h2>Supported conversions</h2>
      <p>Choose a conversion to update the format selector.</p>
      <div className="format-directory-grid">{pairs.map(pair=><button key={pair.source+pair.target} onClick={()=>{setSource(pair.source);setTarget(pair.target);setCategory(pair.image?"Image":"Document");}}>{pair.source}<span>TO</span>{pair.target}</button>)}</div>
    </section>
  </section>;
}
