import { useMemo, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  Clapperboard,
  Languages,
  Play,
  Radio,
  Search,
  ShieldCheck,
  Trophy,
  Tv,
} from "lucide-react";
import "./EntertainmentWorkspace.css";

type EntertainmentMode = "filmin" | "cricfy";

const languages = ["All languages", "Telugu", "Hindi", "English", "Tamil", "Malayalam", "Kannada"];

export default function EntertainmentWorkspace({ onBack }: { onBack: () => void }) {
  const [mode, setMode] = useState<EntertainmentMode>("filmin");
  const [language, setLanguage] = useState("All languages");
  const [query, setQuery] = useState("");
  const [section, setSection] = useState("Discover");

  const sections = mode === "filmin"
    ? ["Discover", "Movies", "Series", "Watchlist"]
    : ["Live", "Upcoming", "Results", "Series"];

  const filteredSections = useMemo(
    () => sections.filter((item) => item.toLowerCase().includes(query.trim().toLowerCase())),
    [query, mode],
  );

  return (
    <section className="entertainment-page">
      <header className="entertainment-header">
        <button className="entertainment-back" type="button" onClick={onBack}>
          <ArrowLeft size={17} /> Back to SmartPDF
        </button>
        <div className="entertainment-brand">
          <span className="entertainment-brand-mark"><Tv size={19} /></span>
          <div><strong>SmartPDF Entertainment</strong><small>FilmIn · Cricfy workspace</small></div>
        </div>
        <span className="entertainment-status"><ShieldCheck size={14} /> Web integration</span>
      </header>

      <section className="entertainment-switcher" aria-label="Entertainment modules">
        <button type="button" className={mode === "filmin" ? "selected" : ""} onClick={() => { setMode("filmin"); setSection("Discover"); setQuery(""); }}>
          <Clapperboard size={19} /><span><strong>FilmIn</strong><small>Movies & series</small></span>
        </button>
        <button type="button" className={mode === "cricfy" ? "selected" : ""} onClick={() => { setMode("cricfy"); setSection("Live"); setQuery(""); }}>
          <Trophy size={19} /><span><strong>Cricfy</strong><small>Cricket hub</small></span>
        </button>
      </section>

      <section className="entertainment-intro">
        <div>
          <span className="entertainment-kicker">{mode === "filmin" ? "STREAMING DISCOVERY" : "CRICKET CENTRE"}</span>
          <h1>{mode === "filmin" ? "Find something to watch." : "Follow the game."}</h1>
          <p>{mode === "filmin"
            ? "Explore movies and series across supported services and languages."
            : "Explore live match coverage, fixtures, results and score information."}</p>
        </div>
        <div className="entertainment-search">
          <Search size={17} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={mode === "filmin" ? "Search movies, series..." : "Search teams, matches..."} aria-label="Search entertainment" />
        </div>
      </section>

      <section className="entertainment-controls">
        <nav aria-label={mode === "filmin" ? "FilmIn sections" : "Cricfy sections"}>
          {sections.map((item) => (
            <button type="button" key={item} className={section === item ? "active" : ""} onClick={() => setSection(item)}>{item}</button>
          ))}
        </nav>
        <label className="entertainment-language"><Languages size={16} />
          <select value={language} onChange={(event) => setLanguage(event.target.value)} aria-label="Filter by language">
            {languages.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
      </section>

      <section className="entertainment-content">
        <div className="entertainment-feature">
          <div className="entertainment-feature-icon">{mode === "filmin" ? <Clapperboard size={30} /> : <Radio size={30} />}</div>
          <div>
            <span className="entertainment-kicker">{mode === "filmin" ? "FILMIN WEB" : "CRICFY WEB"}</span>
            <h2>{mode === "filmin" ? "Your streaming library, in one workspace." : "Cricket coverage in one workspace."}</h2>
            <p>{mode === "filmin"
              ? "The catalogue and provider connections can be added here. Playback appears in this workspace when an authorized web source supports embedding."
              : "Live score feeds, fixtures and match information can be connected here. Live video requires a provider-authorized web playback source."}</p>
          </div>
        </div>

        <div className="entertainment-player">
          <div className="entertainment-player-screen">
            <span className="entertainment-player-symbol"><Play size={27} fill="currentColor" /></span>
            <strong>In-app player workspace</strong>
            <span>Playback is not connected yet</span>
          </div>
          <div className="entertainment-player-note">
            <ShieldCheck size={17} />
            <p>Only provider-authorized streams and supported embeds will be played here. No APK stream extraction or DRM bypass is used.</p>
          </div>
        </div>

        <div className="entertainment-section-heading">
          <div><h2>{mode === "filmin" ? "Browse FilmIn" : "Explore Cricfy"}</h2><p>{language === "All languages" ? "Choose a section to continue." : `Language filter: ${language}`}</p></div>
          {mode === "cricfy" && <span className="entertainment-date"><CalendarDays size={15} /> Match schedule</span>}
        </div>
        <div className="entertainment-category-grid">
          {filteredSections.map((item) => (
            <button type="button" key={item} className="entertainment-category-card" onClick={() => setSection(item)}>
              <span>{mode === "filmin" ? <Clapperboard size={20} /> : <Trophy size={20} />}</span>
              <strong>{item}</strong>
              <small>{mode === "filmin" ? "Browse supported catalogue" : "View cricket information"}</small>
            </button>
          ))}
          {filteredSections.length === 0 && <p className="entertainment-empty">No sections match this search.</p>}
        </div>
      </section>
      <footer className="entertainment-footer">FilmIn and Cricfy are separate reference applications. Their APKs are not executed by this web workspace.</footer>
    </section>
  );
}
