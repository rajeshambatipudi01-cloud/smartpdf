import "dotenv/config";
import express from "express";
import cors from "cors";
import multer from "multer";
import jwt from "jsonwebtoken";
import { randomUUID, createHash } from "node:crypto";
import { mkdir, readFile, writeFile, readdir, rename, rm, stat, copyFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = express();
const port = Number(process.env.PORT || 3001);
const root = path.dirname(fileURLToPath(import.meta.url));
const storageDir = path.resolve(process.env.OFFICE_STORAGE_DIR || path.join(root, "../storage"));
const documentServerUrl = process.env.DOCUMENT_SERVER_URL;
const documentServerSecret = process.env.DOCUMENT_SERVER_JWT_SECRET;
const appPublicUrl = process.env.APP_PUBLIC_URL;
const allowedOrigin = process.env.CORS_ORIGIN || "http://localhost:5173";

if (!documentServerUrl || !documentServerSecret || !appPublicUrl) {
  console.error("Missing DOCUMENT_SERVER_URL, DOCUMENT_SERVER_JWT_SECRET, or APP_PUBLIC_URL. Copy .env.example and configure them.");
  process.exit(1);
}
if (documentServerSecret.length < 32) {
  console.error("DOCUMENT_SERVER_JWT_SECRET must be at least 32 characters.");
  process.exit(1);
}

await mkdir(storageDir, { recursive: true });
app.use(cors({ origin: allowedOrigin }));
app.use("/plugins", express.static(path.resolve(root, "../plugins"), {
  setHeaders: (res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  }
}));
app.use(express.json({ limit: "2mb" }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, [".docx", ".xlsx", ".pptx", ".doc", ".xls", ".ppt", ".odt", ".ods", ".csv", ".rtf"].includes(ext));
  }
});

const metaPath = (id) => path.join(storageDir, id, "metadata.json");
const dataPath = (id, name) => path.join(storageDir, id, name);
const safeName = (name) => path.basename(name).replace(/[^a-zA-Z0-9._ -]/g, "_").slice(0, 150) || "document";
async function getMeta(id) {
  if (!/^[a-f0-9-]{36}$/i.test(id)) return null;
  try { return JSON.parse(await readFile(metaPath(id), "utf8")); } catch { return null; }
}
async function saveMeta(meta) {
  await mkdir(path.dirname(metaPath(meta.id)), { recursive: true });
  await writeFile(metaPath(meta.id), JSON.stringify(meta, null, 2));
}
function editorType(name) {
  const ext = path.extname(name).toLowerCase();

  if ([".xlsx", ".xls", ".ods", ".csv"].includes(ext)) return "cell";
  if ([".pptx", ".ppt"].includes(ext)) return "slide";
  if ([".docx", ".doc", ".odt", ".rtf"].includes(ext)) return "word";

  return "unsupported";
}
function sign(payload) {
  return jwt.sign(payload, documentServerSecret, { algorithm: "HS256", expiresIn: "5m" });
}
function publicUrl(route) {
  return new URL(route, appPublicUrl.endsWith("/") ? appPublicUrl : appPublicUrl + "/").toString();
}


const cricketApiKey = process.env.CRICKET_API_KEY;
let cricketCache = { expiresAt: 0, payload: null };

app.get("/api/cricket/current-matches", async (_req, res) => {
  if (!cricketApiKey) {
    return res.status(503).json({
      error: "Cricket data provider is not configured.",
      code: "CRICKET_API_KEY_MISSING",
    });
  }

  if (cricketCache.payload && Date.now() < cricketCache.expiresAt) {
    res.set("Cache-Control", "private, max-age=20");
    return res.json({ ...cricketCache.payload, cached: true });
  }

  try {
    const endpoint = new URL("https://api.cricapi.com/v1/currentMatches");
    endpoint.searchParams.set("apikey", cricketApiKey);
    endpoint.searchParams.set("offset", "0");

    const response = await fetch(endpoint, { signal: AbortSignal.timeout(12000) });
    if (!response.ok) {
      console.error("[Cricket API] Provider returned HTTP", response.status);
      return res.status(502).json({ error: "Cricket data provider request failed." });
    }

    const payload = await response.json();
    if (payload?.status !== "success" || !Array.isArray(payload.data)) {
      console.error("[Cricket API] Provider returned an unsuccessful or unexpected response.");
      return res.status(502).json({ error: "Cricket data provider returned an invalid response." });
    }

    const matches = payload.data.map((match) => ({
      id: match.id,
      name: match.name,
      matchType: match.matchType,
      status: match.status,
      venue: match.venue,
      date: match.date,
      dateTimeGMT: match.dateTimeGMT,
      teams: Array.isArray(match.teams) ? match.teams : [],
      score: Array.isArray(match.score) ? match.score.map((innings) => ({
        inning: innings.inning,
        runs: innings.r,
        wickets: innings.w,
        overs: innings.o,
      })) : [],
    }));

    const result = {
      matches,
      total: matches.length,
      provider: "CricketData.org",
      updatedAt: new Date().toISOString(),
      info: payload.info ? {
        hitsToday: payload.info.hitsToday,
        hitsLimit: payload.info.hitsLimit,
      } : undefined,
    };
    cricketCache = { payload: result, expiresAt: Date.now() + 15 * 60_000 };
    res.set("Cache-Control", "private, max-age=20");
    return res.json(result);
  } catch (error) {
    console.error("[Cricket API] Request failed:", error.message);
    return res.status(502).json({ error: "Could not retrieve live cricket data." });
  }
});

