import { useEffect, useMemo, useRef, useState } from "react";
import Hls from "hls.js";
import { MediaPlayer } from "dashjs";
import {
  ArrowLeft, CalendarDays, Clapperboard, Languages, Play, Radio,
  Search, ShieldCheck, Trophy, Tv, CircleAlert,
} from "lucide-react";
import "./EntertainmentWorkspace.css";

type EntertainmentMode = "filmin" | "cricfy";
type CricketSection = "Live" | "Upcoming" | "Results" | "Series";

const languages = ["All languages", "Telugu", "Hindi", "English", "Tamil", "Malayalam", "Kannada"];

type CricketInnings = { inning?: string; runs?: number; wickets?: number; overs?: number };
type EntertainmentStream = { id: string; name: string; matchId: string; streamUrl: string; provider: string; format?: string; sport: string; language: string; eventStatus?: string };
type CricketMatch = {
  id: string; name: string; matchType?: string; status?: string; venue?: string;
  date?: string; dateTimeGMT?: string; teams?: string[]; score?: CricketInnings[];
};

function CricfyWorkspace() {
  const [section, setSection] = useState<CricketSection>("Live");
  const [activeTab, setActiveTab] = useState("Sports");
  const [streamUrl, setStreamUrl] = useState("");
  const [activeStream, setActiveStream] = useState("");
  const [playerError, setPlayerError] = useState("");
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<CricketMatch[]>([]);
  const [feedState, setFeedState] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const [feedUpdatedAt, setFeedUpdatedAt] = useState("");
  const [streams, setStreams] = useState<EntertainmentStream[]>([]);
  const [selectedSport, setSelectedSport] = useState("All sports");
  const [selectedLanguage, setSelectedLanguage] = useState("All languages");
  const [streamFeedState, setStreamFeedState] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const sourceQueueRef = useRef<EntertainmentStream[]>([]);
  const sourceIndexRef = useRef(0);
  const failoverInProgressRef = useRef(false);
  const [activeProvider, setActiveProvider] = useState("");
  const sections: CricketSection[] = ["Live", "Upcoming", "Results", "Series"];

  useEffect(() => {
    let mounted = true;
    const loadMatches = async () => {
      try {
        const response = await fetch("/api/cricket/current-matches");
        const payload = await response.json();
        if (!mounted) return;
        if (response.status === 503 && payload.code === "CRICKET_API_KEY_MISSING") {
          setFeedState("missing");
          return;
        }
        if (!response.ok || !Array.isArray(payload.matches)) throw new Error("Cricket feed unavailable");
        setMatches(payload.matches);
        setFeedUpdatedAt(payload.updatedAt || "");
        setFeedState("ready");
      } catch {
        if (mounted) setFeedState("error");
      }
    };
    loadMatches();
    const timer = window.setInterval(loadMatches, 60_000);
    return () => { mounted = false; window.clearInterval(timer); };
  }, []);

  const advanceStreamSource = (reason: string) => {
    if (failoverInProgressRef.current) return;
    const nextIndex = sourceIndexRef.current + 1;
    const nextSource = sourceQueueRef.current[nextIndex];
    if (!nextSource) {
      setPlayerError(reason + (sourceQueueRef.current.length > 1 ? " All configured sources have failed." : ""));
      return;
    }
    failoverInProgressRef.current = true;
    sourceIndexRef.current = nextIndex;
    setStreamUrl(nextSource.streamUrl);
    setActiveProvider(nextSource.provider || `Source ${nextIndex + 1}`);
    setPlayerError(`Previous source failed. Trying ${nextSource.provider || `source ${nextIndex + 1}`}…`);
    setActiveStream(nextSource.streamUrl);
  };

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !activeStream) return;
    let hls: Hls | null = null;
    let dash: ReturnType<ReturnType<typeof MediaPlayer>["create"]> | null = null;
    let disposed = false;
    failoverInProgressRef.current = false;
    const url = activeStream.split("?")[0].toLowerCase();

    const startPlayback = () => {
      if (disposed) return;
      void video.play().catch(() => {
        setPlayerError("Stream loaded. Press Play in the player to begin playback.");
      });
    };

    if (url.endsWith(".m3u8")) {
      if (Hls.isSupported()) {
        hls = new Hls({ enableWorker: true, lowLatencyMode: true });
        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (data.fatal && !disposed) advanceStreamSource("HLS playback failed. Check provider availability and CORS permissions.");
        });
        hls.loadSource(activeStream);
        hls.attachMedia(video);
        hls.on(Hls.Events.MANIFEST_PARSED, startPlayback);
      } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
        video.src = activeStream;
        video.addEventListener("loadedmetadata", startPlayback, { once: true });
      } else {
        setPlayerError("This browser does not support HLS playback.");
      }
    } else if (url.endsWith(".mpd")) {
      dash = MediaPlayer().create();
      dash.on("error", () => {
        if (!disposed) advanceStreamSource("DASH playback failed. Check provider availability and browser support.");
      });
      dash.initialize(video, activeStream, true);
    } else {
      video.src = activeStream;
      video.addEventListener("loadedmetadata", startPlayback, { once: true });
    }

    return () => {
      disposed = true;
      hls?.destroy();
      dash?.reset();
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
  }, [activeStream]);

  useEffect(() => {
    let mounted = true;
    const loadStreams = async () => {
      try {
        const response = await fetch("/api/entertainment/streams");
        const payload = await response.json();
        if (!mounted) return;
        if (response.status === 503 && payload.code === "ENTERTAINMENT_STREAMS_NOT_CONFIGURED") {
          setStreams([]);
          setStreamFeedState("missing");
          return;
        }
        if (!response.ok || !Array.isArray(payload.streams)) throw new Error("Authorized stream catalog unavailable");
        setStreams(payload.streams);
        setStreamFeedState("ready");
      } catch {
        if (mounted) setStreamFeedState("error");
      }
    };
    void loadStreams();
    const timer = window.setInterval(loadStreams, 60_000);
    return () => { mounted = false; window.clearInterval(timer); };
  }, []);

  const playStream = () => {
    try {
      const url = new URL(streamUrl.trim());
      if (!["http:", "https:"].includes(url.protocol)) throw new Error("invalid");
      sourceQueueRef.current = [];
      sourceIndexRef.current = 0;
      setActiveProvider("Direct URL");
      setPlayerError("");
      setActiveStream(url.toString());
    } catch {
      setPlayerError("Enter a valid HTTP or HTTPS stream URL from a provider you are authorized to use.");
    }
  };

  const visibleMatches = matches.filter((match) => !query || [match.name, ...(match.teams || [])].join(" ").toLowerCase().includes(query.toLowerCase()));
  const visibleStreams = streams.filter((stream) => (selectedSport === "All sports" || stream.sport.toLowerCase() === selectedSport.toLowerCase()) && (selectedLanguage === "All languages" || stream.language.toLowerCase() === selectedLanguage.toLowerCase()) && (!query || `${stream.name} ${stream.provider} ${stream.sport} ${stream.language}`.toLowerCase().includes(query.toLowerCase())));
  const sports = ["All sports", "Cricket", "Football", "Basketball", "Hockey"];
  const streamLanguages = ["All languages", ...Array.from(new Set(streams.map((stream) => stream.language).filter(Boolean))).sort()];
  const visibleStreamGroups = useMemo(() => {
    const groups = new Map<string, EntertainmentStream[]>();
    for (const stream of visibleStreams) {
      const key = stream.matchId || stream.id;
      const group = groups.get(key) || [];
      group.push(stream);
      groups.set(key, group);
    }
    return Array.from(groups.entries()).map(([matchId, sources]) => ({
      matchId,
      title: sources[0]?.name || "Live channel",
      sport: sources[0]?.sport || "sports",
      sources,
    }));
  }, [visibleStreams]);

  return (
    <>
      <section className="entertainment-intro">
        <div><span className="entertainment-kicker">CRICFY SPORTS CENTRE</span><h1>Live sports, in one place.</h1><p>Browse cricket, football, basketball and hockey streams, with language filters, match data and live video playback.</p></div>
        <div className="entertainment-search"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search teams or matches..." aria-label="Search cricket" /></div>
      </section>
      <nav className="cricfy-bottom-tabs" aria-label="Cricfy navigation">
        {["Live Events", "Sports", "Categories"].map((tab) => (
          <button type="button" key={tab} className={activeTab === tab ? "active" : ""} onClick={() => setActiveTab(tab)}>
            {tab === "Live Events" ? <Radio size={18} /> : tab === "Sports" ? <Trophy size={18} /> : <Tv size={18} />}
            <span>{tab}</span>
          </button>
        ))}
      </nav>
      <section className="entertainment-content">
        {activeTab === "Live Events" && <>
        <div className="entertainment-controls cricfy-live-sections"><nav aria-label="Live event sections">{sections.map((item) => <button type="button" key={item} className={section === item ? "active" : ""} onClick={() => setSection(item)}>{item}</button>)}</nav></div>
        <div className="entertainment-section-heading">
          <div><h2>{section === "Live" ? "Current matches" : section === "Upcoming" ? "Upcoming matches" : section === "Results" ? "Recent results" : "Cricket series"}</h2>
            <p>{feedState === "loading" ? "Loading match data..." : feedState === "missing" ? "Configure CRICKET_API_KEY in the server environment." : feedState === "error" ? "Cricket feed unavailable. Retrying automatically." : `${matches.length} current matches · provider refresh about every 15 minutes`}</p></div>
          <span className="entertainment-date"><Radio size={15} /> {feedState === "ready" ? "Feed connected" : "Feed status"}</span>
        </div>
        {feedState === "missing" && <div className="entertainment-feature"><div className="entertainment-feature-icon"><Trophy size={30} /></div><div><span className="entertainment-kicker">SETUP REQUIRED</span><h2>Connect CricketData.org</h2><p>Add CRICKET_API_KEY to the office-server environment. The API key stays on the server and is never sent to the browser.</p></div></div>}
        {section === "Live" && <div className="entertainment-match-list">
          {visibleMatches.map((match) => <article className="entertainment-match-card" key={match.id}>
            <div className="entertainment-match-top"><strong>{match.name}</strong><span>{match.matchType?.toUpperCase() || "MATCH"}</span></div>
            <div className="entertainment-match-teams">{(match.teams || []).map((team) => <span key={team}>{team}</span>)}</div>
            <div className="entertainment-match-scores">{(match.score || []).map((innings, index) => <span key={innings.inning || index}><b>{innings.runs ?? "-"} / {innings.wickets ?? "-"}</b> <small>({innings.overs ?? "-"} ov)</small></span>)}</div>
            <p>{match.status || "Status unavailable"}{match.venue ? ` · ${match.venue}` : ""}</p>
            {streams.filter((stream) => stream.matchId === match.id).length > 0 && <div className="entertainment-match-watch">
              <strong>Watch this match</strong>
              {streams.filter((stream) => stream.matchId === match.id).map((stream) => <button type="button" key={stream.id} onClick={() => { const sources = streams.filter((item) => item.matchId === match.id); sourceQueueRef.current = sources; sourceIndexRef.current = sources.findIndex((item) => item.id === stream.id); setActiveProvider(stream.provider || "Selected provider"); setStreamUrl(stream.streamUrl); setPlayerError(""); setActiveTab("Sports"); setActiveStream(stream.streamUrl); }}>
                <Play size={13} /> {stream.provider || stream.name} · {stream.language}
              </button>)}
            </div>}
          </article>)}
          {feedState === "ready" && visibleMatches.length === 0 && <p className="entertainment-empty">No current matches reported by the provider.</p>}
          {feedState === "ready" && feedUpdatedAt && <p className="entertainment-feed-updated">Updated {new Date(feedUpdatedAt).toLocaleTimeString()}</p>}
        </div>}
        {section !== "Live" && <div className="entertainment-feature"><div className="entertainment-feature-icon"><Trophy size={30} /></div><div><span className="entertainment-kicker">MATCH DATA</span><h2>{section} feed</h2><p>The current-matches endpoint is connected first. Upcoming fixtures, historical results and series require their respective provider endpoints and will be added next.</p></div></div>}
        </>}
        {activeTab === "Sports" && <>
        <section className="entertainment-sport-filter" aria-label="Filter sports">{sports.map((sport) => <button type="button" key={sport} className={selectedSport === sport ? "active" : ""} onClick={() => setSelectedSport(sport)}>{sport}</button>)}</section>
        <section className="entertainment-stream-catalog" aria-label="Authorized live streams">
          <div><h2>Live sports channels</h2><p>{streamFeedState === "loading" ? "Loading provider catalogue..." : streamFeedState === "missing" ? "Connect a licensed or otherwise authorized streaming provider using ENTERTAINMENT_STREAMS_JSON." : streamFeedState === "error" ? "Stream catalogue unavailable. Retrying automatically." : streams.length ? `${visibleStreams.length} streams match your filters. Select a stream to play.` : "No authorized streams are currently configured."}</p></div>
          {streamFeedState === "ready" && streams.length > 0 && <div className="entertainment-stream-filters"><label>Language <select value={selectedLanguage} onChange={(event) => setSelectedLanguage(event.target.value)}>{streamLanguages.map((language) => <option key={language}>{language}</option>)}</select></label></div>}
          {streamFeedState === "ready" && streams.length > 0 && <div className="entertainment-stream-groups">
            {visibleStreamGroups.map((group) => <article className="entertainment-stream-group" key={group.matchId}>
              <div className="entertainment-stream-group-heading">
                <strong>{group.title}</strong>
                <small>{group.sport} · {group.sources.length} available source{group.sources.length === 1 ? "" : "s"}</small>
              </div>
              <div className="entertainment-stream-list">
                {group.sources.map((stream, index) => <button type="button" key={stream.id} onClick={() => { sourceQueueRef.current = group.sources; sourceIndexRef.current = group.sources.findIndex((item) => item.id === stream.id); setActiveProvider(stream.provider || "Selected provider"); setStreamUrl(stream.streamUrl); setPlayerError(""); setActiveStream(stream.streamUrl); }}>
                  <span><strong>{stream.provider || `Server ${index + 1}`}</strong><small>{stream.language} · {stream.format || "Auto"}</small></span><Play size={16} />
                </button>)}
              </div>
            </article>)}
            {visibleStreamGroups.length === 0 && <p className="entertainment-empty">No streams match these filters.</p>}
          </div>}
        </section>
        <div className="entertainment-player">
          <div className="entertainment-player-screen"><video ref={videoRef} controls playsInline preload="metadata" aria-label="Live sports stream" className={activeStream ? "is-active" : "is-idle"} onError={() => advanceStreamSource("The stream could not be loaded. Verify provider permissions, CORS and stream availability.")} />{!activeStream && <div className="entertainment-player-placeholder"><span className="entertainment-player-symbol"><Play size={27} fill="currentColor" /></span><strong>Live sports player</strong><span>Select a channel or connect an authorized HLS, DASH or direct video stream</span></div>}</div>
          <div className="entertainment-stream-form"><label htmlFor="cricfy-stream-url">Authorized stream URL</label><div className="entertainment-stream-controls"><input id="cricfy-stream-url" type="url" value={streamUrl} onChange={(event) => setStreamUrl(event.target.value)} placeholder="https://your-authorized-provider.example/live/stream.m3u8" /><button type="button" onClick={playStream}><Play size={15} /> Play stream</button>{activeStream && <button type="button" className="entertainment-stop" onClick={() => { setActiveStream(""); setPlayerError(""); }}>Stop</button>}</div>
            {playerError && <p className="entertainment-player-error"><CircleAlert size={15} />{playerError}</p>}
            <p className="entertainment-stream-hint"><ShieldCheck size={14} /> Only use streams authorized for playback in this app. DRM and subscription controls are not bypassed.</p>{activeStream && <p className="entertainment-stream-hint">Current source: {activeProvider || "Selected stream"} · automatic fallback tries remaining configured sources for this event.</p>}</div>
        </div>}
        </>}
        {activeTab === "Categories" && <section className="cricfy-category-grid" aria-label="Browse categories">{["Sports", "News", "Discovery", "India", "Pakistan", "Bangladesh", "Kids", "Movies", "Music"].map((category) => <button type="button" key={category} onClick={() => setActiveTab("Sports")}><span>{category === "Sports" ? <Trophy size={18} /> : category === "Movies" ? <Clapperboard size={18} /> : <Tv size={18} />}</span>{category}</button>)}</section>}
      </section>
    </>
  );
}
function FilmInWorkspace() {
  const [section, setSection] = useState("Discover");
  const [query, setQuery] = useState("");
  const sections = ["Discover", "Movies", "Series", "Watchlist"];
  const filteredSections = useMemo(() => sections.filter((item) => item.toLowerCase().includes(query.trim().toLowerCase())), [query]);
  return (
    <>
      <section className="entertainment-intro">
        <div><span className="entertainment-kicker">STREAMING DISCOVERY</span><h1>Find something to watch.</h1><p>Explore movies and series across supported services and languages.</p></div>
        <div className="entertainment-search"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search movies, series..." aria-label="Search movies and series" /></div>
      </section>
      <section className="entertainment-controls"><nav aria-label="FilmIn sections">{sections.map((item) => <button type="button" key={item} className={section === item ? "active" : ""} onClick={() => setSection(item)}>{item}</button>)}</nav><label className="entertainment-language"><Languages size={16} /><select aria-label="Filter by language">{languages.map((item) => <option key={item}>{item}</option>)}</select></label></section>
      <section className="entertainment-content">
        <div className="entertainment-feature"><div className="entertainment-feature-icon"><Clapperboard size={30} /></div><div><span className="entertainment-kicker">FILMIN WEB</span><h2>Your streaming library, in one workspace.</h2><p>The catalogue and provider connections can be added here. Playback requires an authorized web source.</p></div></div>
        <div className="entertainment-category-grid">{filteredSections.map((item) => <button type="button" key={item} className="entertainment-category-card" onClick={() => setSection(item)}><span><Clapperboard size={20} /></span><strong>{item}</strong><small>Browse supported catalogue</small></button>)}</div>
      </section>
    </>
  );
}

