export type CricfySport =
  | "Cricket"
  | "Football"
  | "Basketball"
  | "Hockey"
  | "Other";

export type StreamFormat = "hls" | "dash" | "mp4" | "unknown";

export type MatchStatus = "live" | "upcoming" | "completed" | "sample";

export interface StreamLink {
  id: string;
  name: string;
  provider?: string;
  url: string;
  format: StreamFormat;
  language?: string;
  quality?: string;
}

export interface CricketMatch {
  id: string;
  title: string;
  sport: CricfySport;
  competition?: string;
  teams: string[];
  status: MatchStatus;
  startTime?: string;
  venue?: string;
  streams: StreamLink[];
  isSample: boolean;
}

export interface CricfyChannel {
  id: string;
  name: string;
  category: string;
  language: string;
  logo?: string;
  streams: StreamLink[];
  isSample: boolean;
}

export interface CricfyPlaylist {
  id: string;
  name: string;
  channels: CricfyChannel[];
  importedAt: number;
  source: "file" | "url";
}

export interface CatalogResult {
  matches: CricketMatch[];
  channels: CricfyChannel[];
  updatedAt?: string;
}

export interface StreamCatalogProvider {
  getCatalog(): Promise<CatalogResult>;
}

export interface FavoriteState {
  matchIds: string[];
  channelIds: string[];
}

export interface DrmConfiguration {
  type: "widevine" | "playready" | "fairplay";
  licenseUrl: string;
  authorizationRequired: boolean;
}
