import { CloudOff, RefreshCw, RotateCcw, Trash2, Wifi } from "lucide-react";
import type { OfflineDraftSnapshot, QueuedOperation } from "../types/form";

interface OfflineStatusBannerProps {
  isOnline: boolean;
  lastSavedAt: number | null;
  pendingDraft: OfflineDraftSnapshot | null;
  queuedOps: QueuedOperation[];
  isRetryingQueue: boolean;
  onRestoreDraft: () => void;
  onDiscardDraft: () => void;
  onClearSavedDraft: () => void;
  onRetryQueue: () => void;
}

export function OfflineStatusBanner({
  isOnline,
  lastSavedAt,
  pendingDraft,
  queuedOps,
  isRetryingQueue,
  onRestoreDraft,
  onDiscardDraft,
  onClearSavedDraft,
  onRetryQueue,
}: OfflineStatusBannerProps) {
  const showBar = !isOnline || pendingDraft || lastSavedAt || queuedOps.length > 0;
  if (!showBar) return null;

  return (
    <div className="no-print max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-2.5 space-y-2">
      {/* Draft recovery prompt after refresh/reopen */}
      {pendingDraft && (
        <div className="rounded-2xl bg-gblue-soft/75 border border-gblue/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="min-w-0">
            <p className="font-semibold text-charcoal">
              Unfinished local draft found: {pendingDraft.doc.formTitle}
            </p>
            <p className="text-[11px] text-ink">
              Saved {new Date(pendingDraft.savedAt).toLocaleString()} (structured JSON & answers only — no raw PDF, API keys, or passwords stored).
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onDiscardDraft}
              className="px-3 py-1 rounded-full bg-canvas text-ink hover:text-charcoal cursor-pointer"
            >
              Discard
            </button>
            <button
              type="button"
              onClick={onRestoreDraft}
              className="inline-flex items-center gap-1 px-3.5 py-1 rounded-full bg-gblue-dark text-white font-semibold hover:bg-gblue-deep cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Restore Draft
            </button>
          </div>
        </div>
      )}

      {/* Connectivity + local save + retry queue bar */}
      {(!isOnline || lastSavedAt || queuedOps.length > 0) && (
        <div
          className={`rounded-2xl px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] border ${
            isOnline
              ? "bg-surface border-line text-muted"
              : "bg-gyellow-soft/80 border-gyellow/40 text-gyellow-dark"
          }`}
        >
          <div className="flex items-center gap-2 flex-wrap">
            {isOnline ? (
              <Wifi className="w-3.5 h-3.5 text-ggreen-dark shrink-0" aria-hidden="true" />
            ) : (
              <CloudOff className="w-3.5 h-3.5 text-gyellow-dark shrink-0" aria-hidden="true" />
            )}
            <span className="font-semibold">
              {isOnline
                ? "Online"
                : "Offline — reviewing saved drafts only (AI actions need connectivity)"}
            </span>
            {lastSavedAt && (
              <span>
                · Draft auto-saved locally {new Date(lastSavedAt).toLocaleTimeString()}
              </span>
            )}
            {queuedOps.length > 0 && (
              <span className="font-semibold text-charcoal">
                · {queuedOps.length} queued operation{queuedOps.length === 1 ? "" : "s"}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {queuedOps.length > 0 && isOnline && (
              <button
                type="button"
                disabled={isRetryingQueue}
                onClick={onRetryQueue}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-canvas border border-line text-gblue-dark font-semibold hover:bg-gblue-soft cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${isRetryingQueue ? "animate-spin" : ""}`} />
                {isRetryingQueue ? "Retrying…" : "Retry Queue"}
              </button>
            )}
            {lastSavedAt && (
              <button
                type="button"
                onClick={onClearSavedDraft}
                className="inline-flex items-center gap-1 text-muted hover:text-gred-dark cursor-pointer"
                title="Delete locally stored draft from IndexedDB"
              >
                <Trash2 className="w-3 h-3" />
                Clear local draft
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
