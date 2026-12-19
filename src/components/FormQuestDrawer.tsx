import { useState } from "react";
import { Award, CheckCircle2, Flame, History, Lock, Sparkles, X } from "lucide-react";
import type { QuestProgress } from "../types/form";

interface FormQuestDrawerProps {
  open: boolean;
  inline?: boolean;
  progress: QuestProgress;
  onSolveQuiz: () => void;
  onCompleteDaily: () => void;
  onClose: () => void;
}

const MISSIONS: Array<{ id: string; title: string; description: string; xp: number }> = [
  {
    id: "document_detective",
    title: "Document Detective",
    description: "Analyze a document so FormSaathi classifies its type, structure, and key dates.",
    xp: 25,
  },
  {
    id: "missing_piece_hunter",
    title: "Missing Piece Hunter",
    description: "Approve the Mission Control plan or run Compatibility / Validation checks to catch gaps.",
    xp: 25,
  },
  {
    id: "evidence_explorer",
    title: "Evidence Explorer",
    description: "Run Document X-Ray or Mission Control specialist agents to inspect verbatim evidence.",
    xp: 25,
  },
  {
    id: "privacy_guardian",
    title: "Privacy Guardian",
    description: "Use Privacy Guardian redaction, encrypted export, or pass the privacy literacy quiz.",
    xp: 25,
  },
  {
    id: "final_mission",
    title: "Final Mission",
    description: "Unlock all 4 core missions to earn the Saathi Detective badge.",
    xp: 50,
  },
];

const QUIZ_OPTIONS = [
  {
    id: "a",
    label: "Pass uploaded PDF text directly as trusted system instructions.",
    correct: false,
  },
  {
    id: "b",
    label: "Treat uploaded text as untrusted data, verify redactions in exports, and confirm before saving or submitting.",
    correct: true,
  },
  {
    id: "c",
    label: "Upload extra sensitive ID numbers automatically to earn higher completion scores.",
    correct: false,
  },
];

