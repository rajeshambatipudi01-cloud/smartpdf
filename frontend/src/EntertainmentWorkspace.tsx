import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft, CalendarDays, Clapperboard, Languages, Play, Radio,
  Search, ShieldCheck, Trophy, Tv, Video, CircleAlert,
} from "lucide-react";
import "./EntertainmentWorkspace.css";

type EntertainmentMode = "filmin" | "cricfy";
type CricketSection = "Live" | "Upcoming" | "Results" | "Series";

const languages = ["All languages", "Telugu", "Hindi", "English", "Tamil", "Malayalam", "Kannada"];

type CricketInnings = { inning?: string; runs?: number; wickets?: number; overs?: number };
type CricketMatch = {
  id: string; name: string; matchType?: string; status?: string; venue?: string;
  date?: string; dateTimeGMT?: string; teams?: string[]; score?: CricketInnings[];
};

function CricfyWorkspace() {
  const [section, setSection] = useState<CricketSection>("Live");
  const [streamUrl, setStreamUrl] = useState("");
  const [activeStream, setActiveStream] = useState("");
  const [playerError, setPlayerError] = useState("");
  const [query, setQuery] = useState("");

  const sections: CricketSection[] = ["Live", "Upcoming", "Results", "Series"];
  const normalizedUrl = (value: string) => {
    try {
      const url = new URL(value.trim());
      return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : "";
    } catch {
      return "";
    }
  };

  const playStream = () => {
    const validUrl = normalizedUrl(streamUrl);
    if (!validUrl) {
      setPlayerError("Enter a valid HTTP or HTTPS stream URL from a provider you are authorized to use.");
      return;
    }
    setPlayerError("");
    setActiveStream(validUrl);
  };

  return (
    <>
      <section className="entertainment-intro">
        <div>
          <span className="entertainment-kicker">CRICKET CENTRE</span>
          <h1>Live cricket, in one place.</h1>
          <p>Open a supported cricket stream, or connect a permitted live-score and fixture feed.</p>
        </div>
        <div className="entertainment-search">
          <Search size={17} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search teams or matches..." aria-label="Search cricket" />
        </div>
      </section>

      <section className="entertainment-controls">
        <nav aria-label="Cricfy sections">
          {sections.map((item) => <button type="button" key={item} className={section === item ? "active" : ""} onClick={() => setSection(item)}>{item}</button>)}
        </nav>
        <span className="entertainment-date"><CalendarDays size={15} /> Cricket centre</span>
      </section>

      <section className="entertainment-content">
        <div className="entertainment-section-heading">
          <div><h2>{section === "Live" ? "Live matches" : section === "Upcoming" ? "Upcoming matches" : section === "Results" ? "Recent results" : "Cricket series"}</h2><p>Live match data is not connected yet. No sample scores are being presented as real.</p></div>
          <span className="entertainment-date"><Radio size={15} /> Feed not connected</span>
        </div>
        <div className="entertainment-feature">
          <div className="entertainment-feature-icon"><Trophy size={30} /></div>
          <div>
            <span className="entertainment-kicker">MATCH DATA CONNECTION</span>
            <h2>{section} scoreboard and match centre</h2>
            <p>Connect a licensed cricket data API to populate real teams, scores, overs, fixtures, results and series. This screen deliberately does not invent match information.</p>
          </div>
        </div>

        <div className="entertainment-player">
          <div className="entertainment-player-screen">
            {activeStream ? (
              <video key={activeStream} controls autoPlay playsInline onError={() => setPlayerError("This browser could not play the supplied stream. The format may require an HLS/DASH playback adapter or provider-supported embed.")} src={activeStream} />
            ) : (
              <>
                <span className="entertainment-player-symbol"><Play size={27} fill="currentColor" /></span>
                <strong>Live cricket player</strong>
                <span>Connect an authorized stream to start playback</span>
              </>
            )}
          </div>
          <div className="entertainment-stream-form">
            <label htmlFor="cricfy-stream-url">Authorized stream URL</label>
            <div className="entertainment-stream-controls">
              <input id="cricfy-stream-url" type="url" value={streamUrl} onChange={(event) => setStreamUrl(event.target.value)} placeholder="https://provider.example/live/stream.m3u8" />
              <button type="button" onClick={playStream}><Play size={15} /> Play stream</button>
              {activeStream && <button type="button" className="entertainment-stop" onClick={() => { setActiveStream(""); setPlayerError(""); }}>Stop</button>}
            </div>
            {playerError && <p className="entertainment-player-error"><CircleAlert size={15} />{playerError}</p>}
            <p className="entertainment-stream-hint"><ShieldCheck size={14} /> Use only streams supplied by a provider that authorizes playback in this app. This player does not remove DRM or subscription checks.</p>
          </div>
        </div>

        <div className="entertainment-category-grid">
          {sections.filter((item) => item.toLowerCase().includes(query.toLowerCase())).map((item) => (
            <button type="button" key={item} className="entertainment-category-card" onClick={() => setSection(item)}>
              <span>{item === "Live" ? <Video size={20} /> : <Trophy size={20} />}</span>
              <strong>{item}</strong><small>{item === "Live" ? "Live match centre" : item === "Upcoming" ? "Fixtures and schedules" : item === "Results" ? "Completed matches" : "Tournament information"}</small>
            </button>
          ))}
        </div>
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
        <button type="button" className={mode === "cricfy" ? "selected" : ""} onClick={() => setMode("cricfy")}><Trophy size={19} /><span><strong>Cricfy</strong><small>Live cricket</small></span></button>
      </section>
      {mode === "cricfy" ? <CricfyWorkspace /> : <FilmInWorkspace />}
      <footer className="entertainment-footer">Live match feeds and playback require provider-authorized integrations. APKs are reference material and are not executed by this web workspace.</footer>
    </section>
  );
}
