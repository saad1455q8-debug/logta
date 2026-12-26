import type { PreparedPhoto } from "./images";

/** Photos of an unfinished listing, kept in this browser beside the text. Only a convenience: every failure is quiet. */
function store<T>(mode: IDBTransactionMode, run: (photos: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  return new Promise((resolve) => {
    try {
      const opening = indexedDB.open("logta", 1);
      opening.onupgradeneeded = () => opening.result.createObjectStore("draft-photos");
      opening.onerror = () => resolve(null);
      opening.onsuccess = () => {
        const db = opening.result;
        const transaction = db.transaction("draft-photos", mode);
        const request = run(transaction.objectStore("draft-photos"));
        transaction.oncomplete = () => { db.close(); resolve(request.result); };
        transaction.onerror = transaction.onabort = () => { db.close(); resolve(null); };
      };
    } catch {
      resolve(null);
    }
  });
}

export const saveDraftPhotos = (userId: string, photos: PreparedPhoto[]) =>
  store("readwrite", (s) => (photos.length ? s.put(photos, userId) : s.delete(userId)) as IDBRequest<unknown>);
export const readDraftPhotos = async (userId: string) => (await store("readonly", (s) => s.get(userId) as IDBRequest<PreparedPhoto[] | undefined>)) ?? [];
