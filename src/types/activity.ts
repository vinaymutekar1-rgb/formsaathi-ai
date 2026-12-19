import type { AppRoute } from "../components/AppShell";
import type { SupportedLanguage, WorkflowStep } from "./form";

export const CHECKPOINT_VERSION = 1;
export const MAX_RETAINED_DOC_BYTES = 5 * 1024 * 1024; // 5 MB explicit opt-in limit

export type ActivityType =
  | "document_analysis"
  | "form_completion"
  | "application_preparation"
  | "mission_control"
  | "document_comparison"
  | "knowledge_centre"
  | "other_workflow";

export type ActivityStatus =
  | "in_progress"
  | "draft_saved"
  | "waiting_for_input"
  | "ready_to_review"
  | "interrupted"
  | "completed"
  | "needs_document";

export type ActivitySaveStatus = "saved" | "saving" | "unsaved" | "error";

export type ActivityEventName =
  | "activityCreated"
  | "activityUpdated"
  | "checkpointSaved"
  | "checkpointRestored"
  | "activityCompleted"
  | "activityInterrupted"
  | "activityDeleted";

export interface ActivitySafeMeta {
  fieldCount?: number;
  filledCount?: number;
  checklistTotal?: number;
  checklistChecked?: number;
  agentReportsCount?: number;
  readinessScore?: number;
  journeyId?: string;
  journeyStage?: string;
  guideId?: string;
  sessionDocCount?: number;
  docStep?: WorkflowStep;
  hasValidationRun?: boolean;
  planApproved?: boolean;
}

/**
 * Privacy-first persisted checkpoint record.
 * NEVER stores uploaded document bytes, raw images, extracted document text,
 * sensitive personal identifiers, passwords, tokens, or API keys.
 */
export interface ActivityRecord {
  id: string;
  ownerScope: "local_guest"; // Ready for future authenticated user IDs
  activityType: ActivityType;
  title: string;
  workflowId: string;
  route: AppRoute;
  documentTypeLabel?: string;
  sourceFileName?: string;
  currentStage: string;
  completedStages: string[];
  pendingStages: string[];
  progressPercent: number; // 0 - 100
  status: ActivityStatus;
  saveStatus: ActivitySaveStatus;
  storageLocation: "local_indexeddb";
  requiresDocumentToResume: boolean;
  hasRetainedDocument: boolean;
  preferredLanguage: SupportedLanguage;
  safeMeta: ActivitySafeMeta;
  createdAt: string; // ISO-8601 consistent timestamp
  updatedAt: string; // ISO-8601
  lastAccessedAt: string; // ISO-8601
  version: number;
}

export interface ActivityEventRecord {
  id: string;
  eventName: ActivityEventName;
  activityId: string;
  activityType: ActivityType;
  activityTitle: string;
  stage: string;
  timestamp: string; // ISO-8601
  note: string;
}

export interface RetainedDocumentRecord {
  activityId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  blob: Blob;
  retainedAt: string; // ISO-8601
}

export interface ActivityPrivacySettings {
  trackingEnabled: boolean;
  lastCleanupAt: string | null;
}

export interface ActivityStorageStats {
  activityCount: number;
  retainedDocCount: number;
  retainedDocBytes: number;
  quotaUsageBytes: number | null;
  quotaLimitBytes: number | null;
  storageAvailable: boolean;
  lastCleanupAt: string | null;
  trackingEnabled: boolean;
}

export type CheckpointRestoreStatus =
  | "ready"
  | "needs_document"
  | "migrated"
  | "invalid"
  | "not_found";

export interface CheckpointRestoreResult {
  status: CheckpointRestoreStatus;
  activity: ActivityRecord | null;
  retainedFile: File | null;
  message: string;
  warnings: string[];
}
