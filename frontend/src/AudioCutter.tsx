import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Download, Music2, Scissors, UploadCloud } from "lucide-react";
import * as lamejs from "lamejs";

type Props = { onBack: () => void };
const formatTime = (value: number) => {
  if (!Number.isFinite(value)) return "0:00";
  const minutes = Math.floor(value / 60);
  const seconds = Math.floor(value % 60);
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
};

function encodeWav(buffer: AudioBuffer, start: number, end: number) {
  const rate = buffer.sampleRate;
  const first = Math.floor(start * rate);
  const last = Math.min(buffer.length, Math.floor(end * rate));
  const frames = Math.max(0, last - first);
  const channels = buffer.numberOfChannels;
  const bytes = new ArrayBuffer(44 + frames * channels * 2);
  const view = new DataView(bytes);
  const write = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i));
  };
  write(0, "RIFF"); view.setUint32(4, 36 + frames * channels * 2, true);
  write(8, "WAVE"); write(12, "fmt "); view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); view.setUint16(22, channels, true);
  view.setUint32(24, rate, true); view.setUint32(28, rate * channels * 2, true);
  view.setUint16(32, channels * 2, true); view.setUint16(34, 16, true);
  write(36, "data"); view.setUint32(40, frames * channels * 2, true);
  let offset = 44;
  for (let frame = 0; frame < frames; frame++) {
    for (let channel = 0; channel < channels; channel++) {
      const sample = Math.max(-1, Math.min(1, buffer.getChannelData(channel)[first + frame]));
      view.setInt16(offset, sample < 0 ? sample * 32768 : sample * 32767, true);
      offset += 2;
    }
  }
  return new Blob([bytes], { type: "audio/wav" });
}

function encodeMp3(buffer: AudioBuffer, start: number, end: number) {
  const sampleRate = buffer.sampleRate;
  const first = Math.floor(start * sampleRate);
  const last = Math.min(buffer.length, Math.floor(end * sampleRate));
  const channels = Math.min(2, buffer.numberOfChannels);
  const encoder = new lamejs.Mp3Encoder(channels, sampleRate, 128);
  const left = buffer.getChannelData(0);
  const right = channels === 2 ? buffer.getChannelData(1) : undefined;
  const chunks: Uint8Array[] = [];
  const frameSize = 1152;

  for (let offset = first; offset < last; offset += frameSize) {
    const count = Math.min(frameSize, last - offset);
    const leftPcm = new Int16Array(count);
    const rightPcm = channels === 2 ? new Int16Array(count) : undefined;
    for (let i = 0; i < count; i++) {
      const l = Math.max(-1, Math.min(1, left[offset + i]));
      leftPcm[i] = l < 0 ? l * 32768 : l * 32767;
      if (rightPcm && right) {
        const r = Math.max(-1, Math.min(1, right[offset + i]));
        rightPcm[i] = r < 0 ? r * 32768 : r * 32767;
      }
    }
    const encoded = channels === 2 && rightPcm
      ? encoder.encodeBuffer(leftPcm, rightPcm)
      : encoder.encodeBuffer(leftPcm);
    if (encoded.length) chunks.push(new Uint8Array(encoded));
  }

  const finalChunk = encoder.flush();
  if (finalChunk.length) chunks.push(new Uint8Array(finalChunk));
  return new Blob(chunks, { type: "audio/mpeg" });
}

