import {
  CHECKPOINT_VERSION,
  MAX_RETAINED_DOC_BYTES,
} from "../types/activity";
import type {
  ActivityEventName,
  ActivityEventRecord,
  ActivityPrivacySettings,
  ActivityRecord,
  ActivityStorageStats,
  ActivityType,
  CheckpointRestoreResult,
  RetainedDocumentRecord,
} from "../types/activity";

/**
 * FormSaathi AI — Local-First Activity History & Versioned Checkpoint Service.
 *
 * Uses a dedicated IndexedDB database ("formsaathi-activity-v1") so it never
 * blocks schema upgrades on existing workspace/vault stores across tabs.
 *
 * PRIVACY DEFAULT:
 * - Persists ONLY safe activity metadata, workflow stage, progress, and timestamps.
 * - NEVER automatically persists uploaded document contents, raw images, extracted
 *   document text, personal identifiers, form answers, passwords, or API keys.
 * - Raw files are saved into STORE_RETAINED_DOCS ONLY after explicit user opt-in
 *   and are capped at 5 MB per file with clear quota-error handling.
 * - NOTE: Browser IndexedDB is NOT automatically encrypted at rest.
 */

const DB_NAME = "formsaathi-activity-v1";
const DB_VERSION = 1;
const STORE_ACTIVITIES = "activities";
const STORE_EVENTS = "activity_events";
const STORE_RETAINED_DOCS = "retained_docs";
const STORE_PREFS = "activity_prefs";

const PREF_SETTINGS_KEY = "settings";
const BROADCAST_CHANNEL_NAME = "formsaathi-activity-sync";
const MAX_EVENTS = 150;

const ALLOWED_DOC_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
]);

function isIdbAvailable(): boolean {
  return typeof window !== "undefined" && typeof window.indexedDB !== "undefined";
}

function wrapReq<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB request failed."));
  });
}

function openActivityDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!isIdbAvailable()) {
      reject(new Error("Local browser storage (IndexedDB) is unavailable."));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_ACTIVITIES)) {
        db.createObjectStore(STORE_ACTIVITIES, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_EVENTS)) {
        db.createObjectStore(STORE_EVENTS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_RETAINED_DOCS)) {
        db.createObjectStore(STORE_RETAINED_DOCS, { keyPath: "activityId" });
      }
      if (!db.objectStoreNames.contains(STORE_PREFS)) {
        db.createObjectStore(STORE_PREFS, { keyPath: "key" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Could not open local activity store."));
  });
}

// === Multi-Tab Sync via BroadcastChannel ===

type SyncListener = (payload: { kind: "updated" | "deleted" | "cleared"; activityId?: string }) => void;

let channelInstance: BroadcastChannel | null = null;
function getChannel(): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return null;
  if (!channelInstance) {
    try {
      channelInstance = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    } catch {
      return null;
    }
  }
  return channelInstance;
}

function notifyTabs(kind: "updated" | "deleted" | "cleared", activityId?: string): void {
  try {
    getChannel()?.postMessage({ kind, activityId, at: Date.now() });
  } catch {
    // Ignore channel errors in restricted iframes
  }
}

export function subscribeActivitySync(listener: SyncListener): () => void {
  const ch = getChannel();
  if (!ch) return () => {};
  const handler = (ev: MessageEvent) => {
    if (ev.data && typeof ev.data.kind === "string") {
      listener(ev.data);
    }
  };
  ch.addEventListener("message", handler);
  return () => ch.removeEventListener("message", handler);
}

// === Validation & Safe Migration ===

const VALID_TYPES = new Set<ActivityType>([
  "document_analysis",
  "form_completion",
  "application_preparation",
  "mission_control",
  "document_comparison",
  "knowledge_centre",
  "other_workflow",
]);