const entertainmentStreamsHandler = (_req, res) => {
  const configured = process.env.ENTERTAINMENT_STREAMS_JSON;
  if (!configured) {
    return res.status(503).json({
      error: "Authorized entertainment stream provider is not configured.",
      code: "ENTERTAINMENT_STREAMS_NOT_CONFIGURED",
      streams: [],
    });
  }

  try {
    const entries = JSON.parse(configured);
    if (!Array.isArray(entries) || entries.length > 200) {
      throw new Error("ENTERTAINMENT_STREAMS_JSON must be an array of at most 200 streams.");
    }

    const streams = entries.map((entry) => {
      if (!entry || typeof entry !== "object") throw new Error("Invalid stream entry.");
      const { id, name, matchId, streamUrl, provider, format, sport, language, eventStatus } = entry;
      if (![id, name, matchId, streamUrl, provider, sport, language].every((value) => typeof value === "string" && value.trim())) {
        throw new Error("Each stream requires id, name, matchId, streamUrl, provider, sport and language.");
      }
      const parsedUrl = new URL(streamUrl);
      if (!["http:", "https:"].includes(parsedUrl.protocol) || parsedUrl.username || parsedUrl.password) {
        throw new Error("Stream URLs must be HTTP(S) URLs without embedded credentials.");
      }
      if (!["cricket", "football", "basketball", "hockey"].includes(sport.toLowerCase())) {
        throw new Error("Unsupported sport. Use cricket, football, basketball or hockey.");
      }
      return {
        id: id.slice(0, 120),
        name: name.slice(0, 160),
        matchId: matchId.slice(0, 160),
        streamUrl: parsedUrl.toString(),
        provider: provider.slice(0, 120),
        format: typeof format === "string" ? format.slice(0, 20) : "auto",
        sport: sport.toLowerCase(),
        language: language.slice(0, 60),
        eventStatus: typeof eventStatus === "string" ? eventStatus.slice(0, 40) : "live",
      };
    });

    res.set("Cache-Control", "private, no-store");
    return res.json({ streams, total: streams.length });
  } catch (error) {
    console.error("[Entertainment streams] Invalid provider configuration:", error.message);
    return res.status(500).json({ error: "Entertainment stream configuration is invalid.", streams: [] });
  }
};

app.get("/api/entertainment/streams", entertainmentStreamsHandler);
// Keep the earlier route available for existing Cricfy clients.
app.get("/api/cricket/streams", entertainmentStreamsHandler);

app.get("/api/health", (_req, res) => res.json({ status: "ok", service: "smartpdf-office-server" }));

// List all saved Office documents.
app.get("/api/documents", async (_req, res, next) => {
  try {
    const entries = await readdir(storageDir, { withFileTypes: true });
    const documents = [];

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;

      const meta = await getMeta(entry.name);
      if (!meta) continue;

      const type = editorType(meta.name);
      if (type === "unsupported" || type === "slide") continue;

      documents.push({
        id: meta.id,
        name: meta.name,
        size: meta.size,
        editorType: editorType(meta.name),
        createdAt: meta.createdAt,
        updatedAt: meta.updatedAt,
      });
    }

    documents.sort((a, b) =>
      new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );

    res.json({ documents, total: documents.length });
  } catch (error) {
    next(error);
  }
});


