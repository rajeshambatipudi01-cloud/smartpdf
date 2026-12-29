import React, { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Download, RefreshCw, Trash2, FileText, CheckCircle2, XCircle, Clock3, LoaderCircle } from "lucide-react";
import { listConversionJobs, removeConversionJob, type ConversionJob } from "./converter/jobHistory";
import { formatFileSize } from "./converter/fileUtils";

type Props = { onBack: () => void };

export default function ConversionHistoryWorkspace({ onBack }: Props) {
  const [jobs, setJobs] = useState<ConversionJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setJobs(await listConversionJobs());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load conversion history.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  function downloadOutput(job: ConversionJob, index: number) {
    const output = job.outputs[index];
    if (!output?.blob || output.blob.size === 0) {
      setError("This output is unavailable or empty.");
      return;
    }
    const url = URL.createObjectURL(output.blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = output.fileName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  async function deleteJob(id: string) {
    try {
      await removeConversionJob(id);
      setJobs(current => current.filter(job => job.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove this history record.");
    }
  }

  const dateLabel = (value: number) => new Date(value).toLocaleString();
  const StatusIcon = ({ status }: { status: ConversionJob["status"] }) => {
    if (status === "completed") return <CheckCircle2 size={16} />;
    if (status === "failed") return <XCircle size={16} />;
    if (status === "processing") return <LoaderCircle size={16} />;
    return <Clock3 size={16} />;
  };

  return (
    <section className="conversion-history-page">
      <style>{`
        .conversion-history-page{max-width:1100px;margin:0 auto;padding:28px;color:var(--sa-text,#f5f5fa)}
        .ch-header{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:24px;flex-wrap:wrap}
        .ch-title{display:flex;align-items:center;gap:12px}.ch-title h1{margin:0;font-size:26px}.ch-title p{margin:5px 0 0;color:var(--sa-muted,#a7a9ba)}
        .ch-actions{display:flex;gap:8px}.ch-button{display:inline-flex;align-items:center;gap:8px;padding:9px 12px;border:1px solid var(--sa-border,#45475d);border-radius:9px;background:var(--sa-card,#1b1d34);color:inherit;cursor:pointer}
        .ch-list{display:grid;gap:12px}.ch-job{padding:16px;border:1px solid var(--sa-border,#34364a);border-radius:13px;background:var(--sa-card,#1b1d34)}
        .ch-job-top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.ch-job-name{display:flex;gap:10px;min-width:0}.ch-job-name h3{margin:0;font-size:15px}.ch-job-name p,.ch-meta{margin:5px 0 0;color:var(--sa-muted,#a7a9ba);font-size:12px}
        .ch-status{display:inline-flex;align-items:center;gap:6px;font-size:12px;text-transform:capitalize;white-space:nowrap}.ch-status.completed{color:#22c55e}.ch-status.failed{color:#ef4444}.ch-status.processing{color:#f59e0b}
        .ch-inputs{margin-top:12px;color:var(--sa-muted,#a7a9ba);font-size:12px;overflow-wrap:anywhere}
        .ch-outputs{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}.ch-output{display:inline-flex;align-items:center;gap:7px;padding:8px 10px;border:1px solid var(--sa-border,#45475d);border-radius:8px;background:transparent;color:inherit;cursor:pointer;font-size:12px}
        .ch-error{margin-top:10px;color:#f87171;font-size:12px}.ch-empty{padding:42px 20px;text-align:center;border:1px dashed var(--sa-border,#45475d);border-radius:13px;color:var(--sa-muted,#a7a9ba)}
        @media(max-width:600px){.conversion-history-page{padding:16px}.ch-title h1{font-size:21px}.ch-job{padding:12px}.ch-job-top{flex-direction:column}}
      `}</style>
      <header className="ch-header">
        <div className="ch-title">
          <button className="ch-button" type="button" onClick={onBack} aria-label="Back to dashboard"><ArrowLeft size={17}/></button>
          <div><h1>Conversion History</h1><p>Completed jobs and downloadable output files saved in this browser.</p></div>
        </div>
        <div className="ch-actions"><button className="ch-button" type="button" onClick={() => void refresh()}><RefreshCw size={15}/> Refresh</button></div>
      </header>
      {error && <p role="alert" className="ch-error">{error}</p>}
      {loading ? <div className="ch-empty">Loading conversion history…</div> : jobs.length === 0 ? (
        <div className="ch-empty"><FileText size={28}/><h3>No conversion jobs yet</h3><p>Your PDF conversion jobs will appear here after you run a conversion.</p></div>
      ) : (
        <div className="ch-list">{jobs.map(job => (
          <article className="ch-job" key={job.id}>
            <div className="ch-job-top">
              <div className="ch-job-name"><FileText size={20}/><div><h3>{job.toolName}</h3><p>{dateLabel(job.createdAt)} · {job.inputNames.length} input file(s)</p></div></div>
              <span className={`ch-status ${job.status}`}><StatusIcon status={job.status}/>{job.status}</span>
            </div>
            <div className="ch-inputs">Input: {job.inputNames.join(", ")}</div>
            <div className="ch-meta">{job.outputCount} output file(s){job.outputs.length ? ` · ${job.outputs.reduce((sum, file) => sum + file.size, 0) ? formatFileSize(job.outputs.reduce((sum, file) => sum + file.size, 0)) : "0 B"} total` : ""}</div>
            {job.error && <div className="ch-error">{job.error}</div>}
            {job.outputs.length > 0 && <div className="ch-outputs">{job.outputs.map((output, index) => <button className="ch-output" type="button" key={`${job.id}-${index}`} onClick={() => downloadOutput(job,index)}><Download size={14}/>{output.fileName} · {formatFileSize(output.size)}</button>)}</div>}
            <div className="ch-outputs"><button className="ch-output" type="button" onClick={() => void deleteJob(job.id)}><Trash2 size={14}/> Remove record</button></div>
          </article>
        ))}</div>
      )}
    </section>
  );
}