export function migrateCheckpoint(raw: unknown): {
  record: ActivityRecord | null;
  migrated: boolean;
  warnings: string[];
} {
  const warnings: string[] = [];
  if (!raw || typeof raw !== "object") {
    return { record: null, migrated: false, warnings: ["Saved checkpoint data is unreadable."] };
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.id !== "string" || typeof obj.title !== "string" || typeof obj.workflowId !== "string") {
    return { record: null, migrated: false, warnings: ["Checkpoint is missing required identifier fields."] };
  }

  let migrated = false;
  const version = typeof obj.version === "number" ? obj.version : 0;
  if (version < CHECKPOINT_VERSION) {
    migrated = true;
    warnings.push(`Upgraded checkpoint from schema v${version} to v${CHECKPOINT_VERSION}.`);
  } else if (version > CHECKPOINT_VERSION) {
    warnings.push(`Checkpoint was saved by a newer version (v${version}); restoring compatible fields.`);
  }

  const nowIso = new Date().toISOString();
  const typeVal = VALID_TYPES.has(obj.activityType as ActivityType)
    ? (obj.activityType as ActivityType)
    : "other_workflow";

  const progress =
    typeof obj.progressPercent === "number" && Number.isFinite(obj.progressPercent)
      ? Math.min(100, Math.max(0, Math.round(obj.progressPercent)))
      : 0;

  const rawMeta =
    obj.safeMeta && typeof obj.safeMeta === "object"
      ? (obj.safeMeta as Record<string, unknown>)
      : {};
  const safeMeta: ActivityRecord["safeMeta"] = {};
  if (typeof rawMeta.fieldCount === "number") safeMeta.fieldCount = rawMeta.fieldCount;
  if (typeof rawMeta.filledCount === "number") safeMeta.filledCount = rawMeta.filledCount;
  if (typeof rawMeta.checklistTotal === "number") safeMeta.checklistTotal = rawMeta.checklistTotal;
  if (typeof rawMeta.checklistChecked === "number") safeMeta.checklistChecked = rawMeta.checklistChecked;
  if (typeof rawMeta.agentReportsCount === "number") safeMeta.agentReportsCount = rawMeta.agentReportsCount;
  if (typeof rawMeta.readinessScore === "number") safeMeta.readinessScore = rawMeta.readinessScore;
  if (typeof rawMeta.journeyId === "string") safeMeta.journeyId = rawMeta.journeyId;
  if (typeof rawMeta.journeyStage === "string") safeMeta.journeyStage = rawMeta.journeyStage;
  if (typeof rawMeta.guideId === "string") safeMeta.guideId = rawMeta.guideId;
  if (typeof rawMeta.sessionDocCount === "number") safeMeta.sessionDocCount = rawMeta.sessionDocCount;
  if (typeof rawMeta.docStep === "string") safeMeta.docStep = rawMeta.docStep as ActivityRecord["safeMeta"]["docStep"];
  if (typeof rawMeta.hasValidationRun === "boolean") safeMeta.hasValidationRun = rawMeta.hasValidationRun;
  if (typeof rawMeta.planApproved === "boolean") safeMeta.planApproved = rawMeta.planApproved;

  const record: ActivityRecord = {
    id: obj.id,
    ownerScope: "local_guest",
    activityType: typeVal,
    title: obj.title.slice(0, 140),
    workflowId: obj.workflowId,
    route: typeof obj.route === "string" ? (obj.route as ActivityRecord["route"]) : "overview",
    documentTypeLabel: typeof obj.documentTypeLabel === "string" ? obj.documentTypeLabel : undefined,
    sourceFileName: typeof obj.sourceFileName === "string" ? obj.sourceFileName : undefined,
    currentStage: typeof obj.currentStage === "string" ? obj.currentStage : "In Progress",
    completedStages: Array.isArray(obj.completedStages) ? obj.completedStages.map(String) : [],
    pendingStages: Array.isArray(obj.pendingStages) ? obj.pendingStages.map(String) : [],
    progressPercent: progress,
    status: typeof obj.status === "string" ? (obj.status as ActivityRecord["status"]) : "in_progress",
    saveStatus: typeof obj.saveStatus === "string" ? (obj.saveStatus as ActivityRecord["saveStatus"]) : "saved",
    storageLocation: "local_indexeddb",
    requiresDocumentToResume: Boolean(obj.requiresDocumentToResume),
    hasRetainedDocument: Boolean(obj.hasRetainedDocument),
    preferredLanguage:
      obj.preferredLanguage === "hi" || obj.preferredLanguage === "mr" ? obj.preferredLanguage : "en",
    safeMeta,
    createdAt: typeof obj.createdAt === "string" ? obj.createdAt : nowIso,
    updatedAt: typeof obj.updatedAt === "string" ? obj.updatedAt : nowIso,
    lastAccessedAt: typeof obj.lastAccessedAt === "string" ? obj.lastAccessedAt : nowIso,
    version: CHECKPOINT_VERSION,
  };

  return { record, migrated, warnings };
}

