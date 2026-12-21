import { useEffect, useState, type CSSProperties } from "react";
import { ArrowLeft, FileSearch, Upload, Download, Target, AlertCircle, CheckCircle2 } from "lucide-react";
import * as pdfjs from "pdfjs-dist";
import mammoth from "mammoth";
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from "docx";
import { jsPDF } from "jspdf";

type BulletSuggestion = { original:string; issue:string; prompt:string };
type Report = { score:number; text:string; categories:{name:string;score:number;max:number;reason:string}[]; recommendations:string[]; keywords:string[]; matchedKeywords:string[]; missing:string[]; bulletSuggestions:BulletSuggestion[]; jobMatch:number|null; formattingWarnings:string[]; contactChecks:{label:string;found:boolean;value:string}[] };
const terms=["aws","azure","gcp","kubernetes","docker","terraform","ansible","jenkins","github actions","ci/cd","linux","python","javascript","typescript","react","node.js","sql","api","microservices","devops","devsecops","monitoring","prometheus","grafana","security","automation","agile","communication","leadership"];
const has=(s:string, re:RegExp)=>re.test(s);
function analyse(text:string, jd:string):Report {
 const t=text.toLowerCase(), words=t.match(/[a-z0-9+#./-]+/g)||[], wordCount=words.length;
 const emailMatch=text.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i);
 const phoneMatch=text.match(/(?:\+?\d[\d ()-]{8,}\d)/);
 const linkedinMatch=text.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/(?:in|pub)\/[a-z0-9-_%/]+/i);
 const contactChecks=[{label:"Email address",found:Boolean(emailMatch),value:emailMatch?.[0]||"Not detected"},{label:"Phone number",found:Boolean(phoneMatch),value:phoneMatch?.[0]||"Not detected"},{label:"LinkedIn profile",found:Boolean(linkedinMatch),value:linkedinMatch?.[0]||"Not detected"}];
 const contact=contactChecks.filter(item=>item.found).length;
 const sections=["experience","work history","employment","education","skills","technical skills","projects","certifications"].filter(x=>t.includes(x)).length;
 const skills=terms.filter(k=>t.includes(k)); const jdTerms=Array.from(new Set((jd.toLowerCase().match(/[a-z][a-z0-9+#./-]{2,}/g)||[]).filter(x=>!["the","and","for","with","you","will","our","are","this","that","from","have","your","years","experience","work","role","required","skills"].includes(x))));
 const matchedKeywords=jdTerms.filter(k=>t.includes(k));
 const missing=jdTerms.filter(k=>!t.includes(k));
 const jobMatch=jd.trim()?Math.round((matchedKeywords.length/Math.max(jdTerms.length,1))*100):null;
 const formattingWarnings:string[]=[];
 if(/\t{2,}|\s{4,}\S/.test(text)) formattingWarnings.push("Possible multi-column or manually spaced text detected. Confirm the document reads correctly from top to bottom.");
 if((text.match(/\|/g)||[]).length>8) formattingWarnings.push("Many pipe separators detected. Avoid using text tables to align resume content.");
 if(/page\s*\d+\s*(of|\/)\s*\d+/i.test(text)) formattingWarnings.push("Page numbering or repeated page furniture detected. Keep essential contact details in the document body.");
 if(((text.match(/\n/g)||[]).length)/Math.max(wordCount,1)>0.12) formattingWarnings.push("High line-break density detected. Check for fragmented text extraction and unusual layout.");
 if(!formattingWarnings.length) formattingWarnings.push("No obvious text-layout warning was detected. This text-only check cannot reliably inspect columns, tables, fonts or headers in the original file.");
 const keywordScore=Math.min(30,Math.round((skills.length/12)*30));
 const experienceScore=Math.min(25,(has(t,/\b(19|20)\d{2}\b/) ? 12:4)+(has(t,/experience|employment|project/i)?8:0)+(has(t,/led|managed|built|implemented|delivered|improved/i)?5:0));
 const formattingScore=Math.min(20,(wordCount>=180&&wordCount<=1200?10:wordCount>=80?6:2)+(sections>=6?10:sections*1.5));
 const educationScore=Math.min(10,(has(t,/education|bachelor|master|b\.tech|b\.e\.|bsc|mca|degree/i)?7:2)+(has(t,/certification|certified|aws certified|azure fundamentals/i)?3:0));
 const achievementScore=Math.min(10,(has(t,/\d+%|\d+\+|\$\s?\d+|reduced|increased|saved|improved/i)?7:2)+(has(t,/achievements|results|impact/i)?3:0));
 const contactScore=Math.min(5,Math.round((contact/3)*50)/10);
 const categories=[{name:"Skills & keywords",score:keywordScore,max:30,reason:`${skills.length} recognized technical keywords found`},{name:"Experience relevance",score:experienceScore,max:25,reason:"Work history, dates and action verbs"},{name:"Formatting & structure",score:formattingScore,max:20,reason:`${sections} common resume sections detected; ${wordCount} words`},{name:"Education & certifications",score:educationScore,max:10,reason:"Education and certification signals"},{name:"Achievements",score:achievementScore,max:10,reason:"Measurable outcomes and impact language"},{name:"Contact information",score:contactScore,max:5,reason:`${contact}/3 contact signals detected`}];
 const actionVerbs=/\b(achieved|built|created|delivered|designed|developed|implemented|improved|increased|led|managed|migrated|optimized|reduced|automated|launched|resolved|streamlined)\b/i;
 const impactSignals=/\b(\d+(?:\.\d+)?%|\d+[kKmM]?\+?|saved|reduced|increased|improved|cut|grew|decreased|within\s+\d+)/i;
 const experienceBlock=text.match(/(?:experience|employment|work history)[\s\S]*?(?=\n\s*(?:education|projects|certifications|skills)\s*\n|$)/i)?.[0]||text;
 const bulletLines=experienceBlock.split(/\r?\n/).map(line=>line.replace(/^\s*[•*-]\s*/,"").trim()).filter(line=>line.length>=35 && line.length<=350);
 const bulletSuggestions:BulletSuggestion[]=bulletLines.filter(line=>!actionVerbs.test(line)||!impactSignals.test(line)).slice(0,8).map(line=>({
  original:line,
  issue:!actionVerbs.test(line)?"Starts without a clear action verb":"No measurable outcome or scope is visible",
  prompt:!actionVerbs.test(line)?"Start with a precise action verb, then state the task, tools and verified outcome.":"Add the scale, time saved, users, systems or other verified result. Do not invent a number."
 }));
 const recommendations:string[]=[];
 if(!emailMatch) recommendations.push("Add a clearly labeled email address in the document body.");
 if(!phoneMatch) recommendations.push("Add a reachable phone number in the document body.");
 if(!linkedinMatch) recommendations.push("Consider adding a professional LinkedIn profile URL if it is relevant and up to date.");
 if(sections<6) recommendations.push("Use standard headings such as Summary, Skills, Experience, Education, Projects and Certifications.");
 if(wordCount<180) recommendations.push("Add relevant detail to experience and project sections; the extracted resume appears very short.");
 if(wordCount>1200) recommendations.push("Reduce repetition and prioritize the most relevant experience.");
 if(!has(t,/\d+%|\d+\+|reduced|increased|saved|improved/i)) recommendations.push("Add quantified achievements: baseline, action and measurable result.");
 if(!has(t,/experience|employment|work history/i)) recommendations.push("Add a reverse-chronological work experience section with role, employer and dates.");
 if(jd.trim() && missing.length) recommendations.push("Review the job description keywords below and add only the skills you genuinely have, with evidence in experience or projects.");
 if(!recommendations.length) recommendations.push("Keep the resume tailored to each role and verify dates, titles and contact details before applying.");
 return {score:categories.reduce((n,c)=>n+c.score,0),text, categories,recommendations,keywords:skills,matchedKeywords,missing,bulletSuggestions,jobMatch,formattingWarnings,contactChecks};
}

type ResumeSections = { name:string; contact:string; summary:string; skills:string; experience:string; education:string; projects:string };
function extractResumeSections(text:string):ResumeSections {
 const lines=text.split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
 const headings:Record<string,keyof ResumeSections>={
  summary:"summary","professional summary":"summary",profile:"summary",objective:"summary",
  skills:"skills","technical skills":"skills","core skills":"skills","key skills":"skills",
  experience:"experience","work experience":"experience","work history":"experience",employment:"experience","professional experience":"experience",
  education:"education","academic background":"education",
  projects:"projects","personal projects":"projects",certifications:"projects",certificates:"projects","projects & certifications":"projects"
 };
 const sections:ResumeSections={name:"",contact:"",summary:"",skills:"",experience:"",education:"",projects:""};
 const body:string[]=[];
 let active:keyof ResumeSections|null=null;
 for(const line of lines){
  const key=headings[line.toLowerCase().replace(/[:：]$/,"").trim()];
  if(key){active=key;continue;}
  if(active){sections[active]+=(sections[active]?"\n":"")+line;}
  else body.push(line);
 }
 const email=lines.find(line=>/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(line))||"";
 const phone=lines.find(line=>/(?:\+?\d[\d ()-]{8,}\d)/.test(line))||"";
 sections.name=body.find(line=>line.length<=70&&!/@/.test(line)&&!/\d{5,}/.test(line))||"";
 sections.contact=[email,phone].filter(Boolean).join(" | ");
 if(!sections.summary && body.length>1) sections.summary=body.slice(1,4).join("\n");
 if(!sections.skills && /\b(skill|technology|tools)\b/i.test(text)) {
  const skillLine=lines.find(line=>/skills|technologies|tools/i.test(line));
  if(skillLine) sections.skills=skillLine;
 }
 return sections;
}

export default function ResumeAnalyzer({onBack}:{onBack:()=>void}) {
 const [resume,setResume]=useState<File|null>(null),[jd,setJd]=useState(""),[busy,setBusy]=useState(false),[report,setReport]=useState<Report|null>(null),[error,setError]=useState(""),[editing,setEditing]=useState(false),[draft,setDraft]=useState(""),[structured,setStructured]=useState<ResumeSections>({name:"",contact:"",summary:"",skills:"",experience:"",education:"",projects:""}),[versions,setVersions]=useState<string[]>(()=>{try{return JSON.parse(localStorage.getItem("smartpdf.resume.versions")||"[]") as string[];}catch{return [];}}),[template,setTemplate]=useState("classic"),[hasRecovery,setHasRecovery]=useState(()=>Boolean(localStorage.getItem("smartpdf.resume.autosave"))); 
 useEffect(()=>{
  if(!draft.trim()) return;
  try {
   localStorage.setItem("smartpdf.resume.autosave",JSON.stringify({draft,structured,savedAt:Date.now()}));
   setHasRecovery(true);
  } catch { setError("Local autosave is unavailable. Export your resume to avoid losing edits."); }
 },[draft,structured]);
 const clearAutosave=()=>{
  try {
   localStorage.removeItem("smartpdf.resume.autosave");
   setHasRecovery(false);
   setError("");
  } catch { setError("Could not clear the locally saved resume draft."); }
 };
 const restoreAutosave=()=>{
  try {
   const raw=localStorage.getItem("smartpdf.resume.autosave");
   if(!raw) return;
   const saved=JSON.parse(raw) as {draft?:string;structured?:ResumeSections};
   if(!saved.draft?.trim()) return;
   const sections=saved.structured||extractResumeSections(saved.draft);
   setDraft(saved.draft);setStructured(sections);setReport(analyse(saved.draft,jd));setEditing(true);setError("");
  } catch { setError("The locally saved resume draft could not be restored."); }
 };
 const clearSelectedResume=()=>{
  setResume(null);setReport(null);setError("");
 };
 async function run(file?:File) {
  const f=file||resume;if(!f)return;
  const extension=f.name.toLowerCase().split(".").pop();
  if(!["pdf","docx","txt"].includes(extension||"")){setError("Unsupported file type. Choose a PDF, DOCX or TXT resume.");return;}
  if(f.size>10*1024*1024){setError("Resume file exceeds the 10 MB limit. Upload a smaller file.");return;}
  if(f.size===0){setError("The selected file is empty. Choose another resume.");return;}
  setResume(f);setBusy(true);setError("");setReport(null);
  try {let text="";
   if(f.name.toLowerCase().endsWith(".pdf")){const data=await f.arrayBuffer();const doc=await pdfjs.getDocument({data}).promise;for(let p=1;p<=doc.numPages;p++){const page=await doc.getPage(p);const content=await page.getTextContent();text+=(content.items as Array<{str?:string}>).map(x=>x.str||"").join(" ")+"\n";}}
   else if(f.name.toLowerCase().endsWith(".docx")){const result=await mammoth.extractRawText({arrayBuffer:await f.arrayBuffer()});text=result.value;}
   else if(f.name.toLowerCase().endsWith(".txt"))text=await f.text();else throw new Error("Upload a PDF, DOCX or TXT resume.");
   if(text.trim().length<30)throw new Error("Very little selectable text was found. Scanned PDFs need OCR before analysis.");
   setReport(analyse(text,jd));
   setDraft(text);
   setStructured(extractResumeSections(text));
   setEditing(false);
  }catch(e){setError(e instanceof Error?e.message:"Could not analyze this file.");}finally{setBusy(false);}
 }
 const download=()=>{
  if(!report)return;
  const sections=[
   "SMARTPDF — ATS RESUME READINESS REVIEW",
   "Rule-based estimate. Not an employer ATS score or hiring prediction.",
   "",
   `Estimated resume score: ${report.score}/100`,
   `Job-description keyword overlap: ${report.jobMatch===null?"Not provided":report.jobMatch+"%"}`,
   "",
   "SCORE BREAKDOWN",
   ...report.categories.map(item=>`- ${item.name}: ${item.score}/${item.max} — ${item.reason}`),
   "",
   "RECOMMENDATIONS",
   ...(report.recommendations.length?report.recommendations.map(item=>"- "+item):["- No additional recommendations from the current checks."]),
   "",
   "MATCHED JOB-DESCRIPTION KEYWORDS",
   report.matchedKeywords.join(", ")||"None detected",
   "",
   "JOB-DESCRIPTION KEYWORDS NOT DETECTED",
   report.missing.join(", ")||"None detected",
   "",
   "FORMATTING CHECKS",
   ...report.formattingWarnings.map(item=>"- "+item),
   "",
   "EXPERIENCE BULLETS TO REVIEW",
   ...(report.bulletSuggestions.length?report.bulletSuggestions.flatMap(item=>[`- ${item.original}`,`  Issue: ${item.issue}`,`  Review prompt: ${item.prompt}`]):["- No obvious issues detected by the basic checks."]),
   "",
   "EXTRACTED RESUME TEXT",
   report.text
  ];
  const blob=new Blob([sections.join("\\n")],{type:"text/plain;charset=utf-8"});
  const url=URL.createObjectURL(blob);
  const anchor=document.createElement("a");
  anchor.href=url;anchor.download="smartpdf-ats-analysis.txt";anchor.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
 }; const composeStructuredResume = () => [
  structured.name, structured.contact,
  "SUMMARY", structured.summary,
  "SKILLS", structured.skills,
  "EXPERIENCE", structured.experience,
  "EDUCATION", structured.education,
  "PROJECTS & CERTIFICATIONS", structured.projects
 ].filter(Boolean).join("\n");
 const downloadAnalysisPDF = () => {
  if (!report) return;
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const left = 16, right = 16, width = 210 - left - right, bottom = 280;
  let y = 18;
  const addLine = (value: string, bold = false, size = 9) => {
   pdf.setFont("helvetica", bold ? "bold" : "normal");
   pdf.setFontSize(size);
   pdf.setTextColor(38, 54, 74);
   const wrapped = pdf.splitTextToSize(value, width) as string[];
   for (const line of wrapped) {
    if (y > bottom) { pdf.addPage(); y = 18; }
    pdf.text(line, left, y);
    y += size >= 14 ? 8 : 5;
   }
  };
  addLine("SMARTPDF — ATS RESUME READINESS REVIEW", true, 15);
  addLine("Rule-based estimate; not an employer ATS score or hiring prediction.", false, 8);
  y += 3;
  addLine(`Estimated resume score: ${report.score}/100`, true, 12);
  addLine(`Job-description keyword overlap: ${report.jobMatch === null ? "Not provided" : report.jobMatch + "%"}`, true, 10);
  y += 2;
  const section = (heading: string, lines: string[]) => {
   y += 3; addLine(heading, true, 11);
   lines.forEach(line => addLine(line));
  };
  section("SCORE BREAKDOWN", report.categories.map(item => `• ${item.name}: ${item.score}/${item.max} — ${item.reason}`));
  section("RECOMMENDATIONS", report.recommendations.length ? report.recommendations.map(item => "• " + item) : ["No additional recommendations from current checks."]);
  section("MATCHED JOB-DESCRIPTION KEYWORDS", [report.matchedKeywords.join(", ") || "None detected"]);
  section("KEYWORDS NOT DETECTED", [report.missing.join(", ") || "None detected"]);
  section("FORMATTING CHECKS", report.formattingWarnings.map(item => "• " + item));
  section("EXPERIENCE BULLETS TO REVIEW", report.bulletSuggestions.length ? report.bulletSuggestions.flatMap(item => [item.original, "Issue: " + item.issue, "Review prompt: " + item.prompt]) : ["No obvious issues detected by basic checks."]);
  const totalPages = pdf.getNumberOfPages();
  for (let page = 1; page <= totalPages; page++) {
   pdf.setPage(page); pdf.setFont("helvetica", "normal"); pdf.setFontSize(8); pdf.setTextColor(120, 130, 145);
   pdf.text(`Page ${page} of ${totalPages}`, 194, 290, { align: "right" });
  }
  pdf.save("smartpdf-ats-analysis.pdf");
 };
 const downloadImproved = async () => {
  if (!report) return;
  const exportText = editing ? composeStructuredResume() : draft;
  const lines = exportText.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const headingNames = /^(summary|professional summary|profile|objective|skills|technical skills|experience|work history|employment|education|projects|certifications|certificates)$/i;
  const children = lines.map(line => new Paragraph({ heading: headingNames.test(line) ? HeadingLevel.HEADING_2 : undefined, spacing: { after: 100 }, children: [new TextRun({ text: line, bold: headingNames.test(line), font: "Arial", size: headingNames.test(line) ? 25 : 21, color: headingNames.test(line) ? "17375D" : "26364A" })] }));
  const doc = new Document({ sections: [{ properties: { page: { margin: { top: 720, right: 900, bottom: 720, left: 900 } } }, children }] });
  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a"); anchor.href = url;
  anchor.download = (resume?.name.replace(/\.[^.]+$/, "") || "resume") + "-improved.docx";
  anchor.click(); URL.revokeObjectURL(url);
 };
 const downloadPDF = () => {
  if (!report) return;
  const source = editing ? composeStructuredResume() : draft;
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const left = 18, right = 18, pageWidth = 210, bottom = 282;
  const headingNames = /^(summary|professional summary|profile|objective|skills|technical skills|experience|work history|employment|education|projects|certifications|certificates|projects & certifications)$/i;
  let y = 20;
  const ensureSpace = (height: number) => {
   if (y + height > bottom) { pdf.addPage(); y = 20; }
  };
  source.split(/\\r?\\n/).forEach(rawLine => {
   const line = rawLine.trim();
   if (!line) { y += 3; return; }
   const heading = headingNames.test(line);
   pdf.setFont("helvetica", heading ? "bold" : "normal");
   pdf.setFontSize(heading ? 12 : 10);
   const wrapped = pdf.splitTextToSize(line, pageWidth - left - right) as string[];
   const lineHeight = heading ? 6 : 5;
   ensureSpace(wrapped.length * lineHeight + (heading ? 3 : 0));
   if (heading) { y += 2; pdf.setTextColor(23, 55, 93); }
   else pdf.setTextColor(38, 54, 74);
   pdf.text(wrapped, left, y);
   y += wrapped.length * lineHeight + (heading ? 2 : 1);
  });
  const totalPages = pdf.getNumberOfPages();
  for (let page = 1; page <= totalPages; page++) {
   pdf.setPage(page); pdf.setFont("helvetica", "normal"); pdf.setFontSize(8); pdf.setTextColor(120, 130, 145);
   pdf.text(`Page ${page} of ${totalPages}`, pageWidth - right, 290, { align: "right" });
  }
  pdf.save((resume?.name.replace(/\\.[^.]+$/, "") || "resume") + "-improved.pdf");
 };
 const saveVersion=()=>{const current=editing?composeStructuredResume():draft;const next=[...versions.slice(-9),current];setVersions(next);localStorage.setItem("smartpdf.resume.versions",JSON.stringify(next));};
 const applyTemplate=()=>{
  const presets:Record<string,{summary:string;skills:string;experience:string;education:string;projects:string}>={
   classic:{
    summary:"Write a 2–3 sentence summary aligned to the target role, highlighting relevant experience and strengths.",
    skills:"List role-relevant skills, tools and methods. Group related skills where useful.",
    experience:"Job Title | Company | City | MM/YYYY – MM/YYYY\n• Action verb + responsibility + tools + verified outcome.",
    education:"Degree | Institution | Graduation Year",
    projects:"Project Name | Date\n• State your contribution, technologies used and verified result."
   },
   technical:{
    summary:"Summarize your technical specialization, years of relevant experience, platforms and strongest delivery outcomes.",
    skills:"Cloud / Platforms:\nInfrastructure as Code:\nContainers / Orchestration:\nCI/CD:\nScripting / Programming:\nMonitoring / Security:",
    experience:"Role | Company | MM/YYYY – MM/YYYY\nEnvironment: List the platforms and tools you actually used.\n• Describe the technical problem, implementation and measurable verified result.",
    education:"Degree | Institution | Graduation Year\nRelevant coursework (optional):",
    projects:"Technical Project | Technologies | Date\n• Architecture / implementation:\n• Your contribution and verified outcome:"
   },
   graduate:{
    summary:"Recent graduate / early-career candidate focused on [target role]. Highlight relevant coursework, practical projects and strengths.",
    skills:"Technical skills:\nTools and platforms:\nProfessional skills:",
    experience:"Internship / Part-time Role | Organization | Dates\n• Describe your contribution and outcome. If you have no work experience, remove this section and expand projects.",
    education:"Degree | Institution | Graduation Year\nRelevant coursework:\nAcademic achievement (if applicable):",
    projects:"Academic / Personal Project | Date\n• Objective:\n• Tools used:\n• Your contribution and result:"
   }
  };
  const preset=presets[template]||presets.classic;
  setStructured(v=>({...v,summary:v.summary||preset.summary,skills:v.skills||preset.skills,experience:v.experience||preset.experience,education:v.education||preset.education,projects:v.projects||preset.projects}));
  setEditing(true);
 };
 const grade = report ? report.score >= 80 ? "STRONG" : report.score >= 60 ? "MODERATE" : "WEAK" : "";
 const issueGroups = report ? [
  { name:"Contact", count:report.categories.find(c=>c.name==="Contact information")?.score === 5 ? 0 : 1, detail:"Contact details and profile links" },
  { name:"Professional Summary", count:/summary|profile|objective/i.test(report.text) ? 0 : 1, detail:"A clear, targeted opening summary" },
  { name:"Skills", count:report.categories.find(c=>c.name==="Skills & keywords")?.score === 30 ? 0 : 1, detail:"Relevant skills and job-description keywords" },
  { name:"Work History", count:report.categories.find(c=>c.name==="Experience relevance")?.score === 25 ? 0 : 1, detail:"Role dates, responsibilities and outcomes" },
  { name:"Education", count:report.categories.find(c=>c.name==="Education & certifications")?.score === 10 ? 0 : 1, detail:"Education and relevant certifications" },
 ] : [];
 return <main className="resume-analyzer-page">
  <header className="ra-header"><button onClick={onBack}><ArrowLeft size={18}/> Back</button><div><h1><FileSearch size={24}/> ATS Resume Checker</h1><p>Review your resume, identify issues and improve it for a target role.</p></div></header>
  <section className="ra-upload">
   {hasRecovery&&<div className="ra-recovery"><span>A locally autosaved resume draft is available in this browser.</span><div><button type="button" onClick={restoreAutosave}>Restore saved draft</button><button type="button" className="ra-recovery-clear" onClick={clearAutosave}>Clear saved copy</button></div></div>}
   <label className="ra-file-picker"><Upload size={22}/> <strong>{resume?resume.name:"Upload your resume"}</strong><span>PDF, DOCX or TXT · maximum 10 MB · text-based PDF recommended</span><input type="file" accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" onChange={e=>{const file=e.target.files?.[0];if(file)run(file);e.currentTarget.value="";}}/></label>
   {resume&&<button type="button" className="ra-clear-file" onClick={clearSelectedResume} disabled={busy}>Remove selected file</button>}
   <label className="ra-jd">Target job description (optional)<textarea value={jd} onChange={e=>{const value=e.target.value;setJd(value);setReport(previous=>previous?analyse(previous.text,value):previous);}} placeholder="Paste the job description to compare keywords and skills…"/></label>
   <button disabled={!resume||busy} onClick={()=>run()}>{busy?"Analyzing…":"Analyze resume"}</button>
  </section>
  {error&&<p className="ra-error"><AlertCircle size={18}/>{error}</p>}
  {report&&<section className="ra-results">
   <div className="ra-review-card">
    <div className="ra-score-card">
     <h2>Your Resume Check Score</h2>
     <div className="ra-score-line"><div className="ra-gauge" style={{"--score":report.score} as CSSProperties}><strong>{report.score}</strong></div><div><b>{grade}</b><span>RESUME STRENGTH</span></div></div>
     <button className="ra-fix-button" onClick={()=>{setEditing(true);document.getElementById("ra-editor")?.scrollIntoView({behavior:"smooth"});}}>Fix my resume</button>
     <button className="ra-rescan" onClick={()=>{setReport(null);setError("");}}>Upload &amp; rescan</button>
     <div className="ra-issue-heading">Review suggestions to see what you can fix.</div>
     {issueGroups.map(g=><div className={g.count?"ra-issue ra-issue-warning":"ra-issue ra-issue-ok"} key={g.name}><div><b>{g.count?<AlertCircle size={16}/>:<CheckCircle2 size={16}/>} {g.name}</b><span>{g.count?g.count+" issue":"No issues"}</span></div><small>{g.detail}</small></div>)}
    </div>
    <div className="ra-suggestions">
     {editing&&<section className="ra-edit-panel" id="ra-editor">
      <div><h2>Resume builder</h2><p>Edit each section and preview the resume structure. Keep all claims accurate and verifiable.</p></div>
      <div className="ra-builder-grid"><div className="ra-builder-fields">
       <label>Full name<input value={structured.name} onChange={e=>setStructured(v=>({...v,name:e.target.value}))}/></label>
       <label>Contact details<input value={structured.contact} onChange={e=>setStructured(v=>({...v,contact:e.target.value}))}/></label>
       <label>Professional summary<textarea value={structured.summary} onChange={e=>setStructured(v=>({...v,summary:e.target.value}))}/></label>
       <label>Skills<textarea value={structured.skills} onChange={e=>setStructured(v=>({...v,skills:e.target.value}))} placeholder="AWS, Terraform, Kubernetes…"/></label>
       <label>Work experience<textarea value={structured.experience} onChange={e=>setStructured(v=>({...v,experience:e.target.value}))}/></label>
       <label>Education<textarea value={structured.education} onChange={e=>setStructured(v=>({...v,education:e.target.value}))}/></label>
       <label>Projects & certifications<textarea value={structured.projects} onChange={e=>setStructured(v=>({...v,projects:e.target.value}))}/></label>
      </div><div className="ra-live-preview"><span>LIVE PREVIEW</span><h2>{structured.name||"Your Name"}</h2><p>{structured.contact||"Email · Phone · LinkedIn"}</p>
       {([["PROFESSIONAL SUMMARY",structured.summary],["SKILLS",structured.skills],["EXPERIENCE",structured.experience],["EDUCATION",structured.education],["PROJECTS & CERTIFICATIONS",structured.projects]] as [string,string][]).map(([heading,value])=><section key={heading}><h3>{heading}</h3><p>{value||"Add details in the editor to preview this section."}</p></section>)}
      </div></div>
      <div className="ra-edit-actions"><button onClick={()=>{const next=[structured.name,structured.contact,"SUMMARY",structured.summary,"SKILLS",structured.skills,"EXPERIENCE",structured.experience,"EDUCATION",structured.education,"PROJECTS & CERTIFICATIONS",structured.projects].filter(Boolean).join("\n");setDraft(next);setReport(analyse(next,jd));setEditing(false);setError("");}}>Save sections &amp; rescore</button><button onClick={()=>setEditing(false)}>Cancel</button></div>
     </section>}
     <div className="ra-contact-checks"><h2>Contact information check</h2><p>Detected from extracted resume text; verify every value before applying.</p><div>{report.contactChecks.map(item=><article key={item.label} className={item.found?"is-found":"is-missing"}><b>{item.found?"Detected":"Not detected"} · {item.label}</b><span>{item.value}</span></article>)}</div></div>
     <div className="ra-metrics-grid"><article><span>Job description match</span><strong>{report.jobMatch===null?"Add a job description":report.jobMatch+"%"}</strong><small>Keyword overlap estimate, not a hiring probability</small></article><article><span>Resume quality score</span><strong>{report.score}/100</strong><small>Rule-based document checks</small></article></div>
     <div className="ra-format-check"><h2>ATS formatting validation</h2>{report.formattingWarnings.map(w=><p key={w}><AlertCircle size={16}/>{w}</p>)}<small>Original DOCX/PDF layout cannot be fully validated from extracted text alone.</small></div>
     <div className="ra-template-tools"><h2>ATS-friendly resume templates</h2><p>Choose a content structure. Your existing resume content is preserved; placeholders are added only to empty sections.</p><select value={template} onChange={e=>setTemplate(e.target.value)}><option value="classic">Classic professional</option><option value="technical">Technical / engineering</option><option value="graduate">Graduate / early career</option></select><button type="button" onClick={applyTemplate}>Apply structure in resume builder</button></div>
     <div className="ra-suggestion-banner"><b><Target size={18}/> Resume suggestions</b><p>We reviewed your resume and identified areas to improve. Use these recommendations as a checklist.</p></div>
     <div className="ra-score-breakdown"><h2>Score breakdown</h2>{report.categories.map(c=><div className="ra-category" key={c.name}><div><b>{c.name}</b><strong>{c.score}/{c.max}</strong></div><div className="ra-track"><i style={{width:`${c.score/c.max*100}%`}}/></div><small>{c.reason}</small></div>)}</div>
     <div className="ra-bullet-coach"><h2>Experience bullet-point coach</h2><p>These are diagnostic prompts, not fabricated rewrites. Add only details you can verify.</p>{report.bulletSuggestions.length?report.bulletSuggestions.map((item,index)=><article className="ra-bullet-item" key={index}><b>{item.issue}</b><p>{item.original}</p><small>{item.prompt}</small><button type="button" onClick={()=>{setStructured(v=>({...v,experience:v.experience.includes(item.original)?v.experience:v.experience+(v.experience?"\n":"")+item.original}));setEditing(true);document.getElementById("ra-editor")?.scrollIntoView({behavior:"smooth"});}}>Edit in resume builder</button></article>):<p>No obvious weak experience bullets detected by the basic checks. Manually verify clarity and impact.</p>}</div>
     <div className="ra-recommendations" id="ra-recommendations"><h2>Recommended improvements</h2><ul>{report.recommendations.map(x=><li key={x}><CheckCircle2 size={17}/>{x}</li>)}</ul></div>
     <div className="ra-section-checklist"><h2>Section quality checks</h2>{[
      ["Professional summary",structured.summary,"Keep it role-specific, concise and evidence-based."],
      ["Skills",structured.skills,"Prioritize relevant skills that are demonstrated in the experience section."],
      ["Experience",structured.experience,"Use action + task + tools + verified result in each bullet."],
      ["Education",structured.education,"Include qualification, institution and completion year where relevant."],
      ["Projects & certifications",structured.projects,"State your contribution, technology and outcome; include only earned credentials."]
     ].map(([name,value,tip])=><div key={name}><b>{name}</b><span>{String(value).trim()?"Detected":"Needs review"}</span><small>{tip}</small></div>)}</div>
     <div className="ra-keywords"><h2>Recognized skills</h2><p>{report.keywords.length?report.keywords.join(" · "):"No recognized keywords found yet."}</p>
      {jd.trim()&&<><h2>Matched job-description keywords ({report.matchedKeywords.length})</h2><p className="ra-keyword-match">{report.matchedKeywords.length?report.matchedKeywords.join(" · " ):"No matching keywords detected."}</p><h2>Missing job-description keywords ({report.missing.length})</h2><p className="ra-keyword-missing">{report.missing.length?report.missing.join(" · "):"No keyword gaps detected by this basic comparison."}</p><small>Keyword overlap is a simple text comparison. It does not understand context, synonyms, proficiency or whether a skill is genuinely demonstrated.</small></>}
     </div>
     <div className="ra-version-tools"><h2>Resume versions</h2><p>{versions.length} locally saved revision(s) in this browser.</p><button type="button" onClick={saveVersion} disabled={!draft.trim()}>Save current version</button>{versions.length>0&&<button type="button" onClick={()=>{const previous=versions[versions.length-1];setDraft(previous);setStructured(extractResumeSections(previous));setReport(analyse(previous,jd));setEditing(true);}}>Restore latest saved version</button>}</div>
     <div className="ra-download-row"><button className="ra-download" onClick={download}><Download size={17}/> Download analysis TXT</button><button className="ra-download" onClick={downloadAnalysisPDF}><Download size={17}/> Download analysis PDF</button><button className="ra-download" onClick={downloadImproved}><Download size={17}/> Export improved DOCX</button><button className="ra-download" onClick={downloadPDF}><Download size={17}/> Export improved PDF</button></div>
    </div>
   </div>
  </section>}
  <aside className="ra-disclaimer">Resume drafts are autosaved in this browser's local storage on this device. They are not uploaded to SmartPDF servers. Avoid using this feature on a shared device, and clear browser data if you want to remove the local draft.</aside>
  <aside className="ra-disclaimer">This is a rule-based estimate, not an AI model or a guarantee of passing an employer’s ATS. Different ATS products parse and rank resumes differently. Scanned PDFs are not OCR-processed in this release.</aside>
 </main>;
}
