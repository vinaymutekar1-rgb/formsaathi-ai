import { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileJson,
  FileText,
  Loader2,
  Lock,
  Printer,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import {
  buildPlainTextDraft,
  downloadJsonDraft,
  downloadPdfDraft,
  downloadTextDraft,
} from "../lib/exportDraft";
import { UI_COPY } from "../lib/i18n";
import type {
  ExtractedForm,
  LocalizedExplanationBundle,
  SupportedLanguage,
  ValidationIssue,
  ValidationResult,
} from "../types/form";

interface ReviewExportStageProps {
  form: ExtractedForm;
  language: SupportedLanguage;
  explanations: LocalizedExplanationBundle | undefined;
  answers: Record<string, string>;
  validationIssues: ValidationIssue[];
  aiValidationSummary: string | null;
  aiValidationError: string | null;
  isValidating: boolean;
  hasRunAiValidation: boolean;
  onRunAiValidation: () => void;
  onChangeAnswer: (fieldId: string, value: string) => void;
  onJumpToField: (fieldId: string) => void;
  onRequestReset: () => void;
  onOpenExportStudio: () => void;
}

export function ReviewExportStage({
  form,
  language,
  explanations,
  answers,
  validationIssues,
  aiValidationSummary,
  aiValidationError,
  isValidating,
  hasRunAiValidation,
  onRunAiValidation,
  onChangeAnswer,
  onJumpToField,
  onRequestReset,
  onOpenExportStudio,
}: ReviewExportStageProps) {
  const copy = UI_COPY[language];
  const [copiedText, setCopiedText] = useState(false);
  const [unicodeNotice, setUnicodeNotice] = useState(false);

  const explainMap = new Map(explanations?.items.map((item) => [item.fieldId, item]) ?? []);
  const fieldMap = new Map(form.fields.map((f) => [f.id, f]));

  const answeredCount = form.fields.filter((f) => Boolean((answers[f.id] ?? "").trim())).length;
  const errorCount = validationIssues.filter((i) => i.severity === "error").length;
  const warningCount = validationIssues.filter((i) => i.severity === "warning").length;

  const issuesByField = new Map<string, ValidationIssue[]>();
  for (const issue of validationIssues) {
    const list = issuesByField.get(issue.fieldId) ?? [];
    list.push(issue);
    issuesByField.set(issue.fieldId, list);
  }

  const validationPayload: ValidationResult | null = hasRunAiValidation
    ? {
        overallSummary: aiValidationSummary ?? "",
        issues: validationIssues,
        checkedAt: Date.now(),
      }
    : null;

  const handleDownloadPdf = () => {
    const result = downloadPdfDraft(form, answers, validationPayload);
    setUnicodeNotice(result.usedUnicodeNotice);
  };

  const handleCopySummary = async () => {
    try {
      const text = buildPlainTextDraft(form, answers, language, explanations);
      await navigator.clipboard.writeText(text);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <>
      <section className="no-print max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fs-in space-y-7">
        {/* Header & Primary Check Action */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-line">
          <div className="max-w-3xl">
            <p className="text-xs font-medium text-muted">{form.formTitle}</p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-charcoal mt-1">
              Review, validate, and export your draft
            </h1>
            <p className="text-sm text-ink mt-2">{copy.noSubmitNotice}</p>
          </div>

          <button
            type="button"
            disabled={isValidating}
            onClick={onRunAiValidation}
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-medium text-white bg-gblue-dark rounded-full hover:bg-gblue-deep transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-70 m3-elev-1"
          >
            {isValidating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Checking answers…
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                {copy.runValidation}
              </>
            )}
          </button>
        </div>

        {/* Soft Tonal M3 Validation Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-gblue-soft px-5 py-4">
            <p className="text-xs font-medium text-ink">Total fields</p>
            <p className="text-2xl font-bold text-gblue-deep tabular-nums mt-0.5">
              {form.fields.length}
            </p>
          </div>
          <div className="rounded-2xl bg-ggreen-soft px-5 py-4">
            <p className="text-xs font-medium text-ink">Answered</p>
            <p className="text-2xl font-bold text-ggreen-dark tabular-nums mt-0.5">
              {answeredCount}
            </p>
          </div>
          <div className="rounded-2xl bg-gred-soft px-5 py-4">
            <p className="text-xs font-medium text-ink">Missing / Invalid</p>
            <p className="text-2xl font-bold text-gred-dark tabular-nums mt-0.5">
              {errorCount}
            </p>
          </div>
          <div className="rounded-2xl bg-gyellow-soft px-5 py-4">
            <p className="text-xs font-medium text-ink">Warnings / Unclear</p>
            <p className="text-2xl font-bold text-gyellow-dark tabular-nums mt-0.5">
              {warningCount}
            </p>
          </div>
        </div>

        {aiValidationError && (
          <div
            role="alert"
            className="bg-gred-soft rounded-2xl p-4 flex items-start gap-3 text-xs"
          >
            <AlertCircle className="w-4 h-4 text-gred-dark shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-gred-dark">AI validation could not complete</p>
              <p className="text-ink mt-0.5">
                {aiValidationError} Standard format checks are still shown below.
              </p>
            </div>
          </div>
        )}

        {aiValidationSummary && !aiValidationError && (
          <div
            className={`rounded-2xl p-4 flex items-start gap-3 ${
              errorCount === 0 && warningCount === 0
                ? "bg-ggreen-soft"
                : "bg-surface"
            }`}
          >
            {errorCount === 0 && warningCount === 0 ? (
              <CheckCircle2 className="w-4 h-4 text-ggreen-dark shrink-0 mt-0.5" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-gblue-dark shrink-0 mt-0.5" />
            )}
            <p className="text-xs sm:text-sm text-charcoal leading-relaxed">{aiValidationSummary}</p>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Left 8 cols: Actionable Corrections + Inline Editable Review */}
          <div className="lg:col-span-8 space-y-6">
            {validationIssues.length > 0 && (
              <div className="rounded-3xl border border-line bg-canvas overflow-hidden m3-elev-1">
                <div className="px-6 py-4 bg-surface border-b border-line flex items-center justify-between gap-3">
                  <h2 className="text-sm font-bold text-charcoal">
                    Actionable corrections ({validationIssues.length})
                  </h2>
                  <span className="text-xs text-muted">
                    Edit below or jump to a field
                  </span>
                </div>
                <div className="divide-y divide-line">
                  {validationIssues.map((issue, idx) => {
                    const field = fieldMap.get(issue.fieldId);
                    const loc = explainMap.get(issue.fieldId);
                    return (
                      <div
                        key={`${issue.fieldId}-${issue.category}-${idx}`}
                        className="px-6 py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          {issue.severity === "error" ? (
                            <AlertCircle className="w-4 h-4 text-gred-dark shrink-0 mt-0.5" />
                          ) : (
                            <AlertTriangle className="w-4 h-4 text-gyellow-dark shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0 text-xs leading-relaxed">
                            <p className="font-semibold text-charcoal">
                              {loc?.translatedLabel && language !== "en"
                                ? loc.translatedLabel
                                : field?.label || issue.fieldId}
                              <span aria-hidden="true" className="mx-1.5 font-normal text-muted">·</span>
                              <span
                                className={
                                  issue.severity === "error"
                                    ? "font-medium text-gred-dark"
                                    : "font-medium text-gyellow-dark"
                                }
                              >
                                {issue.category}
                              </span>
                            </p>
                            <p className="text-ink mt-0.5">{issue.message}</p>
                            <p className="text-muted mt-0.5">{issue.suggestion}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onJumpToField(issue.fieldId)}
                          className="text-xs font-semibold text-gblue-dark hover:underline whitespace-nowrap shrink-0 cursor-pointer self-start"
                        >
                          Fix field →
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Editable Draft Review Table */}
            <div className="space-y-5">
              {form.sections.map((section) => {
                const sectionFields = form.fields.filter((f) => f.sectionId === section.id);
                if (sectionFields.length === 0) return null;

                return (
                  <div
                    key={section.id}
                    className="rounded-3xl border border-line bg-canvas overflow-hidden m3-elev-1"
                  >
                    <div className="px-6 py-3.5 bg-surface border-b border-line">
                      <h3 className="text-sm font-bold text-charcoal">{section.title}</h3>
                    </div>

                    <div className="divide-y divide-line">
                      {sectionFields.map((field) => {
                        const val = answers[field.id] ?? "";
                        const fieldIssues = issuesByField.get(field.id) ?? [];
                        const hasErr = fieldIssues.some((i) => i.severity === "error");
                        const hasWarn = fieldIssues.some((i) => i.severity === "warning");
                        const loc = explainMap.get(field.id);

                        return (
                          <div
                            key={field.id}
                            className="px-6 py-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center"
                          >
                            <div className="sm:col-span-5 min-w-0">
                              <label
                                htmlFor={`review-input-${field.id}`}
                                className="block text-xs font-semibold text-charcoal"
                              >
                                {loc?.translatedLabel && language !== "en"
                                  ? loc.translatedLabel
                                  : field.label}
                                {field.required && <span className="text-gred-dark ml-1">*</span>}
                              </label>
                              {hasErr ? (
                                <p className="text-[11px] text-gred-dark mt-0.5">Needs attention</p>
                              ) : hasWarn ? (
                                <p className="text-[11px] text-gyellow-dark mt-0.5">Review recommended</p>
                              ) : val.trim() ? (
                                <p className="text-[11px] text-ggreen-dark mt-0.5">Ready</p>
                              ) : (
                                <p className="text-[11px] text-muted mt-0.5">Optional blank</p>
                              )}
                            </div>
                            <div className="sm:col-span-7">
                              {field.inputType === "textarea" || field.inputType === "address" ? (
                                <textarea
                                  id={`review-input-${field.id}`}
                                  rows={2}
                                  value={val}
                                  onChange={(e) => onChangeAnswer(field.id, e.target.value)}
                                  placeholder="Not provided"
                                  className={`w-full rounded-2xl border px-3.5 py-2 text-xs sm:text-sm text-charcoal bg-canvas focus:border-gblue-dark ${
                                    hasErr ? "border-gred" : "border-line-strong"
                                  }`}
                                />
                              ) : (
                                <input
                                  id={`review-input-${field.id}`}
                                  type="text"
                                  value={val}
                                  onChange={(e) => onChangeAnswer(field.id, e.target.value)}
                                  placeholder="Not provided"
                                  className={`w-full rounded-2xl border px-3.5 py-2 text-xs sm:text-sm text-charcoal bg-canvas focus:border-gblue-dark ${
                                    hasErr ? "border-gred" : "border-line-strong"
                                  }`}
                                />
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right 4 cols: Export Panel */}
          <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-32">
            <div className="rounded-3xl border border-line bg-canvas p-6 space-y-4 m3-elev-1">
              <div>
                <h2 className="text-sm font-bold text-charcoal">Export your draft</h2>
                <p className="text-xs text-muted mt-1 leading-relaxed">
                  Download a clean copy to verify and enter manually into the official portal or print for office submission.
                </p>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={onOpenExportStudio}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-gblue-dark rounded-full hover:bg-gblue-deep transition-colors cursor-pointer m3-elev-1"
                >
                  <Lock className="w-4 h-4" aria-hidden="true" />
                  Secure Export Studio (PDF / AES ZIP)
                </button>

                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-charcoal bg-surface-container rounded-full hover:bg-surface-high transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4 text-gblue-dark" aria-hidden="true" />
                  {copy.exportPdf}
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-charcoal bg-surface-container rounded-full hover:bg-surface-high transition-colors cursor-pointer"
                >
                  <Printer className="w-4 h-4" aria-hidden="true" />
                  {copy.printUnicodePdf}
                </button>

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => downloadJsonDraft(form, answers, language, validationPayload)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-charcoal bg-canvas border border-line rounded-full hover:bg-surface transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <FileJson className="w-3.5 h-3.5 text-ggreen-dark" aria-hidden="true" />
                    {copy.exportJson}
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadTextDraft(form, answers, language, explanations)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-charcoal bg-canvas border border-line rounded-full hover:bg-surface transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <FileText className="w-3.5 h-3.5 text-gyellow-dark" aria-hidden="true" />
                    {copy.exportText}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-ink hover:text-charcoal transition-colors cursor-pointer"
                >
                  {copiedText ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-ggreen-dark" />
                      Copied draft summary
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy summary text
                    </>
                  )}
                </button>
              </div>

              {unicodeNotice && (
                <p className="text-[11px] text-gyellow-dark bg-gyellow-soft rounded-2xl p-3 leading-relaxed">
                  Your draft includes Hindi or Marathi script. For crisp Devanagari rendering in PDF, use <strong>Print / Save PDF</strong> above.
                </p>
              )}
            </div>

            <div className="rounded-3xl bg-surface p-5 space-y-3">
              <p className="text-xs font-semibold text-charcoal">Done with this form?</p>
              <p className="text-xs text-muted leading-relaxed">
                Clear your session immediately to remove the uploaded document, chat history, and all draft answers from browser memory.
              </p>
              <button
                type="button"
                onClick={onRequestReset}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-gred-dark bg-gred-soft rounded-full hover:bg-gred/20 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                Clear & Delete Session Data
              </button>
            </div>
          </aside>
        </div>
      </section>

      {/* Print-only Unicode-safe PDF View (crisp Devanagari + Latin support) */}
      <div className="hidden print-only p-4 text-charcoal">
        <div className="border-b-2 border-charcoal pb-4 mb-6">
          <p className="text-xs font-semibold text-gblue-dark tracking-wide">
            FormSaathi AI · Draft Summary (Not Submitted Externally)
          </p>
          <h1 className="text-2xl font-bold text-charcoal mt-1">{form.formTitle}</h1>
          <p className="text-xs text-muted mt-1">
            {form.issuer} · {form.formType} · Prepared {new Date().toLocaleDateString()}
          </p>
        </div>

        <div className="space-y-6">
          {form.sections.map((section) => {
            const sectionFields = form.fields.filter((f) => f.sectionId === section.id);
            if (sectionFields.length === 0) return null;
            return (
              <div key={section.id} className="print-break-avoid">
                <h2 className="text-sm font-bold text-charcoal bg-surface border border-line px-3 py-2 mb-3">
                  {section.title}
                </h2>
                <div className="space-y-3">
                  {sectionFields.map((field) => {
                    const loc = explainMap.get(field.id);
                    const answer = (answers[field.id] ?? "").trim();
                    return (
                      <div key={field.id} className="border-b border-line pb-2 print-break-avoid">
                        <p className="text-xs font-semibold text-muted">
                          {loc?.translatedLabel && language !== "en"
                            ? `${field.label} / ${loc.translatedLabel}`
                            : field.label}
                          {field.required ? " *" : ""}
                        </p>
                        <p className="text-sm text-charcoal mt-0.5 whitespace-pre-wrap">
                          {answer || "Not provided"}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <p className="text-[11px] text-muted mt-8 pt-4 border-t border-line">
          Verify every entry against your official documents before submitting. FormSaathi AI does not transmit or submit forms to external agencies.
        </p>
      </div>
    </>
  );
}
