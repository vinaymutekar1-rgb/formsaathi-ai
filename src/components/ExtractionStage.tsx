import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Code2,
  Copy,
  ListChecks,
  Loader2,
} from "lucide-react";
import { UI_COPY } from "../lib/i18n";
import type {
  ExtractedForm,
  LocalizedExplanationBundle,
  SupportedLanguage,
  UploadedDocumentMeta,
} from "../types/form";
import { DocumentPreview } from "./DocumentPreview";

interface ExtractionStageProps {
  form: ExtractedForm;
  documentMeta: UploadedDocumentMeta | null;
  language: SupportedLanguage;
  explanations: LocalizedExplanationBundle | undefined;
  isLoadingExplanations: boolean;
  onStartGuided: () => void;
  onJumpToField: (fieldId: string) => void;
}

const INPUT_TYPE_LABELS: Record<string, string> = {
  text: "Text",
  textarea: "Long text",
  date: "Date",
  email: "Email",
  tel: "Phone",
  number: "Number",
  select: "Dropdown",
  radio: "Single choice",
  checkbox: "Checkbox",
  address: "Address",
  id_number: "ID number",
  currency: "Amount",
  signature_note: "Signature",
};

const STAT_STYLES = [
  { bg: "bg-gblue-soft", text: "text-gblue-deep" },
  { bg: "bg-ggreen-soft", text: "text-ggreen-dark" },
  { bg: "bg-gred-soft", text: "text-gred-dark" },
  { bg: "bg-gyellow-soft", text: "text-gyellow-dark" },
];

