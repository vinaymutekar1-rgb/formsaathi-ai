import { useMemo, useState } from "react";
import {
  CheckSquare,
  Clock,
  Download,
  Eye,
  HardDrive,
  History,
  Pencil,
  Play,
  Search,
  Square,
  Trash2,
  UploadCloud,
} from "lucide-react";
import type { ActivityEventRecord, ActivityRecord } from "../types/activity";
import {
  exportActivitiesToCsv,
  exportActivitiesToJson,
  triggerFileDownload,
} from "../lib/activityHistory";
import {
  ACTIVITY_STATUS_META,
  ACTIVITY_TYPE_META,
  formatExactDateTime,
} from "./activityUi";
import { EmptyStateIllustration } from "./FormSaathiIllustrations";

type FilterKey =
  | "all"
  | "in_progress"
  | "completed"
  | "drafts"
  | "interrupted"
  | "document_analysis"
  | "applications"
  | "mission_control";

type DateFilterKey = "all" | "today" | "7d" | "30d";

const FILTERS: Array<{ key: FilterKey; label: string }> = [
  { key: "all", label: "All Activities" },
  { key: "in_progress", label: "In Progress" },
  { key: "completed", label: "Completed" },
  { key: "drafts", label: "Drafts" },
  { key: "interrupted", label: "Interrupted" },
  { key: "document_analysis", label: "Document Analysis" },
  { key: "applications", label: "Applications" },
  { key: "mission_control", label: "Mission Control" },
];

interface ActivityHistoryViewProps {
  activities: ActivityRecord[];
  events: ActivityEventRecord[];
  trackingEnabled: boolean;
  onResume: (activity: ActivityRecord) => void;
  onViewDetails: (activity: ActivityRecord) => void;
  onRename: (activity: ActivityRecord, nextTitle: string) => void;
  onDelete: (activity: ActivityRecord) => void;
  onBulkDelete: (ids: string[]) => void;
  onRequestClearAll: () => void;
  onStartUpload: () => void;
}

