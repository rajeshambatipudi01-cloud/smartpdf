import { useEffect, useRef, useState } from "react";
import { Download, Film, Upload } from "lucide-react";

type Unit = "KB" | "MB" | "GB";
const toBytes = (value: number, unit: Unit) => value * (unit === "GB" ? 1024 ** 3 : unit === "MB" ? 1024 ** 2 : 1024);
const formatSize = (bytes: number) => bytes >= 1024 ** 3 ? (bytes / 1024 ** 3).toFixed(2) + " GB" : bytes >= 1024 ** 2 ? (bytes / 1024 ** 2).toFixed(2) + " MB" : (bytes / 1024).toFixed(1) + " KB";

export default function VideoCompressor() {
  const inputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const cancelRef = useRef(false);
  const [file, setFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState("");
  const [outputUrl, setOutputUrl] = useState("");
  const [target, setTarget] = useState("10");
  const [unit, setUnit] = useState<Unit>("MB");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");
  const [duration, setDuration] = useState(0);
  const [outputSize, setOutputSize] = useState(0);

  useEffect(() => () => {
    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    if (outputUrl) URL.revokeObjectURL(outputUrl);
  }, [sourceUrl, outputUrl]);

  function choose(next?: File) {
    if (!next) return;
    if (!next.type.startsWith("video/")) { setMessage("Choose a supported video file."); return; }
    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    if (outputUrl) URL.revokeObjectURL(outputUrl);
    setFile(next); setSourceUrl(URL.createObjectURL(next)); setOutputUrl("");
    setOutputSize(0); setDuration(0); setProgress(0); setMessage("");
  }

  async function compress() {
    const video = videoRef.current;
    const amount = Number(target);
    const targetBytes = toBytes(amount, unit);
    if (!file || !video) { setMessage("Choose a video first."); return; }
    if (!Number.isFinite(amount) || amount <= 0 || targetBytes < 10 * 1024) { setMessage("Minimum target size is 10 KB."); return; }
    if (!Number.isFinite(video.duration) || video.duration <= 0) { setMessage("Wait for the video to finish loading."); return; }
    const capture = (video as HTMLVideoElement & { captureStream?: () => MediaStream }).captureStream?.();
    if (!capture || typeof MediaRecorder === "undefined") {
      setMessage("This browser does not support in-browser video encoding. Try an up-to-date Chrome or Edge browser.");
      return;
    }
    const mime = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find(type => MediaRecorder.isTypeSupported(type));
    if (!mime) { setMessage("This browser does not support WebM encoding."); return; }
    cancelRef.current = false; setBusy(true); setProgress(0); setMessage("Encoding video locally in your browser…");
    const estimatedBitrate = Math.max(32000, Math.min(50000000, Math.floor((targetBytes * 8 / video.duration) * 0.88)));
    const chunks: BlobPart[] = [];
    const recorder = new MediaRecorder(capture, { mimeType: mime, videoBitsPerSecond: estimatedBitrate });
    const finished = new Promise<Blob>((resolve, reject) => {
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onerror = () => reject(new Error("Video encoding failed."));
      recorder.onstop = () => resolve(new Blob(chunks, { type: mime }));
    });
    try {
      video.pause(); video.currentTime = 0;
      await new Promise<void>((resolve, reject) => {
        const timer = window.setTimeout(() => reject(new Error("Video seek timed out.")), 10000);
        video.onseeked = () => { window.clearTimeout(timer); resolve(); };
      });
      recorder.start(500);
      await video.play();
      await new Promise<void>(resolve => {
        const tick = () => {
          if (cancelRef.current || video.ended || video.currentTime >= video.duration) { video.pause(); resolve(); return; }
          setProgress(Math.min(99, Math.round(video.currentTime / video.duration * 100)));
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      if (recorder.state !== "inactive") recorder.stop();
      const blob = await finished;
      if (cancelRef.current) { setMessage("Compression cancelled."); return; }
      const url = URL.createObjectURL(blob);
      setOutputUrl(url); setOutputSize(blob.size); setProgress(100);
      setMessage(blob.size <= targetBytes ? "Target size reached." : "Compression completed, but the target could not be reached with this browser encoder.");
    } catch (error) {
      if (recorder.state !== "inactive") recorder.stop();
      setMessage(error instanceof Error ? error.message : "Compression failed.");
    } finally { capture.getTracks().forEach(track => track.stop()); setBusy(false); }
  }

  function download() {
    if (!outputUrl || !file) return;
    const a = document.createElement("a"); a.href = outputUrl;
    a.download = file.name.replace(/\.[^.]+$/, "") + "-compressed.webm"; a.click();
  }

  return <section className="mc-panel">
    <div className="mc-heading"><div><h2><Film size={20}/> Video compression</h2><p>Reduce video file size with local browser encoding. Export format: WebM.</p></div></div>
    <input ref={inputRef} hidden type="file" accept="video/*" onChange={event => { choose(event.target.files?.[0]); event.currentTarget.value = ""; }}/>
    <button className="mc-drop" type="button" disabled={busy} onClick={() => inputRef.current?.click()}><Upload size={22}/><strong>{file ? "Choose a different video" : "Select video"}</strong><span>MP4, MOV, WebM and other browser-supported video formats</span></button>
    {sourceUrl && <div className="mc-video-preview"><video ref={videoRef} src={sourceUrl} controls onLoadedMetadata={event => setDuration(event.currentTarget.duration)} /><p>{file?.name} · {formatSize(file?.size || 0)} · {duration ? duration.toFixed(1) + " sec" : "Loading metadata…"}</p></div>}
    <div className="mc-controls"><label>Target size<input type="number" min={unit === "KB" ? "10" : "0.01"} step="any" value={target} onChange={event => setTarget(event.target.value)}/></label><label>Unit<select value={unit} onChange={event => setUnit(event.target.value as Unit)}><option>KB</option><option>MB</option><option>GB</option></select></label></div>
    <p className="mc-note">Minimum target: 10 KB. No fixed maximum is imposed by this tool. Actual output depends on video duration, browser support and encoder limits. Very small targets may not be achievable.</p>
    <div className="mc-actions"><button className="mc-primary" disabled={!file || busy} onClick={compress}>{busy ? "Compressing…" : "Compress video"}</button>{busy && <button className="mc-secondary" onClick={() => { cancelRef.current = true; videoRef.current?.pause(); }}>Cancel</button>}</div>
    {busy && <div className="mc-progress"><div style={{ width: progress + "%" }}/></div>}
    {message && <p className="mc-message" role="status">{message}</p>}
    {outputUrl && <div className="mc-result"><strong>Compressed video</strong><p>Original: {formatSize(file?.size || 0)} · Output: {formatSize(outputSize)}</p><button className="mc-primary" onClick={download}><Download size={16}/> Download WebM</button></div>}
  </section>;
}