export function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { name?: string; code?: number };
  return e.name === "QuotaExceededError" || e.code === 22 || e.code === 1014;
}

export function describeStorageError(err: unknown): string {
  if (isQuotaExceededError(err)) {
    return "Local browser storage is full. Remove retained documents or clear old history to free space.";
  }
  if (!isIdbAvailable()) {
    return "Local storage is unavailable in this browser context. Progress stays in memory for this tab only.";
  }
  return err instanceof Error ? err.message : "Could not save local checkpoint.";
}

// === Privacy Settings ===

export async function loadActivityPrivacySettings(): Promise<ActivityPrivacySettings> {
  if (!isIdbAvailable()) return { trackingEnabled: true, lastCleanupAt: null };
  let db: IDBDatabase | null = null;
  try {
    db = await openActivityDb();
    const tx = db.transaction(STORE_PREFS, "readonly");
    const rec = await wrapReq<{ key: string; value: ActivityPrivacySettings } | undefined>(
      tx.objectStore(STORE_PREFS).get(PREF_SETTINGS_KEY)
    );
    return rec?.value ?? { trackingEnabled: true, lastCleanupAt: null };
  } catch {
    return { trackingEnabled: true, lastCleanupAt: null };
  } finally {
    db?.close();
  }
}

export async function saveActivityPrivacySettings(next: ActivityPrivacySettings): Promise<void> {
  if (!isIdbAvailable()) return;
  const db = await openActivityDb();
  try {
    const tx = db.transaction(STORE_PREFS, "readwrite");
    await wrapReq(tx.objectStore(STORE_PREFS).put({ key: PREF_SETTINGS_KEY, value: next }));
    notifyTabs("updated");
  } finally {
    db.close();
  }
}

// === Activity CRUD & Conflict-Safe Checkpoint Save ===

export async function loadAllActivities(): Promise<ActivityRecord[]> {
  if (!isIdbAvailable()) return [];
  let db: IDBDatabase | null = null;
  try {
    db = await openActivityDb();
    const tx = db.transaction(STORE_ACTIVITIES, "readonly");
    const rawList = await wrapReq<unknown[]>(tx.objectStore(STORE_ACTIVITIES).getAll());
    const migrated: ActivityRecord[] = [];
    for (const item of rawList ?? []) {
      const res = migrateCheckpoint(item);
      if (res.record) migrated.push(res.record);
    }
    return migrated.sort(
      (a, b) => new Date(b.lastAccessedAt).getTime() - new Date(a.lastAccessedAt).getTime()
    );
  } catch {
    return [];
  } finally {
    db?.close();
  }
}

export async function recordActivityEvent(
  eventName: ActivityEventName,
  activity: Pick<ActivityRecord, "id" | "activityType" | "title" | "currentStage">,
  note: string
): Promise<void> {
  if (!isIdbAvailable()) return;
  let db: IDBDatabase | null = null;
  try {
    db = await openActivityDb();
    const tx = db.transaction(STORE_EVENTS, "readwrite");
    const store = tx.objectStore(STORE_EVENTS);
    const ev: ActivityEventRecord = {
      id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      eventName,
      activityId: activity.id,
      activityType: activity.activityType,
      activityTitle: activity.title.slice(0, 120),
      stage: activity.currentStage,
      timestamp: new Date().toISOString(),
      note: note.slice(0, 220),
    };
    await wrapReq(store.put(ev));

    // Trim old events beyond MAX_EVENTS
    const all = (await wrapReq<ActivityEventRecord[]>(store.getAll())) ?? [];
    if (all.length > MAX_EVENTS) {
      const sorted = all.sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );
      for (const stale of sorted.slice(MAX_EVENTS)) {
        await wrapReq(store.delete(stale.id));
      }
    }
  } catch {
    // Non-blocking audit log
  } finally {
    db?.close();
  }
}

