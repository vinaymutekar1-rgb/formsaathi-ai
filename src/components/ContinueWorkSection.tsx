import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Clock,
  Eye,
  HardDrive,
  MoreVertical,
  Pencil,
  Play,
  Trash2,
  UploadCloud,
} from "lucide-react";
import type { ActivityRecord } from "../types/activity";
import {
  ACTIVITY_STATUS_META,
  ACTIVITY_TYPE_META,
  SAVE_STATUS_LABEL,
  formatRelativeTime,
} from "./activityUi";
import { EmptyStateIllustration } from "./FormSaathiIllustrations";

interface ContinueWorkSectionProps {
  activities: ActivityRecord[];
  trackingEnabled: boolean;
  onResume: (activity: ActivityRecord) => void;
  onViewDetails: (activity: ActivityRecord) => void;
  onRename: (activity: ActivityRecord, nextTitle: string) => void;
  onDelete: (activity: ActivityRecord) => void;
  onViewAll: () => void;
  onStartUpload: () => void;
}

export function ContinueWorkSection({
  activities,
  trackingEnabled,
  onResume,
  onViewDetails,
  onRename,
  onDelete,
  onViewAll,
  onStartUpload,
}: ContinueWorkSectionProps) {
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setMenuOpenId(null);
      }
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  // Only show unfinished or recently interrupted work on the Overview dashboard
  const resumable = activities
    .filter((a) => a.status !== "completed")
    .slice(0, 4);

  const commitRename = (activity: ActivityRecord) => {
    const trimmed = renameDraft.trim();
    if (trimmed && trimmed !== activity.title) {
      onRename(activity, trimmed);
    }
    setRenamingId(null);
  };

  return (
    <section
      aria-labelledby="continue-work-heading"
      className="rounded-2xl bg-canvas border border-line p-4 sm:p-6 space-y-4 m3-elev-1"
      ref={menuContainerRef}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <h2 id="continue-work-heading" className="text-sm sm:text-base font-bold text-charcoal">
            Continue Where You Left Off
          </h2>
          <p className="text-xs text-muted mt-0.5">
            Pick up right where you stopped.
            {!trackingEnabled && (
              <span className="ml-1.5 text-gyellow-dark font-medium">
                (Activity tracking paused in Settings)
              </span>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={onViewAll}
          className="inline-flex items-center gap-1 text-xs font-semibold text-gblue-dark hover:underline whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
        >
          View All History
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {resumable.length === 0 ? (
        <div className="rounded-xl bg-surface border border-line p-5 sm:p-6 flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
          <EmptyStateIllustration className="w-20 h-16 shrink-0" />
          <div className="flex-1 min-w-0 space-y-1">
            <p className="text-sm font-semibold text-charcoal">No unfinished work saved yet</p>
            <p className="text-xs text-muted leading-relaxed">
              When you analyze a document, fill a form, run Mission Control, or track an application, safe local checkpoints automatically appear here so you can resume anytime.
            </p>
          </div>
          <button
            type="button"
            onClick={onStartUpload}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-gblue-dark hover:bg-gblue-deep transition-colors whitespace-nowrap shrink-0 cursor-pointer w-full sm:w-auto"
          >
            <UploadCloud className="w-3.5 h-3.5" aria-hidden="true" />
            Upload Document
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
          {resumable.map((act) => {
            const typeMeta = ACTIVITY_TYPE_META[act.activityType];
            const statusMeta = ACTIVITY_STATUS_META[act.status];
            const isMenuOpen = menuOpenId === act.id;
            const isRenaming = renamingId === act.id;

            return (
              <article
                key={act.id}
                className="relative rounded-2xl bg-surface border border-line p-4 flex flex-col justify-between gap-3 fs-card-interactive min-w-0"
              >
                {/* Top row: Category + Status + Menu */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <span className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold ${typeMeta.badgeClass}`}>
                      {typeMeta.label}
                    </span>
                    <span className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold ${statusMeta.className}`}>
                      {statusMeta.label}
                    </span>
                  </div>

                  <div className="relative shrink-0">
                    <button
                      type="button"
                      onClick={() => setMenuOpenId(isMenuOpen ? null : act.id)}
                      aria-label={`More options for ${act.title}`}
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-muted hover:text-charcoal hover:bg-surface-container cursor-pointer"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>

                    {isMenuOpen && (
                      <div className="absolute right-0 mt-1 w-44 rounded-xl bg-canvas border border-line m3-elev-3 p-1 z-20 animate-fs-drawer">
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpenId(null);
                            onViewDetails(act);
                          }}
                          className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-ink hover:bg-surface-container flex items-center gap-2 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View Details
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpenId(null);
                            setRenamingId(act.id);
                            setRenameDraft(act.title);
                          }}
                          className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-ink hover:bg-surface-container flex items-center gap-2 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Rename
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpenId(null);
                            onDelete(act);
                          }}
                          className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-gred-dark hover:bg-gred-soft flex items-center gap-2 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Title & Meta */}
                <div className="space-y-1 min-w-0">
                  {isRenaming ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        commitRename(act);
                      }}
                      className="flex items-center gap-1.5"
                    >
                      <input
                        type="text"
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        autoFocus
                        maxLength={120}
                        className="flex-1 min-w-0 px-2.5 py-1 rounded-lg bg-canvas border border-gblue-dark text-xs text-charcoal outline-none"
                      />
                      <button
                        type="submit"
                        className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-gblue-dark text-white cursor-pointer"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setRenamingId(null)}
                        className="px-2 py-1 rounded-lg text-xs text-muted hover:text-charcoal cursor-pointer"
                      >
                        Cancel
                      </button>
                    </form>
                  ) : (
                    <h3 className="text-sm font-bold text-charcoal leading-snug line-clamp-1">
                      {act.title}
                    </h3>
                  )}

                  <p className="text-xs text-muted truncate">
                    {act.documentTypeLabel ? `${act.documentTypeLabel} · ` : ""}
                    Stage: <span className="text-ink font-medium">{act.currentStage}</span>
                  </p>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-muted">
                    <span className="tabular-nums font-medium text-ink">
                      {act.progressPercent}% complete
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      {formatRelativeTime(act.lastAccessedAt)}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-surface-container overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        act.status === "interrupted" || act.status === "needs_document"
                          ? "bg-gyellow-dark"
                          : act.status === "ready_to_review"
                          ? "bg-ggreen-btn"
                          : "bg-gblue-btn"
                      }`}
                      style={{ width: `${Math.max(4, act.progressPercent)}%` }}
                    />
                  </div>
                </div>

                {/* Footer: Save Status + Storage + Resume */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-line/70">
                  <div className="flex items-center gap-2 text-[10.5px] text-muted min-w-0">
                    <span className="inline-flex items-center gap-1 truncate">
                      <HardDrive className="w-3 h-3 shrink-0 text-teal" aria-hidden="true" />
                      Local device
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{SAVE_STATUS_LABEL[act.saveStatus]}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onResume(act)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white bg-gblue-dark hover:bg-gblue-deep transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Play className="w-3 h-3" aria-hidden="true" />
                    Resume
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
