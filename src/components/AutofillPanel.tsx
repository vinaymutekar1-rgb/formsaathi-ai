import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { requestAutofillSuggestions } from "../lib/api";
import {
  collectAutofillSources,
  computeLocalAutofill,
  hydrateAiAutofillResponse,
} from "../lib/autofillEngine";
import type {
  AutofillResponse,
  ExtractedForm,
  MemoryVaultEntry,
  SessionDocumentRecord,
  SupportedLanguage,
} from "../types/form";

interface AutofillPanelProps {
  form: ExtractedForm;
  answers: Record<string, string>;
  vaultEntries: MemoryVaultEntry[];
  sessionDocs: SessionDocumentRecord[];
  language: SupportedLanguage;
  isOnline: boolean;
  onApplyField: (fieldId: string, value: string) => void;
  onClose?: () => void;
}

export function AutofillPanel({
  form,
  answers,
  vaultEntries,
  sessionDocs,
  language,
  isOnline,
  onApplyField,
  onClose,
}: AutofillPanelProps) {
  const sources = useMemo(
    () => collectAutofillSources(vaultEntries, form, sessionDocs),
    [vaultEntries, form, sessionDocs]
  );

  const initialLocal = useMemo(
    () => computeLocalAutofill(form.fields, sources, answers),
    [form.fields, sources, answers]
  );

  const [response, setResponse] = useState<AutofillResponse>(initialLocal);
  const [editedValues, setEditedValues] = useState<Record<string, string>>({});
  const [appliedIds, setAppliedIds] = useState<string[]>([]);
  const [skippedIds, setSkippedIds] = useState<string[]>([]);
  const [isMatchingAi, setIsMatchingAi] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmOverwriteId, setConfirmOverwriteId] = useState<string | null>(null);

  const runSmartMatch = async () => {
    setError(null);
    if (!isOnline) {
      setResponse(computeLocalAutofill(form.fields, sources, answers));
      return;
    }
    setIsMatchingAi(true);
    try {
      const aiRaw = await requestAutofillSuggestions({
        targetLanguage: language,
        formTitle: form.formTitle,
        fields: form.fields,
        sources,
        existingAnswers: answers,
      });
      setResponse(hydrateAiAutofillResponse(form.fields, sources, answers, aiRaw));
      setAppliedIds([]);
      setSkippedIds([]);
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message} Showing verified local matches instead.`
          : "Smart matching unavailable. Showing local matches."
      );
      setResponse(computeLocalAutofill(form.fields, sources, answers));
    } finally {
      setIsMatchingAi(false);
    }
  };

  const applyOne = (fieldId: string, suggestedValue: string, hasExisting: boolean) => {
    const val = (editedValues[fieldId] ?? suggestedValue).trim();
    if (!val) return;
    if (hasExisting && confirmOverwriteId !== fieldId) {
      setConfirmOverwriteId(fieldId);
      return;
    }
    onApplyField(fieldId, val);
    setConfirmOverwriteId(null);
    setAppliedIds((prev) => (prev.includes(fieldId) ? prev : [...prev, fieldId]));
  };

  const activeSuggestions = response.suggestions.filter((s) => !skippedIds.includes(s.fieldId));

  return (
    <div className="rounded-3xl border border-gblue/30 bg-gblue-soft/30 p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-charcoal flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-gblue-dark" aria-hidden="true" />
            Universal Form Autofill — Review & Approve
          </h3>
          <p className="text-xs text-ink">
            Matches {sources.length} verified source item{sources.length === 1 ? "" : "s"} from your Memory Vault & session documents. Nothing is applied or submitted without your approval.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isMatchingAi || sources.length === 0}
            onClick={() => void runSmartMatch()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-gblue-dark text-white hover:bg-gblue-deep cursor-pointer disabled:opacity-50"
          >
            {isMatchingAi ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Matching…
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                {isOnline ? "Smart Match with AI" : "Refresh Local Match"}
              </>
            )}
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Autofill review"
              className="p-1.5 rounded-full text-muted hover:text-charcoal hover:bg-canvas cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-2xl bg-gyellow-soft px-3.5 py-2.5 text-xs text-gyellow-dark flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {sources.length === 0 ? (
        <div className="rounded-2xl bg-canvas border border-line p-4 text-xs text-muted">
          No approved Memory Vault entries or analyzed reference documents found yet. Open{" "}
          <strong>Vault</strong> in the top bar to save Education, Skills, Institution, or reusable answers, then return here to review suggestions.
        </div>
      ) : activeSuggestions.length === 0 ? (
        <div className="rounded-2xl bg-canvas border border-line p-4 text-xs text-muted">
          No matching suggestions found for the remaining form fields. Missing fields remain blank so you can enter accurate information yourself.
        </div>
      ) : (
        <div className="space-y-2.5">
          {activeSuggestions.map((s) => {
            const currentVal = (answers[s.fieldId] ?? "").trim();
            const hasExisting = Boolean(currentVal && currentVal !== (editedValues[s.fieldId] ?? s.suggestedValue).trim());
            const isApplied = appliedIds.includes(s.fieldId);
            const draftVal = editedValues[s.fieldId] ?? s.suggestedValue;

            return (
              <div
                key={s.fieldId}
                className={`rounded-2xl border p-4 space-y-2.5 text-xs ${
                  isApplied
                    ? "bg-ggreen-soft/45 border-ggreen/30"
                    : s.ambiguous
                    ? "bg-gyellow-soft/40 border-gyellow/40"
                    : "bg-canvas border-line"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-charcoal">{s.fieldLabel}</p>
                    <p className="text-[11px] text-muted flex items-center gap-1.5 mt-0.5">
                      <ShieldCheck className="w-3 h-3 text-ggreen-dark shrink-0" />
                      Source: {s.sourceLabel} · Confidence: {s.confidence}
                      {s.ambiguous && (
                        <span className="font-semibold text-gyellow-dark">· Ambiguous match</span>
                      )}
                    </p>
                  </div>
                  {isApplied && (
                    <span className="inline-flex items-center gap-1 font-semibold text-ggreen-dark">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Applied
                    </span>
                  )}
                </div>

                <p className="text-[11px] text-ink">{s.reason}</p>

                <input
                  type="text"
                  aria-label={`Edit suggested value for ${s.fieldLabel}`}
                  value={draftVal}
                  onChange={(e) =>
                    setEditedValues((prev) => ({ ...prev, [s.fieldId]: e.target.value }))
                  }
                  className="w-full rounded-xl border border-line-strong px-3 py-2 text-xs text-charcoal bg-canvas"
                />

                {hasExisting && !isApplied && (
                  <p className="text-[11px] text-gyellow-dark bg-gyellow-soft/70 rounded-xl px-3 py-1.5">
                    Existing answer: “{currentVal}”. Applying will replace it only after you confirm.
                  </p>
                )}

                {!isApplied && (
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setSkippedIds((prev) => [...prev, s.fieldId])}
                      className="px-3 py-1.5 rounded-full text-[11px] font-medium bg-surface-container text-ink hover:text-charcoal cursor-pointer"
                    >
                      Skip
                    </button>
                    <button
                      type="button"
                      onClick={() => applyOne(s.fieldId, s.suggestedValue, hasExisting)}
                      className="px-3.5 py-1.5 rounded-full text-[11px] font-semibold bg-gblue-dark text-white hover:bg-gblue-deep cursor-pointer"
                    >
                      {confirmOverwriteId === s.fieldId
                        ? "Confirm Replace Existing"
                        : "Approve & Apply"}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {response.missingFieldIds.length > 0 && (
        <p className="text-[11px] text-muted">
          <strong>{response.missingFieldIds.length}</strong> field
          {response.missingFieldIds.length === 1 ? "" : "s"} had no verified match and will stay empty for manual entry. ({response.mode === "local_plus_ai" ? "AI-assisted verified match" : "Local deterministic match"})
        </p>
      )}
    </div>
  );
}
