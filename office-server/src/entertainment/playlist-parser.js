const MAX_PLAYLIST_BYTES = 2 * 1024 * 1024;
const MAX_ENTRIES = 500;

function parseAttributes(value = "") {
  const attributes = {};
  const pattern = /([\w-]+)=("([^"]*)"|([^,]*))/g;
  let match;
  while ((match = pattern.exec(value)) !== null) {
    attributes[match[1].toLowerCase()] = (match[3] ?? match[4] ?? "").trim();
  }
  return attributes;
}

function resolvePlaylistUrl(rawUrl, baseUrl) {
  const parsed = new URL(rawUrl.trim(), baseUrl);
  if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) {
    throw new Error("Playlist entries must be HTTP(S) URLs without embedded credentials.");
  }
  return parsed.toString();
}

/**
 * Parse a provider-authorized M3U/M3U8 catalogue.
 * This parser does not fetch pages, discover hidden player requests, or bypass access controls.
 */
export function parseAuthorizedM3U(input, { baseUrl, provider, sport = "cricket" } = {}) {
  if (typeof input !== "string" || Buffer.byteLength(input, "utf8") > MAX_PLAYLIST_BYTES) {
    throw new Error("Playlist must be text smaller than 2 MB.");
  }
  if (!baseUrl || !provider) throw new Error("A provider name and source URL are required.");
  const sourceUrl = new URL(baseUrl);
  if (!["http:", "https:"].includes(sourceUrl.protocol) || sourceUrl.username || sourceUrl.password) {
    throw new Error("Playlist source must be an HTTP(S) URL without embedded credentials.");
  }

  const lines = input.replace(/^\uFEFF/, "").split(/\r?\n/);
  if (!lines[0]?.trim().startsWith("#EXTM3U")) {
    throw new Error("Invalid M3U playlist: missing #EXTM3U header.");
  }

  const entries = [];
  let pending = null;
  for (const rawLine of lines.slice(1)) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith("#EXTINF:")) {
      const comma = line.indexOf(",");
      const metadata = comma >= 0 ? line.slice(8, comma) : line.slice(8);
      const title = comma >= 0 ? line.slice(comma + 1).trim() : "";
      pending = { ...parseAttributes(metadata), title };
      continue;
    }
    if (line.startsWith("#")) continue;
    if (!pending) continue;

    const streamUrl = resolvePlaylistUrl(line, sourceUrl);
    const title = pending.title || pending["tvg-name"] || "Provider channel";
    const idSeed = pending["tvg-id"] || streamUrl;
    entries.push({
      id: Buffer.from(idSeed).toString("base64url").slice(0, 120),
      name: title.slice(0, 160),
      matchId: pending["tvg-id"] || title.slice(0, 160),
      streamUrl,
      provider: String(provider).slice(0, 120),
      sport: ["cricket", "football", "basketball", "hockey"].includes(String(sport).toLowerCase()) ? String(sport).toLowerCase() : "cricket",
      language: (pending["tvg-language"] || "Unknown").slice(0, 60),
      format: /\.mpd(?:$|\?)/i.test(streamUrl) ? "dash" : "hls",
      eventStatus: "catalogue",
      group: (pending["group-title"] || "General").slice(0, 100),
    });
    pending = null;
    if (entries.length >= MAX_ENTRIES) break;
  }
  return entries;
}

export { MAX_ENTRIES, MAX_PLAYLIST_BYTES };