export default function EntertainmentWorkspace({ onBack }: { onBack: () => void }) {
  const [mode, setMode] = useState<EntertainmentMode>("cricfy");
  return (
    <section className="entertainment-page">
      <header className="entertainment-header">
        <button className="entertainment-back" type="button" onClick={onBack}><ArrowLeft size={17} /> Back to SmartPDF</button>
        <div className="entertainment-brand"><span className="entertainment-brand-mark"><Tv size={19} /></span><div><strong>SmartPDF Entertainment</strong><small>FilmIn · Cricfy workspace</small></div></div>
        <span className="entertainment-status"><ShieldCheck size={14} /> Web integration</span>
      </header>
      <section className="entertainment-switcher" aria-label="Entertainment modules">
        <button type="button" className={mode === "filmin" ? "selected" : ""} onClick={() => setMode("filmin")}><Clapperboard size={19} /><span><strong>FilmIn</strong><small>Movies &amp; series</small></span></button>
        <button type="button" className={mode === "cricfy" ? "selected" : ""} onClick={() => setMode("cricfy")}><Trophy size={19} /><span><strong>Cricfy</strong><small>Multi-sport live video</small></span></button>
      </section>
      {mode === "cricfy" ? <CricfyWorkspace /> : <FilmInWorkspace />}
      <footer className="entertainment-footer">Live match feeds and playback require provider-authorized integrations. APKs are reference material and are not executed by this web workspace.</footer>
    </section>
  );
}
