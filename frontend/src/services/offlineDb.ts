import { DownloadedMapPackage, OfflineBundle } from "../types";

const DB_NAME = "anvayasethu-offline-db";
const DB_VERSION = 2;
const STORE_BUNDLE = "bundle";
const STORE_PENDING = "pending_queries";
const STORE_PENDING_HELPDESK = "pending_helpdesk";
const STORE_MAP_PACKAGES = "map_packages";

export interface PendingQuery {
  id: string;
  query: string;
  language: string;
  created_at: string;
}

export interface PendingHelpdesk {
  id: string;
  query: string;
  language: string;
  category: string;
  created_at: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_BUNDLE)) {
        db.createObjectStore(STORE_BUNDLE);
      }
      if (!db.objectStoreNames.contains(STORE_PENDING)) {
        db.createObjectStore(STORE_PENDING, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_PENDING_HELPDESK)) {
        db.createObjectStore(STORE_PENDING_HELPDESK, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_MAP_PACKAGES)) {
        db.createObjectStore(STORE_MAP_PACKAGES, { keyPath: "slug" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveOfflineBundle(bundle: OfflineBundle): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_BUNDLE, "readwrite");
    tx.objectStore(STORE_BUNDLE).put(bundle, "latest");
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getOfflineBundle(): Promise<OfflineBundle | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_BUNDLE, "readonly");
    const req = tx.objectStore(STORE_BUNDLE).get("latest");
    req.onsuccess = () => resolve((req.result as OfflineBundle) || null);
    req.onerror = () => reject(req.error);
  });
}

export async function queuePendingQuery(item: PendingQuery): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PENDING, "readwrite");
    tx.objectStore(STORE_PENDING).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getPendingQueries(): Promise<PendingQuery[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PENDING, "readonly");
    const req = tx.objectStore(STORE_PENDING).getAll();
    req.onsuccess = () => resolve((req.result as PendingQuery[]) || []);
    req.onerror = () => reject(req.error);
  });
}

export async function clearPendingQueries(): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PENDING, "readwrite");
    tx.objectStore(STORE_PENDING).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function queuePendingHelpdesk(item: PendingHelpdesk): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PENDING_HELPDESK, "readwrite");
    tx.objectStore(STORE_PENDING_HELPDESK).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getPendingHelpdesk(): Promise<PendingHelpdesk[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PENDING_HELPDESK, "readonly");
    const req = tx.objectStore(STORE_PENDING_HELPDESK).getAll();
    req.onsuccess = () => resolve((req.result as PendingHelpdesk[]) || []);
    req.onerror = () => reject(req.error);
  });
}

export async function clearPendingHelpdesk(): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PENDING_HELPDESK, "readwrite");
    tx.objectStore(STORE_PENDING_HELPDESK).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function saveMapPackage(pkg: DownloadedMapPackage): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MAP_PACKAGES, "readwrite");
    tx.objectStore(STORE_MAP_PACKAGES).put(pkg);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getDownloadedMapPackages(): Promise<DownloadedMapPackage[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MAP_PACKAGES, "readonly");
    const req = tx.objectStore(STORE_MAP_PACKAGES).getAll();
    req.onsuccess = () => resolve((req.result as DownloadedMapPackage[]) || []);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteMapPackage(slug: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MAP_PACKAGES, "readwrite");
    tx.objectStore(STORE_MAP_PACKAGES).delete(slug);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearAllOfflineData(): Promise<void> {
  const db = await openDb();
  await Promise.all([
    new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_BUNDLE, "readwrite");
      tx.objectStore(STORE_BUNDLE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    }),
    new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_MAP_PACKAGES, "readwrite");
      tx.objectStore(STORE_MAP_PACKAGES).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    }),
  ]);
  localStorage.removeItem("anvayasethu_last_sync");
}

export async function getStorageUsage(): Promise<{ usedKb: number; quotaMb: number } | null> {
  if (typeof navigator === "undefined" || !navigator.storage?.estimate) return null;
  try {
    const est = await navigator.storage.estimate();
    return {
      usedKb: Math.round((est.usage || 0) / 1024),
      quotaMb: Math.round((est.quota || 0) / (1024 * 1024)),
    };
  } catch {
    return null;
  }
}
