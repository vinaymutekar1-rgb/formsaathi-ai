import { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  FileCheck2,
  Languages,
  ListChecks,
  Loader2,
  ScanSearch,
  SearchCheck,
  ShieldCheck,
  Square,
  Volume2,
} from "lucide-react";
import { runDocumentIntelligence } from "../lib/api";
import { isSpeechSynthesisSupported, speakText, stopSpeaking } from "../lib/voiceSaathi";
import { buildDocumentSnapshot } from "../types/form";
import type {
  ExtractedForm,
  IntelligenceResult,
  MemoryVaultEntry,
  SupportedLanguage,
  XRayResult,
} from "../types/form";
import { CompatibilityScannerPanel } from "./CompatibilityScannerPanel";
import { DocumentXRayPanel } from "./DocumentXRayPanel";
import { FormTranslatorPanel } from "./FormTranslatorPanel";

type ToolTab =
  | "none"
  | "xray"
  | "compatibility"
  | "translator"
  | "eli15"
  | "clause_detective"
  | "timeline"
  | "checklist"
  | "truth_check";

interface IntelligenceToolsBarProps {
  doc: ExtractedForm;
  answers: Record<string, string>;
  language: SupportedLanguage;
  checkedIds: string[];
  vaultEntries: MemoryVaultEntry[];
  xRayResult: XRayResult | null;
  isLoadingXRay: boolean;
  xRayError: string | null;
  onRunXRay: () => void;
  onOpenRadarModal: () => void;
  onToggleCheck: (id: string) => void;
  onJumpToField?: (fieldId: string) => void;
  onChangeLanguage: (lang: SupportedLanguage) => void;
  onAskCopilot?: (prompt: string) => void;
  onUsedIntelligence?: () => void;
}