app.get("/api/documents/:id/status", async (req, res) => {
  try {
    const meta = await getMeta(req.params.id);
    if (!meta) {
      return res.status(404).json({ error: "Document not found." });
    }
    return res.json({
      id: meta.id,
      updatedAt: meta.updatedAt,
      size: meta.size,
    });
  } catch (error) {
    return res.status(500).json({ error: "Could not read document save status." });
  }
});

app.post("/api/documents", upload.single("file"), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "Choose a supported Office document." });
  const id = randomUUID();
  const name = safeName(req.file.originalname);
  await mkdir(path.join(storageDir, id), { recursive: true });
  await writeFile(dataPath(id, name), req.file.buffer);
  const meta = { id, name, size: req.file.size, contentType: req.file.mimetype, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  await saveMeta(meta);
  res.status(201).json({ id, name, size: meta.size, editorType: editorType(name) });
});



// Delete multiple saved Office documents.
app.post("/api/documents/bulk-delete", async (req, res) => {
  const ids = req.body?.ids;

  if (!Array.isArray(ids) || ids.length === 0 || ids.length > 100) {
    return res.status(400).json({ error: "Provide between 1 and 100 document IDs." });
  }

  if (ids.some((id) => typeof id !== "string" || !/^[a-f0-9-]{36}$/i.test(id))) {
    return res.status(400).json({ error: "One or more document IDs are invalid." });
  }

  const uniqueIds = [...new Set(ids)];
  const results = [];

  for (const id of uniqueIds) {
    const meta = await getMeta(id);
    if (!meta) {
      results.push({ id, deleted: false, reason: "Not found" });
      continue;
    }

    await rm(path.join(storageDir, meta.id), { recursive: true, force: false });
    results.push({ id, deleted: true });
  }

  res.json({
    deleted: results.filter((item) => item.deleted).length,
    results,
  });
});

