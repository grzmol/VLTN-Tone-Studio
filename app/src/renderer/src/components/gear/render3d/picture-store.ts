import { RENDERER_VERSION, type RenderedGear } from "./spec";

const DB_NAME = "gear-pictures";
const STORE = "pictures";
const BY_AGE = "savedAt";
export const MAX_SAVED_PICTURES = 400;

const settled = <V>(request: IDBRequest<V>) =>
  new Promise<V>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, RENDERER_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (db.objectStoreNames.contains(STORE)) db.deleteObjectStore(STORE);
      db.createObjectStore(STORE, { keyPath: "key" }).createIndex(BY_AGE, BY_AGE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Another window holds an older gear picture store open"));
  });
  return opening;
}

export async function readPicture(key: string): Promise<RenderedGear | undefined> {
  const db = await open();
  return settled<RenderedGear | undefined>(db.transaction(STORE).objectStore(STORE).get(key));
}

/** Saves a picture, then drops the oldest ones over the limit. */
export async function savePicture(key: string, gear: RenderedGear): Promise<void> {
  const store = (await open()).transaction(STORE, "readwrite").objectStore(STORE);
  await settled(store.put({ ...gear, key, savedAt: Date.now() }));
  let excess = (await settled(store.count())) - MAX_SAVED_PICTURES;
  if (excess <= 0) return;
  const oldest = store.index(BY_AGE).openCursor();
  oldest.onsuccess = () => {
    const cursor = oldest.result;
    if (!cursor || excess-- <= 0) return;
    cursor.delete();
    cursor.continue();
  };
}
