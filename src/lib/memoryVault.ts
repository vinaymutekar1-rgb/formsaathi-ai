import type {
  MemoryVaultData,
  MemoryVaultEntry,
  QuestProgress,
  SupportedLanguage,
} from "../types/form";

// Opt-in local-first IndexedDB vault for user-approved profile items ONLY.
// Uploaded documents and raw session PDFs are NEVER stored here.
const DB_NAME = "formsaathi-memory-vault";
const DB_VERSION = 1;
const STORE_ENTRIES = "entries";
const STORE_META = "meta";

const DEFAULT_QUEST: QuestProgress = {
  completedMissions: [],
  xp: 0,
  quizSolved: false,
};

const DEFAULT_VAULT: MemoryVaultData = {
  entries: [],
  preferredLanguage: "en",
  accessibilityMode: false,
  quest: DEFAULT_QUEST,
};

function isIndexedDbAvailable(): boolean {
  return typeof window !== "undefined" && typeof window.indexedDB !== "undefined";
}

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!isIndexedDbAvailable()) {
      reject(new Error("IndexedDB is not supported in this browser."));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_ENTRIES)) {
        db.createObjectStore(STORE_ENTRIES, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: "key" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Could not open Memory Vault."));
  });
}

export async function loadMemoryVault(): Promise<MemoryVaultData> {
  if (!isIndexedDbAvailable()) return { ...DEFAULT_VAULT };
  let db: IDBDatabase | null = null;
  try {
    db = await openVaultDb();
    const tx = db.transaction([STORE_ENTRIES, STORE_META], "readonly");
    const entriesReq = tx.objectStore(STORE_ENTRIES).getAll();
    const langReq = tx.objectStore(STORE_META).get("preferredLanguage");
    const a11yReq = tx.objectStore(STORE_META).get("accessibilityMode");
    const questReq = tx.objectStore(STORE_META).get("quest");

    const [entries, langRec, a11yRec, questRec] = await Promise.all([
      wrapReq<MemoryVaultEntry[]>(entriesReq),
      wrapReq<{ key: string; value: SupportedLanguage } | undefined>(langReq),
      wrapReq<{ key: string; value: boolean } | undefined>(a11yReq),
      wrapReq<{ key: string; value: QuestProgress } | undefined>(questReq),
    ]);

    return {
      entries: (entries ?? []).sort((a, b) => b.updatedAt - a.updatedAt),
      preferredLanguage: langRec?.value ?? "en",
      accessibilityMode: Boolean(a11yRec?.value),
      quest: questRec?.value ?? DEFAULT_QUEST,
    };
  } catch {
    return { ...DEFAULT_VAULT };
  } finally {
    db?.close();
  }
}

export async function saveVaultEntry(entry: Omit<MemoryVaultEntry, "updatedAt">): Promise<MemoryVaultEntry> {
  const full: MemoryVaultEntry = {
    ...entry,
    updatedAt: Date.now(),
  };
  const db = await openVaultDb();
  try {
    const tx = db.transaction(STORE_ENTRIES, "readwrite");
    await wrapReq(tx.objectStore(STORE_ENTRIES).put(full));
    return full;
  } finally {
    db.close();
  }
}

export async function deleteVaultEntry(id: string): Promise<void> {
  const db = await openVaultDb();
  try {
    const tx = db.transaction(STORE_ENTRIES, "readwrite");
    await wrapReq(tx.objectStore(STORE_ENTRIES).delete(id));
  } finally {
    db.close();
  }
}

export async function saveVaultMeta(
  key: "preferredLanguage" | "accessibilityMode" | "quest",
  value: SupportedLanguage | boolean | QuestProgress
): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = await openVaultDb();
  try {
    const tx = db.transaction(STORE_META, "readwrite");
    await wrapReq(tx.objectStore(STORE_META).put({ key, value }));
  } finally {
    db.close();
  }
}

export async function clearEntireVault(): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = await openVaultDb();
  try {
    const tx = db.transaction([STORE_ENTRIES, STORE_META], "readwrite");
    await Promise.all([
      wrapReq(tx.objectStore(STORE_ENTRIES).clear()),
      wrapReq(tx.objectStore(STORE_META).clear()),
    ]);
  } finally {
    db.close();
  }
}

export function exportVaultToJson(vault: MemoryVaultData): string {
  return JSON.stringify(
    {
      exportedBy: "FormSaathi AI Memory Vault",
      storageNote: "Local-only opt-in profile export. Contains no uploaded documents.",
      exportedAt: new Date().toISOString(),
      ...vault,
    },
    null,
    2
  );
}

export function findMatchingVaultSuggestion(
  entries: MemoryVaultEntry[],
  fieldLabel: string
): MemoryVaultEntry | null {
  const normalized = fieldLabel.toLowerCase().replace(/[^a-z0-9\s]/g, "").trim();
  if (!normalized) return null;

  // Prefer exact/near label match in approved answers first
  for (const entry of entries) {
    const entryLabel = entry.label.toLowerCase().replace(/[^a-z0-9\s]/g, "").trim();
    if (!entryLabel) continue;
    if (entryLabel === normalized || normalized.includes(entryLabel) || entryLabel.includes(normalized)) {
      return entry;
    }
  }
  return null;
}

function wrapReq<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB request failed."));
  });
}
