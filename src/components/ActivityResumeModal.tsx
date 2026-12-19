import { useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileUp,
  HardDrive,
  Loader2,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import type { ActivityRecord, CheckpointRestoreResult } from "../types/activity";
import { MAX_RETAINED_DOC_BYTES } from "../types/activity";
import { validateRetainableFile } from "../lib/activityHistory";
import {
  ACTIVITY_STATUS_META,
  ACTIVITY_TYPE_META,
  formatExactDateTime,
} from "./activityUi";

interface ActivityResumeModalProps {
  mode: "closed" | "restoring" | "needs_document" | "details" | "confirm_delete" | "confirm_clear_all";
  activity: ActivityRecord | null;
  restoreResult?: CheckpointRestoreResult | null;
  clearCount?: number;
  onClose: () => void;
  onResumeWithFile: (activity: ActivityRecord, file: File, retainLocally: boolean) => void;
  onRemoveRetainedDoc: (activityId: string) => void;
  onConfirmDelete: (activity: ActivityRecord) => void;
  onConfirmClearAll: () => void;
}

export function ActivityResumeModal({
  mode,
  activity,
  restoreResult,
  clearCount = 0,
  onClose,
  onResumeWithFile,
  onRemoveRetainedDoc,
  onConfirmDelete,
  onConfirmClearAll,
}: ActivityResumeModalProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [retainOptIn, setRetainOptIn] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (mode === "closed") return null;

  const handleFilePick = (file: File | undefined) => {
    setFileError(null);
    if (!file) return;
    if (!["application/pdf", "image/jpeg", "image/png"].includes(file.type)) {
      setFileError("Please select a valid PDF, JPG, or PNG document.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setFileError("File exceeds the 10 MB session upload limit.");
      return;
    }
    setSelectedFile(file);
    if (retainOptIn && validateRetainableFile(file)) {
      setRetainOptIn(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-scrim backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      onClick={() => {
        if (mode !== "restoring") onClose();
      }}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-canvas border border-line m3-elev-3 animate-fs-drawer"
        onClick={(e) => e.stopPropagation()}
      >
        {/* RESTORING TRANSITION */}
        {mode === "restoring" && (
          <div className="p-8 text-center space-y-3">
            <Loader2 className="w-8 h-8 animate-spin text-gblue-dark mx-auto" />
            <h2 className="text-base font-bold text-charcoal">
              Restoring your previous work…
            </h2>
            <p className="text-xs text-muted">
              Validating checkpoint schema, stage progress, and document availability.
            </p>
          </div>
        )}

        {/* DOCUMENT REQUIRED TO RESUME */}
        {mode === "needs_document" && activity && (
          <>
            <div className="px-5 py-4 border-b border-line flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <AlertTriangle className="w-5 h-5 text-gyellow-dark shrink-0" />
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-charcoal">
                    Document Required to Resume
                  </h2>
                  <p className="text-[11px] text-muted truncate">{activity.title}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-muted hover:text-charcoal hover:bg-surface-container cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="rounded-xl bg-gyellow-soft/75 border border-gyellow/40 p-3.5 text-gyellow-dark leading-relaxed">
                {restoreResult?.message ||
                  "For your privacy, the original document was kept only in your previous browser session and was not retained locally. Select the document again to continue from your saved checkpoint."}
              </div>

              {activity.sourceFileName && (
                <p className="text-muted">
                  Previous file name hint:{" "}
                  <strong className="text-charcoal font-medium">{activity.sourceFileName}</strong>
                </p>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                className="hidden"
                onChange={(e) => handleFilePick(e.target.files?.[0])}
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full rounded-xl border-2 border-dashed border-line-strong bg-surface hover:bg-surface-container p-5 text-center space-y-1.5 transition-colors cursor-pointer"
              >
                <FileUp className="w-6 h-6 text-gblue-dark mx-auto" />
                <p className="text-xs font-semibold text-charcoal">
                  {selectedFile ? selectedFile.name : "Select Document (PDF, JPG, or PNG)"}
                </p>
                <p className="text-[11px] text-muted">
                  {selectedFile
                    ? "Ready to confirm and associate with this activity"
                    : "Click to choose the file from your device"}
                </p>
              </button>

              {fileError && (
                <p className="text-xs text-gred-dark font-medium">{fileError}</p>
              )}

              {selectedFile && selectedFile.size <= MAX_RETAINED_DOC_BYTES && (
                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-surface border border-line cursor-pointer">
                  <input
                    type="checkbox"
                    checked={retainOptIn}
                    onChange={(e) => setRetainOptIn(e.target.checked)}
                    className="mt-0.5 accent-[var(--fs-gblue-btn)]"
                  />
                  <span className="text-[11.5px] text-ink leading-snug">
                    <strong className="text-charcoal">
                      Keep this document on this device so I can resume later.
                    </strong>{" "}
                    Optional (max 5 MB). Stored in unencrypted browser IndexedDB accessible on this device profile. You can remove it anytime in Settings or Activity History.
                  </span>
                </label>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-lg text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-container cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!selectedFile}
                  onClick={() => {
                    if (selectedFile) {
                      onResumeWithFile(activity, selectedFile, retainOptIn);
                    }
                  }}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-gblue-dark hover:bg-gblue-deep disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                >
                  Confirm & Resume
                </button>
              </div>
            </div>
          </>
        )}

        {/* ACTIVITY DETAILS */}
        {mode === "details" && activity && (
          <>
            <div className="px-5 py-4 border-b border-line flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-charcoal truncate">Activity Details</h2>
                <p className="text-[11px] text-muted truncate">{ACTIVITY_TYPE_META[activity.activityType].label}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close details"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-muted hover:text-charcoal hover:bg-surface-container cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold ${ACTIVITY_STATUS_META[activity.status].className}`}>
                    {ACTIVITY_STATUS_META[activity.status].label}
                  </span>
                  <span className="px-2 py-0.5 rounded-md text-[10.5px] font-medium bg-surface-container text-muted">
                    Checkpoint v{activity.version}
                  </span>
                </div>
                <h3 className="text-base font-bold text-charcoal">{activity.title}</h3>
                {activity.documentTypeLabel && (
                  <p className="text-muted">Document type: {activity.documentTypeLabel}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-surface border border-line p-3">
                  <p className="text-[10.5px] text-muted uppercase font-semibold">Current Stage</p>
                  <p className="text-charcoal font-semibold mt-0.5">{activity.currentStage}</p>
                </div>
                <div className="rounded-xl bg-surface border border-line p-3">
                  <p className="text-[10.5px] text-muted uppercase font-semibold">Progress</p>
                  <p className="text-charcoal font-semibold tabular-nums mt-0.5">{activity.progressPercent}%</p>
                </div>
                <div className="rounded-xl bg-surface border border-line p-3">
                  <p className="text-[10.5px] text-muted uppercase font-semibold">Last Accessed</p>
                  <p className="text-charcoal font-medium mt-0.5">{formatExactDateTime(activity.lastAccessedAt)}</p>
                </div>
                <div className="rounded-xl bg-surface border border-line p-3">
                  <p className="text-[10.5px] text-muted uppercase font-semibold">Created</p>
                  <p className="text-charcoal font-medium mt-0.5">{formatExactDateTime(activity.createdAt)}</p>
                </div>
              </div>

              <div className="rounded-xl bg-surface border border-line p-3.5 space-y-2">
                <p className="font-semibold text-charcoal flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-ggreen-dark" />
                  Completed Stages
                </p>
                {activity.completedStages.length === 0 ? (
                  <p className="text-muted">No stages completed yet.</p>
                ) : (
                  <ul className="space-y-1 text-ink">
                    {activity.completedStages.map((s) => (
                      <li key={s}>• {s}</li>
                    ))}
                  </ul>
                )}
              </div>

              {activity.pendingStages.length > 0 && (
                <div className="rounded-xl bg-surface border border-line p-3.5 space-y-2">
                  <p className="font-semibold text-charcoal">Pending Stages</p>
                  <ul className="space-y-1 text-muted">
                    {activity.pendingStages.map((s) => (
                      <li key={s}>◦ {s}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="rounded-xl bg-surface border border-line p-3.5 flex items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="font-semibold text-charcoal flex items-center gap-1.5">
                    <HardDrive className="w-4 h-4 text-teal" />
                    Storage: Local device (Guest Mode)
                  </p>
                  <p className="text-[11px] text-muted leading-snug">
                    {activity.hasRetainedDocument
                      ? "An optional copy of this file is retained locally on this device."
                      : "Metadata checkpoint only. Uploaded document contents were not stored."}
                  </p>
                </div>
                {activity.hasRetainedDocument && (
                  <button
                    type="button"
                    onClick={() => onRemoveRetainedDoc(activity.id)}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-gred-dark bg-gred-soft hover:opacity-90 shrink-0 cursor-pointer"
                  >
                    Remove File
                  </button>
                )}
              </div>
            </div>
          </>
        )}

        {/* CONFIRM DELETE SINGLE ACTIVITY */}
        {mode === "confirm_delete" && activity && (
          <div className="p-5 sm:p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-gred-soft flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-gred-dark" />
              </div>
              <div className="space-y-1">
                <h2 className="text-sm sm:text-base font-bold text-charcoal">
                  Delete saved activity?
                </h2>
                <p className="text-xs text-muted leading-relaxed">
                  This permanently deletes the local checkpoint for{" "}
                  <strong className="text-charcoal">{activity.title}</strong>
                  {activity.hasRetainedDocument ? " and its retained document copy" : ""} from this device. It does not remove any separate Application Journey or Memory Vault items.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-lg text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-container cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => onConfirmDelete(activity)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-gred-dark hover:opacity-90 cursor-pointer"
              >
                Delete Activity
              </button>
            </div>
          </div>
        )}

        {/* CONFIRM CLEAR ALL HISTORY */}
        {mode === "confirm_clear_all" && (
          <div className="p-5 sm:p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-gred-soft flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5 text-gred-dark" />
              </div>
              <div className="space-y-1">
                <h2 className="text-sm sm:text-base font-bold text-charcoal">
                  Clear local activity history?
                </h2>
                <p className="text-xs text-muted leading-relaxed">
                  This will remove all {clearCount} saved local activity checkpoint{clearCount === 1 ? "" : "s"}, activity event logs, and any retained documents stored in this browser profile. Memory Vault entries and Application Journey records remain untouched.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-lg text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-container cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onConfirmClearAll}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-gred-dark hover:opacity-90 cursor-pointer"
              >
                Clear All Local History
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
