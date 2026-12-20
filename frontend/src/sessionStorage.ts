
export type SavedAnnotation = {
  id: string;
  page: number;
  type: "highlight" | "text" | "rectangle" | "redaction" | "replace";
  x: number;
  y: number;
  w: number;
  h: number;
  text?: string;
  fontFamily?: string;
  fontSize?: number;
  color?: string;
  bold?: boolean;
  italic?: boolean;
  textAlign?: "left" | "center" | "right";
  pageWidth?: number;
  pageHeight?: number;
};

type StoredDocument = {
  id: string;
  fileBlob?: Blob;
  fileName: string;
  lastModified: number;
  annotations: SavedAnnotation[];
  updatedAt: number;
  lastOpenedAt: number;
};

type CurrentSession = {
  id: "current";
  documentId?: string;
  fileBlob?: Blob;
  fileName?: string;
  lastModified?: number;
  annotations?: SavedAnnotation[];
  updatedAt?: number;
};

const DATABASE_NAME = "statementai-local-workspace";
const DATABASE_VERSION = 1;
const STORE_NAME = "sessions";
const CURRENT_SESSION_ID = "current";
const DOCUMENT_PREFIX = "doc:";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("This browser does not support IndexedDB."));
      return;
    }

    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);

    request.onupgradeneeded = () => {
      const database = request.result;

      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };

    request.onsuccess = () => resolve(request.result);

    request.onerror = () =>
      reject(request.error ?? new Error("Could not open local storage."));

    request.onblocked = () =>
      reject(new Error("Local storage is blocked by another tab."));
  });
}

function makeDocumentId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function asFile(record: StoredDocument): File {
  if (!record.fileBlob) {
    throw new Error("The saved PDF data is missing.");
  }

  return new File([record.fileBlob], record.fileName, {
    type: "application/pdf",
    lastModified: record.lastModified || Date.now(),
  });
}

async function getRecord<T>(
  store: IDBObjectStore,
  key: string
): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const request = store.get(key);

    request.onsuccess = () => resolve(request.result as T | undefined);

    request.onerror = () =>
      reject(request.error ?? new Error("Could not read local data."));
  });
}

export async function saveSession(
  file: File,
  annotations: SavedAnnotation[],
  existingId?: string
): Promise<string> {
  const database = await openDatabase();
  const documentId = existingId || makeDocumentId();
  const now = Date.now();

  const record: StoredDocument = {
    id: `${DOCUMENT_PREFIX}${documentId}`,
    fileBlob: file,
    fileName: file.name,
    lastModified: file.lastModified,
    annotations,
    updatedAt: now,
    lastOpenedAt: now,
  };

  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      const store = transaction.objectStore(STORE_NAME);

      store.put(record);

      store.put({
        id: CURRENT_SESSION_ID,
        documentId,
        updatedAt: now,
      } satisfies CurrentSession);

      transaction.oncomplete = () => resolve();

      transaction.onerror = () =>
        reject(transaction.error ?? new Error("Could not save the PDF."));

      transaction.onabort = () =>
        reject(transaction.error ?? new Error("Saving the PDF was aborted."));
    });

    return documentId;
  } finally {
    database.close();
  }
}

