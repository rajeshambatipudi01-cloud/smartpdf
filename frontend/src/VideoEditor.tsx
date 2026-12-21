import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, Download, Film, Scissors, Upload } from "lucide-react";

export default function VideoEditor({ onBack }: { onBack: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState("");
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(0);
  const [duration, setDuration] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  function loadFile(next?: File) {
    if (!next) return;
    if (!next.type.startsWith("video/")) { setMessage("Select a supported video file."); return; }
    if (next.size > 1024 * 1024 * 1024) { setMessage("Files above 1 GB are not supported in this browser workspace."); return; }
    if (url) URL.revokeObjectURL(url);
    setFile(next); setUrl(URL.createObjectURL(next)); setStart(0); setEnd(0); setMessage("");
  }

  function onMetadata() {
    const d = videoRef.current?.duration ?? 0;
    setDuration(d); setEnd(d);
  }

  async function exportClip() {
    const video = videoRef.current;
    if (!video || !file || !Number.isFinite(end) || end <= start) { setMessage("Choose a valid start and end time."); return; }
    const capture = (video as HTMLVideoElement & { captureStream?: () => MediaStream }).captureStream?.();
    if (!capture || typeof MediaRecorder === "undefined") {
      setMessage("This browser does not support in-browser video capture. Use a current Chrome or Edge browser.");
      return;
    }
    const mime = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find((m) => MediaRecorder.isTypeSupported(m));
    if (!mime) { setMessage("This browser does not support WebM export."); return; }
    setBusy(true); setMessage("Exporting selected section…");
    const chunks: BlobPart[] = [];
    const recorder = new MediaRecorder(capture, { mimeType: mime });
    const finished = new Promise<Blob>((resolve, reject) => {
      recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      recorder.onerror = () => reject(new Error("Video recording failed."));
      recorder.onstop = () => resolve(new Blob(chunks, { type: mime }));
    });
    try {
      video.pause(); video.currentTime = start;
      await new Promise<void>((resolve) => { video.onseeked = () => resolve(); });
      recorder.start(250); await video.play();
      await new Promise<void>((resolve) => {
        const check = () => { if (video.currentTime >= end || video.ended) { video.pause(); resolve(); } else requestAnimationFrame(check); };
        requestAnimationFrame(check);
      });
      if (recorder.state !== "inactive") recorder.stop();
      const blob = await finished;
      const a = document.createElement("a"); const output = URL.createObjectURL(blob);
      a.href = output; a.download = file.name.replace(/\.[^.]+$/, "") + "-trimmed.webm"; a.click();
      URL.revokeObjectURL(output); setMessage("Trimmed clip exported as WebM.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Export failed."); }
    finally { setBusy(false); }
  }

  const time = (value: number) => new Date(value * 1000).toISOString().slice(14, 19);
  return <main className="video-editor-page">
    <header className="video-editor-header"><button onClick={onBack} className="ve-back"><ArrowLeft size={18}/> Back</button><div><h1><Film size={23}/> SmartPDF Video Editor</h1><p>Preview and trim a video clip in your browser.</p></div></header>
    <section className="ve-upload" onClick={() => inputRef.current?.click()}><Upload size={25}/><strong>Choose a video</strong><span>MP4, WebM, MOV and other browser-supported formats · up to 1 GB</span><input ref={inputRef} hidden type="file" accept="video/*" onChange={e => loadFile(e.target.files?.[0])}/></section>
    {url && <section className="ve-workspace">
      <video ref={videoRef} src={url} controls onLoadedMetadata={onMetadata} className="ve-preview"/>
      <div className="ve-file"><strong>{file?.name}</strong><span>{(file!.size / 1024 / 1024).toFixed(1)} MB · {duration.toFixed(1)} seconds</span></div>
      <div className="ve-trim"><h2><Scissors size={18}/> Trim clip</h2>
        <label>Start <b>{time(start)}</b><input type="range" min="0" max={duration || 1} step="0.1" value={start} onChange={e => { const v=Number(e.target.value); setStart(Math.min(v,end-0.1)); if(videoRef.current) videoRef.current.currentTime=v; }}/></label>
        <label>End <b>{time(end)}</b><input type="range" min="0" max={duration || 1} step="0.1" value={end} onChange={e => setEnd(Math.max(Number(e.target.value),start+0.1))}/></label>
        <p>Selected duration: {Math.max(0,end-start).toFixed(1)} seconds</p>
        <button disabled={busy || end <= start} onClick={exportClip}><Download size={17}/>{busy ? "Exporting…" : "Export trimmed clip"}</button>
      </div>
    </section>}
    {message && <p className="ve-message" role="status">{message}</p>}
    <aside className="ve-note">Current release: single-clip trim and WebM export. Multi-track timeline, merge, transitions, subtitles, filters and MP4 encoding are not yet implemented.</aside>
  </main>;
}
