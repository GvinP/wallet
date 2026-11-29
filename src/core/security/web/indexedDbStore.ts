import type { RawKeyValueStore } from './encryptedStore';

const DB_NAME = 'amethyst';
const STORE = 'vault';

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>) {
  const db = await openDb();
  return request(run(db.transaction(STORE, mode).objectStore(STORE)));
}

/**
 * Minimal IndexedDB key-value store (string → string). Holds only ciphertexts and public
 * metadata — encryption happens one layer up (encryptedStore.ts).
 */
export const indexedDbStore: RawKeyValueStore = {
  async get(key) {
    const value = await tx('readonly', (s) => s.get(key));
    return typeof value === 'string' ? value : null;
  },
  async set(key, value) {
    await tx('readwrite', (s) => s.put(value, key));
  },
  async delete(key) {
    await tx('readwrite', (s) => s.delete(key));
  },
};

/**
 * Asks the browser not to evict our storage under pressure (otherwise an evicted
 * IndexedDB = a wallet that only the recovery phrase can bring back).
 */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}
