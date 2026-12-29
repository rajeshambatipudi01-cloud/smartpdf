import { lazy, Suspense, useState } from "react";
import { ArrowLeft, Image as ImageIcon, Film } from "lucide-react";
import "./MediaCompressorWorkspace.css";

const ImageCompressor = lazy(() => import("./image-tools/ImageCompressor"));
const VideoCompressor = lazy(() => import("./VideoCompressor"));

export default function MediaCompressorWorkspace({ onBack }: { onBack: () => void }) {
  const [tab, setTab] = useState<"image" | "video">("image");
  return <main className="media-compressor-page">
    <header className="mc-page-header"><button type="button" className="mc-back" onClick={onBack}><ArrowLeft size={17}/> Back</button><div><h1>Image &amp; Video Compressor</h1><p>Compress images and videos in one workspace.</p></div></header>
    <nav className="mc-tabs" aria-label="Choose media type">
      <button type="button" className={tab === "image" ? "active" : ""} aria-pressed={tab === "image"} onClick={() => setTab("image")}><ImageIcon size={17}/> Image</button>
      <button type="button" className={tab === "video" ? "active" : ""} aria-pressed={tab === "video"} onClick={() => setTab("video")}><Film size={17}/> Video</button>
    </nav>
    <Suspense fallback={<div className="loading-screen">Loading compressor…</div>}>
      {tab === "image" ? <ImageCompressor onBack={onBack} embedded/> : <VideoCompressor/>}
    </Suspense>
  </main>;
}
