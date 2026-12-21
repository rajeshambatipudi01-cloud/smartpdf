import React, { useMemo, useState } from "react";
import { ArrowLeft, FileSearch, Upload, Download, Target, AlertCircle, CheckCircle2 } from "lucide-react";
import * as pdfjs from "pdfjs-dist";
import mammoth from "mammoth";

type Report = { score:number; text:string; categories:{name:string;score:number;max:number;reason:string}[]; recommendations:string[]; keywords:string[]; missing:string[] };
const terms=["aws","azure","gcp","kubernetes","docker","terraform","ansible","jenkins","github actions","ci/cd","linux","python","javascript","typescript","react","node.js","sql","api","microservices","devops","devsecops","monitoring","prometheus","grafana","security","automation","agile","communication","leadership"];
const has=(s:string, re:RegExp)=>re.test(s);
function analyse(text:string, jd:string):Report {
 const t=text.toLowerCase(), words=t.match(/[a-z0-9+#./-]+/g)||[], wordCount=words.length;
 const contact=Number(has(t,/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i))+Number(has(t,/(\+?\d[\d ()-]{8,}\d)/));
 const sections=["experience","work history","employment","education","skills","technical skills","projects","certifications"].filter(x=>t.includes(x)).length;
 const skills=terms.filter(k=>t.includes(k)); const jdTerms=Array.from(new Set((jd.toLowerCase().match(/[a-z][a-z0-9+#./-]{2,}/g)||[]).filter(x=>!["the","and","for","with","you","will","our","are","this","that","from","have","your","years","experience","work","role","required","skills"].includes(x))));
 const missing=jdTerms.filter(k=>!t.includes(k)).slice(0,18);
 const keywordScore=Math.min(30,Math.round((skills.length/12)*30));
 const experienceScore=Math.min(25,(has(t,/\b(19|20)\d{2}\b/) ? 12:4)+(has(t,/experience|employment|project/i)?8:0)+(has(t,/led|managed|built|implemented|delivered|improved/i)?5:0));
 const formattingScore=Math.min(20,(wordCount>=180&&wordCount<=1200?10:wordCount>=80?6:2)+(sections>=6?10:sections*1.5));
 const educationScore=Math.min(10,(has(t,/education|bachelor|master|b\.tech|b\.e\.|bsc|mca|degree/i)?7:2)+(has(t,/certification|certified|aws certified|azure fundamentals/i)?3:0));
 const achievementScore=Math.min(10,(has(t,/\d+%|\d+\+|\$\s?\d+|reduced|increased|saved|improved/i)?7:2)+(has(t,/achievements|results|impact/i)?3:0));
 const contactScore=Math.min(5,contact*2.5);
 const categories=[{name:"Skills & keywords",score:keywordScore,max:30,reason:`${skills.length} recognized technical keywords found`},{name:"Experience relevance",score:experienceScore,max:25,reason:"Work history, dates and action verbs"},{name:"Formatting & structure",score:formattingScore,max:20,reason:`${sections} common resume sections detected; ${wordCount} words`},{name:"Education & certifications",score:educationScore,max:10,reason:"Education and certification signals"},{name:"Achievements",score:achievementScore,max:10,reason:"Measurable outcomes and impact language"},{name:"Contact information",score:contactScore,max:5,reason:`${contact} contact details detected`}];
 const recommendations:string[]=[];
 if(contact<2) recommendations.push("Add a clearly labeled email address and phone number in the document body.");
 if(sections<6) recommendations.push("Use standard headings such as Summary, Skills, Experience, Education, Projects and Certifications.");
 if(wordCount<180) recommendations.push("Add relevant detail to experience and project sections; the extracted resume appears very short.");
 if(wordCount>1200) recommendations.push("Reduce repetition and prioritize the most relevant experience.");
 if(!has(t,/\d+%|\d+\+|reduced|increased|saved|improved/i)) recommendations.push("Add quantified achievements: baseline, action and measurable result.");
 if(!has(t,/experience|employment|work history/i)) recommendations.push("Add a reverse-chronological work experience section with role, employer and dates.");
 if(jd.trim() && missing.length) recommendations.push("Review the job description keywords below and add only the skills you genuinely have, with evidence in experience or projects.");
 if(!recommendations.length) recommendations.push("Keep the resume tailored to each role and verify dates, titles and contact details before applying.");
 return {score:categories.reduce((n,c)=>n+c.score,0),text, categories,recommendations,keywords:skills,missing};
}
export default function ResumeAnalyzer({onBack}:{onBack:()=>void}) {
 const [resume,setResume]=useState<File|null>(null),[jd,setJd]=useState(""),[busy,setBusy]=useState(false),[report,setReport]=useState<Report|null>(null),[error,setError]=useState("");
 async function run(file?:File) {
  const f=file||resume;if(!f)return;setResume(f);setBusy(true);setError("");setReport(null);
  try {let text="";
   if(f.name.toLowerCase().endsWith(".pdf")){const data=await f.arrayBuffer();const doc=await pdfjs.getDocument({data}).promise;for(let p=1;p<=doc.numPages;p++){const page=await doc.getPage(p);const content=await page.getTextContent();text+=(content.items as Array<{str?:string}>).map(x=>x.str||"").join(" ")+"\n";}}
   else if(f.name.toLowerCase().endsWith(".docx")){const result=await mammoth.extractRawText({arrayBuffer:await f.arrayBuffer()});text=result.value;}
   else if(f.name.toLowerCase().endsWith(".txt"))text=await f.text();else throw new Error("Upload a PDF, DOCX or TXT resume.");
   if(text.trim().length<30)throw new Error("Very little selectable text was found. Scanned PDFs need OCR before analysis.");
   setReport(analyse(text,jd));
  }catch(e){setError(e instanceof Error?e.message:"Could not analyze this file.");}finally{setBusy(false);}
 }
 const download=()=>{if(!report)return;const content=`ATS READINESS REVIEW (HEURISTIC)\nEstimated score: ${report.score}/100\n\nRECOMMENDATIONS\n${report.recommendations.map(x=>"- "+x).join("\n")}\n\nJOB KEYWORDS TO REVIEW\n${report.missing.join(", ")}\n\nEXTRACTED RESUME TEXT\n${report.text}`;const a=document.createElement("a");const u=URL.createObjectURL(new Blob([content],{type:"text/plain"}));a.href=u;a.download="resume-analysis.txt";a.click();URL.revokeObjectURL(u);};
 return <main className="resume-analyzer-page"><header className="ra-header"><button onClick={onBack}><ArrowLeft size={18}/> Back</button><div><h1><FileSearch size={24}/> ATS Resume Analyzer</h1><p>Resume structure, keyword coverage and job-description gap review.</p></div></header>
 <section className="ra-upload"><label><Upload size={22}/> <strong>{resume?resume.name:"Upload resume"}</strong><span>PDF, DOCX or TXT · text-based PDF recommended</span><input type="file" accept=".pdf,.docx,.txt" onChange={e=>{const f=e.target.files?.[0];if(f)run(f);}}/></label>
 <label className="ra-jd">Target job description (optional)<textarea value={jd} onChange={e=>setJd(e.target.value)} placeholder="Paste the job description to compare its keywords with your resume…"/></label>
 <button disabled={!resume||busy} onClick={()=>run()}>{busy?"Analyzing…":"Analyze resume"}</button></section>
 {error&&<p className="ra-error"><AlertCircle size={18}/>{error}</p>}
 {report&&<section className="ra-report"><div className="ra-score"><div><span>Estimated ATS readiness</span><strong>{report.score}<small>/100</small></strong><p>Heuristic screening estimate, not an employer ATS result.</p></div><Target size={34}/></div>
 <h2>Score breakdown</h2>{report.categories.map(c=><div className="ra-category" key={c.name}><div><b>{c.name}</b><strong>{c.score}/{c.max}</strong></div><div className="ra-track"><i style={{width:`${c.score/c.max*100}%`}}/></div><small>{c.reason}</small></div>)}
 <h2>Recommended improvements</h2><ul>{report.recommendations.map(x=><li key={x}><CheckCircle2 size={17}/>{x}</li>)}</ul>
 <h2>Recognized skills</h2><p>{report.keywords.length?report.keywords.join(" · "):"No recognized keywords found yet."}</p>
 {jd.trim()&&<><h2>Job-description keywords to review</h2><p>{report.missing.length?report.missing.join(" · "):"No major keyword gaps detected by this basic comparison."}</p></>}
 <button onClick={download}><Download size={17}/> Download analysis</button></section>}
 <aside className="ra-disclaimer">This is a transparent rule-based estimate, not an AI model or a guarantee of passing an employer’s ATS. Different ATS products parse and rank resumes differently. Scanned PDFs are not OCR-processed in this release.</aside></main>;
}
