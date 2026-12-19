import { useState } from "react";
import { CheckCircle2, Lock, ShieldCheck, X } from "lucide-react";
import type { ActivityRecord } from "../types/activity";
import { ACTIVITY_STATUS_META, ACTIVITY_TYPE_META } from "./activityUi";

interface GuestMigrationModalProps {
  open: boolean;
  guestActivities: ActivityRecord[];
  onClose: () => void;
  onApproveMigration: (selected: ActivityRecord[]) => Promise<void>;
}

export function GuestMigrationModal({
  open,
  guestActivities,
  onClose,
  onApproveMigration,
}: GuestMigrationModalProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    guestActivities.map((a) => a.id)
  );
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const toggle = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleConfirm = async () => {
    const picked = guestActivities.filter((a) => selectedIds.includes(a.id));
    if (picked.length === 0) return;
    setSubmitting(true);
    try {
      await onApproveMigration(picked);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-scrim backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Review guest activity metadata to copy"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-3xl bg-canvas border border-line m3-elev-3 overflow-hidden animate-fs-drawer"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-line flex items-start justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="text-base font-bold text-charcoal">
              Review Guest History Transfer
            </h2>
            <p className="text-xs text-muted">
              Choose which safe metadata items to copy into your account.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transfer dialog"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-muted hover:bg-surface-container cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-xl bg-ggreen-soft border border-ggreen/25 p-3 text-xs text-ggreen-dark flex items-start gap-2">
            <Lock className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="leading-snug">
              <strong>Metadata only:</strong> Only title, workflow category, stage, and progress % are copied. Raw uploaded files, extracted text, answers, and retained local documents stay strictly on this device.
            </p>
          </div>

          <div className="max-h-64 overflow-y-auto divide-y divide-line border border-line rounded-xl">
            {guestActivities.map((act) => {
              const checked = selectedIds.includes(act.id);
              const typeMeta = ACTIVITY_TYPE_META[act.activityType];
              const statusMeta = ACTIVITY_STATUS_META[act.status];
              return (
                <label
                  key={act.id}
                  className="flex items-start gap-3 p-3 hover:bg-surface cursor-pointer transition-colors"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggle(act.id)}
                    className="w-4 h-4 mt-0.5 rounded accent-[var(--fs-gblue-btn)] shrink-0"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-xs font-semibold text-charcoal truncate">{act.title}</p>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                      <span className={`px-1.5 py-0.5 rounded ${typeMeta.badgeClass}`}>
                        {typeMeta.label}
                      </span>
                      <span className={`px-1.5 py-0.5 rounded ${statusMeta.className}`}>
                        {statusMeta.label}
                      </span>
                      <span className="text-muted tabular-nums">{act.progressPercent}%</span>
                    </div>
                  </div>
                </label>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() =>
                setSelectedIds(
                  selectedIds.length === guestActivities.length
                    ? []
                    : guestActivities.map((a) => a.id)
                )
              }
              className="text-xs font-semibold text-gblue-dark hover:underline cursor-pointer"
            >
              {selectedIds.length === guestActivities.length ? "Deselect all" : "Select all"}
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-surface border border-line text-charcoal hover:bg-surface-container cursor-pointer"
              >
                Keep Local Only
              </button>
              <button
                type="button"
                disabled={selectedIds.length === 0 || submitting}
                onClick={handleConfirm}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold fs-btn-gradient disabled:opacity-50 cursor-pointer"
              >
                {submitting ? (
                  "Copying…"
                ) : (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Copy {selectedIds.length} Item{selectedIds.length === 1 ? "" : "s"}
                  </>
                )}
              </button>
            </div>
          </div>
          {selectedIds.length > 0 && (
            <p className="text-[11px] text-muted flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-ggreen-dark shrink-0" />
              Original local guest entries are preserved until you choose to clear them.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
