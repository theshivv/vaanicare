import type { CreateLogPayload } from "./api.js";

const DB_NAME = "vaanicare-offline-db";
const STORE_NAME = "pending-logs";
const DB_VERSION = 1;

export interface QueuedLogItem {
  id: string;
  payload: CreateLogPayload;
  createdAt: string;
  attempts: number;
}

// In-memory fallback if IndexedDB is blocked (e.g. Safari private browsing or disabled storage)
const inMemoryQueue: QueuedLogItem[] = [];

function isIndexedDBAvailable(): boolean {
  try {
    return typeof window !== "undefined" && typeof window.indexedDB !== "undefined" && window.indexedDB !== null;
  } catch {
    return false;
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    try {
      if (!isIndexedDBAvailable()) {
        reject(new Error("IndexedDB unavailable"));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "id" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("Failed to open IndexedDB"));
    } catch (err) {
      reject(err);
    }
  });
}

export async function enqueueOfflineLog(payload: CreateLogPayload): Promise<QueuedLogItem> {
  const item: QueuedLogItem = {
    id: `offline-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    payload,
    createdAt: new Date().toISOString(),
    attempts: 0,
  };

  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put(item);
        tx.oncomplete = () => {
          db.close();
          resolve(item);
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error);
        };
      } catch (err) {
        db.close();
        reject(err);
      }
    });
  } catch {
    // Fall back to in-memory queue safely
    inMemoryQueue.push(item);
    return item;
  }
}

export async function getOfflineQueue(): Promise<QueuedLogItem[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => {
          db.close();
          const items = (req.result as QueuedLogItem[]) ?? [];
          resolve([...items, ...inMemoryQueue]);
        };
        req.onerror = () => {
          db.close();
          reject(req.error);
        };
      } catch (err) {
        db.close();
        reject(err);
      }
    });
  } catch {
    return [...inMemoryQueue];
  }
}

export async function removeOfflineLog(id: string): Promise<void> {
  const memIdx = inMemoryQueue.findIndex((i) => i.id === id);
  if (memIdx >= 0) {
    inMemoryQueue.splice(memIdx, 1);
  }

  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error);
        };
      } catch (err) {
        db.close();
        reject(err);
      }
    });
  } catch {
    // Already removed from inMemoryQueue
  }
}