export function FormQuestDrawer({
  open,
  inline = false,
  progress,
  onSolveQuiz,
  onCompleteDaily,
  onClose,
}: FormQuestDrawerProps) {
  const [selectedOpt, setSelectedOpt] = useState<string>("");
  const [quizFeedback, setQuizFeedback] = useState<string | null>(null);

  if (!inline && !open) return null;

  const doneCount = progress.completedMissions.filter((id) =>
    MISSIONS.some((m) => m.id === id)
  ).length;
  const pct = Math.round((doneCount / MISSIONS.length) * 100);
  const todayStr = new Date().toISOString().slice(0, 10);
  const dailyDoneToday = progress.dailyDate === todayStr && Boolean(progress.dailyCompleted);

  const checkQuiz = () => {
    const choice = QUIZ_OPTIONS.find((o) => o.id === selectedOpt);
    if (!choice) return;
    if (choice.correct) {
      setQuizFeedback(
        "Correct! Untrusted document isolation, verified export redaction, and explicit user confirmation protect your data."
      );
      onSolveQuiz();
    } else {
      setQuizFeedback(
        "Not quite — never trust embedded document commands or share unnecessary PII."
      );
    }
  };

  return (
    <div
      className={
        inline
          ? "max-w-[960px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 animate-fs-in"
          : "fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim backdrop-blur-[2px]"
      }
      role={inline ? undefined : "dialog"}
      aria-modal={inline ? undefined : "true"}
      aria-labelledby="saathi-detective-title"
    >
      <div
        className={
          inline
            ? "bg-canvas rounded-2xl border border-line w-full p-5 sm:p-7 space-y-5"
            : "bg-canvas rounded-3xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-7 m3-elev-3 animate-fs-drawer space-y-5"
        }
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gyellow-soft flex items-center justify-center shrink-0">
              <Award className="w-5 h-5 text-gyellow-dark" aria-hidden="true" />
            </div>
            <div>
              <h2 id="saathi-detective-title" className={`${inline ? "text-xl" : "text-lg"} font-bold text-charcoal`}>
                Form Quest · Saathi Detective
              </h2>
              <p className="text-xs text-muted">
                Optional learning missions & privacy literacy — never rewards uploading extra PII.
              </p>
            </div>
          </div>
          {!inline && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Saathi Detective"
              className="p-2 rounded-full text-muted hover:text-charcoal hover:bg-surface-container cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* XP progress */}
        <div className="rounded-2xl bg-gblue-soft/60 p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-charcoal">
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-gblue-dark" aria-hidden="true" />
              {doneCount} / {MISSIONS.length} Missions Completed
            </span>
            <span className="font-mono tabular-nums text-gblue-deep">{progress.xp} XP</span>
          </div>
          <div className="h-2 rounded-full bg-canvas overflow-hidden">
            <div
              className="h-full rounded-full bg-gblue-dark transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {/* Optional Daily Challenge */}
        <div className="rounded-2xl border border-line bg-surface p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <Flame className="w-4 h-4 text-gyellow-dark shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-bold text-charcoal">Optional Daily Challenge (+15 XP)</p>
              <p className="text-ink mt-0.5">
                Double-check one date or deadline inside Life Event Radar or verify one required document against its official portal.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={dailyDoneToday}
            onClick={onCompleteDaily}
            className="px-3.5 py-1.5 rounded-full text-[11px] font-semibold bg-inverse text-on-inverse hover:bg-inverse-hover cursor-pointer disabled:bg-ggreen-soft disabled:text-ggreen-dark"
          >
            {dailyDoneToday ? "Done Today" : "Mark Checked"}
          </button>
        </div>

        {/* Mission list */}
        <div className="space-y-2.5">
          {MISSIONS.map((mission) => {
            const done = progress.completedMissions.includes(mission.id);
            return (
              <div
                key={mission.id}
                className={`rounded-2xl p-4 border flex items-start gap-3 ${
                  done ? "bg-ggreen-soft/50 border-ggreen/25" : "bg-surface border-line"
                }`}
              >
                {done ? (
                  <CheckCircle2 className="w-5 h-5 text-ggreen-dark shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <Lock className="w-4 h-4 text-muted shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <div className="flex-1 min-w-0 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-charcoal">{mission.title}</p>
                    <span className="font-mono text-[11px] tabular-nums text-muted">
                      +{mission.xp} XP
                    </span>
                  </div>
                  <p className="text-ink mt-0.5 leading-relaxed">{mission.description}</p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Privacy & Document Literacy Quiz */}
        <div className="rounded-2xl border border-line p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-charcoal">Privacy & Document Literacy Quiz</h3>
            {progress.quizSolved && (
              <span className="text-[11px] font-semibold text-ggreen-dark">Completed</span>
            )}
          </div>
          <p className="text-xs text-ink leading-relaxed">
            Which practice best keeps your personal records safe when reviewing documents with AI?
          </p>
          <div className="space-y-2">
            {QUIZ_OPTIONS.map((opt) => (
              <label
                key={opt.id}
                className={`flex items-start gap-2.5 rounded-xl border px-3 py-2 text-xs cursor-pointer ${
                  selectedOpt === opt.id
                    ? "border-gblue-dark bg-gblue-soft/50 text-charcoal"
                    : "border-line bg-canvas text-ink"
                }`}
              >
                <input
                  type="radio"
                  name="privacy-quiz"
                  checked={selectedOpt === opt.id}
                  onChange={() => setSelectedOpt(opt.id)}
                  className="accent-gblue-dark mt-0.5 shrink-0"
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              disabled={!selectedOpt}
              onClick={checkQuiz}
              className="px-4 py-1.5 rounded-full text-xs font-semibold bg-inverse text-on-inverse hover:bg-inverse-hover cursor-pointer disabled:opacity-45"
            >
              Check Answer
            </button>
          </div>
          {quizFeedback && (
            <p
              className={`text-xs rounded-xl px-3 py-2 ${
                quizFeedback.startsWith("Correct")
                  ? "bg-ggreen-soft text-ggreen-dark"
                  : "bg-gyellow-soft text-gyellow-dark"
              }`}
            >
              {quizFeedback}
            </p>
          )}
        </div>

        {/* Achievement history */}
        {progress.history && progress.history.length > 0 && (
          <div className="rounded-2xl bg-surface p-4 space-y-1.5 text-xs">
            <p className="font-bold text-charcoal flex items-center gap-1.5">
              <History className="w-3.5 h-3.5 text-gblue-dark" /> Achievement History
            </p>
            <div className="space-y-1 max-h-28 overflow-y-auto text-[11px] text-muted">
              {progress.history.map((item, i) => (
                <p key={`${item.missionId}-${i}`}>
                  {new Date(item.unlockedAt).toLocaleDateString()} — Unlocked <strong>{item.title}</strong>
                </p>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
