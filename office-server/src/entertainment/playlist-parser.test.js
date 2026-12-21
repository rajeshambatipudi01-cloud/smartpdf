import test from "node:test";
import assert from "node:assert/strict";
import { parseAuthorizedM3U } from "./playlist-parser.js";

test("parses authorized M3U entries and resolves relative URLs", () => {
  const playlist = [
    "#EXTM3U",
    '#EXTINF:-1 tvg-id="match-101" tvg-language="English" group-title="Cricket",Team A vs Team B',
    "/live/event.m3u8",
  ].join("\n");

  const result = parseAuthorizedM3U(playlist, {
    baseUrl: "https://media.example.test/catalog/index.m3u",
    provider: "Licensed Provider",
    sport: "cricket",
  });

  assert.equal(result.length, 1);
  assert.equal(result[0].name, "Team A vs Team B");
  assert.equal(result[0].matchId, "match-101");
  assert.equal(result[0].streamUrl, "https://media.example.test/live/event.m3u8");
  assert.equal(result[0].provider, "Licensed Provider");
  assert.equal(result[0].language, "English");
});

test("rejects playlists without the M3U header", () => {
  assert.throws(
    () => parseAuthorizedM3U("https://media.example.test/live.m3u8", {
      baseUrl: "https://media.example.test/catalog.m3u",
      provider: "Licensed Provider",
    }),
    /missing #EXTM3U header/,
  );
});

test("rejects non-HTTP playlist entries", () => {
  const playlist = "#EXTM3U\n#EXTINF:-1,Channel\njavascript:alert(1)";
  assert.throws(
    () => parseAuthorizedM3U(playlist, {
      baseUrl: "https://media.example.test/catalog.m3u",
      provider: "Licensed Provider",
    }),
    /HTTP\(S\) URLs/,
  );
});