export async function loadActivityEvents(limit = 50): Promise<ActivityEventRecord[]> {
  if (!isIdbAvailable()) return [];
  let db: IDBDatabase | null = null;
  try {
    db = await openActivityDb();
    const tx = db.transaction(STORE_EVENTS, "readonly");
    const all = (await wrapReq<ActivityEventRecord[]>(tx.objectStore(STORE_EVENTS).getAll())) ?? [];
    return all
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, limit);
  } catch {
    return [];
  } finally {
    db?.close();
  }
}

/**
 * Conflict-safe checkpoint upsert.
 * Never overwrites a newer saved record from another tab with an older timestamp.
 */
export async function saveActivityCheckpoint(
  record: ActivityRecord,
  options?: { eventName?: ActivityEventName; eventNote?: string; allowWhenTrackingOff?: boolean }
): Promise<{ saved: boolean; conflict: boolean; record: ActivityRecord }> {
  const settings = await loadActivityPrivacySettings();
  if (!settings.trackingEnabled && !options?.allowWhenTrackingOff) {
    return { saved: false, conflict: false, record };
  }

  const db = await openActivityDb();
  try {
    const tx = db.transaction(STORE_ACTIVITIES, "readwrite");
    const store = tx.objectStore(STORE_ACTIVITIES);
    const existingRaw = await wrapReq<unknown>(store.get(record.id));
    if (existingRaw) {
      const existing = migrateCheckpoint(existingRaw).record;
      if (existing) {
        const existingMs = new Date(existing.updatedAt).getTime();
        const incomingMs = new Date(record.updatedAt).getTime();
        if (existingMs > incomingMs) {
          // Conflict protection: keep newer checkpoint intact
          return { saved: false, conflict: true, record: existing };
        }
        // Preserve hasRetainedDocument if caller didn't explicitly change it
        record = {
          ...record,
          hasRetainedDocument: record.hasRetainedDocument || existing.hasRetainedDocument,
          createdAt: existing.createdAt,
        };
      }
    }

    const cleanRecord: ActivityRecord = {
      ...record,
      version: CHECKPOINT_VERSION,
      storageLocation: "local_indexeddb",
      ownerScope: "local_guest",
      saveStatus: "saved",
    };
    await wrapReq(store.put(cleanRecord));

    if (options?.eventName) {
      await recordActivityEvent(
        options.eventName,
        cleanRecord,
        options.eventNote ?? `Stage: ${cleanRecord.currentStage}`
      );
    }
    notifyTabs("updated", cleanRecord.id);
    return { saved: true, conflict: false, record: cleanRecord };
  } finally {
    db.close();
  }
}

export async function renameActivity(id: string, newTitle: string): Promise<ActivityRecord | null> {
  const trimmed = newTitle.trim().slice(0, 120);
  if (!trimmed) return null;
  const db = await openActivityDb();
  try {
    const tx = db.transaction(STORE_ACTIVITIES, "readwrite");
    const store = tx.objectStore(STORE_ACTIVITIES);
    const raw = await wrapReq<unknown>(store.get(id));
    const parsed = migrateCheckpoint(raw).record;
    if (!parsed) return null;
    const updated: ActivityRecord = {
      ...parsed,
      title: trimmed,
      updatedAt: new Date().toISOString(),
    };
    await wrapReq(store.put(updated));
    await recordActivityEvent("activityUpdated", updated, `Renamed to “${trimmed}”`);
    notifyTabs("updated", id);
    return updated;
  } finally {
    db.close();
  }
}

export async function markActivityStatus(
  id: string,
  status: ActivityRecord["status"],
  eventName?: ActivityEventName,
  note?: string
): Promise<ActivityRecord | null> {
  const db = await openActivityDb();
  try {
    const tx = db.transaction(STORE_ACTIVITIES, "readwrite");
    const store = tx.objectStore(STORE_ACTIVITIES);
    const raw = await wrapReq<unknown>(store.get(id));
    const parsed = migrateCheckpoint(raw).record;
    if (!parsed) return null;
    const now = new Date().toISOString();
    const updated: ActivityRecord = {
      ...parsed,
      status,
      updatedAt: now,
      lastAccessedAt: now,
    };
    await wrapReq(store.put(updated));
    if (eventName) {
      await recordActivityEvent(eventName, updated, note ?? `Status: ${status}`);
    }
    notifyTabs("updated", id);
    return updated;
  } finally {
    db.close();
  }
}

