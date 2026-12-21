import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { ArrowLeft, Download, Music2, Scissors, UploadCloud, Play, Pause, RotateCcw } from "lucide-react";
import * as lamejs from "@breezystack/lamejs";
import "./AudioCutter.css";

type Props = { onBack: () => void };
type Mode = "extract" | "delete";
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const formatTime = (value: number) => {
  if (!Number.isFinite(value)) return "00:00.00";
  const minutes = Math.floor(value / 60);
  return `${String(minutes).padStart(2, "0")}:${(value % 60).toFixed(2).padStart(5, "0")}`;
};

function encodeMp3(buffer: AudioBuffer, start: number, end: number, mode: Mode, fadeIn: boolean, fadeOut: boolean) {
  const rate = buffer.sampleRate;
  const first = Math.floor(start * rate);
  const last = Math.min(buffer.length, Math.floor(end * rate));
  const channels = Math.min(2, buffer.numberOfChannels);
  const left = buffer.getChannelData(0);
  const right = channels === 2 ? buffer.getChannelData(1) : undefined;
  const ranges = mode === "extract" ? [[first, last]] : [[0, first], [last, buffer.length]];
  const totalSamples = ranges.reduce((sum, range) => sum + Math.max(0, range[1] - range[0]), 0);
  if (!totalSamples) throw new Error("The selected range leaves no audio to export.");
  const encoder = new lamejs.Mp3Encoder(channels, rate, 128);
  const chunks: Uint8Array[] = [];
  const frameSize = 1152;
  let outputOffset = 0;
  const fadeLength = Math.min(Math.floor(rate * 2), Math.floor(totalSamples / 2));
  for (const [rangeStart, rangeEnd] of ranges) {
    for (let offset = rangeStart; offset < rangeEnd; offset += frameSize) {
      const count = Math.min(frameSize, rangeEnd - offset);
      const lPcm = new Int16Array(count);
      const rPcm = channels === 2 ? new Int16Array(count) : undefined;
      for (let i = 0; i < count; i++) {
        const outputIndex = outputOffset + i;
        let gain = 1;
        if (fadeIn && outputIndex < fadeLength) gain *= outputIndex / Math.max(1, fadeLength);
        const remaining = totalSamples - outputIndex - 1;
        if (fadeOut && remaining < fadeLength) gain *= remaining / Math.max(1, fadeLength);
        const l = clamp(left[offset + i] * gain, -1, 1);
        lPcm[i] = l < 0 ? l * 32768 : l * 32767;
        if (rPcm && right) {
          const r = clamp(right[offset + i] * gain, -1, 1);
          rPcm[i] = r < 0 ? r * 32768 : r * 32767;
        }
      }
      const encoded = rPcm ? encoder.encodeBuffer(lPcm, rPcm) : encoder.encodeBuffer(lPcm);
      if (encoded.length) chunks.push(new Uint8Array(encoded));
      outputOffset += count;
    }
  }
  const tail = encoder.flush();
  if (tail.length) chunks.push(new Uint8Array(tail));
  return new Blob(chunks.map(chunk => chunk.slice().buffer as ArrayBuffer), { type: "audio/mpeg" });
}

