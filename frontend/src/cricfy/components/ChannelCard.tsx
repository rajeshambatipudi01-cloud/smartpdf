import { Heart, Play } from "lucide-react";
import type { CricfyChannel } from "../types/cricfy";

interface ChannelCardProps {
  channel: CricfyChannel;
  favorite: boolean;
  onFavorite: (channelId: string) => void;
  onSelect: (channel: CricfyChannel) => void;
}

export default function ChannelCard({
  channel,
  favorite,
  onFavorite,
  onSelect,
}: ChannelCardProps) {
  return (
    <article className="cricfy-card cricfy-channel-card">
      <div className="cricfy-channel-logo">
        {channel.logo ? (
          <img src={channel.logo} alt="" loading="lazy" />
        ) : (
          <Play size={25} />
        )}
      </div>

      <div className="cricfy-channel-info">
        <span className="cricfy-category">{channel.category}</span>
        <h3>{channel.name}</h3>
        <p className="cricfy-muted">{channel.language}</p>
        {channel.isSample && (
          <span className="cricfy-sample-label">SAMPLE</span>
        )}
      </div>

      <div className="cricfy-channel-actions">
        <button
          type="button"
          className="cricfy-icon-button"
          aria-label={favorite ? "Remove favourite" : "Add favourite"}
          aria-pressed={favorite}
          onClick={() => onFavorite(channel.id)}
        >
          <Heart size={19} fill={favorite ? "currentColor" : "none"} />
        </button>

        <button
          type="button"
          className="cricfy-button cricfy-button-primary"
          onClick={() => onSelect(channel)}
          disabled={channel.streams.length === 0}
        >
          {channel.streams.length > 0 ? "Play" : "Unavailable"}
        </button>
      </div>
    </article>
  );
}
