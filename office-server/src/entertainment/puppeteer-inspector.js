import { isIP } from "node:net";

const MAX_PAGE_BYTES = 3 * 1024 * 1024;
const MAX_CANDIDATES = 100;
const BLOCKED_QUERY_KEYS = /^(token|access_token|auth|authorization|sig|signature|key|api_key|expires|hdnea|policy|session)$/i;

function hostnameAllowed(hostname, allowedHosts) {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  return allowedHosts.some((entry) => {
    const allowed = entry.toLowerCase().replace(/^\*\./, "").replace(/\.$/, "");
    return host === allowed || host.endsWith("." + allowed);
  });
}

function isPublicHostname(hostname) {
  const host = hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) return false;
  if (isIP(hostname)) {
    if (hostname.includes(":")) {
      const normalized = hostname.toLowerCase();
      return normalized !== "::1" && !normalized.startsWith("fc") && !normalized.startsWith("fd") && !normalized.startsWith("fe80:");
    }
    const [a, b] = hostname.split(".").map(Number);
    return !(a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224);
  }
  return true;
}

function safeManifestUrl(raw, baseUrl, allowedHosts) {
  try {
    const url = new URL(raw, baseUrl);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    if (!isPublicHostname(url.hostname) || !hostnameAllowed(url.hostname, allowedHosts)) return null;
    if ([...url.searchParams.keys()].some((key) => BLOCKED_QUERY_KEYS.test(key))) return null;
    return /\.m3u8$/i.test(url.pathname) ? url.toString() : null;
  } catch {
    return null;
  }
}

export function extractAuthorizedManifestCandidates(html, baseUrl, allowedHosts) {
  const found = new Set();
  const pattern = /https?:\/\/[^\s"'<>\\]+\.m3u8(?:\?[^\s"'<>\\]*)?|\/[\w./?&=%+-]+\.m3u8(?:\?[^\s"'<>\\]*)?/gi;
  for (const match of html.matchAll(pattern)) {
    const candidate = match[0].replaceAll("\\/", "/").replaceAll("\\u0026", "&");
    const safe = safeManifestUrl(candidate, baseUrl, allowedHosts);
    if (safe) found.add(safe);
    if (found.size >= MAX_CANDIDATES) break;
  }
  return [...found];
}

/**
 * Inspect a provider-owned page that the operator is authorized to access.
 * This intentionally does not inspect browser network traffic, extract session
 * tokens, automate sign-in, or circumvent DRM/paywalls/geographic controls.
 */
export async function inspectAuthorizedProviderPage(targetUrl, {
  allowedHosts = [],
  timeoutMs = 20000,
  waitMs = 1500,
} = {}) {
  if (!Array.isArray(allowedHosts) || allowedHosts.length === 0) {
    throw new Error("Configure PUPPETEER_ALLOWED_HOSTS with provider-authorized hostnames.");
  }
  const target = new URL(targetUrl);
  if (target.protocol !== "https:" || target.username || target.password ||
      !isPublicHostname(target.hostname) || !hostnameAllowed(target.hostname, allowedHosts)) {
    throw new Error("Target must be an HTTPS page on an explicitly allowed public provider host.");
  }

  const { default: puppeteer } = await import("puppeteer");
  const browser = await puppeteer.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  try {
    const page = await browser.newPage();
    await page.setRequestInterception(true);
    page.on("request", (request) => {
      try {
        const requestUrl = new URL(request.url());
        const permitted = requestUrl.protocol === "https:" &&
          isPublicHostname(requestUrl.hostname) &&
          hostnameAllowed(requestUrl.hostname, allowedHosts);
        if (permitted) void request.continue();
        else void request.abort("blockedbyclient");
      } catch {
        void request.abort("blockedbyclient");
      }
    });

    await page.goto(target.toString(), { waitUntil: "domcontentloaded", timeout: timeoutMs });
    if (waitMs > 0) await new Promise((resolve) => setTimeout(resolve, Math.min(waitMs, 5000)));
    const html = await page.content();
    if (Buffer.byteLength(html, "utf8") > MAX_PAGE_BYTES) {
      throw new Error("Provider page exceeded the 3 MB inspection limit.");
    }
    const finalUrl = page.url();
    const final = new URL(finalUrl);
    if (!hostnameAllowed(final.hostname, allowedHosts) || final.protocol !== "https:") {
      throw new Error("Provider page redirected outside the authorized host allowlist.");
    }
    return {
      providerPage: finalUrl,
      candidates: extractAuthorizedManifestCandidates(html, finalUrl, allowedHosts),
      inspectedAt: new Date().toISOString(),
    };
  } finally {
    await browser.close();
  }
}

export { MAX_CANDIDATES, MAX_PAGE_BYTES };
