import "dotenv/config";
import express from "express";
import cors from "cors";
import multer from "multer";
import jwt from "jsonwebtoken";
import { randomUUID, createHash } from "node:crypto";
import { mkdir, readFile, writeFile, stat } from "node:fs/promises";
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
app.use(express.json({ limit: "2mb" }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, [".docx", ".xlsx", ".pptx", ".doc", ".xls", ".ppt", ".odt", ".ods", ".csv", ".rtf", ".txt"].includes(ext));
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
  return "word";
}
function sign(payload) {
  return jwt.sign(payload, documentServerSecret, { algorithm: "HS256", expiresIn: "5m" });
}
function publicUrl(route) {
  return new URL(route, appPublicUrl.endsWith("/") ? appPublicUrl : appPublicUrl + "/").toString();
}

app.get("/api/health", (_req, res) => res.json({ status: "ok", service: "smartpdf-office-server" }));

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

app.get("/api/documents/:id/config", async (req, res) => {
  const meta = await getMeta(req.params.id);
  if (!meta) return res.status(404).json({ error: "Document not found." });
  const ext = path.extname(meta.name).slice(1).toLowerCase();
  const key = createHash("sha256").update(meta.id + ":" + meta.updatedAt).digest("hex");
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
  config.token = sign(config);
  res.json(config);
});

app.get("/api/documents/:id/download", async (req, res) => {
  const meta = await getMeta(req.params.id);
  if (!meta) return res.status(404).json({ error: "Document not found." });
  res.download(dataPath(meta.id, meta.name), meta.name);
});

app.post("/api/documents/:id/callback", async (req, res) => {
  const meta = await getMeta(req.params.id);
  if (!meta) return res.status(404).json({ error: "Document not found." });
  const token = req.body?.token || req.headers.authorization?.replace(/^Bearer\s+/i, "");
  try {
    if (!token) throw new Error("Missing callback token");
    jwt.verify(token, documentServerSecret, { algorithms: ["HS256"] });
  } catch {
    return res.status(403).json({ error: "Invalid callback token." });
  }
  const status = Number(req.body?.status);
  if ([2, 6].includes(status)) {
    const downloadUrl = req.body?.url;
    if (typeof downloadUrl !== "string") return res.status(400).json({ error: "Missing saved document URL." });
    const allowedHost = new URL(documentServerUrl).host;
    const source = new URL(downloadUrl);
    if (source.host !== allowedHost || !["http:", "https:"].includes(source.protocol)) {
      return res.status(400).json({ error: "Unexpected document server download host." });
    }
    const response = await fetch(source, { signal: AbortSignal.timeout(30000) });
    if (!response.ok) return res.status(502).json({ error: "Could not retrieve saved document from editor server." });
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length > 50 * 1024 * 1024) return res.status(413).json({ error: "Saved document exceeds 50 MB." });
    await writeFile(dataPath(meta.id, meta.name), bytes);
    meta.size = bytes.length;
    meta.updatedAt = new Date().toISOString();
    await saveMeta(meta);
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
