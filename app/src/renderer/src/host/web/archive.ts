import { archiveEntry, parseArchiveEntry, renamedEntry, type ArchiveApi, type ArchiveEntry } from "@shared/host/archive";
import { sha256Hex } from "@shared/host/song";

const DB = "vltn-pedal-archive";
const FILES = "files";
const UPLOADS = "uploads";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(FILES);
      request.result.createObjectStore(UPLOADS, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open the pedal archive."));
  });
}

async function run(mode: IDBTransactionMode, job: (tx: IDBTransaction) => void): Promise<void> {
  const db = await open();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([FILES, UPLOADS], mode);
      const fail = () => reject(tx.error ?? new Error("The pedal archive failed."));
      tx.oncomplete = () => resolve();
      tx.onerror = fail;
      tx.onabort = fail;
      job(tx);
    });
  } finally {
    db.close();
  }
}

const parsed = (values: unknown[]) => values.map(parseArchiveEntry).filter((e): e is ArchiveEntry => e !== null);

export const webArchive: ArchiveApi = {
  async recordUpload(upload) {
    const sha256 = await sha256Hex(upload.bytes);
    const entry = archiveEntry(upload, sha256, new Date(), crypto.randomUUID().slice(0, 8));
    await run("readwrite", (tx) => {
      tx.objectStore(FILES).put(upload.bytes.slice(), sha256);
      tx.objectStore(UPLOADS).put(entry);
    });
    return entry;
  },
  renameSlot: (rename) =>
    run("readwrite", (tx) => {
      const uploads = tx.objectStore(UPLOADS);
      const all = uploads.getAll();
      all.onsuccess = () => {
        const entry = renamedEntry(parsed(all.result), rename);
        if (entry) uploads.put(entry);
      };
    }),
  async listUploads() {
    let entries: ArchiveEntry[] = [];
    let files = new Set<unknown>();
    await run("readonly", (tx) => {
      const all = tx.objectStore(UPLOADS).getAll();
      all.onsuccess = () => (entries = parsed(all.result));
      const keys = tx.objectStore(FILES).getAllKeys();
      keys.onsuccess = () => (files = new Set<unknown>(keys.result));
    });
    return entries.filter((e) => files.has(e.sha256));
  },
};