export function ActivityHistoryView({
  activities,
  events,
  trackingEnabled,
  onResume,
  onViewDetails,
  onRename,
  onDelete,
  onBulkDelete,
  onRequestClearAll,
  onStartUpload,
}: ActivityHistoryViewProps) {
  const [activeFilter, setActiveFilter] = useState<FilterKey>("all");
  const [dateFilter, setDateFilter] = useState<DateFilterKey>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [showEventsLog, setShowEventsLog] = useState(false);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const now = Date.now();
    return activities.filter((a) => {
      if (activeFilter === "in_progress" && !["in_progress", "waiting_for_input", "ready_to_review"].includes(a.status)) {
        return false;
      }
      if (activeFilter === "completed" && a.status !== "completed") return false;
      if (activeFilter === "drafts" && a.status !== "draft_saved") return false;
      if (activeFilter === "interrupted" && !["interrupted", "needs_document"].includes(a.status)) return false;
      if (activeFilter === "document_analysis" && !["document_analysis", "form_completion", "document_comparison"].includes(a.activityType)) {
        return false;
      }
      if (activeFilter === "applications" && a.activityType !== "application_preparation") return false;
      if (activeFilter === "mission_control" && a.activityType !== "mission_control") return false;

      if (dateFilter !== "all") {
        const ms = new Date(a.lastAccessedAt).getTime();
        const ageDays = (now - ms) / (1000 * 60 * 60 * 24);
        if (dateFilter === "today" && ageDays > 1) return false;
        if (dateFilter === "7d" && ageDays > 7) return false;
        if (dateFilter === "30d" && ageDays > 30) return false;
      }

      if (q) {
        const hay = `${a.title} ${a.currentStage} ${a.documentTypeLabel ?? ""} ${ACTIVITY_TYPE_META[a.activityType].label}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activities, activeFilter, dateFilter, searchQuery]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBulkClear = () => {
    if (selectedIds.length === 0) return;
    onBulkDelete(selectedIds);
    setSelectedIds([]);
  };

  const commitRename = (act: ActivityRecord) => {
    const trimmed = renameDraft.trim();
    if (trimmed && trimmed !== act.title) onRename(act, trimmed);
    setRenamingId(null);
  };

  return (
    <div className="max-w-[1280px] mx-auto px-3.5 sm:px-6 lg:px-8 py-5 lg:py-7 space-y-5 animate-fs-in">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-gblue-dark">
            <History className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span className="text-xs font-semibold uppercase tracking-wide">
              Local Guest History
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-charcoal tracking-tight">
            My Activity & History
          </h1>
          <p className="text-xs sm:text-sm text-muted max-w-2xl leading-relaxed">
            Resume unfinished workflows, review chronological checkpoints, and manage your local metadata. History is stored only in this browser profile and never includes raw document text or personal answers unless you explicitly retain a file.
          </p>
          {!trackingEnabled && (
            <p className="text-xs font-semibold text-gyellow-dark pt-1">
              Activity tracking is currently disabled in Settings. Existing items remain viewable and deletable.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={activities.length === 0}
            onClick={() =>
              triggerFileDownload(
                exportActivitiesToJson(filtered),
                `formsaathi-activity-${new Date().toISOString().slice(0, 10)}.json`,
                "application/json"
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-canvas border border-line text-charcoal hover:bg-surface-container disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            JSON
          </button>
          <button
            type="button"
            disabled={activities.length === 0}
            onClick={() =>
              triggerFileDownload(
                exportActivitiesToCsv(filtered),
                `formsaathi-activity-${new Date().toISOString().slice(0, 10)}.csv`,
                "text/csv;charset=utf-8"
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-canvas border border-line text-charcoal hover:bg-surface-container disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          {activities.length > 0 && (
            <button
              type="button"
              onClick={onRequestClearAll}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-gred-soft text-gred-dark hover:opacity-90 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear All
            </button>
          )}
        </div>
      </div>

      {/* Filters & Search */}
      <section className="rounded-2xl bg-canvas border border-line p-4 space-y-3 m3-elev-1">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search activity title, stage, or document type…"
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-surface border border-line text-xs sm:text-sm text-charcoal placeholder:text-muted focus:border-gblue-dark outline-none"
            />
          </div>
          <select
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value as DateFilterKey)}
            aria-label="Filter by date range"
            className="px-3 py-2 rounded-xl bg-surface border border-line text-xs sm:text-sm text-charcoal outline-none cursor-pointer"
          >
            <option value="all">All dates</option>
            <option value="today">Today</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {FILTERS.map((f) => {
            const active = activeFilter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setActiveFilter(f.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? "bg-gblue-soft text-gblue-deep font-semibold"
                    : "bg-surface text-muted hover:text-charcoal hover:bg-surface-container"
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        {selectedIds.length > 0 && (
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-line text-xs">
            <span className="font-medium text-charcoal">
              {selectedIds.length} selected
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="text-muted hover:text-charcoal cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleBulkClear}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg font-semibold bg-gred-soft text-gred-dark hover:opacity-90 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Selected
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Activity Timeline List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-canvas border border-line p-10 text-center space-y-3">
          <EmptyStateIllustration className="w-24 h-20 mx-auto" />
          <h2 className="text-base font-bold text-charcoal">
            {activities.length === 0 ? "No saved activities yet" : "No matching activities"}
          </h2>
          <p className="text-xs sm:text-sm text-muted max-w-md mx-auto leading-relaxed">
            {activities.length === 0
              ? "Start by uploading a document or creating an application record. Your local checkpoints will appear here automatically."
              : "Try clearing the search text or selecting a broader filter."}
          </p>
          {activities.length === 0 && (
            <button
              type="button"
              onClick={onStartUpload}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-gblue-dark hover:bg-gblue-deep cursor-pointer"
            >
              <UploadCloud className="w-4 h-4" />
              Upload Document
            </button>
          )}
        </div>
      ) : (
        <section className="rounded-2xl bg-canvas border border-line divide-y divide-line overflow-hidden m3-elev-1">
          {filtered.map((act) => {
            const typeMeta = ACTIVITY_TYPE_META[act.activityType];
            const statusMeta = ACTIVITY_STATUS_META[act.status];
            const selected = selectedIds.includes(act.id);
            const isRenaming = renamingId === act.id;

            return (
              <div
                key={act.id}
                className={`p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center gap-3.5 transition-colors ${
                  selected ? "bg-gblue-soft/30" : "hover:bg-surface/60"
                }`}
              >
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <button
                    type="button"
                    onClick={() => toggleSelect(act.id)}
                    aria-label={selected ? `Deselect ${act.title}` : `Select ${act.title}`}
                    className="mt-0.5 text-muted hover:text-gblue-dark cursor-pointer shrink-0"
                  >
                    {selected ? (
                      <CheckSquare className="w-4 h-4 text-gblue-dark" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                  </button>

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold ${typeMeta.badgeClass}`}>
                        {typeMeta.label}
                      </span>
                      <span className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold ${statusMeta.className}`}>
                        {statusMeta.label}
                      </span>
                      {act.hasRetainedDocument && (
                        <span className="px-2 py-0.5 rounded-md text-[10.5px] font-medium bg-surface-container text-teal inline-flex items-center gap-1">
                          <HardDrive className="w-3 h-3" />
                          File retained
                        </span>
                      )}
                    </div>

                    {isRenaming ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          commitRename(act);
                        }}
                        className="flex items-center gap-1.5 max-w-md"
                      >
                        <input
                          type="text"
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          autoFocus
                          className="flex-1 min-w-0 px-2.5 py-1 rounded-lg bg-surface border border-gblue-dark text-xs text-charcoal outline-none"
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
                      <h3 className="text-sm font-bold text-charcoal leading-snug">{act.title}</h3>
                    )}

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-muted">
                      <span>
                        Stage: <strong className="text-ink font-medium">{act.currentStage}</strong>
                      </span>
                      <span className="tabular-nums">{act.progressPercent}% complete</span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        {formatExactDateTime(act.lastAccessedAt)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2 shrink-0 pl-7 lg:pl-0">
                  {act.status !== "completed" && (
                    <button
                      type="button"
                      onClick={() => onResume(act)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white bg-gblue-dark hover:bg-gblue-deep cursor-pointer"
                    >
                      <Play className="w-3 h-3" />
                      Resume
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onViewDetails(act)}
                    title="View details"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-surface border border-line text-ink hover:bg-surface-container cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Details
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRenamingId(act.id);
                      setRenameDraft(act.title);
                    }}
                    aria-label={`Rename ${act.title}`}
                    title="Rename"
                    className="p-1.5 rounded-xl bg-surface border border-line text-muted hover:text-charcoal hover:bg-surface-container cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(act)}
                    aria-label={`Delete ${act.title}`}
                    title="Delete"
                    className="p-1.5 rounded-xl bg-surface border border-line text-muted hover:text-gred-dark hover:bg-gred-soft cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Collapsible Structured Event Audit Log */}
      {events.length > 0 && (
        <section className="rounded-2xl bg-canvas border border-line overflow-hidden">
          <button
            type="button"
            onClick={() => setShowEventsLog((v) => !v)}
            className="w-full px-5 py-3.5 text-left flex items-center justify-between gap-2 hover:bg-surface transition-colors cursor-pointer"
          >
            <span className="text-xs font-semibold text-charcoal">
              Checkpoint Event Log ({events.length})
            </span>
            <span className="text-xs text-gblue-dark font-medium">
              {showEventsLog ? "Hide" : "Show"}
            </span>
          </button>
          {showEventsLog && (
            <div className="border-t border-line divide-y divide-line max-h-72 overflow-y-auto">
              {events.map((ev) => (
                <div key={ev.id} className="px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                  <div className="min-w-0">
                    <span className="font-mono text-[10.5px] font-semibold text-gblue-dark mr-2">
                      {ev.eventName}
                    </span>
                    <span className="font-medium text-charcoal">{ev.activityTitle}</span>
                    <span className="text-muted"> — {ev.note}</span>
                  </div>
                  <span className="text-[10.5px] text-muted tabular-nums whitespace-nowrap shrink-0">
                    {formatExactDateTime(ev.timestamp)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
