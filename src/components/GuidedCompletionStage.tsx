import { useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookmarkPlus,
  CheckCircle2,
  HelpCircle,
  LayoutList,
  Loader2,
  MessageSquareText,
  Mic,
  MicOff,
  ShieldCheck,
  Sparkles,
  SquarePen,
} from "lucide-react";
import { UI_COPY } from "../lib/i18n";
import { findMatchingVaultSuggestion } from "../lib/memoryVault";
import { isSpeechRecognitionSupported, startDictation } from "../lib/voiceSaathi";
import type {
  ExtractedForm,
  FormField,
  LocalizedExplanationBundle,
  MemoryVaultEntry,
  SessionDocumentRecord,
  SupportedLanguage,
  ValidationIssue,
} from "../types/form";
import { AutofillPanel } from "./AutofillPanel";

interface GuidedCompletionStageProps {
  form: ExtractedForm;
  language: SupportedLanguage;
  explanations: LocalizedExplanationBundle | undefined;
  isLoadingExplanations: boolean;
  explanationError: string | null;
  answers: Record<string, string>;
  activeFieldId: string;
  localIssues: ValidationIssue[];
  onRetryExplanations: () => void;
  onSelectField: (fieldId: string) => void;
  onChangeAnswer: (fieldId: string, value: string) => void;
  onGoToReview: () => void;
  onOpenAssistant: () => void;
  vaultEntries: MemoryVaultEntry[];
  sessionDocs: SessionDocumentRecord[];
  isOnline: boolean;
  onSaveAnswerToVault: (label: string, value: string) => Promise<void>;
}

function renderFieldInput(
  field: FormField,
  value: string,
  onChange: (val: string) => void,
  hasError: boolean
) {
  const baseClass = `w-full rounded-2xl border px-4 py-3 text-sm text-charcoal bg-canvas transition-colors focus:border-gblue-dark ${
    hasError ? "border-gred bg-gred-soft/25" : "border-line-strong"
  }`;

  if (field.inputType === "textarea" || field.inputType === "address") {
    return (
      <textarea
        id={`field-input-${field.id}`}
        rows={field.inputType === "address" ? 3 : 4}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={field.formatHint || "Type your answer here…"}
        className={baseClass}
      />
    );
  }

  if (field.inputType === "select" && field.options.length > 0) {
    return (
      <select
        id={`field-input-${field.id}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={baseClass}
      >
        <option value="">Select an option…</option>
        {field.options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    );
  }

  if (field.inputType === "radio" && field.options.length > 0) {
    return (
      <div className="space-y-2" role="radiogroup" aria-label={field.label}>
        {field.options.map((opt) => {
          const checked = value === opt;
          return (
            <label
              key={opt}
              className={`flex items-center gap-3 px-4 py-3 rounded-2xl border cursor-pointer transition-colors ${
                checked
                  ? "border-gblue-dark bg-gblue-soft/60 text-charcoal font-medium"
                  : "border-line bg-canvas hover:bg-surface text-ink"
              }`}
            >
              <input
                type="radio"
                name={`radio-${field.id}`}
                value={opt}
                checked={checked}
                onChange={() => onChange(opt)}
                className="accent-gblue-dark w-4 h-4 shrink-0"
              />
              <span className="text-sm">{opt}</span>
            </label>
          );
        })}
      </div>
    );
  }

  if (field.inputType === "checkbox") {
    if (field.options.length > 1) {
      const selectedValues = value
        ? value
            .split(",")
            .map((v) => v.trim())
            .filter(Boolean)
        : [];
      const toggleOption = (opt: string) => {
        const next = selectedValues.includes(opt)
          ? selectedValues.filter((v) => v !== opt)
          : [...selectedValues, opt];
        onChange(next.join(", "));
      };
      return (
        <div className="space-y-2">
          {field.options.map((opt) => {
            const checked = selectedValues.includes(opt);
            return (
              <label
                key={opt}
                className={`flex items-center gap-3 px-4 py-3 rounded-2xl border cursor-pointer transition-colors ${
                  checked
                    ? "border-gblue-dark bg-gblue-soft/60 text-charcoal font-medium"
                    : "border-line bg-canvas hover:bg-surface text-ink"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleOption(opt)}
                  className="accent-gblue-dark w-4 h-4 shrink-0"
                />
                <span className="text-sm">{opt}</span>
              </label>
            );
          })}
        </div>
      );
    }

    const labelText = field.options[0] || "Yes, I confirm";
    const isChecked = value === labelText || value === "Yes";
    return (
      <label
        className={`flex items-center gap-3 px-4 py-3 rounded-2xl border cursor-pointer transition-colors ${
          isChecked
            ? "border-gblue-dark bg-gblue-soft/60 text-charcoal font-medium"
            : "border-line bg-canvas hover:bg-surface text-ink"
        }`}
      >
        <input
          type="checkbox"
          checked={isChecked}
          onChange={(e) => onChange(e.target.checked ? labelText : "")}
          className="accent-gblue-dark w-4 h-4 shrink-0"
        />
        <span className="text-sm">{labelText}</span>
      </label>
    );
  }

  if (field.inputType === "signature_note") {
    return (
      <div className="space-y-2.5">
        <input
          id={`field-input-${field.id}`}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Type your name as draft marker (remember to sign the printed copy)"
          className={baseClass}
        />
        <p className="text-xs text-muted">
          FormSaathi AI does not capture binding e-signatures. Sign your exported draft by hand before official submission.
        </p>
      </div>
    );
  }

  const htmlType =
    field.inputType === "email"
      ? "email"
      : field.inputType === "tel"
      ? "tel"
      : field.inputType === "date"
      ? "date"
      : "text";

  return (
    <input
      id={`field-input-${field.id}`}
      type={htmlType}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={field.formatHint || "Type your answer here…"}
      className={baseClass}
    />
  );
}