export async function loadSavedSession(): Promise<{
  file: File;
  annotations: SavedAnnotation[];
  documentId: string;
} | null> {
  const database = await openDatabase();

  try {
    const transaction = database.transaction(STORE_NAME, "readonly");
    const store = transaction.objectStore(STORE_NAME);

    const current = await getRecord<CurrentSession>(
      store,
      CURRENT_SESSION_ID
    );

    if (!current) return null;

    if (current.documentId) {
      const record = await getRecord<StoredDocument>(
        store,
        `${DOCUMENT_PREFIX}${current.documentId}`
      );

      if (!record?.fileBlob) return null;

      return {
        file: asFile(record),
        annotations: Array.isArray(record.annotations)
          ? record.annotations
          : [],
        documentId: current.documentId,
      };
    }

    // Migrate the previous single-session format.
    if (current.fileBlob && current.fileName) {
      const documentId = makeDocumentId();

      const migrated: StoredDocument = {
        id: `${DOCUMENT_PREFIX}${documentId}`,
        fileBlob: current.fileBlob,
        fileName: current.fileName,
        lastModified: current.lastModified || Date.now(),
        annotations: Array.isArray(current.annotations)
          ? current.annotations
          : [],
        updatedAt: current.updatedAt || Date.now(),
        lastOpenedAt: Date.now(),
      };

      await new Promise<void>((resolve, reject) => {
        const write = database.transaction(STORE_NAME, "readwrite");
        const writeStore = write.objectStore(STORE_NAME);

        writeStore.put(migrated);

        writeStore.put({
          id: CURRENT_SESSION_ID,
          documentId,
          updatedAt: Date.now(),
        } satisfies CurrentSession);

        write.oncomplete = () => resolve();

        write.onerror = () =>
          reject(write.error ?? new Error("Could not migrate the saved PDF."));

        write.onabort = () =>
          reject(write.error ?? new Error("Migration was aborted."));
      });

      return {
        file: asFile(migrated),
        annotations: migrated.annotations,
        documentId,
      };
    }

    return null;
  } finally {
    database.close();
  }
}

export async function listRecentDocuments(): Promise<
  Array<{
    id: string;
    fileName: string;
    size: number;
    updatedAt: number;
    lastOpenedAt: number;
  }>
> {
  const database = await openDatabase();

  try {
    const records = await new Promise<StoredDocument[]>(
      (resolve, reject) => {
        const transaction = database.transaction(STORE_NAME, "readonly");
        const request = transaction.objectStore(STORE_NAME).getAll();

        request.onsuccess = () => {
          const result = (request.result as StoredDocument[]).filter(
            (item) =>
              typeof item.id === "string" &&
              item.id.startsWith(DOCUMENT_PREFIX) &&
              !!item.fileName
          );

          resolve(result);
        };

        request.onerror = () =>
          reject(
            request.error ?? new Error("Could not list recent documents.")
          );
      }
    );

    return records
      .map((record) => ({
        id: record.id.slice(DOCUMENT_PREFIX.length),
        fileName: record.fileName,
        size: record.fileBlob?.size ?? 0,
        updatedAt: record.updatedAt || 0,
        lastOpenedAt: record.lastOpenedAt || record.updatedAt || 0,
      }))
      .sort((a, b) => b.lastOpenedAt - a.lastOpenedAt);
  } finally {
    database.close();
  }
}

export async function loadRecentDocument(
  id: string
): Promise<{
  file: File;
  annotations: SavedAnnotation[];
  documentId: string;
} | null> {
  const database = await openDatabase();
  let record: StoredDocument | undefined;

  try {
    const transaction = database.transaction(STORE_NAME, "readonly");

    record = await getRecord<StoredDocument>(
      transaction.objectStore(STORE_NAME),
      `${DOCUMENT_PREFIX}${id}`
    );
  } finally {
    database.close();
  }

  if (!record?.fileBlob) return null;

  const file = asFile(record);
  const annotations = Array.isArray(record.annotations)
    ? record.annotations
    : [];

  await saveSession(file, annotations, id);

  return {
    file,
    annotations,
    documentId: id,
  };
}

export async function updateSavedAnnotations(
  annotations: SavedAnnotation[],
  documentId?: string
): Promise<void> {
  const database = await openDatabase();

  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      const store = transaction.objectStore(STORE_NAME);
      const request = store.get(CURRENT_SESSION_ID);

      request.onsuccess = () => {
        const current = request.result as CurrentSession | undefined;

        if (!current) return;

        const id = documentId || current.documentId;

        if (!id) {
          if (current.fileBlob) {
            current.annotations = annotations;
            current.updatedAt = Date.now();
            store.put(current);
          }

          return;
        }

        const docRequest = store.get(`${DOCUMENT_PREFIX}${id}`);

        docRequest.onsuccess = () => {
          const record = docRequest.result as StoredDocument | undefined;

          if (!record) return;

          record.annotations = annotations;
          record.updatedAt = Date.now();

          store.put(record);
        };

        docRequest.onerror = () =>
          reject(
            docRequest.error ?? new Error("Could not update annotations.")
          );
      };

      request.onerror = () =>
        reject(request.error ?? new Error("Could not read the current session."));

      transaction.oncomplete = () => resolve();

      transaction.onerror = () =>
        reject(transaction.error ?? new Error("Could not save annotations."));

      transaction.onabort = () =>
        reject(transaction.error ?? new Error("Saving annotations was aborted."));
    });
  } finally {
    database.close();
  }
}

