import type {
  CatalogResult,
  CricketMatch,
  CricfyChannel,
  StreamCatalogProvider,
} from "../types/cricfy";

const MUX_SAMPLE_HLS = "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8";
const APPLE_SAMPLE_HLS = "https://apple.com/videos/streaming/examples/img_bipbop_adv_example_fmp4/master.m3u8";

const sampleMatches: CricketMatch[] = [
  {
    id: "sample-cricket-1",
    title: "Sample Cricket Fixture",
    sport: "Cricket",
    competition: "Demo T20 Exhibition [SAMPLE]",
    teams: ["Team A (Sample)", "Team B (Sample)"],
    status: "sample",
    venue: "Demo Stadium • Royalty-free test feed",
    isSample: true,
    streams: [
      {
        id: "cric-stream-1",
        name: "Server 1 • HLS Adaptive [SAMPLE]",
        provider: "Mux Public Test Stream",
        url: MUX_SAMPLE_HLS,
        format: "hls",
        language: "English",
        quality: "1080p",
      },
      {
        id: "cric-stream-2",
        name: "Server 2 • Backup Feed [SAMPLE]",
        provider: "Apple Public Test Stream",
        url: APPLE_SAMPLE_HLS,
        format: "hls",
        language: "English",
        quality: "720p",
      },
    ],
  },
  {
    id: "sample-football-1",
    title: "Sample Football Fixture",
    sport: "Football",
    competition: "Demo Champions Cup [SAMPLE]",
    teams: ["Club A (Sample)", "Club B (Sample)"],
    status: "sample",
    venue: "Demo Arena • Royalty-free test feed",
    isSample: true,
    streams: [
      {
        id: "foot-stream-1",
        name: "Server 1 • Main HLS [SAMPLE]",
        provider: "Mux Public Test Stream",
        url: MUX_SAMPLE_HLS,
        format: "hls",
        language: "English",
        quality: "1080p",
      },
    ],
  },
];

const sampleChannels: CricfyChannel[] = [
  {
    id: "sample-channel-1",
    name: "Sample Sports Channel [SAMPLE]",
    category: "Sports",
    language: "English",
    isSample: true,
    streams: [
      {
        id: "ch-1-s1",
        name: "Primary HLS Feed [SAMPLE]",
        provider: "Mux Public Test Stream",
        url: MUX_SAMPLE_HLS,
        format: "hls",
        language: "English",
        quality: "1080p",
      },
    ],
  },
  {
    id: "sample-channel-2",
    name: "Sample Cricket Channel [SAMPLE]",
    category: "Cricket",
    language: "Hindi / English",
    isSample: true,
    streams: [
      {
        id: "ch-2-s1",
        name: "Primary HLS Feed [SAMPLE]",
        provider: "Apple Public Test Stream",
        url: APPLE_SAMPLE_HLS,
        format: "hls",
        language: "English",
        quality: "720p",
      },
    ],
  },
];

export class ApiStreamCatalogProvider implements StreamCatalogProvider {
  private readonly endpoint: string;

  constructor(endpoint = "/api/cricfy/catalog") {
    this.endpoint = endpoint;
  }

  async getCatalog(): Promise<CatalogResult> {
    const response = await fetch(this.endpoint, {
      headers: { Accept: "application/json" },
    });

    if (!response.ok) {
      throw new Error(`Cricfy catalogue request failed: ${response.status}`);
    }

    const payload = await response.json();

    if (!Array.isArray(payload.matches) || !Array.isArray(payload.channels)) {
      throw new Error("Invalid Cricfy catalogue response.");
    }

    return {
      matches: payload.matches,
      channels: payload.channels,
      updatedAt: payload.updatedAt,
    };
  }
}

export class SampleStreamCatalogProvider implements StreamCatalogProvider {
  async getCatalog(): Promise<CatalogResult> {
    return {
      matches: sampleMatches,
      channels: sampleChannels,
      updatedAt: new Date().toISOString(),
    };
  }
}

export const sampleCatalogProvider = new SampleStreamCatalogProvider();
export const apiCatalogProvider = new ApiStreamCatalogProvider();