/**
 * Atomically deletes an activity record, its checkpoint, AND any retained document.
 */
export async function deleteActivity(id: string): Promise<void> {
  if (!isIdbAvailable()) return;
  const db = await openActivityDb();
  try {
    const tx = db.transaction([STORE_ACTIVITIES, STORE_RETAINED_DOCS, STORE_EVENTS], "readwrite");
    const actStore = tx.objectStore(STORE_ACTIVITIES);
    const raw = await wrapReq<unknown>(actStore.get(id));
    const parsed = migrateCheckpoint(raw).record;

    await wrapReq(actStore.delete(id));
    await wrapReq(tx.objectStore(STORE_RETAINED_DOCS).delete(id));

    if (parsed) {
      const evStore = tx.objectStore(STORE_EVENTS);
      const ev: ActivityEventRecord = {
        id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        eventName: "activityDeleted",
        activityId: id,
        activityType: parsed.activityType,
        activityTitle: parsed.title,
        stage: parsed.currentStage,
        timestamp: new Date().toISOString(),
        note: "Deleted local checkpoint and any retained document",
      };
      await wrapReq(evStore.put(ev));
    }
    notifyTabs("deleted", id);
  } finally {
    db.close();
  }
}

export async function deleteActivitiesBulk(ids: string[]): Promise<void> {
  for (const id of ids) {
    await deleteActivity(id);
  }
}

export async function clearAllActivityData(): Promise<string> {
  const cleanedAt = new Date().toISOString();
  if (!isIdbAvailable()) return cleanedAt;
  const db = await openActivityDb();
  try {
    const tx = db.transaction(
      [STORE_ACTIVITIES, STORE_EVENTS, STORE_RETAINED_DOCS, STORE_PREFS],
      "readwrite"
    );
    await Promise.all([
      wrapReq(tx.objectStore(STORE_ACTIVITIES).clear()),
      wrapReq(tx.objectStore(STORE_EVENTS).clear()),
      wrapReq(tx.objectStore(STORE_RETAINED_DOCS).clear()),
    ]);
    const existingSettings = await wrapReq<{ key: string; value: ActivityPrivacySettings } | undefined>(
      tx.objectStore(STORE_PREFS).get(PREF_SETTINGS_KEY)
    );
    const nextSettings: ActivityPrivacySettings = {
      trackingEnabled: existingSettings?.value?.trackingEnabled ?? true,
      lastCleanupAt: cleanedAt,
    };
    await wrapReq(tx.objectStore(STORE_PREFS).put({ key: PREF_SETTINGS_KEY, value: nextSettings }));
    notifyTabs("cleared");
    return cleanedAt;
  } finally {
    db.close();
  }
}

// === Optional Explicit Opt-In Local Document Retention (<= 5 MB) ===

export function validateRetainableFile(file: File): string | null {
  if (!ALLOWED_DOC_TYPES.has(file.type)) {
    return "Only PDF, JPG, or PNG files can be retained or associated.";
  }
  if (file.size > MAX_RETAINED_DOC_BYTES) {
    return "Optional local retention supports files up to 5 MB. Larger files remain session-only.";
  }
  return null;
}

export async function retainDocumentForActivity(activityId: string, file: File): Promise<void> {
  const err = validateRetainableFile(file);
  if (err) throw new Error(err);

  const db = await openActivityDb();
  try {
    const tx = db.transaction([STORE_RETAINED_DOCS, STORE_ACTIVITIES], "readwrite");
    const rec: RetainedDocumentRecord = {
      activityId,
      fileName: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
      blob: file,
      retainedAt: new Date().toISOString(),
    };
    await wrapReq(tx.objectStore(STORE_RETAINED_DOCS).put(rec));

    const actStore = tx.objectStore(STORE_ACTIVITIES);
    const raw = await wrapReq<unknown>(actStore.get(activityId));
    const parsed = migrateCheckpoint(raw).record;
    if (parsed) {
      await wrapReq(
        actStore.put({
          ...parsed,
          hasRetainedDocument: true,
          sourceFileName: file.name,
          updatedAt: new Date().toISOString(),
        })
      );
    }
    notifyTabs("updated", activityId);
  } finally {
    db.close();
  }
}

