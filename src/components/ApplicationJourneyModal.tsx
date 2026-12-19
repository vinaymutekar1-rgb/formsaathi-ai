import { useState } from "react";
import {
  Archive,
  Briefcase,
  CheckCircle2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import type {
  ApplicationCategory,
  ApplicationJourneyRecord,
  ApplicationStage,
  ExtractedForm,
} from "../types/form";

interface ApplicationJourneyModalProps {
  open: boolean;
  inline?: boolean;
  journeys: ApplicationJourneyRecord[];
  activeDoc: ExtractedForm | null;
  onSaveJourney: (record: ApplicationJourneyRecord) => Promise<void>;
  onDeleteJourney: (id: string) => Promise<void>;
  onClose: () => void;
}

const STAGES: Array<{ id: ApplicationStage; label: string }> = [
  { id: "DRAFT", label: "Draft" },
  { id: "DOCUMENT_PREPARATION", label: "Document Prep" },
  { id: "READY_FOR_REVIEW", label: "Ready for Review" },
  { id: "USER_CONFIRMED_SUBMISSION", label: "Submitted (User Confirmed)" },
  { id: "UNDER_REVIEW", label: "Under Review" },
  { id: "INTERVIEW_NEXT_STAGE", label: "Interview / Next Stage" },
  { id: "COMPLETED", label: "Completed" },
];

const CATEGORIES: Array<{ id: ApplicationCategory; label: string }> = [
  { id: "internship", label: "Internship" },
  { id: "scholarship", label: "Scholarship" },
  { id: "college_admission", label: "College Admission" },
  { id: "job", label: "Job Application" },
  { id: "competition", label: "Competition" },
  { id: "certification", label: "Certification" },
];

function safeExternalUrl(raw?: string): string | null {
  if (!raw?.trim()) return null;
  try {
    const u = new URL(raw.trim());
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

export function ApplicationJourneyModal({
  open,
  inline = false,
  journeys,
  activeDoc,
  onSaveJourney,
  onDeleteJourney,
  onClose,
}: ApplicationJourneyModalProps) {
  const [showArchived, setShowArchived] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newOrg, setNewOrg] = useState("");
  const [newCat, setNewCat] = useState<ApplicationCategory>("scholarship");
  const [newNote, setNewNote] = useState("");
  const [milestoneTitle, setMilestoneTitle] = useState("");
  const [milestoneDate, setMilestoneDate] = useState("");
  const [pendingStage, setPendingStage] = useState<ApplicationStage | null>(null);
  const [stageConfirmed, setStageConfirmed] = useState(false);

  if (!inline && !open) return null;

  const visibleJourneys = journeys.filter((j) => (showArchived ? j.archived : !j.archived));
  const selected = journeys.find((j) => j.id === selectedId) ?? visibleJourneys[0] ?? null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const now = Date.now();
    const record: ApplicationJourneyRecord = {
      id: `jr-${now}-${Math.random().toString(36).slice(2, 6)}`,
      title: newTitle.trim(),
      organization: newOrg.trim() || "Not specified",
      category: newCat,
      stage: "DRAFT",
      notes: newNote.trim(),
      archived: false,
      attachments: [],
      milestones: [],
      history: [{ id: `h-${now}`, timestamp: now, event: "Created draft application record.", userConfirmed: true }],
      createdAt: now,
      updatedAt: now,
    };
    await onSaveJourney(record);
    setSelectedId(record.id);
    setNewTitle("");
    setNewOrg("");
    setNewNote("");
  };

  const handleCreateFromActiveDoc = async () => {
    if (!activeDoc) return;
    const now = Date.now();
    const category: ApplicationCategory =
      activeDoc.documentType === "scholarship_form"
        ? "scholarship"
        : activeDoc.documentType === "internship_letter"
        ? "internship"
        : activeDoc.documentType === "admission_document"
        ? "college_admission"
        : activeDoc.documentType === "offer_letter"
        ? "job"
        : activeDoc.documentType === "certificate"
        ? "certification"
        : "internship";

    const record: ApplicationJourneyRecord = {
      id: `jr-${now}-${Math.random().toString(36).slice(2, 6)}`,
      title: activeDoc.formTitle,
      organization: activeDoc.issuer || "Not specified",
      category,
      stage: "DOCUMENT_PREPARATION",
      notes: activeDoc.summary.slice(0, 300),
      archived: false,
      attachments: [
        {
          id: `att-${now}`,
          name: activeDoc.formTitle,
          documentType: activeDoc.documentTypeLabel,
          addedAt: now,
        },
      ],
      milestones: activeDoc.timelineEvents.slice(0, 6).map((t, idx) => ({
        id: `ms-${now}-${idx}`,
        title: t.title,
        dateText: t.date,
        done: false,
      })),
      history: [
        {
          id: `h-${now}`,
          timestamp: now,
          event: `Linked metadata & ${activeDoc.timelineEvents.length} timeline milestone(s) from active document.`,
          userConfirmed: true,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    await onSaveJourney(record);
    setSelectedId(record.id);
  };

  const applyStageChange = async () => {
    if (!selected || !pendingStage) return;
    if (
      (pendingStage === "USER_CONFIRMED_SUBMISSION" ||
        pendingStage === "UNDER_REVIEW" ||
        pendingStage === "INTERVIEW_NEXT_STAGE" ||
        pendingStage === "COMPLETED") &&
      !stageConfirmed
    ) {
      return;
    }
    const now = Date.now();
    const label = STAGES.find((s) => s.id === pendingStage)?.label ?? pendingStage;
    await onSaveJourney({
      ...selected,
      stage: pendingStage,
      submissionDate:
        pendingStage === "USER_CONFIRMED_SUBMISSION"
          ? new Date().toISOString().slice(0, 10)
          : selected.submissionDate,
      history: [
        {
          id: `h-${now}`,
          timestamp: now,
          event: `User confirmed stage update to "${label}".`,
          userConfirmed: true,
        },
        ...selected.history,
      ],
      updatedAt: now,
    });
    setPendingStage(null);
    setStageConfirmed(false);
  };

  const addMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !milestoneTitle.trim()) return;
    const now = Date.now();
    await onSaveJourney({
      ...selected,
      milestones: [
        ...selected.milestones,
        { id: `ms-${now}`, title: milestoneTitle.trim(), dateText: milestoneDate || "TBD", done: false },
      ],
      history: [
        { id: `h-${now}`, timestamp: now, event: `Added milestone: ${milestoneTitle.trim()}`, userConfirmed: true },
        ...selected.history,
      ],
      updatedAt: now,
    });
    setMilestoneTitle("");
    setMilestoneDate("");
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
      aria-labelledby="journey-tracker-title"
    >
      <div
        className={
          inline
            ? "bg-canvas rounded-2xl border border-line w-full p-5 sm:p-7 space-y-5"
            : "bg-canvas rounded-3xl max-w-4xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-7 m3-elev-3 animate-fs-drawer space-y-5"
        }
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gblue-soft flex items-center justify-center shrink-0">
              <Briefcase className="w-5 h-5 text-gblue-dark" aria-hidden="true" />
            </div>
            <div>
              <h2 id="journey-tracker-title" className={`${inline ? "text-xl" : "text-lg"} font-bold text-charcoal`}>
                Application Journey Tracker
              </h2>
              <p className="text-xs text-muted">
                Local-only lifecycle tracking. Status updates and submissions always require your explicit confirmation.
              </p>
            </div>
          </div>
          {!inline && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Journey Tracker"
              className="p-2 rounded-full text-muted hover:text-charcoal hover:bg-surface-container cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Create new record or link active document */}
        <form onSubmit={(e) => void handleCreate(e)} className="rounded-2xl bg-surface p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-charcoal">Track New Application</p>
            {activeDoc && (
              <button
                type="button"
                onClick={() => void handleCreateFromActiveDoc()}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold bg-gblue-soft text-gblue-deep hover:bg-gblue/20 cursor-pointer"
              >
                <Plus className="w-3 h-3" /> Track Active Document
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Application title"
              className="rounded-xl border border-line-strong px-3 py-2 text-xs bg-canvas"
              required
            />
            <input
              type="text"
              value={newOrg}
              onChange={(e) => setNewOrg(e.target.value)}
              placeholder="Organization / University"
              className="rounded-xl border border-line-strong px-3 py-2 text-xs bg-canvas"
            />
            <select
              value={newCat}
              onChange={(e) => setNewCat(e.target.value as ApplicationCategory)}
              className="rounded-xl border border-line-strong px-3 py-2 text-xs bg-canvas"
            >
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="Optional note"
              className="flex-1 rounded-xl border border-line-strong px-3 py-2 text-xs bg-canvas"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 px-4 py-2 rounded-full text-xs font-semibold bg-inverse text-on-inverse hover:bg-inverse-hover cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Create Record
            </button>
          </div>
        </form>

        {/* List + Detail Split */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-charcoal">
                {showArchived ? "Archived" : "Active"} ({visibleJourneys.length})
              </span>
              <button
                type="button"
                onClick={() => setShowArchived((a) => !a)}
                className="text-[11px] font-medium text-gblue-dark hover:underline cursor-pointer"
              >
                {showArchived ? "Show Active" : "Show Archived"}
              </button>
            </div>
            {visibleJourneys.length === 0 ? (
              <p className="text-xs text-muted rounded-2xl border border-line p-4 text-center">
                No {showArchived ? "archived" : "active"} applications yet.
              </p>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {visibleJourneys.map((jr) => {
                  const stageLabel = STAGES.find((s) => s.id === jr.stage)?.label ?? jr.stage;
                  const active = selected?.id === jr.id;
                  return (
                    <button
                      key={jr.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(jr.id);
                        setPendingStage(null);
                        setStageConfirmed(false);
                      }}
                      className={`w-full text-left rounded-2xl border p-3 text-xs cursor-pointer transition-colors ${
                        active
                          ? "bg-gblue-soft/60 border-gblue/40"
                          : "bg-canvas border-line hover:bg-surface"
                      }`}
                    >
                      <p className="font-semibold text-charcoal truncate">{jr.title}</p>
                      <p className="text-[11px] text-muted truncate">{jr.organization}</p>
                      <p className="text-[10px] font-semibold text-gblue-dark mt-1">{stageLabel}</p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="md:col-span-8">
            {selected ? (
              <div className="rounded-2xl border border-line p-4 space-y-4 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-charcoal">{selected.title}</h3>
                    <p className="text-muted">
                      {selected.organization} ·{" "}
                      {CATEGORIES.find((c) => c.id === selected.category)?.label}
                      {selected.submissionDate ? ` · Submitted: ${selected.submissionDate}` : ""}
                    </p>
                    {safeExternalUrl(selected.portalUrl) && (
                      <a
                        href={safeExternalUrl(selected.portalUrl)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-gblue-dark hover:underline text-[11px]"
                      >
                        {selected.portalUrl}
                      </a>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        void onSaveJourney({
                          ...selected,
                          archived: !selected.archived,
                          updatedAt: Date.now(),
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container text-ink hover:text-charcoal cursor-pointer"
                    >
                      <Archive className="w-3 h-3" />
                      {selected.archived ? "Restore" : "Archive"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteJourney(selected.id)}
                      aria-label={`Delete ${selected.title}`}
                      className="p-1.5 rounded-full text-muted hover:text-gred-dark hover:bg-gred-soft cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Stage progression */}
                <div className="space-y-2">
                  <p className="font-semibold text-charcoal">Lifecycle Stage</p>
                  <div className="flex flex-wrap gap-1.5">
                    {STAGES.map((st) => {
                      const isCur = selected.stage === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => {
                            if (!isCur) {
                              setPendingStage(st.id);
                              setStageConfirmed(false);
                            }
                          }}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer border ${
                            isCur
                              ? "bg-gblue-dark text-white border-gblue-dark"
                              : pendingStage === st.id
                              ? "bg-gyellow-soft text-gyellow-dark border-gyellow/40"
                              : "bg-surface text-ink border-line hover:bg-surface-container"
                          }`}
                        >
                          {st.label}
                        </button>
                      );
                    })}
                  </div>

                  {pendingStage && (
                    <div className="rounded-xl bg-gyellow-soft/70 p-3 space-y-2">
                      <label className="flex items-start gap-2 cursor-pointer text-[11px] text-charcoal">
                        <input
                          type="checkbox"
                          checked={stageConfirmed}
                          onChange={(e) => setStageConfirmed(e.target.checked)}
                          className="accent-gblue-dark mt-0.5 shrink-0"
                        />
                        <span>
                          I personally confirm changing status to{" "}
                          <strong>{STAGES.find((s) => s.id === pendingStage)?.label}</strong>. FormSaathi AI does not submit or verify portal decisions automatically.
                        </span>
                      </label>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setPendingStage(null)}
                          className="px-3 py-1 rounded-full bg-canvas text-ink cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={!stageConfirmed}
                          onClick={() => void applyStageChange()}
                          className="px-3 py-1 rounded-full bg-inverse text-on-inverse font-semibold cursor-pointer disabled:opacity-45"
                        >
                          Confirm Status Update
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Milestones */}
                <div className="space-y-2 border-t border-line pt-3">
                  <p className="font-semibold text-charcoal">Milestones</p>
                  {selected.milestones.map((ms) => (
                    <label key={ms.id} className="flex items-center justify-between gap-2 cursor-pointer">
                      <span className="inline-flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={ms.done}
                          onChange={() =>
                            void onSaveJourney({
                              ...selected,
                              milestones: selected.milestones.map((m) =>
                                m.id === ms.id ? { ...m, done: !m.done } : m
                              ),
                              updatedAt: Date.now(),
                            })
                          }
                          className="accent-ggreen-dark"
                        />
                        <span className={ms.done ? "line-through text-muted" : "text-ink"}>
                          {ms.title}
                        </span>
                      </span>
                      <span className="font-mono text-[11px] text-muted">{ms.dateText}</span>
                    </label>
                  ))}
                  <form onSubmit={(e) => void addMilestone(e)} className="flex flex-wrap gap-2 pt-1">
                    <input
                      type="text"
                      value={milestoneTitle}
                      onChange={(e) => setMilestoneTitle(e.target.value)}
                      placeholder="New milestone"
                      className="flex-1 min-w-[140px] rounded-xl border border-line-strong px-2.5 py-1.5 text-xs bg-canvas"
                    />
                    <input
                      type="date"
                      value={milestoneDate}
                      onChange={(e) => setMilestoneDate(e.target.value)}
                      className="rounded-xl border border-line-strong px-2.5 py-1.5 text-xs bg-canvas"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-full bg-surface-container font-semibold text-charcoal cursor-pointer"
                    >
                      Add
                    </button>
                  </form>
                </div>

                {/* History log */}
                <div className="space-y-1.5 border-t border-line pt-3">
                  <p className="font-semibold text-charcoal">History</p>
                  <div className="space-y-1 max-h-28 overflow-y-auto text-[11px] text-muted">
                    {selected.history.map((h) => (
                      <p key={h.id} className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3 h-3 text-ggreen-dark shrink-0" />
                        <span>{new Date(h.timestamp).toLocaleDateString()} — {h.event}</span>
                      </p>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-line p-8 text-center text-xs text-muted">
                Create or select an application record to manage stages, milestones, and user-confirmed submission history.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
