import test from "node:test";
import assert from "node:assert/strict";
import { extractAuthorizedManifestCandidates } from "./puppeteer-inspector.js";

test("extracts only HTTPS manifests on the provider allowlist", () => {
  const html = [
    '<video src="https://media.provider.test/live/index.m3u8"></video>',
    '<script>const playlist = "https://outside.test/blocked.m3u8";</script>',
    '<source src="http://media.provider.test/insecure.m3u8">',
  ].join("");
  assert.deepEqual(
    extractAuthorizedManifestCandidates(html, "https://provider.test/watch", ["provider.test", "media.provider.test"]),
    ["https://media.provider.test/live/index.m3u8"],
  );
});

test("does not return signed or tokenized manifest URLs", () => {
  const html = '<script>const url="https://media.provider.test/live.m3u8?token=secret";</script>';
  assert.deepEqual(
    extractAuthorizedManifestCandidates(html, "https://provider.test/watch", ["provider.test"]),
    [],
  );
});

test("resolves relative manifests against the authorized provider page", () => {
  const html = '<video src="/hls/event.m3u8"></video>';
  assert.deepEqual(
    extractAuthorizedManifestCandidates(html, "https://provider.test/watch", ["provider.test"]),
    ["https://provider.test/hls/event.m3u8"],
  );
});