export async function getRetainedDocument(activityId: string): Promise<File | null> {
  if (!isIdbAvailable()) return null;
  let db: IDBDatabase | null = null;
  try {
    db = await openActivityDb();
    const tx = db.transaction(STORE_RETAINED_DOCS, "readonly");
    const rec = await wrapReq<RetainedDocumentRecord | undefined>(
      tx.objectStore(STORE_RETAINED_DOCS).get(activityId)
    );
    if (!rec) return null;
    return new File([rec.blob], rec.fileName, { type: rec.mimeType });
  } catch {
    return null;
  } finally {
    db?.close();
  }
}

export async function removeRetainedDocument(activityId: string): Promise<void> {
  if (!isIdbAvailable()) return;
  const db = await openActivityDb();
  try {
    const tx = db.transaction([STORE_RETAINED_DOCS, STORE_ACTIVITIES], "readwrite");
    await wrapReq(tx.objectStore(STORE_RETAINED_DOCS).delete(activityId));
    const actStore = tx.objectStore(STORE_ACTIVITIES);
    const raw = await wrapReq<unknown>(actStore.get(activityId));
    const parsed = migrateCheckpoint(raw).record;
    if (parsed) {
      await wrapReq(
        actStore.put({
          ...parsed,
          hasRetainedDocument: false,
          updatedAt: new Date().toISOString(),
        })
      );
    }
    notifyTabs("updated", activityId);
  } finally {
    db.close();
  }
}

// === Safe Resume / Restore Validator ===

export async function restoreCheckpoint(
  activityId: string,
  hasInMemoryDoc: boolean
): Promise<CheckpointRestoreResult> {
  if (!isIdbAvailable()) {
    return {
      status: "invalid",
      activity: null,
      retainedFile: null,
      message: "Local browser storage is unavailable.",
      warnings: [],
    };
  }
  let db: IDBDatabase | null = null;
  try {
    db = await openActivityDb();
    const tx = db.transaction(STORE_ACTIVITIES, "readonly");
    const raw = await wrapReq<unknown>(tx.objectStore(STORE_ACTIVITIES).get(activityId));
    if (!raw) {
      return {
        status: "not_found",
        activity: null,
        retainedFile: null,
        message: "This activity could not be found. It may have been deleted in another tab.",
        warnings: [],
      };
    }

    const { record, migrated, warnings } = migrateCheckpoint(raw);
    if (!record) {
      return {
        status: "invalid",
        activity: null,
        retainedFile: null,
        message: "Saved checkpoint is damaged or incompatible.",
        warnings,
      };
    }

    const retainedFile = record.hasRetainedDocument ? await getRetainedDocument(activityId) : null;

    // Touch lastAccessedAt safely
    const nowIso = new Date().toISOString();
    await saveActivityCheckpoint(
      {
        ...record,
        lastAccessedAt: nowIso,
        updatedAt: record.updatedAt,
      },
      {
        eventName: "checkpointRestored",
        eventNote: migrated ? "Restored after safe schema migration" : "Resumed saved checkpoint",
        allowWhenTrackingOff: true,
      }
    );

    if (record.requiresDocumentToResume && !hasInMemoryDoc && !retainedFile) {
      return {
        status: "needs_document",
        activity: { ...record, status: "needs_document", lastAccessedAt: nowIso },
        retainedFile: null,
        message:
          "The original document was not stored locally (session-only privacy default). Select the file to continue from this checkpoint.",
        warnings,
      };
    }

    return {
      status: migrated ? "migrated" : "ready",
      activity: { ...record, lastAccessedAt: nowIso },
      retainedFile,
      message: migrated
        ? "Checkpoint migrated safely and restored."
        : "Your previous progress has been restored.",
      warnings,
    };
  } catch (err) {
    return {
      status: "invalid",
      activity: null,
      retainedFile: null,
      message: describeStorageError(err),
      warnings: [],
    };
  } finally {
    db?.close();
  }
}

