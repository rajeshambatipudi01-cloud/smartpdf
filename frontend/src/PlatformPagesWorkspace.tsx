import { useCallback, useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { Activity, CheckCircle2, XCircle, Clock3, RefreshCw, ShieldCheck, HardDrive, LockKeyhole, Code2, Plug, ExternalLink, ArrowLeft } from "lucide-react";
import { listConversionJobs, type ConversionJob } from "./converter/jobHistory";
import { formatFileSize } from "./converter/fileUtils";

type Props = { mode: "activity" | "security" | "integrations"; onBack: () => void; onOpenHistory: () => void };

export default function PlatformPagesWorkspace({ mode, onBack, onOpenHistory }: Props) {
  const [jobs, setJobs] = useState<ConversionJob[]>([]);
  const [loading, setLoading] = useState(mode === "activity");
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true); setError("");
    try { setJobs(await listConversionJobs()); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not read local conversion history."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { if (mode === "activity") void refresh(); }, [mode, refresh]);

  const stats = useMemo(() => ({
    total: jobs.length,
    completed: jobs.filter(j => j.status === "completed").length,
    failed: jobs.filter(j => j.status === "failed").length,
    active: jobs.filter(j => j.status === "queued" || j.status === "processing").length,
    outputBytes: jobs.reduce((sum, job) => sum + job.outputs.reduce((n, output) => n + output.size, 0), 0),
  }), [jobs]);

  const shell: CSSProperties = { maxWidth: 1120, margin: "0 auto", padding: "clamp(16px,3vw,30px)", color: "#f1f1f1" };
  const panel: CSSProperties = { background: "#202123", border: "1px solid #383a3d", borderRadius: 13, padding: 18 };
  const button: CSSProperties = { display: "inline-flex", alignItems: "center", gap: 8, border: "1px solid #45474a", borderRadius: 8, background: "#292a2c", color: "#eee", padding: "9px 12px", cursor: "pointer" };

  return <section style={shell}>
    <header style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap",marginBottom:24}}>
      <div><div style={{fontSize:10,letterSpacing:1.4,color:"#d8797c",fontWeight:700}}>SMARTPDF WORKSPACE</div>
        <h1 style={{margin:"7px 0",fontSize:26}}>{mode === "activity" ? "Activity dashboard" : mode === "security" ? "Data security & privacy" : "API & integrations"}</h1>
        <p style={{margin:0,color:"#aaa"}}>{mode === "activity" ? "Real conversion records saved in this browser." : mode === "security" ? "Understand where files and job records are stored and processed." : "Current integration status and developer capabilities."}</p>
      </div>
      <button style={button} onClick={onBack}><ArrowLeft size={16}/> Back</button>
    </header>

    {mode === "activity" && <>
      <div style={{display:"flex",justifyContent:"flex-end",gap:8,marginBottom:14}}>
        <button style={button} onClick={onOpenHistory}>Open conversion history</button>
        <button style={button} onClick={() => void refresh()}><RefreshCw size={15}/> Refresh</button>
      </div>
      {error && <p role="alert" style={{color:"#f28b8b"}}>{error}</p>}
      {loading ? <div style={panel}>Loading local job records…</div> : <>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(160px,1fr))",gap:12}}>
          {[
            ["Total jobs",stats.total,<Activity size={18}/>],
            ["Completed",stats.completed,<CheckCircle2 size={18}/>],
            ["Failed",stats.failed,<XCircle size={18}/>],
            ["Queued / processing",stats.active,<Clock3 size={18}/>],
          ].map(([label,value,icon]) => <article key={String(label)} style={panel}>
            <div style={{color:"#d8797c"}}>{icon}</div><div style={{fontSize:12,color:"#aaa",marginTop:12}}>{label}</div><strong style={{display:"block",fontSize:28,marginTop:4}}>{value}</strong>
          </article>)}
        </div>
        <div style={{...panel,marginTop:14}}>
          <div style={{color:"#aaa",fontSize:12}}>Output data recorded</div><strong style={{fontSize:22,display:"block",marginTop:5}}>{formatFileSize(stats.outputBytes)}</strong>
          <p style={{fontSize:12,color:"#888",marginBottom:0}}>Calculated from output Blobs stored with conversion history. This is not a count of all files processed by every SmartPDF tool.</p>
        </div>
        <h2 style={{fontSize:18,margin:"26px 0 12px"}}>Recent activity</h2>
        {jobs.length === 0 ? <div style={panel}>No conversion activity yet. Run a supported conversion to populate this dashboard.</div> :
          <div style={{display:"grid",gap:9}}>{jobs.slice(0,8).map(job => <article key={job.id} style={{...panel,display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}>
            <div><strong>{job.toolName}</strong><div style={{fontSize:12,color:"#aaa",marginTop:5}}>{job.inputNames.join(", ")}</div><div style={{fontSize:11,color:"#888",marginTop:5}}>{new Date(job.createdAt).toLocaleString()} · {job.outputCount} output(s)</div></div>
            <span style={{fontSize:12,color:job.status==="completed"?"#70cf91":job.status==="failed"?"#f28b8b":"#e5b96b",textTransform:"capitalize"}}>{job.status}</span>
          </article>)}</div>}
      </>}
    </>}

    {mode === "security" && <div style={{display:"grid",gap:12}}>
      <article style={panel}><ShieldCheck color="#d8797c"/><h2 style={{fontSize:17}}>Browser-local document workspace</h2><p style={{color:"#bbb",lineHeight:1.6}}>Saved PDF sessions, annotations and recent-document metadata are stored in browser IndexedDB on this device. Clearing browser site data can remove these locally stored records. This statement applies to the PDF workspace storage, not automatically to every feature.</p></article>
      <article style={panel}><HardDrive color="#d8797c"/><h2 style={{fontSize:17}}>Conversion history storage</h2><p style={{color:"#bbb",lineHeight:1.6}}>Conversion job records and their saved output Blobs are stored separately in browser IndexedDB. They remain in this browser until the user removes history records or browser data is cleared.</p></article>
      <article style={panel}><LockKeyhole color="#d8797c"/><h2 style={{fontSize:17}}>Processing depends on the tool</h2><p style={{color:"#bbb",lineHeight:1.6}}>Some conversion tools process files in the browser. Online office editing can depend on a configured ONLYOFFICE Document Server. Check the deployment configuration and the specific tool before treating a file as browser-only.</p></article>
      <p style={{fontSize:12,color:"#999"}}>SmartPDF does not claim a third-party security certification or automatic deletion policy here. Review your deployment, server logs, backups and document-server configuration before publishing a formal privacy or compliance statement.</p>
    </div>}

    {mode === "integrations" && <div style={{display:"grid",gap:12}}>
      <article style={panel}><Code2 color="#d8797c"/><h2 style={{fontSize:17}}>Public developer API</h2><p style={{color:"#bbb",lineHeight:1.6}}>A documented, supported public SmartPDF conversion API is not currently exposed by this frontend. The internal application endpoints are not presented as a public API.</p><span style={{fontSize:11,color:"#e5b96b"}}>Not available as a public integration</span></article>
      <article style={panel}><Plug color="#d8797c"/><h2 style={{fontSize:17}}>ONLYOFFICE document editing</h2><p style={{color:"#bbb",lineHeight:1.6}}>The Word and Excel workspace integrates with ONLYOFFICE when a valid Document Server URL and backend configuration are supplied. Availability depends on the deployment.</p><span style={{fontSize:11,color:"#e5b96b"}}>Requires deployment configuration</span></article>
      <article style={panel}><Activity color="#d8797c"/><h2 style={{fontSize:17}}>Local conversion modules</h2><p style={{color:"#bbb",lineHeight:1.6}}>PDF conversion, image conversion and PDF batch extraction are available through SmartPDF's existing frontend modules. Conversion history is stored locally in the browser.</p><span style={{fontSize:11,color:"#70cf91"}}>In-app workflows</span></article>
      <article style={panel}><ExternalLink color="#d8797c"/><h2 style={{fontSize:17}}>Separate entertainment modules</h2><p style={{color:"#bbb",lineHeight:1.6}}>FilmIn and Cricfy remain separate product modules. They are not merged into the document-conversion API or catalog.</p></article>
    </div>}
  </section>;
}
