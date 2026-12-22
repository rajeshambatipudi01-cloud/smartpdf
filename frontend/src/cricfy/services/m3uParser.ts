import type {
  CricfyChannel,
  StreamFormat,
  StreamLink,
} from "../types/cricfy";

function getAttribute(line: string, name: string): string {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = line.match(new RegExp(`${escaped}="([^"]*)"`));
  return match?.[1]?.trim() || "";
}

function detectFormat(url: string): StreamFormat {
  const path = url.split("?")[0].toLowerCase();

  if (path.endsWith(".m3u8")) return "hls";
  if (path.endsWith(".mpd")) return "dash";
  if (path.endsWith(".mp4")) return "mp4";

  return "unknown";
}

export function parseM3U(content: string): CricfyChannel[] {
  if (!content.trim().startsWith("#EXTM3U")) {
    throw new Error("Invalid M3U playlist. Missing #EXTM3U header.");
  }

  const lines = content.split(/\r?\n/).map((line) => line.trim());
  const channels: CricfyChannel[] = [];

  let metadata = "";

  for (const line of lines) {
    if (!line) continue;

    if (line.startsWith("#EXTINF:")) {
      metadata = line;
      continue;
    }

    if (line.startsWith("#")) continue;

    if (!metadata) continue;

    let parsedUrl: URL;

    try {
      parsedUrl = new URL(line);
    } catch {
      metadata = "";
      continue;
    }

    if (!["http:", "https:"].includes(parsedUrl.protocol)) {
      metadata = "";
      continue;
    }

    const name = metadata.split(",").slice(1).join(",").trim()
      || getAttribute(metadata, "tvg-name")
      || "Unnamed channel";

    const id = `playlist-${channels.length + 1}`;
    const stream: StreamLink = {
      id: `${id}-stream`,
      name,
      url: parsedUrl.toString(),
      format: detectFormat(parsedUrl.toString()),
      language: getAttribute(metadata, "tvg-language") || "Unknown",
    };

    channels.push({
      id,
      name,
      category: getAttribute(metadata, "group-title") || "Other",
      language: stream.language || "Unknown",
      logo: getAttribute(metadata, "tvg-logo") || undefined,
      streams: [stream],
      isSample: false,
    });

    metadata = "";
  }

  return channels;
}
