import type { CricketMatch } from "../types/cricfy";

interface MatchCardProps {
  match: CricketMatch;
  onWatch: (match: CricketMatch) => void;
}

export default function MatchCard({ match, onWatch }: MatchCardProps) {
  return (
    <article className="cricfy-card cricfy-match-card">
      <div className="cricfy-card-top">
        <span className="cricfy-category">{match.sport}</span>
        <span className="cricfy-status">
          {match.isSample ? "[SAMPLE]" : match.status.toUpperCase()}
        </span>
      </div>

      <h3>{match.title}</h3>

      {match.competition && <p>{match.competition}</p>}

      <div className="cricfy-teams">
        {match.teams.map((team) => (
          <span key={team}>{team}</span>
        ))}
      </div>

      <p className="cricfy-muted">
        {match.venue || "Venue information unavailable"}
      </p>

      <button
        type="button"
        className="cricfy-button cricfy-button-primary"
        onClick={() => onWatch(match)}
        disabled={match.streams.length === 0}
      >
        {match.streams.length > 0 ? "Watch options" : "No stream available"}
      </button>
    </article>
  );
}
