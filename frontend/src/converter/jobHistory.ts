export type ConversionJobStatus = "queued" | "processing" | "completed" | "failed" | "cancelled";

export type ConversionJobOutput = {
  fileName: string;
  mimeType: string;
  size: number;
  blob: Blob;
};

export type ConversionJob = {
  id: string;
  toolId: string;
  toolName: string;
  inputNames: string[];
  status: ConversionJobStatus;
  createdAt: number;
  updatedAt: number;
  completedAt?: number;
  outputCount: number;
  outputs: ConversionJobOutput[];
  error?: string;
};

const DB_NAME = "smartpdf-conversion-jobs";
const DB_VERSION = 1;
const STORE = "jobs";

function openJobsDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("This browser does not support local conversion history."));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: "id" });
        store.createIndex("createdAt", "createdAt");
        store.createIndex("status", "status");
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open conversion history."));
  });
}

export async function createConversionJob(input: {
  id?: string;
  toolId: string;
  toolName: string;
  inputNames: string[];
}): Promise<string> {
  const db = await openJobsDb();
  const now = Date.now();
  const id = input.id ?? (typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${now}-${Math.random().toString(36).slice(2)}`);
  const job: ConversionJob = {
    id,
    toolId: input.toolId,
    toolName: input.toolName,
    inputNames: [...input.inputNames],
    status: "queued",
    createdAt: now,
    updatedAt: now,
    outputCount: 0,
    outputs: []
  };
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).add(job);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Could not create conversion job."));
      tx.onabort = () => reject(tx.error ?? new Error("Creating conversion job was aborted."));
    });
    return id;
  } finally {
    db.close();
  }
}

export async function updateConversionJob(
  id: string,
  update: Partial<Pick<ConversionJob, "status" | "outputs" | "error" | "completedAt">>
): Promise<void> {
  const db = await openJobsDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      const store = tx.objectStore(STORE);
      const request = store.get(id);
      request.onsuccess = () => {
        const job = request.result as ConversionJob | undefined;
        if (!job) {
          reject(new Error("Conversion job was not found."));
          return;
        }
        if (update.status) job.status = update.status;
        if (update.outputs) {
          job.outputs = [...update.outputs];
          job.outputCount = update.outputs.length;
        }
        if (update.error !== undefined) job.error = update.error;
        if (update.completedAt !== undefined) job.completedAt = update.completedAt;
        job.updatedAt = Date.now();
        store.put(job);
      };
      request.onerror = () => reject(request.error ?? new Error("Could not read conversion job."));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Could not update conversion job."));
      tx.onabort = () => reject(tx.error ?? new Error("Updating conversion job was aborted."));
    });
  } finally {
    db.close();
  }
}

export async function listConversionJobs(): Promise<ConversionJob[]> {
  const db = await openJobsDb();
  try {
    const jobs = await new Promise<ConversionJob[]>((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const request = tx.objectStore(STORE).getAll();
      request.onsuccess = () => resolve(request.result as ConversionJob[]);
      request.onerror = () => reject(request.error ?? new Error("Could not load conversion history."));
    });
    return jobs.sort((a, b) => b.createdAt - a.createdAt);
  } finally {
    db.close();
  }
}

export async function removeConversionJob(id: string): Promise<void> {
  const db = await openJobsDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Could not remove conversion job."));
      tx.onabort = () => reject(tx.error ?? new Error("Removing conversion job was aborted."));
    });
  } finally {
    db.close();
  }
}