export function IntelligenceToolsBar({
  doc,
  answers,
  language,
  checkedIds,
  vaultEntries,
  xRayResult,
  isLoadingXRay,
  xRayError,
  onRunXRay,
  onOpenRadarModal,
  onToggleCheck,
  onJumpToField,
  onChangeLanguage,
  onAskCopilot,
  onUsedIntelligence,
}: IntelligenceToolsBarProps) {
  const [activeTab, setActiveTab] = useState<ToolTab>("none");
  const [results, setResults] = useState<Partial<Record<string, IntelligenceResult>>>({});
  const [loadingMode, setLoadingMode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);

  const runMode = async (mode: "eli15" | "clause_detective" | "truth_check") => {
    setActiveTab(mode);
    setError(null);
    const cacheKey = `${mode}:${language}`;
    if (results[cacheKey] && mode !== "truth_check") return;

    setLoadingMode(mode);
    try {
      const claims =
        mode === "truth_check"
          ? doc.fields.length > 0
            ? doc.fields
                .filter((f) => (answers[f.id] ?? "").trim())
                .slice(0, 20)
                .map((f) => ({ label: f.label, value: answers[f.id] }))
            : doc.offerLetterAnalysis
            ? [
                { label: "Employer", value: doc.offerLetterAnalysis.employerName },
                { label: "Job Title", value: doc.offerLetterAnalysis.jobTitle },
                { label: "Compensation", value: doc.offerLetterAnalysis.compensationDetails },
                { label: "Joining Date", value: doc.offerLetterAnalysis.joiningDate },
                { label: "Probation Period", value: doc.offerLetterAnalysis.probationPeriod },
                { label: "Notice Period", value: doc.offerLetterAnalysis.noticePeriod },
              ]
            : (doc.generalDocumentAnalysis?.keyFacts ?? []).slice(0, 12)
          : [];

      const res = await runDocumentIntelligence({
        mode,
        targetLanguage: language,
        documentType: doc.documentType,
        title: doc.formTitle,
        summary: doc.summary,
        evidenceSnapshot: buildDocumentSnapshot(doc),
        claimsToCheck: claims,
      });

      setResults((prev) => ({ ...prev, [cacheKey]: res }));
      onUsedIntelligence?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not run analysis tool.");
    } finally {
      setLoadingMode(null);
    }
  };

  const toggleSpeak = (text: string) => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
    } else {
      const ok = speakText(text, language, () => setSpeaking(false));
      if (ok) setSpeaking(true);
    }
  };

  const activeAiResult =
    activeTab === "eli15" || activeTab === "clause_detective" || activeTab === "truth_check"
      ? results[`${activeTab}:${language}`]
      : undefined;

  const tabs: Array<{ id: ToolTab; label: string; icon: typeof BookOpen; count?: number }> = [
    {
      id: "xray",
      label: "Document X-Ray",
      icon: ScanSearch,
      count: xRayResult?.findings.length,
    },
    { id: "compatibility", label: "Compatibility Scanner", icon: FileCheck2 },
    { id: "translator", label: "Form Translator", icon: Languages },
    { id: "eli15", label: "Explain Like I'm 15", icon: BookOpen },
    { id: "clause_detective", label: "Clause Detective", icon: SearchCheck },
    {
      id: "timeline",
      label: "Life Event Radar",
      icon: CalendarClock,
      count: doc.timelineEvents.length,
    },
    {
      id: "checklist",
      label: "Smart Checklist",
      icon: ListChecks,
      count: doc.smartChecklist.length,
    },
    { id: "truth_check", label: "Truth Check", icon: ShieldCheck },
  ];

  return (
    <div className="no-print max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-3.5 space-y-3">
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                if (isActive) {
                  stopSpeaking();
                  setSpeaking(false);
                  setActiveTab("none");
                  return;
                }
                if (tab.id === "xray") {
                  setError(null);
                  setActiveTab("xray");
                  if (!xRayResult && !isLoadingXRay) {
                    onRunXRay();
                  }
                } else if (
                  tab.id === "eli15" ||
                  tab.id === "clause_detective" ||
                  tab.id === "truth_check"
                ) {
                  void runMode(tab.id);
                } else {
                  setError(null);
                  setActiveTab(tab.id);
                }
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer border ${
                isActive
                  ? "bg-gblue-soft text-gblue-deep border-gblue/40"
                  : "bg-canvas text-ink border-line hover:bg-surface"
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {tab.label}
              {typeof tab.count === "number" && tab.count > 0 && (
                <span className="tabular-nums text-[11px] opacity-75">({tab.count})</span>
              )}
            </button>
          );
        })}
      </div>

      {activeTab !== "none" && (
        <div className="rounded-3xl border border-line bg-canvas p-5 sm:p-6 m3-elev-1 animate-fs-in space-y-4">
          {error && (
            <div className="rounded-2xl bg-gred-soft px-4 py-3 text-xs text-gred-dark flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {activeTab === "xray" && (
            <DocumentXRayPanel
              result={xRayResult}
              isLoading={isLoadingXRay}
              error={xRayError}
              onRun={onRunXRay}
            />
          )}

          {activeTab === "compatibility" && (
            <CompatibilityScannerPanel
              doc={doc}
              answers={answers}
              checkedChecklistIds={checkedIds}
              vaultEntries={vaultEntries}
              onJumpToField={onJumpToField}
              onToggleChecklist={onToggleCheck}
            />
          )}

          {activeTab === "translator" && (
            <FormTranslatorPanel
              doc={doc}
              language={language}
              onChangeLanguage={onChangeLanguage}
              onAskCopilot={onAskCopilot}
            />
          )}

          {/* Loading AI Analysis */}
          {loadingMode && (
            <div className="py-6 flex items-center justify-center gap-2.5 text-sm text-gblue-dark">
              <Loader2 className="w-4 h-4 animate-spin" />
              Running{" "}
              {loadingMode === "eli15"
                ? "simple explanation"
                : loadingMode === "clause_detective"
                ? "Clause Detective scan"
                : "evidence Truth Check"}
              …
            </div>
          )}

          {/* AI Result View (ELI15 / Clause Detective / Truth Check) */}
          {!loadingMode && activeAiResult && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="max-w-3xl">
                  <h3 className="text-base font-bold text-charcoal">
                    {activeAiResult.headline}
                  </h3>
                  <p className="text-xs sm:text-sm text-ink leading-relaxed mt-1">
                    {activeAiResult.plainExplanation}
                  </p>
                </div>

                {isSpeechSynthesisSupported() && (
                  <button
                    type="button"
                    onClick={() =>
                      toggleSpeak(
                        `${activeAiResult.headline}. ${activeAiResult.plainExplanation}. ${activeAiResult.items
                          .map((i) => `${i.title}: ${i.detail}`)
                          .join(". ")}`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium bg-surface-container text-charcoal hover:bg-gblue-soft hover:text-gblue-deep transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {speaking ? (
                      <>
                        <Square className="w-3.5 h-3.5 text-gred-dark" />
                        Stop audio
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5 text-gblue-dark" />
                        Voice Saathi
                      </>
                    )}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {activeAiResult.items.map((item, idx) => {
                  const statusTone =
                    item.status === "verified"
                      ? { bg: "bg-ggreen-soft/70", text: "text-ggreen-dark", icon: CheckCircle2, label: "Verified" }
                      : item.status === "attention" || item.status === "needs_review"
                      ? { bg: "bg-gyellow-soft/80", text: "text-gyellow-dark", icon: AlertTriangle, label: item.status === "attention" ? "Clarify" : "Needs review" }
                      : item.status === "missing_evidence"
                      ? { bg: "bg-gred-soft/70", text: "text-gred-dark", icon: AlertCircle, label: "Not found" }
                      : { bg: "bg-surface", text: "text-gblue-dark", icon: BookOpen, label: "Takeaway" };
                  const StatusIcon = statusTone.icon;

                  return (
                    <div key={idx} className={`rounded-2xl p-4 space-y-1.5 ${statusTone.bg}`}>
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs sm:text-sm font-semibold text-charcoal">
                          {item.title}
                        </p>
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-medium shrink-0 ${statusTone.text}`}
                        >
                          <StatusIcon className="w-3.5 h-3.5" aria-hidden="true" />
                          {statusTone.label}
                        </span>
                      </div>
                      <p className="text-xs text-ink leading-relaxed">{item.detail}</p>
                      {item.sourceQuote && (
                        <p className="text-[11px] font-mono text-muted bg-canvas/70 rounded-xl px-2.5 py-1.5">
                          Evidence: “{item.sourceQuote}”
                        </p>
                      )}
                      {item.suggestedQuestion && (
                        <p className="text-[11px] text-gblue-deep pt-0.5">
                          <span className="font-semibold">Ask:</span> {item.suggestedQuestion}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              {activeAiResult.disclaimer && (
                <p className="text-[11px] text-muted border-t border-line pt-3">
                  {activeAiResult.disclaimer}
                </p>
              )}
            </div>
          )}

          {/* Life Event Radar quick summary + open full calendar/reminder modal */}
          {activeTab === "timeline" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold text-charcoal">
                  Life Event Radar & Document Timeline
                </h3>
                <button
                  type="button"
                  onClick={onOpenRadarModal}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-gblue-dark text-white hover:bg-gblue-deep cursor-pointer"
                >
                  <CalendarClock className="w-3.5 h-3.5" />
                  Open Calendar & Reminders
                </button>
              </div>
              {doc.timelineEvents.length === 0 ? (
                <p className="text-xs text-muted">
                  No explicit dates or deadlines were found inside this document. Open the calendar view to add custom reminders.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {doc.timelineEvents.map((ev, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl bg-surface p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-2"
                    >
                      <div className="space-y-1 min-w-0">
                        <p className="text-sm font-semibold text-charcoal">{ev.title}</p>
                        {ev.sourceQuote && (
                          <p className="text-xs text-muted font-mono">“{ev.sourceQuote}”</p>
                        )}
                      </div>
                      <div className="text-left sm:text-right shrink-0">
                        <p className="text-xs font-bold tabular-nums text-gblue-dark">{ev.date}</p>
                        <p
                          className={`text-[11px] font-medium ${
                            ev.urgency === "high"
                              ? "text-gred-dark"
                              : ev.urgency === "medium"
                              ? "text-gyellow-dark"
                              : "text-ggreen-dark"
                          }`}
                        >
                          {ev.category} · {ev.urgency} priority
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Smart Checklist */}
          {activeTab === "checklist" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-charcoal">Smart Checklist</h3>
                <span className="text-xs text-muted tabular-nums">
                  {checkedIds.length} / {doc.smartChecklist.length} completed
                </span>
              </div>
              {doc.smartChecklist.length === 0 ? (
                <p className="text-xs text-muted">
                  No specific attachments or preparation steps were listed in this document.
                </p>
              ) : (
                <div className="divide-y divide-line">
                  {doc.smartChecklist.map((item) => {
                    const checked = checkedIds.includes(item.id);
                    return (
                      <label
                        key={item.id}
                        className="py-3 flex items-start gap-3 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => onToggleCheck(item.id)}
                          className="accent-ggreen-dark w-4 h-4 mt-0.5 shrink-0"
                        />
                        <div className="min-w-0 text-xs">
                          <p
                            className={`font-semibold ${
                              checked ? "line-through text-muted" : "text-charcoal"
                            }`}
                          >
                            {item.item}
                            {item.required && (
                              <span className="text-gred-dark ml-1.5 font-normal">
                                (required)
                              </span>
                            )}
                          </p>
                          <p className="text-muted mt-0.5">
                            {item.category}
                            {item.sourceNote ? ` · ${item.sourceNote}` : ""}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
