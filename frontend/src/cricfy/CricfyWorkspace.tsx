import { useEffect, useMemo, useState } from "react";
import {
  Home, Trophy, Tv, ListVideo, Heart, Search, Plus, ArrowLeft,
} from "lucide-react";
import MatchCard from "./components/MatchCard";
import ChannelCard from "./components/ChannelCard";
import StreamLinksModal from "./components/StreamLinksModal";
import PlaylistModal from "./components/PlaylistModal";
import CricfyPlayer from "./components/CricfyPlayer";
import { sampleCatalogProvider } from "./services/catalogProvider";
import type {
  CricfyChannel, CricketMatch, CricfyPlaylist, StreamLink,
} from "./types/cricfy";
import "./cricfy.css";

type Section = "Home" | "Cricket" | "Football" | "Live TV" | "Playlists" | "Favourites";

const navigation = [
  { name: "Home" as const, icon: Home },
  { name: "Cricket" as const, icon: Trophy },
  { name: "Football" as const, icon: Trophy },
  { name: "Live TV" as const, icon: Tv },
  { name: "Playlists" as const, icon: ListVideo },
  { name: "Favourites" as const, icon: Heart },
];

export default function CricfyWorkspace({ onBack }: { onBack?: () => void }) {
  const [section, setSection] = useState<Section>("Home");
  const [matches, setMatches] = useState<CricketMatch[]>([]);
  const [channels, setChannels] = useState<CricfyChannel[]>([]);
  const [playlists, setPlaylists] = useState<CricfyPlaylist[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [showPlaylistModal, setShowPlaylistModal] = useState(false);
  const [selectedStreams, setSelectedStreams] = useState<{ title: string; streams: StreamLink[] } | null>(null);
  const [activeStream, setActiveStream] = useState<StreamLink | null>(null);
  const [feedError, setFeedError] = useState("");

  useEffect(() => {
    let active = true;

    sampleCatalogProvider.getCatalog()
      .then((catalog) => {
        if (!active) return;
        setMatches(catalog.matches);
        setChannels(catalog.channels);
      })
      .catch(() => {
        if (active) setFeedError("Unable to load the Cricfy catalogue.");
      });

    try {
      const saved = localStorage.getItem("cricfy-favorite-ids");
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.every((item) => typeof item === "string")) {
          setFavorites(parsed);
        }
      }
    } catch {
      localStorage.removeItem("cricfy-favorite-ids");
    }

    return () => { active = false; };
  }, []);

  const toggleFavorite = (id: string) => {
    setFavorites((current) => {
      const next = current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id];

      localStorage.setItem("cricfy-favorite-ids", JSON.stringify(next));
      return next;
    });
  };

  const importPlaylist = (name: string, importedChannels: CricfyChannel[]) => {
    const playlist: CricfyPlaylist = {
      id: `playlist-${Date.now()}`,
      name,
      channels: importedChannels,
      importedAt: Date.now(),
      source: "file",
    };

    setPlaylists((current) => [...current, playlist]);
  };

  const allChannels = useMemo(
    () => [...channels, ...playlists.flatMap((playlist) => playlist.channels)],
    [channels, playlists],
  );

  const visibleMatches = useMemo(() => {
    const term = query.trim().toLowerCase();

    return matches.filter((match) => {
      const sectionMatch =
        section === "Home" ||
        section === "Cricket" && match.sport === "Cricket" ||
        section === "Football" && match.sport === "Football" ||
        section === "Favourites" && favorites.includes(match.id);

      const textMatch = !term ||
        `${match.title} ${match.teams.join(" ")} ${match.competition || ""}`
          .toLowerCase().includes(term);

      return sectionMatch && textMatch;
    });
  }, [matches, section, favorites, query]);

  const visibleChannels = useMemo(() => {
    const term = query.trim().toLowerCase();

    return allChannels.filter((channel) => {
      const sectionMatch =
        section === "Live TV" ||
        section === "Favourites" && favorites.includes(channel.id) ||
        section === "Playlists" && playlists.some((playlist) =>
          playlist.channels.some((item) => item.id === channel.id));

      const textMatch = !term ||
        `${channel.name} ${channel.category} ${channel.language}`
          .toLowerCase().includes(term);

      return sectionMatch && textMatch;
    });
  }, [allChannels, section, favorites, playlists, query]);

  const openMatch = (match: CricketMatch) => {
    setSelectedStreams({ title: match.title, streams: match.streams });
  };

  const openChannel = (channel: CricfyChannel) => {
    setSelectedStreams({ title: channel.name, streams: channel.streams });
  };

  return (
    <main className="cricfy-theme">
      <aside className="cricfy-sidebar">
        <div className="cricfy-brand">
          <span className="cricfy-brand-mark">C</span>
          <div><strong>CRICFY</strong><small>SPORTS & LIVE TV</small></div>
        </div>

        <nav aria-label="Cricfy navigation">
          {navigation.map(({ name, icon: Icon }) => (
            <button
              type="button"
              key={name}
              className={`cricfy-nav-item ${section === name ? "active" : ""}`}
              onClick={() => setSection(name)}
            >
              <Icon size={19} /> {name}
            </button>
          ))}
        </nav>

        {onBack && (
          <button type="button" className="cricfy-back-button" onClick={onBack}>
            <ArrowLeft size={18} /> Back to SmartPDF
          </button>
        )}
      </aside>

      <section className="cricfy-main">
        <header className="cricfy-topbar">
          <div>
            <span className="cricfy-eyebrow">YOUR SPORTS HUB</span>
            <h1>{section}</h1>
          </div>
          <div className="cricfy-top-actions">
            <label className="cricfy-search">
              <Search size={18} />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search matches or channels"
              />
            </label>
            <button
              type="button"
              className="cricfy-button cricfy-button-primary"
              onClick={() => setShowPlaylistModal(true)}
            >
              <Plus size={17} /> Import playlist
            </button>
          </div>
        </header>

        {feedError && <p className="cricfy-error" role="alert">{feedError}</p>}

        {(section === "Home" || section === "Cricket" || section === "Football" || section === "Favourites") && (
          <section className="cricfy-content-section">
            <div className="cricfy-section-heading">
              <div><span className="cricfy-eyebrow">MATCH CENTRE</span><h2>Matches</h2></div>
              <span className="cricfy-count">{visibleMatches.length} matches</span>
            </div>

            {visibleMatches.length ? (
              <div className="cricfy-card-grid">
                {visibleMatches.map((match) => (
                  <MatchCard key={match.id} match={match} onWatch={openMatch} />
                ))}
              </div>
            ) : (
              <p className="cricfy-empty">No matches found. Live match data is not configured yet.</p>
            )}
          </section>
        )}

        {(section === "Live TV" || section === "Favourites" || section === "Playlists") && (
          <section className="cricfy-content-section">
            <div className="cricfy-section-heading">
              <div><span className="cricfy-eyebrow">CHANNEL GUIDE</span><h2>Channels</h2></div>
              <span className="cricfy-count">{visibleChannels.length} channels</span>
            </div>

            {visibleChannels.length ? (
              <div className="cricfy-channel-grid">
                {visibleChannels.map((channel) => (
                  <ChannelCard
                    key={channel.id}
                    channel={channel}
                    favorite={favorites.includes(channel.id)}
                    onFavorite={toggleFavorite}
                    onSelect={openChannel}
                  />
                ))}
              </div>
            ) : (
              <p className="cricfy-empty">
                No channels available. Import an authorized M3U playlist to add channels.
              </p>
            )}
          </section>
        )}

        {section === "Playlists" && playlists.length > 0 && (
          <section className="cricfy-content-section">
            <div className="cricfy-section-heading"><h2>Imported playlists</h2></div>
            <div className="cricfy-playlist-list">
              {playlists.map((playlist) => (
                <article className="cricfy-card cricfy-playlist-item" key={playlist.id}>
                  <ListVideo size={22} />
                  <div><strong>{playlist.name}</strong><p>{playlist.channels.length} channels · Imported from file</p></div>
                </article>
              ))}
            </div>
          </section>
        )}
      </section>

      <nav className="cricfy-mobile-nav" aria-label="Mobile Cricfy navigation">
        {navigation.map(({ name, icon: Icon }) => (
          <button
            type="button"
            key={name}
            className={section === name ? "active" : ""}
            onClick={() => setSection(name)}
            aria-label={name}
          >
            <Icon size={20} /><small>{name}</small>
          </button>
        ))}
      </nav>

      {selectedStreams && (
        <StreamLinksModal
          title={selectedStreams.title}
          streams={selectedStreams.streams}
          onClose={() => setSelectedStreams(null)}
          onSelect={(stream) => {
            setSelectedStreams(null);
            setActiveStream(stream);
          }}
        />
      )}

      {showPlaylistModal && (
        <PlaylistModal
          onImport={importPlaylist}
          onClose={() => setShowPlaylistModal(false)}
        />
      )}

      {activeStream && (
        <div className="cricfy-player-overlay">
          <CricfyPlayer stream={activeStream} onClose={() => setActiveStream(null)} />
        </div>
      )}
    </main>
  );
}
