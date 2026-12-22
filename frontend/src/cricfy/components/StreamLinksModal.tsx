import { X, Play } from "lucide-react";
import type { StreamLink } from "../types/cricfy";

interface StreamLinksModalProps {
  title: string;
  streams: StreamLink[];
  onSelect: (stream: StreamLink) => void;
  onClose: () => void;
}

export default function StreamLinksModal({
  title,
  streams,
  onSelect,
  onClose,
}: StreamLinksModalProps) {
  return (
    <div className="cricfy-modal-backdrop" onMouseDown={onClose}>
      <section
        className="cricfy-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Select stream source"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="cricfy-modal-header">
          <div>
            <span className="cricfy-category">STREAM SOURCES</span>
            <h2>{title}</h2>
          </div>
          <button type="button" className="cricfy-icon-button" onClick={onClose} aria-label="Close">
            <X />
          </button>
        </header>

        {streams.length === 0 ? (
          <p className="cricfy-muted">No authorized sources are available.</p>
        ) : (
          <div className="cricfy-source-list">
            {streams.map((stream) => (
              <button
                type="button"
                className="cricfy-source-option"
                key={stream.id}
                onClick={() => onSelect(stream)}
              >
                <span>
                  <strong>{stream.name}</strong>
                  <small>
                    {stream.provider || "Provider"} · {stream.language || "Language unavailable"} · {stream.quality || stream.format}
                  </small>
                </span>
                <Play size={18} />
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