// === Storage Usage Diagnostics ===

export async function getActivityStorageStats(): Promise<ActivityStorageStats> {
  const settings = await loadActivityPrivacySettings();
  if (!isIdbAvailable()) {
    return {
      activityCount: 0,
      retainedDocCount: 0,
      retainedDocBytes: 0,
      quotaUsageBytes: null,
      quotaLimitBytes: null,
      storageAvailable: false,
      lastCleanupAt: settings.lastCleanupAt,
      trackingEnabled: settings.trackingEnabled,
    };
  }

  let db: IDBDatabase | null = null;
  let activityCount = 0;
  let retainedDocCount = 0;
  let retainedDocBytes = 0;
  try {
    db = await openActivityDb();
    const tx = db.transaction([STORE_ACTIVITIES, STORE_RETAINED_DOCS], "readonly");
    const acts = (await wrapReq<unknown[]>(tx.objectStore(STORE_ACTIVITIES).getAll())) ?? [];
    const docs = (await wrapReq<RetainedDocumentRecord[]>(tx.objectStore(STORE_RETAINED_DOCS).getAll())) ?? [];
    activityCount = acts.length;
    retainedDocCount = docs.length;
    retainedDocBytes = docs.reduce((sum, d) => sum + (d.sizeBytes || 0), 0);
  } catch {
    // Keep zeros on error
  } finally {
    db?.close();
  }

  let quotaUsageBytes: number | null = null;
  let quotaLimitBytes: number | null = null;
  try {
    if (navigator.storage && typeof navigator.storage.estimate === "function") {
      const est = await navigator.storage.estimate();
      quotaUsageBytes = typeof est.usage === "number" ? est.usage : null;
      quotaLimitBytes = typeof est.quota === "number" ? est.quota : null;
    }
  } catch {
    // Optional browser API
  }

  return {
    activityCount,
    retainedDocCount,
    retainedDocBytes,
    quotaUsageBytes,
    quotaLimitBytes,
    storageAvailable: true,
    lastCleanupAt: settings.lastCleanupAt,
    trackingEnabled: settings.trackingEnabled,
  };
}

// === Privacy-Safe Metadata Export (JSON / CSV — NEVER includes raw documents or answers) ===

function sanitizeForExport(a: ActivityRecord) {
  return {
    id: a.id,
    activityType: a.activityType,
    title: a.title,
    documentTypeLabel: a.documentTypeLabel ?? "",
    currentStage: a.currentStage,
    completedStages: a.completedStages,
    pendingStages: a.pendingStages,
    progressPercent: a.progressPercent,
    status: a.status,
    storageLocation: "Local device (IndexedDB)",
    hasRetainedDocument: a.hasRetainedDocument,
    preferredLanguage: a.preferredLanguage,
    createdAt: a.createdAt,
    updatedAt: a.updatedAt,
    lastAccessedAt: a.lastAccessedAt,
    checkpointVersion: a.version,
  };
}

export function exportActivitiesToJson(activities: ActivityRecord[]): string {
  return JSON.stringify(
    {
      exportedBy: "FormSaathi AI — My Activity & History",
      privacyNote:
        "Metadata export only. Contains no uploaded document contents, extracted document text, form answers, passwords, or API keys.",
      exportedAt: new Date().toISOString(),
      count: activities.length,
      activities: activities.map(sanitizeForExport),
    },
    null,
    2
  );
}

function escapeCsv(val: unknown): string {
  const str = String(val ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportActivitiesToCsv(activities: ActivityRecord[]): string {
  const headers = [
    "id",
    "title",
    "activityType",
    "documentTypeLabel",
    "currentStage",
    "progressPercent",
    "status",
    "hasRetainedDocument",
    "storageLocation",
    "createdAt",
    "updatedAt",
    "lastAccessedAt",
    "checkpointVersion",
  ];
  const rows = activities.map((a) => {
    const s = sanitizeForExport(a);
    return headers.map((h) => escapeCsv((s as Record<string, unknown>)[h])).join(",");
  });
  return [headers.join(","), ...rows].join("\n");
}

export function triggerFileDownload(content: string, fileName: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