// Rename a saved Office document without changing its ID.
app.patch("/api/documents/:id", async (req, res) => {
  const meta = await getMeta(req.params.id);
  if (!meta) return res.status(404).json({ error: "Document not found." });

  const requestedName = req.body?.name;
  if (typeof requestedName !== "string" || !requestedName.trim()) {
    return res.status(400).json({ error: "A document name is required." });
  }

  const name = safeName(requestedName.trim());
  if (path.extname(name).toLowerCase() !== path.extname(meta.name).toLowerCase()) {
    return res.status(400).json({ error: "Changing the file extension is not allowed." });
  }

  const oldPath = dataPath(meta.id, meta.name);
  const newPath = dataPath(meta.id, name);

  try {
    await stat(newPath);
    return res.status(409).json({ error: "A file with that name already exists." });
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  await rename(oldPath, newPath);
  meta.name = name;
  meta.updatedAt = new Date().toISOString();
  await saveMeta(meta);

  res.json({ id: meta.id, name: meta.name, size: meta.size, updatedAt: meta.updatedAt });
});

// Delete one saved Office document.
app.delete("/api/documents/:id", async (req, res) => {
  const meta = await getMeta(req.params.id);
  if (!meta) return res.status(404).json({ error: "Document not found." });

  await rm(path.join(storageDir, meta.id), { recursive: true, force: false });
  res.json({ success: true, id: meta.id });
});

app.get("/api/documents/:id/config", async (req, res) => {
  const meta = await getMeta(req.params.id);
  if (!meta) return res.status(404).json({ error: "Document not found." });
  const ext = path.extname(meta.name).slice(1).toLowerCase();
  const key = createHash("sha256").update(meta.id + ":" + meta.updatedAt).digest("hex");
  meta.editorKey = key;
  await saveMeta(meta);
  const config = {
    documentType: editorType(meta.name),
    document: {
      fileType: ext, key, title: meta.name,
      url: publicUrl(`api/documents/${meta.id}/download`),
      permissions: { edit: true, download: true, print: true, review: true, comment: true }
    },
    editorConfig: {
      mode: "edit",
      callbackUrl: publicUrl(`api/documents/${meta.id}/callback`),
      user: { id: "local-user", name: "SmartPDF User" },
      customization: { autosave: true, forcesave: true }
    }
  };
  if (config.documentType === "cell") {
    config.editorConfig.plugins = {
      pluginsData: [publicUrl("plugins/worksheet-manager/config.json")]
    };
  }
  config.token = sign(config);
  res.json(config);
});

// Version history: each saved callback stores an immutable copy of the previous file.
const versionsDir = (id) => path.join(storageDir, id, "versions");
async function createVersionSnapshot(meta, reason = "Autosave") {
  const sourcePath = dataPath(meta.id, meta.name);
  try { await stat(sourcePath); } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
  const id = randomUUID();
  const directory = versionsDir(meta.id);
  await mkdir(directory, { recursive: true });
  const fileName = `${id}${path.extname(meta.name)}`;
  const snapshotPath = path.join(directory, fileName);
  await copyFile(sourcePath, snapshotPath);
  const snapshot = {
    id,
    documentId: meta.id,
    name: meta.name,
    size: (await stat(snapshotPath)).size,
    createdAt: new Date().toISOString(),
    reason,
    fileName,
  };
  await writeFile(path.join(directory, `${id}.json`), JSON.stringify(snapshot, null, 2));
  return snapshot;
}

app.get("/api/documents/:id/versions", async (req, res) => {
  const meta = await getMeta(req.params.id);
  if (!meta) return res.status(404).json({ error: "Document not found." });
  try {
    const directory = versionsDir(meta.id);
    await mkdir(directory, { recursive: true });
    const entries = await readdir(directory);
    const versions = [];
    for (const entry of entries.filter((name) => name.endsWith(".json"))) {
      try { versions.push(JSON.parse(await readFile(path.join(directory, entry), "utf8"))); } catch {}
    }
    versions.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return res.json({ versions, total: versions.length });
  } catch (error) {
    console.error("[Office versions] Failed:", error.message);
    return res.status(500).json({ error: "Could not load version history." });
  }
});

// Restore an earlier snapshot. First preserve the current file as a recovery point.
app.post("/api/documents/:id/versions/:versionId/restore", async (req, res) => {
  try {
    const meta = await getMeta(req.params.id);
    if (!meta) return res.status(404).json({ error: "Document not found." });
    if (!/^[a-f0-9-]{36}$/i.test(req.params.versionId)) {
      return res.status(400).json({ error: "Invalid version ID." });
    }
    const directory = versionsDir(meta.id);
    const snapshotPath = path.join(directory, `${req.params.versionId}${path.extname(meta.name)}`);
    const snapshotMetaPath = path.join(directory, `${req.params.versionId}.json`);
    let snapshot;
    try { snapshot = JSON.parse(await readFile(snapshotMetaPath, "utf8")); }
    catch { return res.status(404).json({ error: "Version not found." }); }
    if (snapshot.documentId !== meta.id || snapshot.fileName !== path.basename(snapshotPath)) {
      return res.status(400).json({ error: "Version does not belong to this document." });
    }
    await createVersionSnapshot(meta, "Before restore");
    const bytes = await readFile(snapshotPath);
    await writeFile(dataPath(meta.id, meta.name), bytes);
    meta.size = bytes.length;
    meta.updatedAt = new Date().toISOString();
    delete meta.editorKey;
    await saveMeta(meta);
    return res.json({ success: true, restoredVersionId: snapshot.id, updatedAt: meta.updatedAt, size: meta.size });
  } catch (error) {
    console.error("[Office restore] Failed:", error.message);
    return res.status(500).json({ error: "Could not restore this document version." });
  }
});

// Request an ONLYOFFICE force-save while the editor remains open.
app.post("/api/documents/:id/force-save", async (req, res) => {
  try {
    const meta = await getMeta(req.params.id);
    if (!meta) return res.status(404).json({ error: "Document not found." });
    const key = meta.editorKey || createHash("sha256").update(meta.id + ":" + meta.updatedAt).digest("hex");
    const payload = { c: "forcesave", key };
    payload.token = sign(payload);
    const commandUrl = new URL("/command", documentServerUrl);
    const response = await fetch(commandUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000),
    });
    const result = await response.json();
    console.log("[Office force-save] Command response:", { httpStatus: response.status, errorCode: result?.error, key });
    if (!response.ok) return res.status(502).json({ error: "ONLYOFFICE command service failed.", errorCode: result?.error ?? null, details: result });
    if (result.error !== 0) return res.status(409).json({ error: "ONLYOFFICE could not force-save this document.", errorCode: result.error, details: result });
    return res.json({ accepted: true, errorCode: 0, key });
  } catch (error) {
    console.error("[Office force-save] Failed:", error.message);
    return res.status(502).json({ error: "Could not contact ONLYOFFICE command service." });
  }
});

