import { useEffect, useRef, useState } from "react";
import Hls from "hls.js";
import { MediaPlayer } from "dashjs";
import { Maximize, PictureInPicture2, X } from "lucide-react";
import type { StreamLink } from "../types/cricfy";

interface CricfyPlayerProps {
  stream: StreamLink;
  onClose: () => void;
}

export default function CricfyPlayer({ stream, onClose }: CricfyPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const [error, setError] = useState("");
  const [speed, setSpeed] = useState("1");
  const [fit, setFit] = useState<"contain" | "cover">("contain");
  const [qualities, setQualities] = useState<number[]>([]);
  const [quality, setQuality] = useState(-1);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    let hls: Hls | null = null;
    let dash: ReturnType<ReturnType<typeof MediaPlayer>["create"]> | null = null;
    let disposed = false;

    setError("");
    setQualities([]);
    setQuality(-1);

    const url = stream.url.split("?")[0].toLowerCase();

    const handleError = (message: string) => {
      if (!disposed) setError(message);
    };

    if (url.endsWith(".m3u8") && Hls.isSupported()) {
      hls = new Hls({ enableWorker: true });
      hlsRef.current = hls;

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        setQualities(hls?.levels.map((level) => level.height) ?? []);
        void video.play().catch(() => undefined);
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) handleError("HLS playback failed. Check stream availability and CORS permissions.");
      });

      hls.loadSource(stream.url);
      hls.attachMedia(video);
    } else if (url.endsWith(".mpd")) {
      dash = MediaPlayer().create();
      dash.on("error", () => handleError("DASH playback failed. Check provider availability."));
      dash.initialize(video, stream.url, false);
    } else if (url.endsWith(".m3u8") && video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = stream.url;
    } else {
      video.src = stream.url;
    }

    return () => {
      disposed = true;
      hls?.destroy();
      hlsRef.current = null;
      dash?.reset();
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
  }, [stream.id, stream.url]);

  const setPlaybackSpeed = (value: string) => {
    setSpeed(value);
    if (videoRef.current) videoRef.current.playbackRate = Number(value);
  };

  const setQualityLevel = (value: number) => {
    setQuality(value);
    if (hlsRef.current) hlsRef.current.currentLevel = value;
  };

  const togglePiP = async () => {
    const video = videoRef.current;
    if (!video || !document.pictureInPictureEnabled) return;

    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await video.requestPictureInPicture();
      }
    } catch {
      setError("Picture-in-Picture is unavailable in this browser.");
    }
  };

  return (
    <section className="cricfy-player">
      <header className="cricfy-player-header">
        <div>
          <span className="cricfy-category">NOW PLAYING</span>
          <h2>{stream.name}</h2>
        </div>
        <button type="button" className="cricfy-icon-button" onClick={onClose} aria-label="Close player">
          <X />
        </button>
      </header>

      <div className="cricfy-video-frame">
        <video
          ref={videoRef}
          controls
          playsInline
          preload="metadata"
          className={fit === "contain" ? "cricfy-video-fit" : "cricfy-video-fill"}
        />
      </div>

      <div className="cricfy-player-toolbar">
        <label>
          Speed
          <select value={speed} onChange={(event) => setPlaybackSpeed(event.target.value)}>
            {["0.5", "0.75", "1", "1.25", "1.5", "2"].map((value) => (
              <option key={value} value={value}>{value}x</option>
            ))}
          </select>
        </label>

        <label>
          Quality
          <select
            value={quality}
            disabled={qualities.length === 0}
            onChange={(event) => setQualityLevel(Number(event.target.value))}
          >
            <option value={-1}>Auto</option>
            {qualities.map((height, index) => (
              <option key={`${height}-${index}`} value={index}>{height}p</option>
            ))}
          </select>
        </label>

        <button type="button" className="cricfy-button" onClick={() => setFit(fit === "contain" ? "cover" : "contain")}>
          <Maximize size={16} /> {fit === "contain" ? "Fill" : "Fit"}
        </button>

        <button type="button" className="cricfy-button" onClick={() => void togglePiP()}>
          <PictureInPicture2 size={16} /> PiP
        </button>
      </div>

      {error && <p className="cricfy-error" role="alert">{error}</p>}
      <p className="cricfy-muted">
        {stream.provider || "Authorized source"} · {stream.format.toUpperCase()}
      </p>
    </section>
  );
}