export default function AudioCutter({ onBack }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState("");
  const [duration, setDuration] = useState(0);
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  async function loadAudio(next?: File) {
    if (!next) return;
    setError(""); setMessage("");
    if (!/\.(mp3|wav|m4a|aac|ogg|webm)$/i.test(next.name)) {
      setError("Choose an MP3, WAV, M4A, AAC, OGG or WebM audio file.");
      return;
    }
    const nextUrl = URL.createObjectURL(next);
    setFile(next); setUrl(nextUrl); setDuration(0); setStart(0); setEnd(0);
  }

  function ready() {
    const value = audioRef.current?.duration ?? 0;
    if (Number.isFinite(value) && value > 0) {
      setDuration(value); setEnd(value);
    } else setError("This audio format could not be decoded by your browser.");
  }

  async function exportClip() {
    if (!file || end <= start) { setError("Choose a valid start and end time."); return; }
    setBusy(true); setError(""); setMessage("");
    let context: AudioContext | undefined;
    try {
      context = new AudioContext();
      const decoded = await context.decodeAudioData(await file.arrayBuffer());
      const blob = encodeMp3(decoded, start, end);
      const downloadUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = downloadUrl;
      anchor.download = `${file.name.replace(/\.[^.]+$/, "")}-trimmed.wav`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1500);
      setMessage("Trimmed MP3 downloaded. The source file was not changed.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not trim this audio file.");
    } finally {
      await context?.close();
      setBusy(false);
    }
  }

  const selected = Math.max(0, end - start);
  return <main style={{ maxWidth: 900, margin: "0 auto", padding: "28px 24px", color: "var(--text, #172033)" }}>
    <button className="converter-back" onClick={onBack}><ArrowLeft size={18} /> Dashboard</button>
    <header style={{ display: "flex", alignItems: "center", gap: 14, margin: "24px 0" }}>
      <span style={{ display: "grid", placeItems: "center", width: 52, height: 52, borderRadius: 14, background: "#e9eaff", color: "#5145cd" }}><Scissors size={26} /></span>
      <div><h1 style={{ margin: 0 }}>MP3 Cutter</h1><p style={{ margin: "6px 0 0", color: "#778198" }}>Trim an audio section by choosing start and end times.</p></div>
    </header>
    <section style={{ padding: 24, border: "1px solid var(--border, #dce2ec)", borderRadius: 16, background: "var(--card, #fff)" }}>
      <input ref={inputRef} hidden type="file" accept=".mp3,.wav,.m4a,.aac,.ogg,.webm,audio/*" onChange={event => { void loadAudio(event.target.files?.[0]); event.target.value = ""; }} />
      <button type="button" onClick={() => inputRef.current?.click()} style={{ width: "100%", minHeight: 115, border: "2px dashed #b9c4d8", borderRadius: 14, background: "#f8faff", color: "#334155", cursor: "pointer", display: "grid", placeContent: "center", gap: 8 }}>
        <UploadCloud size={29} /><strong>{file ? file.name : "Choose an audio file"}</strong><span style={{ color: "#78849a" }}>MP3, WAV, M4A, AAC, OGG or WebM</span>
      </button>
      {file && <>
        <audio ref={audioRef} src={url} controls onLoadedMetadata={ready} style={{ width: "100%", marginTop: 22 }} />
        {duration > 0 && <div style={{ marginTop: 24, display: "grid", gap: 18 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}><strong><Music2 size={17} /> Select clip</strong><span>{formatTime(selected)} selected / {formatTime(duration)} total</span></div>
          <label style={{ display: "grid", gap: 8 }}>Start: {formatTime(start)}<input type="range" min="0" max={duration} step="0.01" value={start} onChange={event => setStart(Math.min(Number(event.target.value), end - 0.01))} /></label>
          <label style={{ display: "grid", gap: 8 }}>End: {formatTime(end)}<input type="range" min="0" max={duration} step="0.01" value={end} onChange={event => setEnd(Math.max(Number(event.target.value), start + 0.01))} /></label>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <button className="secondary-button" onClick={() => { setStart(0); setEnd(duration); }}>Reset selection</button>
            <button className="converter-run" onClick={exportClip} disabled={busy || end <= start}><Download size={18} /> {busy ? "Processing..." : "Export trimmed audio (MP3)"}</button>
          </div>
        </div>}
      </>}
      {error && <p role="alert" style={{ color: "#dc2626" }}>{error}</p>}
      {message && <p role="status" style={{ color: "#15803d" }}>{message}</p>}
      <p style={{ marginTop: 20, color: "#778198", fontSize: 13 }}>Processing and MP3 encoding happen locally in your browser. The original audio file is not changed.</p>
    </section>
  </main>;
}