// Create a separate copy of the latest version persisted in SmartPDF storage.
app.post("/api/documents/:id/copy", async (req, res) => {
  try {
    const source = await getMeta(req.params.id);
    if (!source) return res.status(404).json({ error: "Document not found." });
    const requestedName = req.body?.name;
    if (typeof requestedName !== "string" || !requestedName.trim()) {
      return res.status(400).json({ error: "A copy name is required." });
    }
    const name = safeName(requestedName.trim());
    if (path.extname(name).toLowerCase() !== path.extname(source.name).toLowerCase()) {
      return res.status(400).json({ error: "The copy must keep the original file extension." });
    }
    const id = randomUUID();
    const bytes = await readFile(dataPath(source.id, source.name));
    await mkdir(path.join(storageDir, id), { recursive: true });
    await writeFile(dataPath(id, name), bytes);
    const now = new Date().toISOString();
    const { editorKey: _editorKey, ...sourceMeta } = source;
    const copy = {
      ...sourceMeta,
      id,
      name,
      size: bytes.length,
      createdAt: now,
      updatedAt: now,
    };
    await saveMeta(copy);
    return res.status(201).json({
      id: copy.id,
      name: copy.name,
      size: copy.size,
      editorType: editorType(copy.name),
      createdAt: copy.createdAt,
      updatedAt: copy.updatedAt,
    });
  } catch (error) {
    console.error("[Office Save As] Failed:", error.message);
    return res.status(500).json({ error: "Could not create document copy." });
  }
});

app.get("/api/documents/:id/download", async (req, res) => {
  const meta = await getMeta(req.params.id);
  if (!meta) return res.status(404).json({ error: "Document not found." });
  res.download(dataPath(meta.id, meta.name), meta.name);
});

app.post("/api/documents/:id/callback", async (req, res) => {
  console.log("[Office callback] Received:", {
    documentId: req.params.id,
    status: req.body?.status,
    hasBodyToken: Boolean(req.body?.token),
    hasAuthorizationHeader: Boolean(req.headers.authorization),
  });

  const meta = await getMeta(req.params.id);
  if (!meta) return res.status(404).json({ error: "Document not found." });
  const token = req.body?.token || req.headers.authorization?.replace(/^Bearer\s+/i, "");
  try {
    if (!token) throw new Error("Missing callback token");
    jwt.verify(token, documentServerSecret, { algorithms: ["HS256"] });
    console.log("[Office callback] JWT verified.");
  } catch (error) {
    console.error("[Office callback] JWT verification failed:", error.message);
    return res.status(403).json({ error: "Invalid callback token." });
  }
  const status = Number(req.body?.status);
  if ([2, 6].includes(status)) {
    const downloadUrl = req.body?.url;
    if (typeof downloadUrl !== "string") return res.status(400).json({ error: "Missing saved document URL." });
    const source = new URL(downloadUrl);
    const allowedHosts = new Set([
      new URL(documentServerUrl).host,
      new URL(process.env.DOCUMENT_SERVER_PUBLIC_URL || documentServerUrl).host,
    ]);

    if (
      !["http:", "https:"].includes(source.protocol) ||
      !allowedHosts.has(source.host)
    ) {
      return res.status(400).json({ error: "Unexpected document server download host." });
    }
    console.log("[Office callback] Downloading saved file:", {
      host: source.host,
      protocol: source.protocol,
    });

    const response = await fetch(source, { signal: AbortSignal.timeout(30000) });
    console.log("[Office callback] Download response:", response.status);

    if (!response.ok) {
      return res.status(502).json({ error: "Could not retrieve saved document from editor server." });
    }
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length > 50 * 1024 * 1024) return res.status(413).json({ error: "Saved document exceeds 50 MB." });
    await createVersionSnapshot(meta, "Autosave");
    await writeFile(dataPath(meta.id, meta.name), bytes);
    meta.size = bytes.length;
    meta.updatedAt = new Date().toISOString();
    await saveMeta(meta);
    console.log("[Office callback] Document saved:", {
      documentId: meta.id,
      size: meta.size,
      updatedAt: meta.updatedAt,
    });
  }
  res.json({ error: 0 });
});

app.get("/api/documents/:id", async (req, res) => {
  const meta = await getMeta(req.params.id);
  if (!meta) return res.status(404).json({ error: "Document not found." });
  res.json({ id: meta.id, name: meta.name, size: meta.size, updatedAt: meta.updatedAt });
});

app.use((error, _req, res, _next) => {
  console.error("Office API error:", error.message);
  res.status(error instanceof multer.MulterError ? 400 : 500).json({ error: error.message || "Office API error." });
});

app.listen(port, () => console.log(`SmartPDF Office API listening on :${port}`));