export function ExtractionStage({
  form,
  documentMeta,
  language,
  explanations,
  isLoadingExplanations,
  onStartGuided,
  onJumpToField,
}: ExtractionStageProps) {
  const copy = UI_COPY[language];
  const [viewMode, setViewMode] = useState<"structured" | "json">("structured");
  const [copiedJson, setCopiedJson] = useState(false);

  const requiredCount = form.fields.filter((f) => f.required).length;
  const explainMap = new Map(explanations?.items.map((item) => [item.fieldId, item]) ?? []);

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(form, null, 2));
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      // Clipboard API unavailable in restricted iframe contexts
    }
  };

  const stats = [
    { label: "Sections found", value: String(form.sections.length) },
    { label: "Total fields", value: String(form.fields.length) },
    { label: "Required fields", value: String(requiredCount) },
    { label: "Est. time", value: `${form.estimatedTimeMinutes} min` },
  ];

  return (
    <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fs-in space-y-6">
      {/* Header Summary Strip */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-line">
        <div className="max-w-3xl space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gblue-soft text-gblue-deep text-xs font-semibold">
              <ListChecks className="w-3.5 h-3.5" aria-hidden="true" />
              {form.documentTypeLabel || "Application Form"}
            </span>
            <p className="text-xs font-medium text-muted">
              {form.formType}
              <span aria-hidden="true" className="mx-2">·</span>
              {form.issuer}
              <span aria-hidden="true" className="mx-2">·</span>
              Detected in {form.detectedLanguage}
            </p>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-charcoal">
            {form.formTitle}
          </h1>
          <p className="text-sm text-ink leading-relaxed">
            {explanations?.formSummaryLocalized || form.summary}
          </p>
        </div>

        <button
          type="button"
          onClick={onStartGuided}
          className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-medium text-white bg-gblue-dark rounded-full hover:bg-gblue-deep transition-colors whitespace-nowrap shrink-0 cursor-pointer m3-elev-1"
        >
          {copy.startGuided}
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Soft Tonal M3 Summary Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {stats.map((stat, idx) => {
          const style = STAT_STYLES[idx % STAT_STYLES.length];
          return (
            <div key={stat.label} className={`rounded-2xl ${style.bg} px-5 py-4`}>
              <p className="text-xs font-medium text-ink">{stat.label}</p>
              <p className={`text-2xl font-bold tabular-nums mt-0.5 ${style.text}`}>
                {stat.value}
              </p>
            </div>
          );
        })}
      </div>

      {form.warnings.length > 0 && (
        <div className="bg-gyellow-soft rounded-2xl p-4 flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 text-gyellow-dark shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-xs space-y-1">
            <p className="font-semibold text-gyellow-dark">Important notes detected on the form</p>
            <ul className="list-disc pl-4 space-y-0.5 text-ink">
              {form.warnings.map((w, idx) => (
                <li key={idx}>{w}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Split Preview + Structured Fields / JSON */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start pt-1">
        {documentMeta && (
          <div className="lg:col-span-5 lg:sticky lg:top-32">
            <DocumentPreview document={documentMeta} />
          </div>
        )}

        <div className={documentMeta ? "lg:col-span-7 space-y-4" : "lg:col-span-12 space-y-4"}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-bold text-charcoal">{copy.fieldsTitle}</h2>
              {isLoadingExplanations && (
                <span className="inline-flex items-center gap-1.5 text-xs text-gblue-dark">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  Translating…
                </span>
              )}
            </div>

            <div className="flex items-center gap-0.5 p-0.5 bg-surface-container rounded-full">
              <button
                type="button"
                onClick={() => setViewMode("structured")}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-full transition-all cursor-pointer whitespace-nowrap ${
                  viewMode === "structured"
                    ? "bg-canvas text-gblue-dark m3-elev-1"
                    : "text-ink hover:text-charcoal"
                }`}
              >
                <ListChecks className="w-3.5 h-3.5" aria-hidden="true" />
                Fields
              </button>
              <button
                type="button"
                onClick={() => setViewMode("json")}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-full transition-all cursor-pointer whitespace-nowrap ${
                  viewMode === "json"
                    ? "bg-canvas text-gblue-dark m3-elev-1"
                    : "text-ink hover:text-charcoal"
                }`}
              >
                <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
                JSON
              </button>
            </div>
          </div>

          {viewMode === "json" ? (
            <div className="rounded-3xl overflow-hidden bg-code-surface m3-elev-1">
              <div className="px-5 py-3 border-b border-white/10 flex items-center justify-between">
                <span className="text-xs font-mono text-blue-200">
                  extracted_form.json
                </span>
                <button
                  type="button"
                  onClick={handleCopyJson}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-code-ink/85 hover:text-code-ink transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copiedJson ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-green-300" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy JSON
                    </>
                  )}
                </button>
              </div>
              <pre className="p-5 text-xs font-mono text-code-ink overflow-auto max-h-[620px] leading-relaxed">
                {JSON.stringify(form, null, 2)}
              </pre>
            </div>
          ) : (
            <div className="space-y-5">
              {form.sections.map((section, sIdx) => {
                const sectionFields = form.fields.filter((f) => f.sectionId === section.id);
                if (sectionFields.length === 0) return null;

                return (
                  <div
                    key={section.id}
                    className="rounded-3xl border border-line bg-canvas overflow-hidden m3-elev-1"
                  >
                    <div className="px-6 py-4 bg-surface border-b border-line">
                      <h3 className="text-sm font-bold text-charcoal">
                        <span className="tabular-nums text-gblue-dark mr-1.5">
                          0{sIdx + 1}.
                        </span>
                        {section.title}
                      </h3>
                      {section.description && (
                        <p className="text-xs text-muted mt-0.5">{section.description}</p>
                      )}
                    </div>

                    <div className="divide-y divide-line">
                      {sectionFields.map((field) => {
                        const loc = explainMap.get(field.id);
                        return (
                          <button
                            key={field.id}
                            type="button"
                            onClick={() => onJumpToField(field.id)}
                            className="w-full text-left px-6 py-4 hover:bg-surface transition-colors flex items-start justify-between gap-4 cursor-pointer"
                          >
                            <div className="min-w-0 space-y-1">
                              <p className="text-sm font-semibold text-charcoal">
                                {loc?.translatedLabel && language !== "en"
                                  ? loc.translatedLabel
                                  : field.label}
                              </p>
                              {loc?.translatedLabel &&
                                language !== "en" &&
                                loc.translatedLabel !== field.label && (
                                  <p className="text-xs text-muted">{field.label}</p>
                                )}
                              <p className="text-xs text-muted">
                                <span
                                  className={
                                    field.required
                                      ? "font-semibold text-gred-dark"
                                      : "text-muted"
                                  }
                                >
                                  {field.required ? copy.requiredLabel : copy.optionalLabel}
                                </span>
                                <span aria-hidden="true" className="mx-1.5">·</span>
                                <span>{INPUT_TYPE_LABELS[field.inputType] ?? field.inputType}</span>
                                {field.formatHint && (
                                  <>
                                    <span aria-hidden="true" className="mx-1.5">·</span>
                                    <span>{field.formatHint}</span>
                                  </>
                                )}
                                {field.options.length > 0 && (
                                  <>
                                    <span aria-hidden="true" className="mx-1.5">·</span>
                                    <span>{field.options.length} options</span>
                                  </>
                                )}
                              </p>
                              {(loc?.simpleExplanation || field.originalInstruction) && (
                                <p className="text-xs text-ink leading-relaxed pt-0.5">
                                  {loc?.simpleExplanation || field.originalInstruction}
                                </p>
                              )}
                            </div>
                            <span className="text-xs font-medium text-gblue-dark shrink-0 mt-1 whitespace-nowrap">
                              Fill →
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
