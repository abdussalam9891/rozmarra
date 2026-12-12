/**
 * IndexedDB-backed QueueStore (browser only). A tiny hand-written wrapper:
 * one database, one object store keyed by bill id.
 */
import { memoryStore, type QueueStore, type QueuedBill } from "./queue";

const DB_NAME = "rozmarra";
const DB_VERSION = 1;
const STORE = "pending_bills";

/** Fired on window whenever the queue changes, so badges can refresh. */
export const QUEUE_CHANGED_EVENT = "rz:queue-changed";

function notify() {
  window.dispatchEvent(new Event(QUEUE_CHANGED_EVENT));
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) {
        req.result.createObjectStore(STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error);
    };
  });
  return dbPromise;
}

function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const req = fn(tx.objectStore(STORE));
        tx.oncomplete = () => resolve(req.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      }),
  );
}

const idbStore: QueueStore = {
  list: () => run<QueuedBill[]>("readonly", (s) => s.getAll() as IDBRequest<QueuedBill[]>),
  get: (id) => run<QueuedBill | undefined>("readonly", (s) => s.get(id) as IDBRequest<QueuedBill | undefined>),
  put: async (bill) => {
    await run("readwrite", (s) => s.put(bill));
    notify();
  },
  putAll: async (bills) => {
    // One transaction, so a split is never half stored.
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      for (const bill of bills) tx.objectStore(STORE).put(bill);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
    notify();
  },
  remove: async (id) => {
    await run("readwrite", (s) => s.delete(id));
    notify();
  },
};

// Private browsing on some old browsers has no IndexedDB: keep the queue in memory
// for this tab rather than losing the entry outright.
const fallback = memoryStore();

export function getQueueStore(): QueueStore {
  return typeof indexedDB === "undefined" ? fallback : idbStore;
}
