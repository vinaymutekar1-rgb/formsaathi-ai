import type {
  ApplicationJourneyRecord,
  OfflineDraftSnapshot,
  QueuedOperation,
} from "../types/form";

// Dedicated local-first IndexedDB store for FormSaathi AI 3.1:
// - Supported draft recovery (extracted JSON + answers + checklist — NO raw PDFs, passwords, or API keys!)
// - Deduplicated non-sensitive offline retry queue
// - Application Journey Tracker records
// - Saved Knowledge Centre guide IDs
//
// NOTE: Browser IndexedDB storage is NOT automatically encrypted at rest.

const DB_NAME = "formsaathi-workspace-v3";
const DB_VERSION = 1;
const STORE_DRAFTS = "drafts";
const STORE_QUEUE = "retry_queue";
const STORE_JOURNEYS = "journeys";
const STORE_PREFS = "prefs";

function isIdbAvailable(): boolean {
  return typeof window !== "undefined" && typeof window.indexedDB !== "undefined";
}

function openWorkspaceDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!isIdbAvailable()) {
      reject(new Error("IndexedDB is not available in this browser."));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_DRAFTS)) {
        db.createObjectStore(STORE_DRAFTS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_QUEUE)) {
        db.createObjectStore(STORE_QUEUE, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_JOURNEYS)) {
        db.createObjectStore(STORE_JOURNEYS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_PREFS)) {
        db.createObjectStore(STORE_PREFS, { keyPath: "key" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Failed to open local workspace store."));
  });
}

function wrapReq<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB request failed."));
  });
}

// === Draft Recovery ===

export async function saveLocalDraft(draft: OfflineDraftSnapshot): Promise<void> {
  if (!isIdbAvailable()) return;
  const db = await openWorkspaceDb();
  try {
    const tx = db.transaction(STORE_DRAFTS, "readwrite");
    await wrapReq(tx.objectStore(STORE_DRAFTS).put(draft));
  } finally {
    db.close();
  }
}

export async function loadLocalDraft(): Promise<OfflineDraftSnapshot | null> {
  if (!isIdbAvailable()) return null;
  let db: IDBDatabase | null = null;
  try {
    db = await openWorkspaceDb();
    const tx = db.transaction(STORE_DRAFTS, "readonly");
    const rec = await wrapReq<OfflineDraftSnapshot | undefined>(
      tx.objectStore(STORE_DRAFTS).get("active_draft")
    );
    return rec ?? null;
  } catch {
    return null;
  } finally {
    db?.close();
  }
}

export async function clearLocalDraft(): Promise<void> {
  if (!isIdbAvailable()) return;
  const db = await openWorkspaceDb();
  try {
    const tx = db.transaction(STORE_DRAFTS, "readwrite");
    await wrapReq(tx.objectStore(STORE_DRAFTS).delete("active_draft"));
  } finally {
    db.close();
  }
}

// === Deduplicated Non-Sensitive Offline Retry Queue ===

export async function loadRetryQueue(): Promise<QueuedOperation[]> {
  if (!isIdbAvailable()) return [];
  let db: IDBDatabase | null = null;
  try {
    db = await openWorkspaceDb();
    const tx = db.transaction(STORE_QUEUE, "readonly");
    const items = await wrapReq<QueuedOperation[]>(tx.objectStore(STORE_QUEUE).getAll());
    return (items ?? []).sort((a, b) => a.createdAt - b.createdAt);
  } catch {
    return [];
  } finally {
    db?.close();
  }
}

export async function enqueueOperation(
  op: Omit<QueuedOperation, "id" | "createdAt" | "attempts">
): Promise<QueuedOperation[]> {
  if (!isIdbAvailable()) return [];
  const db = await openWorkspaceDb();
  try {
    const tx = db.transaction(STORE_QUEUE, "readwrite");
    const store = tx.objectStore(STORE_QUEUE);
    const all = (await wrapReq<QueuedOperation[]>(store.getAll())) ?? [];
    // Prevent duplicate queued operations using dedupeKey
    if (!all.some((item) => item.dedupeKey === op.dedupeKey)) {
      const nextItem: QueuedOperation = {
        ...op,
        id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: Date.now(),
        attempts: 0,
      };
      await wrapReq(store.put(nextItem));
      all.push(nextItem);
    }
    return all.sort((a, b) => a.createdAt - b.createdAt);
  } finally {
    db.close();
  }
}

export async function removeQueuedOperation(id: string): Promise<void> {
  if (!isIdbAvailable()) return;
  const db = await openWorkspaceDb();
  try {
    const tx = db.transaction(STORE_QUEUE, "readwrite");
    await wrapReq(tx.objectStore(STORE_QUEUE).delete(id));
  } finally {
    db.close();
  }
}

export async function clearRetryQueue(): Promise<void> {
  if (!isIdbAvailable()) return;
  const db = await openWorkspaceDb();
  try {
    const tx = db.transaction(STORE_QUEUE, "readwrite");
    await wrapReq(tx.objectStore(STORE_QUEUE).clear());
  } finally {
    db.close();
  }
}

// === Application Journey Tracker ===

export async function loadJourneys(): Promise<ApplicationJourneyRecord[]> {
  if (!isIdbAvailable()) return [];
  let db: IDBDatabase | null = null;
  try {
    db = await openWorkspaceDb();
    const tx = db.transaction(STORE_JOURNEYS, "readonly");
    const items = await wrapReq<ApplicationJourneyRecord[]>(tx.objectStore(STORE_JOURNEYS).getAll());
    return (items ?? []).sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  } finally {
    db?.close();
  }
}

export async function saveJourney(record: ApplicationJourneyRecord): Promise<void> {
  if (!isIdbAvailable()) return;
  const db = await openWorkspaceDb();
  try {
    const tx = db.transaction(STORE_JOURNEYS, "readwrite");
    await wrapReq(tx.objectStore(STORE_JOURNEYS).put(record));
  } finally {
    db.close();
  }
}

export async function deleteJourney(id: string): Promise<void> {
  if (!isIdbAvailable()) return;
  const db = await openWorkspaceDb();
  try {
    const tx = db.transaction(STORE_JOURNEYS, "readwrite");
    await wrapReq(tx.objectStore(STORE_JOURNEYS).delete(id));
  } finally {
    db.close();
  }
}

// === Saved Knowledge Guide IDs ===

export async function loadSavedGuideIds(): Promise<string[]> {
  if (!isIdbAvailable()) return [];
  let db: IDBDatabase | null = null;
  try {
    db = await openWorkspaceDb();
    const tx = db.transaction(STORE_PREFS, "readonly");
    const rec = await wrapReq<{ key: string; value: string[] } | undefined>(
      tx.objectStore(STORE_PREFS).get("saved_guide_ids")
    );
    return Array.isArray(rec?.value) ? rec.value : [];
  } catch {
    return [];
  } finally {
    db?.close();
  }
}

export async function saveSavedGuideIds(ids: string[]): Promise<void> {
  if (!isIdbAvailable()) return;
  const db = await openWorkspaceDb();
  try {
    const tx = db.transaction(STORE_PREFS, "readwrite");
    await wrapReq(tx.objectStore(STORE_PREFS).put({ key: "saved_guide_ids", value: ids }));
  } finally {
    db.close();
  }
}
