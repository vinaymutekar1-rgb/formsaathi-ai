import { useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Download,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { triggerFileDownload } from "../lib/secureExport";
import type { LifeEventReminder, TimelineEvent } from "../types/form";

interface LifeEventRadarModalProps {
  open: boolean;
  inline?: boolean;
  docTitle: string;
  timelineEvents: TimelineEvent[];
  acknowledgedIds: string[];
  customReminders: LifeEventReminder[];
  onToggleAcknowledge: (id: string) => void;
  onAddReminder: (reminder: Omit<LifeEventReminder, "id" | "acknowledged">) => void;
  onDeleteReminder: (id: string) => void;
  onClose: () => void;
}

function parseDateStatus(dateText: string): { isOverdue: boolean; monthLabel: string; ts: number } {
  const parsed = Date.parse(dateText);
  if (!Number.isNaN(parsed)) {
    const dt = new Date(parsed);
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return {
      isOverdue: dt.getTime() < now.getTime(),
      monthLabel: dt.toLocaleDateString(undefined, { month: "long", year: "numeric" }),
      ts: dt.getTime(),
    };
  }
  return { isOverdue: false, monthLabel: "Dates to confirm", ts: Number.MAX_SAFE_INTEGER };
}

function buildIcs(docTitle: string, events: TimelineEvent[], reminders: LifeEventReminder[]): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//FormSaathi AI//Life Event Radar//EN",
  ];
  const all = [
    ...events.map((e) => ({ title: e.title, dateText: e.date, note: e.sourceQuote })),
    ...reminders.map((r) => ({ title: r.title, dateText: r.dateText, note: r.note })),
  ];
  all.forEach((item, idx) => {
    const parsed = Date.parse(item.dateText);
    if (Number.isNaN(parsed)) return;
    const dt = new Date(parsed);
    const ymd = `${dt.getFullYear()}${String(dt.getMonth() + 1).padStart(2, "0")}${String(
      dt.getDate()
    ).padStart(2, "0")}`;
    lines.push(
      "BEGIN:VEVENT",
      `UID:formsaathi-${idx}-${ymd}@local`,
      `DTSTART;VALUE=DATE:${ymd}`,
      `SUMMARY:${item.title.replace(/[\r\n,;]/g, " ")}`,
      `DESCRIPTION:${`${docTitle} — ${item.note}`.replace(/[\r\n,;]/g, " ")}`,
      "END:VEVENT"
    );
  });
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export function LifeEventRadarModal({
  open,
  inline = false,
  docTitle,
  timelineEvents,
  acknowledgedIds,
  customReminders,
  onToggleAcknowledge,
  onAddReminder,
  onDeleteReminder,
  onClose,
}: LifeEventRadarModalProps) {
  const [viewMode, setViewMode] = useState<"calendar" | "timeline">("calendar");
  const [remTitle, setRemTitle] = useState("");
  const [remDate, setRemDate] = useState("");
  const [remNote, setRemNote] = useState("");
  const [exportConfirmed, setExportConfirmed] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!inline && !open) return null;

  const enriched = [
    ...timelineEvents.map((ev, idx) => ({
      id: `ev-${idx}`,
      isCustom: false,
      title: ev.title,
      dateText: ev.date,
      category: ev.category,
      urgency: ev.urgency,
      note: ev.sourceQuote,
      ...parseDateStatus(ev.date),
    })),
    ...customReminders.map((rem) => ({
      id: rem.id,
      isCustom: true,
      title: rem.title,
      dateText: rem.dateText,
      category: "reminder",
      urgency: "medium" as const,
      note: rem.note,
      ...parseDateStatus(rem.dateText),
    })),
  ].sort((a, b) => a.ts - b.ts);

  const byMonth = new Map<string, typeof enriched>();
  for (const item of enriched) {
    const bucket = byMonth.get(item.monthLabel) ?? [];
    bucket.push(item);
    byMonth.set(item.monthLabel, bucket);
  }

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!remTitle.trim() || !remDate.trim()) return;
    onAddReminder({
      title: remTitle.trim(),
      dateText: remDate.trim(),
      note: remNote.trim(),
    });
    setRemTitle("");
    setRemDate("");
    setRemNote("");
    setFeedback("Reminder added for this session.");
  };

  const handleExportIcs = () => {
    if (!exportConfirmed) {
      setFeedback("Confirm permission below before generating an exported calendar file.");
      return;
    }
    const ics = buildIcs(docTitle, timelineEvents, customReminders);
    triggerFileDownload(ics, "formsaathi-life-events.ics", "text/calendar;charset=utf-8");
    setFeedback("Exported .ics calendar file locally. Import it into your calendar app if desired.");
  };

  const handleExportJson = () => {
    if (!exportConfirmed) {
      setFeedback("Confirm permission below before exporting timeline data.");
      return;
    }
    const payload = JSON.stringify(
      { document: docTitle, exportedAt: new Date().toISOString(), timelineEvents, customReminders },
      null,
      2
    );
    triggerFileDownload(payload, "formsaathi-timeline.json", "application/json;charset=utf-8");
    setFeedback("Exported timeline JSON locally.");
  };

  return (
    <div
      className={
        inline
          ? "max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 animate-fs-in"
          : "fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim backdrop-blur-[2px]"
      }
      role={inline ? undefined : "dialog"}
      aria-modal={inline ? undefined : "true"}
      aria-labelledby="life-event-radar-title"
    >
      <div
        className={
          inline
            ? "bg-canvas rounded-2xl border border-line w-full p-5 sm:p-7 space-y-5"
            : "bg-canvas rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-7 m3-elev-3 animate-fs-drawer space-y-5"
        }
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gblue-soft flex items-center justify-center shrink-0">
              <CalendarClock className="w-5 h-5 text-gblue-dark" aria-hidden="true" />
            </div>
            <div>
              <h2 id="life-event-radar-title" className={`${inline ? "text-xl" : "text-lg"} font-bold text-charcoal`}>
                Life Event Radar
              </h2>
              <p className="text-xs text-muted">
                Extracted dates & editable reminders for {docTitle}. No missing dates are invented.
              </p>
            </div>
          </div>
          {!inline && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Life Event Radar"
              className="p-2 rounded-full text-muted hover:text-charcoal hover:bg-surface-container cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* View Switcher */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center p-0.5 bg-surface-container rounded-full">
            {(["calendar", "timeline"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-all ${
                  viewMode === mode ? "bg-canvas text-gblue-dark m3-elev-1" : "text-ink"
                }`}
              >
                {mode === "calendar" ? "Calendar View" : "Chronological Timeline"}
              </button>
            ))}
          </div>
          <span className="text-xs text-muted tabular-nums">
            {acknowledgedIds.length} / {timelineEvents.length} document dates acknowledged
          </span>
        </div>

        {enriched.length === 0 ? (
          <div className="rounded-2xl bg-surface p-6 text-center text-xs text-muted">
            No explicit dates were found in this document. Add your own reminder below if needed.
          </div>
        ) : viewMode === "calendar" ? (
          <div className="space-y-4">
            {Array.from(byMonth.entries()).map(([month, items]) => (
              <div key={month} className="rounded-2xl border border-line overflow-hidden">
                <div className="px-4 py-2.5 bg-surface border-b border-line text-xs font-bold text-charcoal">
                  {month}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5">
                  {items.map((ev) => {
                    const ack = acknowledgedIds.includes(ev.id);
                    return (
                      <div
                        key={ev.id}
                        className={`rounded-xl border p-3 space-y-1.5 text-xs ${
                          ev.isOverdue && !ack
                            ? "bg-gred-soft/50 border-gred/30"
                            : ack
                            ? "bg-ggreen-soft/45 border-ggreen/25"
                            : "bg-canvas border-line"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold text-gblue-dark tabular-nums">
                            {ev.dateText}
                          </span>
                          {ev.isOverdue && !ack && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-gred-dark">
                              <AlertTriangle className="w-3 h-3" /> Past date
                            </span>
                          )}
                        </div>
                        <p className="font-semibold text-charcoal">{ev.title}</p>
                        {ev.note && (
                          <p className="text-[11px] text-muted line-clamp-2">“{ev.note}”</p>
                        )}
                        <div className="flex items-center justify-between pt-1">
                          <button
                            type="button"
                            onClick={() => onToggleAcknowledge(ev.id)}
                            className={`inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer ${
                              ack ? "text-ggreen-dark" : "text-gblue-dark hover:underline"
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {ack ? "Acknowledged" : "Acknowledge"}
                          </button>
                          {ev.isCustom && (
                            <button
                              type="button"
                              onClick={() => onDeleteReminder(ev.id)}
                              aria-label={`Delete reminder ${ev.title}`}
                              className="text-muted hover:text-gred-dark cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="divide-y divide-line rounded-2xl border border-line overflow-hidden">
            {enriched.map((ev) => {
              const ack = acknowledgedIds.includes(ev.id);
              return (
                <div key={ev.id} className="px-4 py-3 flex items-start justify-between gap-3 text-xs">
                  <div className="space-y-0.5 min-w-0">
                    <p className="font-semibold text-charcoal">
                      {ev.title}
                      {ev.isOverdue && !ack && (
                        <span className="ml-2 text-[10px] font-semibold text-gred-dark">
                          (Past date)
                        </span>
                      )}
                    </p>
                    <p className="text-muted">
                      {ev.category} · {ev.note || "User-added reminder"}
                    </p>
                  </div>
                  <div className="text-right shrink-0 space-y-1">
                    <p className="font-mono font-bold text-gblue-dark tabular-nums">{ev.dateText}</p>
                    <button
                      type="button"
                      onClick={() => onToggleAcknowledge(ev.id)}
                      className="text-[11px] font-medium text-ink hover:text-ggreen-dark cursor-pointer"
                    >
                      {ack ? "✓ Done" : "Mark reviewed"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* User-editable Reminder Form */}
        <form onSubmit={handleAdd} className="rounded-2xl bg-surface p-4 space-y-2.5">
          <p className="text-xs font-bold text-charcoal">Add Custom Session Reminder</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={remTitle}
              onChange={(e) => setRemTitle(e.target.value)}
              placeholder="Reminder title"
              className="rounded-xl border border-line-strong px-3 py-2 text-xs bg-canvas"
              required
            />
            <input
              type="date"
              value={remDate}
              onChange={(e) => setRemDate(e.target.value)}
              className="rounded-xl border border-line-strong px-3 py-2 text-xs bg-canvas"
              required
            />
            <input
              type="text"
              value={remNote}
              onChange={(e) => setRemNote(e.target.value)}
              placeholder="Optional note"
              className="rounded-xl border border-line-strong px-3 py-2 text-xs bg-canvas"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-4 py-1.5 rounded-full text-xs font-semibold bg-inverse text-on-inverse hover:bg-inverse-hover cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Reminder
            </button>
          </div>
        </form>

        {/* Explicit Permission Export Controls */}
        <div className="rounded-2xl border border-line p-4 space-y-3">
          <label className="flex items-start gap-2.5 text-xs text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={exportConfirmed}
              onChange={(e) => setExportConfirmed(e.target.checked)}
              className="accent-gblue-dark w-4 h-4 mt-0.5 shrink-0"
            />
            <span>
              I give permission to export these dates to a local calendar file (.ics) or JSON timeline. FormSaathi AI does not create cloud calendar events automatically.
            </span>
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportIcs}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-gblue-dark text-white hover:bg-gblue-deep cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export Calendar (.ics)
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium bg-surface-container text-charcoal hover:bg-surface-high cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export Timeline JSON
            </button>
          </div>
        </div>

        {feedback && (
          <p role="status" className="rounded-2xl bg-ggreen-soft text-ggreen-dark px-4 py-2.5 text-xs">
            {feedback}
          </p>
        )}
      </div>
    </div>
  );
}
