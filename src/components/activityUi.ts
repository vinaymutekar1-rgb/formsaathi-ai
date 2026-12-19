import type {
  ActivitySaveStatus,
  ActivityStatus,
  ActivityType,
} from "../types/activity";

export const ACTIVITY_TYPE_META: Record<
  ActivityType,
  { label: string; toneClass: string; badgeClass: string }
> = {
  document_analysis: {
    label: "Document Analysis",
    toneClass: "fs-tile-blue",
    badgeClass: "bg-gblue-soft text-gblue-deep",
  },
  form_completion: {
    label: "Form Completion",
    toneClass: "fs-tile-cyan",
    badgeClass: "bg-teal-soft text-teal",
  },
  application_preparation: {
    label: "Application Preparation",
    toneClass: "fs-tile-amber",
    badgeClass: "bg-gyellow-soft text-gyellow-dark",
  },
  mission_control: {
    label: "Mission Control",
    toneClass: "fs-tile-blue",
    badgeClass: "bg-gblue-soft text-gblue-deep",
  },
  document_comparison: {
    label: "Document Comparison",
    toneClass: "fs-tile-cyan",
    badgeClass: "bg-teal-soft text-teal",
  },
  knowledge_centre: {
    label: "Knowledge Centre",
    toneClass: "fs-tile-green",
    badgeClass: "bg-ggreen-soft text-ggreen-dark",
  },
  other_workflow: {
    label: "Other Workflow",
    toneClass: "bg-surface",
    badgeClass: "bg-surface-container text-ink",
  },
};

export const ACTIVITY_STATUS_META: Record<
  ActivityStatus,
  { label: string; className: string }
> = {
  in_progress: {
    label: "In Progress",
    className: "bg-gblue-soft text-gblue-deep",
  },
  draft_saved: {
    label: "Draft Saved",
    className: "bg-teal-soft text-teal",
  },
  waiting_for_input: {
    label: "Waiting for User Input",
    className: "bg-gyellow-soft text-gyellow-dark",
  },
  ready_to_review: {
    label: "Ready to Review",
    className: "bg-ggreen-soft text-ggreen-dark",
  },
  interrupted: {
    label: "Interrupted",
    className: "bg-gred-soft text-gred-dark",
  },
  completed: {
    label: "Completed",
    className: "bg-ggreen-soft text-ggreen-dark",
  },
  needs_document: {
    label: "Needs Document",
    className: "bg-gyellow-soft text-gyellow-dark",
  },
};

export const SAVE_STATUS_LABEL: Record<ActivitySaveStatus, string> = {
  saved: "Saved locally",
  saving: "Saving…",
  unsaved: "Unsaved changes",
  error: "Save error",
};

export function formatRelativeTime(iso: string): string {
  const ms = new Date(iso).getTime();
  if (!Number.isFinite(ms)) return "Recently";
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 45) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(ms).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: diffDay > 300 ? "numeric" : undefined,
  });
}

export function formatExactDateTime(iso: string): string {
  const ms = new Date(iso).getTime();
  if (!Number.isFinite(ms)) return "—";
  return new Date(ms).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