export default function AudioCutter({ onBack }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const waveformRef = useRef<HTMLDivElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState("");
  const [decoded, setDecoded] = useState<AudioBuffer | null>(null);
  const [duration, setDuration] = useState(0);
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(0);
  const [mode, setMode] = useState<Mode>("extract");
  const [fadeIn, setFadeIn] = useState(false);
  const [fadeOut, setFadeOut] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [peaks, setPeaks] = useState<number[]>([]);
  const dragTarget = useRef<"start" | "end" | null>(null);

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  async function loadAudio(next?: File) {
    if (!next || loading || busy) return;
    setError(""); setMessage("");
    if (!/\.(mp3|wav|m4a|aac|ogg|webm)$/i.test(next.name)) {
      setError("Choose an MP3, WAV, M4A, AAC, OGG or WebM audio file.");
      return;
    }
    if (next.size === 0) { setError("The selected audio file is empty."); return; }
    if (next.size > 50 * 1024 * 1024) { setError("Audio files are limited to 50 MB to reduce browser memory use."); return; }
    setLoading(true);
    const nextUrl = URL.createObjectURL(next);
    setFile(next); setUrl(nextUrl); setDuration(0); setStart(0); setEnd(0);
    setDecoded(null); setPeaks([]); setCurrentTime(0);
    try {
      const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) throw new Error("Web Audio is not supported in this browser.");
      const context = new AudioContextClass();
      try {
        const buffer = await context.decodeAudioData(await next.arrayBuffer());
        setDecoded(buffer);
        setDuration(buffer.duration);
        setEnd(buffer.duration);
        const data = buffer.getChannelData(0);
        const bucketCount = 120;
        const bucketSize = Math.max(1, Math.floor(data.length / bucketCount));
        const values = Array.from({ length: bucketCount }, (_, index) => {
          let peak = 0;
          const from = index * bucketSize;
          const to = Math.min(data.length, from + bucketSize);
          for (let i = from; i < to; i += 8) peak = Math.max(peak, Math.abs(data[i]));
          return Math.max(0.06, peak);
        });
        setPeaks(values);
      } finally { await context.close(); }
    } catch (err) {
      setError(err instanceof Error ? err.message : "This audio could not be decoded by your browser.");
      setFile(null); setUrl(""); setDecoded(null); setDuration(0); setEnd(0); setPeaks([]);
    } finally { setLoading(false); }
  }

  function setBoundary(which: "start" | "end", value: number) {
    const safe = clamp(value, 0, duration);
    if (which === "start") setStart(Math.min(safe, Math.max(0, end - 0.05)));
    else setEnd(Math.max(safe, Math.min(duration, start + 0.05)));
  }

  function pointerTime(event: PointerEvent<HTMLDivElement>) {
    const rect = waveformRef.current?.getBoundingClientRect();
    if (!rect || !duration) return 0;
    return clamp((event.clientX - rect.left) / rect.width, 0, 1) * duration;
  }
  function onWavePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!duration) return;
    const time = pointerTime(event);
    dragTarget.current = Math.abs(time - start) <= Math.abs(time - end) ? "start" : "end";
    event.currentTarget.setPointerCapture(event.pointerId);
    setBoundary(dragTarget.current, time);
  }
  function onWavePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (dragTarget.current) setBoundary(dragTarget.current, pointerTime(event));
  }
  function onWavePointerUp() { dragTarget.current = null; }

  async function exportClip() {
    if (!decoded || end <= start) { setError("Choose a valid start and end time."); return; }
    setBusy(true); setError(""); setMessage("");
    try {
      const blob = encodeMp3(decoded, start, end, mode, fadeIn, fadeOut);
      const downloadUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = downloadUrl;
      anchor.download = `${file?.name.replace(/\.[^.]+$/, "") || "audio"}-${mode === "extract" ? "clip" : "edited"}.mp3`;
      document.body.appendChild(anchor); anchor.click(); anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 3000);
      setMessage(`MP3 exported successfully. ${mode === "extract" ? "Selected audio extracted." : "Selected audio removed."} Original file unchanged.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not export this audio.");
    } finally { setBusy(false); }
  }

  const selected = Math.max(0, end - start);
  const outputDuration = mode === "extract" ? selected : Math.max(0, duration - selected);
  const selectionLeft = duration ? (start / duration) * 100 : 0;
  const selectionWidth = duration ? (selected / duration) * 100 : 0;
  const bars = useMemo(() => peaks.map((peak, index) => <span key={index} style={{ height: `${Math.max(7, peak * 100)}%` }} />), [peaks]);

  return <main className="audio-cutter-page">
    <button className="converter-back audio-back" onClick={onBack}><ArrowLeft size={18} /> Dashboard</button>
    <header className="audio-heading">
      <span className="audio-heading-icon"><Scissors size={25} /></span>
      <div><h1>MP3 Cutter</h1><p>Trim, extract or remove an audio section with precision.</p></div>
    </header>
    <section className="audio-editor-card">
      <input ref={inputRef} hidden type="file" accept=".mp3,.wav,.m4a,.aac,.ogg,.webm,audio/*" onChange={event => { void loadAudio(event.target.files?.[0]); event.target.value = ""; }} />
      <button type="button" className="audio-dropzone" onClick={() => inputRef.current?.click()} disabled={loading || busy}>
        <UploadCloud size={25} /><strong>{loading ? "Loading and decoding audio…" : file ? file.name : "Choose an audio file"}</strong><span>MP3, WAV, M4A, AAC, OGG or WebM</span>
      </button>
      {decoded && <>
        <div className="audio-wave-wrap">
          <div className="audio-waveform" ref={waveformRef} onPointerDown={onWavePointerDown} onPointerMove={onWavePointerMove} onPointerUp={onWavePointerUp} onPointerCancel={onWavePointerUp}>
            <div className="audio-wave-bars">{bars}</div>
            <div className="audio-wave-dim" style={{ left: 0, width: `${selectionLeft}%` }} />
            <div className="audio-wave-dim" style={{ left: `${selectionLeft + selectionWidth}%`, right: 0 }} />
            <div className="audio-wave-selection" style={{ left: `${selectionLeft}%`, width: `${selectionWidth}%` }} />
            <span className="audio-wave-handle start" style={{ left: `${selectionLeft}%` }} />
            <span className="audio-wave-handle end" style={{ left: `${selectionLeft + selectionWidth}%` }} />
            <span className="audio-playhead" style={{ left: `${duration ? currentTime / duration * 100 : 0}%` }} />
          </div>
          <div className="audio-time-row"><span>{formatTime(0)}</span><span>{formatTime(duration)}</span></div>
        </div>
        <div className="audio-player-row">
          <button className="audio-play-button" onClick={() => { const audio = audioRef.current; if (!audio) return; if (audio.paused) void audio.play(); else audio.pause(); }} aria-label={playing ? "Pause audio" : "Play audio"}>{playing ? <Pause /> : <Play />}</button>
          <span>{formatTime(currentTime)} / {formatTime(duration)}</span>
          <audio ref={audioRef} src={url} onTimeUpdate={event => setCurrentTime(event.currentTarget.currentTime)} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
        </div>
        <div className="audio-mode-row">
          <button className={mode === "extract" ? "audio-mode active" : "audio-mode"} onClick={() => setMode("extract")}><span />Extract selected</button>
          <button className={mode === "delete" ? "audio-mode active" : "audio-mode"} onClick={() => setMode("delete")}><span />Delete selected</button>
        </div>
        <div className="audio-time-controls">
          <div className="audio-section-label">Cut from</div>
          <div className="audio-time-field">
            <span>Start time</span>
            <div className="audio-time-parts">
              <label><input aria-label="Start minutes" type="number" min="0" max={Math.floor(duration / 60)} step="1" value={Math.floor(start / 60)} onChange={event => setBoundary("start", Number(event.target.value) * 60 + (start % 60))} /><small>min</small></label>
              <b>:</b>
              <label><input aria-label="Start seconds" type="number" min="0" max="59.99" step="0.01" value={(start % 60).toFixed(2)} onChange={event => setBoundary("start", Math.floor(start / 60) * 60 + clamp(Number(event.target.value), 0, 59.99))} /><small>sec</small></label>
            </div>
          </div>
          <span className="audio-to">to</span>
          <div className="audio-time-field">
            <span>End time</span>
            <div className="audio-time-parts">
              <label><input aria-label="End minutes" type="number" min="0" max={Math.floor(duration / 60)} step="1" value={Math.floor(end / 60)} onChange={event => setBoundary("end", Number(event.target.value) * 60 + (end % 60))} /><small>min</small></label>
              <b>:</b>
              <label><input aria-label="End seconds" type="number" min="0" max="59.99" step="0.01" value={(end % 60).toFixed(2)} onChange={event => setBoundary("end", Math.floor(end / 60) * 60 + clamp(Number(event.target.value), 0, 59.99))} /><small>sec</small></label>
            </div>
          </div>
          <div className="audio-range-row">
            <label>Start <input type="range" min="0" max={duration} step="0.01" value={start} onChange={event => setBoundary("start", Number(event.target.value))} /></label>
            <label>End <input type="range" min="0" max={duration} step="0.01" value={end} onChange={event => setBoundary("end", Number(event.target.value))} /></label>
          </div>
        </div>
        <div className="audio-effects-row">
          <label><input type="checkbox" checked={fadeIn} onChange={event => setFadeIn(event.target.checked)} />Fade in</label>
          <label><input type="checkbox" checked={fadeOut} onChange={event => setFadeOut(event.target.checked)} />Fade out</label>
        </div>
        <div className="audio-output-row"><span>Final output</span><strong>{formatTime(outputDuration)}</strong><button className="audio-reset" onClick={() => { setStart(0); setEnd(duration); setMode("extract"); setFadeIn(false); setFadeOut(false); }}><RotateCcw size={15} /> Reset</button></div>
        <button className="audio-export-button" onClick={() => void exportClip()} disabled={busy || loading || outputDuration <= 0}><Download size={18} />{busy ? "Processing audio..." : "Export MP3"}</button>
      </>}
      {error && <p className="audio-feedback error" role="alert">{error}</p>}
      {message && <p className="audio-feedback success" role="status">{message}</p>}
      <p className="audio-privacy-note"><Music2 size={14} /> Audio is decoded and encoded locally in your browser. Your original file is not modified. Files over 50 MB are rejected to limit browser memory use.</p>
    </section>
  </main>;
}