export async function removeRecentDocument(id: string): Promise<void> {
  const database = await openDatabase();

  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      const store = transaction.objectStore(STORE_NAME);

      store.delete(`${DOCUMENT_PREFIX}${id}`);

      const request = store.get(CURRENT_SESSION_ID);

      request.onsuccess = () => {
        const current = request.result as CurrentSession | undefined;

        if (current?.documentId === id) {
          store.delete(CURRENT_SESSION_ID);
        }
      };

      request.onerror = () =>
        reject(request.error ?? new Error("Could not read the current session."));

      transaction.oncomplete = () => resolve();

      transaction.onerror = () =>
        reject(transaction.error ?? new Error("Could not remove the document."));

      transaction.onabort = () =>
        reject(transaction.error ?? new Error("Removing the document was aborted."));
    });
  } finally {
    database.close();
  }
}

export async function clearSavedSession(
  documentId?: string
): Promise<void> {
  const database = await openDatabase();

  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      const store = transaction.objectStore(STORE_NAME);
      const request = store.get(CURRENT_SESSION_ID);

      request.onsuccess = () => {
        const current = request.result as CurrentSession | undefined;
        const id = documentId || current?.documentId;

        if (id) {
          store.delete(`${DOCUMENT_PREFIX}${id}`);
        }

        store.delete(CURRENT_SESSION_ID);
      };

      request.onerror = () =>
        reject(request.error ?? new Error("Could not read the current session."));

      transaction.oncomplete = () => resolve();

      transaction.onerror = () =>
        reject(transaction.error ?? new Error("Could not clear the saved session."));

      transaction.onabort = () =>
        reject(transaction.error ?? new Error("Clearing the saved session was aborted."));
    });
  } finally {
    database.close();
  }
}

export async function renameRecentDocument(
  id: string,
  requestedName: string
): Promise<void> {
  const cleanName = requestedName.trim().replace(/[\\/:*?"<>|]/g, "-");

  if (!cleanName) {
    throw new Error("Enter a valid document name.");
  }

  const fileName = `${cleanName.replace(/\.pdf$/i, "")}.pdf`;
  const database = await openDatabase();

  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      const store = transaction.objectStore(STORE_NAME);

      const request = store.get(`${DOCUMENT_PREFIX}${id}`);

      request.onsuccess = () => {
        const record = request.result as StoredDocument | undefined;

        if (!record) {
          reject(new Error("This recent document no longer exists."));
          return;
        }

        record.fileName = fileName;
        record.updatedAt = Date.now();

        store.put(record);
      };

      request.onerror = () =>
        reject(request.error ?? new Error("Could not read the document."));

      transaction.oncomplete = () => resolve();

      transaction.onerror = () =>
        reject(transaction.error ?? new Error("Could not rename the document."));

      transaction.onabort = () =>
        reject(transaction.error ?? new Error("Renaming was aborted."));
    });
  } finally {
    database.close();
  }
}

export async function getStorageUsage(): Promise<{
  usage: number;
  quota: number;
} | null> {
  if (
    typeof navigator === "undefined" ||
    !navigator.storage ||
    typeof navigator.storage.estimate !== "function"
  ) {
    return null;
  }

  const estimate = await navigator.storage.estimate();

  return {
    usage: estimate.usage ?? 0,
    quota: estimate.quota ?? 0,
  };
}

export async function startNewWorkspace(): Promise<void> {
  const database = await openDatabase();

  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).delete(CURRENT_SESSION_ID);

      transaction.oncomplete = () => resolve();

      transaction.onerror = () =>
        reject(transaction.error ?? new Error("Could not start a new workspace."));

      transaction.onabort = () =>
        reject(transaction.error ?? new Error("Starting a new workspace was aborted."));
    });
  } finally {
    database.close();
  }
}

