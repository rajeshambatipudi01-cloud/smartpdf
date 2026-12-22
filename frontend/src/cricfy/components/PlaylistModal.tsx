import { useState } from "react";
import { FileUp, X } from "lucide-react";
import { parseM3U } from "../services/m3uParser";
import type { CricfyChannel } from "../types/cricfy";

interface PlaylistModalProps {
  onImport: (name: string, channels: CricfyChannel[]) => void;
  onClose: () => void;
}

export default function PlaylistModal({
  onImport,
  onClose,
}: PlaylistModalProps) {
  const [name, setName] = useState("My playlist");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const importFile = async (file?: File) => {
    if (!file) return;

    if (!/\.(m3u|m3u8)$/i.test(file.name)) {
      setError("Select an .m3u or .m3u8 playlist file.");
      return;
    }

    setBusy(true);
    setError("");

    try {
      const content = await file.text();
      const channels = parseM3U(content);

      if (channels.length === 0) {
        throw new Error("No valid HTTP or HTTPS channels were found.");
      }

      onImport(name.trim() || file.name, channels);
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Playlist import failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="cricfy-modal-backdrop" onMouseDown={onClose}>
      <section
        className="cricfy-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Import playlist"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="cricfy-modal-header">
          <div>
            <span className="cricfy-category">PLAYLISTS</span>
            <h2>Import M3U playlist</h2>
          </div>
          <button type="button" className="cricfy-icon-button" onClick={onClose} aria-label="Close">
            <X />
          </button>
        </header>

        <label className="cricfy-field">
          Playlist name
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} />
        </label>

        <label className="cricfy-upload">
          <FileUp size={28} />
          <strong>{busy ? "Importing..." : "Choose playlist file"}</strong>
          <span>Supported formats: M3U, M3U8</span>
          <input
            type="file"
            accept=".m3u,.m3u8,audio/x-mpegurl,application/vnd.apple.mpegurl"
            disabled={busy}
            onChange={(event) => void importFile(event.target.files?.[0])}
          />
        </label>

        {error && <p className="cricfy-error" role="alert">{error}</p>}
        <p className="cricfy-muted">
          Playlist URLs and credentials are not stored or sent to a server by this importer.
        </p>
      </section>
    </div>
  );
}