export function GuidedCompletionStage({
  form,
  language,
  explanations,
  isLoadingExplanations,
  explanationError,
  answers,
  activeFieldId,
  localIssues,
  onRetryExplanations,
  onSelectField,
  onChangeAnswer,
  onGoToReview,
  onOpenAssistant,
  vaultEntries,
  sessionDocs,
  isOnline,
  onSaveAnswerToVault,
}: GuidedCompletionStageProps) {
  const copy = UI_COPY[language];
  const [filterMode, setFilterMode] = useState<"all" | "required" | "attention">("all");
  const [layoutMode, setLayoutMode] = useState<"step" | "list">("step");
  const [autofillOpen, setAutofillOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const stopDictationRef = useRef<(() => void) | null>(null);

  const sectionMap = new Map(form.sections.map((s) => [s.id, s]));
  const explainMap = new Map(explanations?.items.map((item) => [item.fieldId, item]) ?? []);

  const issuesByField = new Map<string, ValidationIssue[]>();
  for (const issue of localIssues) {
    const existing = issuesByField.get(issue.fieldId) ?? [];
    existing.push(issue);
    issuesByField.set(issue.fieldId, existing);
  }

  const answeredCount = form.fields.filter((f) => Boolean((answers[f.id] ?? "").trim())).length;
  const progressPct = Math.round((answeredCount / Math.max(1, form.fields.length)) * 100);

  const visibleFields = form.fields.filter((f) => {
    if (filterMode === "required") return f.required;
    if (filterMode === "attention") {
      return (issuesByField.get(f.id)?.length ?? 0) > 0 || (f.required && !(answers[f.id] ?? "").trim());
    }
    return true;
  });

  const activeIndex = Math.max(
    0,
    form.fields.findIndex((f) => f.id === activeFieldId)
  );
  const currentField = form.fields[activeIndex] ?? form.fields[0];
  const currentSection = sectionMap.get(currentField.sectionId);
  const currentExplain = explainMap.get(currentField.id);
  const currentIssues = issuesByField.get(currentField.id) ?? [];
  const currentHasError = currentIssues.some((i) => i.severity === "error");
  const currentVal = answers[currentField.id] ?? "";
  const vaultMatch = findMatchingVaultSuggestion(vaultEntries, currentField.label);

  const handleToggleDictation = () => {
    setVoiceError(null);
    if (listening) {
      stopDictationRef.current?.();
      stopDictationRef.current = null;
      setListening(false);
      return;
    }
    setListening(true);
    stopDictationRef.current = startDictation(
      language,
      (transcript) => {
        const next = currentVal.trim() ? `${currentVal.trim()} ${transcript}` : transcript;
        onChangeAnswer(currentField.id, next);
      },
      (msg) => setVoiceError(msg),
      () => {
        setListening(false);
        stopDictationRef.current = null;
      }
    );
  };

  const handleSaveCurrentToVault = async () => {
    if (!currentVal.trim()) return;
    await onSaveAnswerToVault(currentField.label, currentVal.trim());
    setSavedToast(currentField.id);
    setTimeout(() => setSavedToast(null), 2200);
  };

  const goPrevious = () => {
    if (activeIndex > 0) {
      onSelectField(form.fields[activeIndex - 1].id);
    }
  };

  const goNext = () => {
    if (activeIndex < form.fields.length - 1) {
      onSelectField(form.fields[activeIndex + 1].id);
    } else {
      onGoToReview();
    }
  };

  return (
    <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fs-in">
      {/* Top Workspace Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-line mb-6">
        <div className="min-w-0">
          <p className="text-xs text-muted truncate">{form.formTitle}</p>
          <div className="flex items-center gap-3 mt-1">
            <h1 className="text-xl font-bold text-charcoal">{copy.steps.complete}</h1>
            <span className="text-xs text-muted tabular-nums">
              {answeredCount} of {form.fields.length} answered ({progressPct}%)
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-0.5 p-0.5 bg-surface-container rounded-full">
            <button
              type="button"
              onClick={() => setLayoutMode("step")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-full cursor-pointer whitespace-nowrap transition-all ${
                layoutMode === "step"
                  ? "bg-canvas text-gblue-dark m3-elev-1"
                  : "text-ink hover:text-charcoal"
              }`}
            >
              <SquarePen className="w-3.5 h-3.5" aria-hidden="true" />
              Step-by-step
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode("list")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-full cursor-pointer whitespace-nowrap transition-all ${
                layoutMode === "list"
                  ? "bg-canvas text-gblue-dark m3-elev-1"
                  : "text-ink hover:text-charcoal"
              }`}
            >
              <LayoutList className="w-3.5 h-3.5" aria-hidden="true" />
              All fields
            </button>
          </div>

          <button
            type="button"
            onClick={() => setAutofillOpen((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-full cursor-pointer whitespace-nowrap transition-colors border ${
              autofillOpen
                ? "bg-gblue-soft text-gblue-deep border-gblue/40"
                : "bg-canvas text-charcoal border-line hover:bg-surface"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-gblue-dark" aria-hidden="true" />
            Autofill Assistant
          </button>

          <button
            type="button"
            onClick={onGoToReview}
            className="px-5 py-2 text-xs font-medium bg-inverse text-on-inverse rounded-full hover:bg-inverse-hover transition-colors cursor-pointer whitespace-nowrap"
          >
            {copy.goToReview}
          </button>
        </div>
      </div>

      {autofillOpen && (
        <div className="mb-6">
          <AutofillPanel
            form={form}
            answers={answers}
            vaultEntries={vaultEntries}
            sessionDocs={sessionDocs}
            language={language}
            isOnline={isOnline}
            onApplyField={onChangeAnswer}
            onClose={() => setAutofillOpen(false)}
          />
        </div>
      )}

      {/* M3 Linear Progress Track */}
      <div className="h-2 w-full bg-surface-container rounded-full overflow-hidden mb-6">
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${progressPct}%`,
            backgroundColor: progressPct === 100 ? "#34A853" : "#1A73E8",
          }}
        />
      </div>

      {explanationError && (
        <div
          role="alert"
          className="mb-6 bg-gyellow-soft rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
        >
          <div className="flex items-center gap-2 text-charcoal">
            <AlertTriangle className="w-4 h-4 text-gyellow-dark shrink-0" />
            <span>Multilingual explanations could not load: {explanationError}</span>
          </div>
          <button
            type="button"
            onClick={onRetryExplanations}
            className="font-semibold text-gblue-dark hover:underline cursor-pointer whitespace-nowrap"
          >
            Retry explanation
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* Field Navigator Rail */}
        <aside className="lg:col-span-4 rounded-3xl border border-line bg-canvas overflow-hidden lg:sticky lg:top-32 m3-elev-1">
          <div className="p-2.5 bg-surface border-b border-line flex items-center gap-1">
            {(
              [
                { id: "all", label: "All" },
                { id: "required", label: "Required" },
                { id: "attention", label: "Missing" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id)}
                className={`flex-1 py-1.5 text-xs font-medium rounded-full transition-all cursor-pointer whitespace-nowrap ${
                  filterMode === tab.id
                    ? "bg-canvas text-gblue-dark m3-elev-1"
                    : "text-ink hover:text-charcoal"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="divide-y divide-line max-h-[540px] overflow-y-auto">
            {visibleFields.length === 0 ? (
              <div className="p-6 text-center text-xs text-muted">
                No fields match this filter.
              </div>
            ) : (
              visibleFields.map((field) => {
                const idx = form.fields.findIndex((f) => f.id === field.id);
                const isSelected = field.id === currentField.id && layoutMode === "step";
                const val = (answers[field.id] ?? "").trim();
                const fieldIssues = issuesByField.get(field.id) ?? [];
                const hasErr = fieldIssues.some((i) => i.severity === "error");
                const loc = explainMap.get(field.id);

                return (
                  <button
                    key={field.id}
                    type="button"
                    onClick={() => {
                      setLayoutMode("step");
                      onSelectField(field.id);
                    }}
                    className={`w-full text-left px-4 py-3 flex items-center gap-3 transition-colors cursor-pointer ${
                      isSelected ? "bg-gblue-soft/65" : "hover:bg-surface"
                    }`}
                  >
                    <span className="shrink-0">
                      {hasErr && val ? (
                        <AlertCircle className="w-4 h-4 text-gred-dark" aria-label="Format issue" />
                      ) : val ? (
                        <CheckCircle2 className="w-4 h-4 text-ggreen-dark" aria-label="Answered" />
                      ) : (
                        <span className="inline-flex w-5 h-5 rounded-full bg-surface-container text-[10px] font-mono tabular-nums items-center justify-center text-muted">
                          {idx + 1}
                        </span>
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-xs truncate ${
                          isSelected ? "font-bold text-gblue-deep" : "font-medium text-charcoal"
                        }`}
                      >
                        {loc?.translatedLabel && language !== "en"
                          ? loc.translatedLabel
                          : field.label}
                      </p>
                      <p className="text-[11px] text-muted truncate">
                        {field.required ? copy.requiredLabel : copy.optionalLabel}
                        {val ? (
                          <>
                            <span aria-hidden="true" className="mx-1">·</span>
                            <span>{val}</span>
                          </>
                        ) : null}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Focused Entry Panel or Bulk List */}
        <div className="lg:col-span-8">
          {layoutMode === "step" ? (
            <div className="rounded-3xl border border-line bg-canvas p-6 sm:p-8 space-y-6 m3-elev-1">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                <span>
                  {currentSection?.title ?? "Form Section"}
                  <span aria-hidden="true" className="mx-2">·</span>
                  <span
                    className={
                      currentField.required ? "font-semibold text-gred-dark" : "text-muted"
                    }
                  >
                    {currentField.required ? copy.requiredLabel : copy.optionalLabel}
                  </span>
                </span>
                <span className="font-mono tabular-nums">
                  Field {activeIndex + 1} of {form.fields.length}
                </span>
              </div>

              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-charcoal leading-snug">
                  {currentExplain?.translatedLabel && language !== "en"
                    ? currentExplain.translatedLabel
                    : currentField.label}
                </h2>
                {currentExplain?.translatedLabel &&
                  language !== "en" &&
                  currentExplain.translatedLabel !== currentField.label && (
                    <p className="text-xs text-muted mt-1">
                      Original label: {currentField.label}
                    </p>
                  )}
              </div>

              {/* Soft Blue M3 Guidance Surface */}
              <div className="bg-surface rounded-2xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-charcoal">
                    <HelpCircle className="w-4 h-4 text-gblue-dark shrink-0" aria-hidden="true" />
                    {copy.explanationHeading}
                  </span>
                  <div className="flex items-center gap-3">
                    {isLoadingExplanations && (
                      <span className="inline-flex items-center gap-1.5 text-xs text-gblue-dark">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Loading guidance…
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={onOpenAssistant}
                      className="inline-flex items-center gap-1 text-xs font-medium text-gblue-dark hover:underline cursor-pointer whitespace-nowrap"
                    >
                      <MessageSquareText className="w-3.5 h-3.5" aria-hidden="true" />
                      Ask follow-up
                    </button>
                  </div>
                </div>

                {currentExplain ? (
                  <div className="space-y-3 text-xs sm:text-sm text-ink leading-relaxed">
                    <p>{currentExplain.simpleExplanation}</p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-line">
                      <div>
                        <p className="text-[11px] font-semibold text-muted">
                          {copy.whyNeededLabel}
                        </p>
                        <p className="text-xs text-ink mt-0.5 leading-relaxed">
                          {currentExplain.whyNeeded}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold text-muted">
                          {copy.exampleLabel}
                        </p>
                        <p className="text-xs font-mono text-charcoal mt-0.5 break-words">
                          {currentExplain.exampleFormat}
                        </p>
                      </div>
                    </div>

                    {currentExplain.commonMistake && (
                      <p className="text-xs text-muted pt-1">
                        <span className="font-semibold text-charcoal">{copy.avoidLabel}:</span>{" "}
                        {currentExplain.commonMistake}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-xs sm:text-sm text-ink leading-relaxed">
                    {currentField.originalInstruction ||
                      `Enter the requested information for "${currentField.label}" matching your official supporting document.`}
                  </p>
                )}
              </div>

              {/* Input Control */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor={`field-input-${currentField.id}`}
                    className="block text-xs font-semibold text-charcoal"
                  >
                    Your response
                    {currentField.required && <span className="text-gred-dark ml-1">*</span>}
                  </label>
                  <div className="flex items-center gap-2 flex-wrap">
                    {isSpeechRecognitionSupported() &&
                      currentField.inputType !== "date" &&
                      currentField.inputType !== "select" &&
                      currentField.inputType !== "radio" &&
                      currentField.inputType !== "checkbox" && (
                        <button
                          type="button"
                          onClick={handleToggleDictation}
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium cursor-pointer transition-colors ${
                            listening
                              ? "bg-gred-soft text-gred-dark font-semibold"
                              : "bg-surface-container text-ink hover:bg-gblue-soft hover:text-gblue-deep"
                          }`}
                        >
                          {listening ? (
                            <>
                              <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
                              Stop Voice
                            </>
                          ) : (
                            <>
                              <Mic className="w-3.5 h-3.5 text-gblue-dark" aria-hidden="true" />
                              Voice Saathi
                            </>
                          )}
                        </button>
                      )}
                    {currentVal.trim() && (
                      <button
                        type="button"
                        onClick={() => void handleSaveCurrentToVault()}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-medium bg-surface-container text-ink hover:bg-ggreen-soft hover:text-ggreen-dark cursor-pointer transition-colors"
                      >
                        <BookmarkPlus className="w-3.5 h-3.5 text-ggreen-dark" aria-hidden="true" />
                        {savedToast === currentField.id ? "Saved to Vault" : "Save to Vault"}
                      </button>
                    )}
                  </div>
                </div>

                {/* Explicit Opt-in Memory Vault Suggestion (never auto-filled) */}
                {vaultMatch && currentVal.trim() !== vaultMatch.value && (
                  <div className="rounded-2xl bg-ggreen-soft/60 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-ink min-w-0">
                      <ShieldCheck className="w-3.5 h-3.5 text-ggreen-dark shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        Saved in Vault ({vaultMatch.label}): <strong>{vaultMatch.value}</strong>
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onChangeAnswer(currentField.id, vaultMatch.value)}
                      className="text-[11px] font-semibold text-ggreen-dark hover:underline cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Use saved value
                    </button>
                  </div>
                )}

                {renderFieldInput(
                  currentField,
                  currentVal,
                  (val) => onChangeAnswer(currentField.id, val),
                  currentHasError && Boolean(currentVal.trim())
                )}

                {voiceError && (
                  <p className="text-[11px] text-gyellow-dark bg-gyellow-soft rounded-xl px-3 py-2">
                    {voiceError}
                  </p>
                )}

                {currentIssues
                  .filter(
                    (issue) =>
                      issue.category !== "missing" || Boolean((answers[currentField.id] ?? "").trim())
                  )
                  .map((issue, idx) => (
                    <div
                      key={idx}
                      className={`mt-2 rounded-2xl px-4 py-3 flex items-start gap-2.5 text-xs ${
                        issue.severity === "error"
                          ? "bg-gred-soft text-charcoal"
                          : "bg-gyellow-soft text-charcoal"
                      }`}
                    >
                      {issue.severity === "error" ? (
                        <AlertCircle className="w-4 h-4 text-gred-dark shrink-0 mt-0.5" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-gyellow-dark shrink-0 mt-0.5" />
                      )}
                      <div>
                        <p className="font-semibold">{issue.message}</p>
                        <p className="text-ink mt-0.5">{issue.suggestion}</p>
                      </div>
                    </div>
                  ))}
              </div>

              {/* Step Navigation */}
              <div className="flex items-center justify-between gap-4 pt-4 border-t border-line">
                <button
                  type="button"
                  disabled={activeIndex === 0}
                  onClick={goPrevious}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium text-charcoal bg-surface-container rounded-full hover:bg-surface-high transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  {copy.previous}
                </button>

                <button
                  type="button"
                  onClick={goNext}
                  className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-medium text-white bg-gblue-dark rounded-full hover:bg-gblue-deep transition-colors cursor-pointer whitespace-nowrap m3-elev-1"
                >
                  {activeIndex === form.fields.length - 1 ? copy.goToReview : copy.saveNext}
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-3xl border border-line bg-canvas divide-y divide-line overflow-hidden m3-elev-1">
              {form.fields.map((field, idx) => {
                const loc = explainMap.get(field.id);
                const val = answers[field.id] ?? "";
                const fieldIssues = issuesByField.get(field.id) ?? [];
                const hasErr = fieldIssues.some((i) => i.severity === "error" && Boolean(val.trim()));
                return (
                  <div key={field.id} className="p-5 sm:p-6 space-y-2.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <label
                        htmlFor={`field-input-${field.id}`}
                        className="text-sm font-semibold text-charcoal"
                      >
                        <span className="tabular-nums text-gblue-dark mr-1.5">{idx + 1}.</span>
                        {loc?.translatedLabel && language !== "en"
                          ? loc.translatedLabel
                          : field.label}
                        {field.required && <span className="text-gred-dark ml-1">*</span>}
                      </label>
                      {loc?.exampleFormat && (
                        <span className="text-[11px] font-mono text-muted">
                          {loc.exampleFormat}
                        </span>
                      )}
                    </div>
                    {loc?.simpleExplanation && (
                      <p className="text-xs text-muted leading-relaxed">{loc.simpleExplanation}</p>
                    )}
                    {renderFieldInput(
                      field,
                      val,
                      (next) => onChangeAnswer(field.id, next),
                      hasErr
                    )}
                  </div>
                );
              })}
              <div className="p-5 bg-surface flex justify-end">
                <button
                  type="button"
                  onClick={onGoToReview}
                  className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-medium text-white bg-gblue-dark rounded-full hover:bg-gblue-deep transition-colors cursor-pointer whitespace-nowrap m3-elev-1"
                >
                  {copy.goToReview}
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
