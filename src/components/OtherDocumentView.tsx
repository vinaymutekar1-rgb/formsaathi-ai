import { useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  FileJson,
  FileText,
  Info,
  Loader2,
  Lock,
  MessageSquareText,
  Printer,
} from "lucide-react";
import type {
  ExtractedForm,
  SupportedLanguage,
  TranslatedAnalysisBundle,
  UploadedDocumentMeta,
} from "../types/form";
import { DocumentPreview } from "./DocumentPreview";

interface OtherDocumentViewProps {
  doc: ExtractedForm;
  documentMeta: UploadedDocumentMeta | null;
  language: SupportedLanguage;
  translation: TranslatedAnalysisBundle | undefined;
  isTranslating: boolean;
  onOpenAssistant: () => void;
  onUploadAnother: () => void;
  onOpenExportStudio: () => void;
}

function downloadBlob(content: string, mime: string, filename: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function OtherDocumentView({
  doc,
  documentMeta,
  language,
  translation,
  isTranslating,
  onOpenAssistant,
  onUploadAnother,
  onOpenExportStudio,
}: OtherDocumentViewProps) {
  const analysis = doc.generalDocumentAnalysis;
  const [showPreview, setShowPreview] = useState(Boolean(documentMeta));
  const [copied, setCopied] = useState(false);

  const displaySummary = translation?.summary || doc.summary;
  const displaySections =
    translation?.sections && translation.sections.length > 0
      ? translation.sections
      : analysis?.sectionBreakdown ?? [];
  const displayActions =
    translation?.actionItems && translation.actionItems.length > 0
      ? translation.actionItems
      : analysis?.actionItems ?? [];

  const buildText = () => {
    const lines = [
      `Document Summary — ${doc.formTitle}`,
      `Category: ${analysis?.documentCategory || doc.formType}`,
      `Issuer: ${doc.issuer}`,
      "",
      displaySummary,
      "",
    ];
    if (analysis?.keyFacts.length) {
      lines.push("KEY DETAILS");
      analysis.keyFacts.forEach((f) => lines.push(`- ${f.label}: ${f.value}`));
      lines.push("");
    }
    if (displayActions.length) {
      lines.push("ACTION ITEMS");
      displayActions.forEach((a) => lines.push(`- ${a}`));
    }
    return lines.join("\n");
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildText());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fs-in space-y-7">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-line">
        <div className="max-w-3xl space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gyellow-soft text-gyellow-dark text-xs font-semibold">
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              {doc.documentTypeLabel || "Other Document"}
            </span>
            <span className="text-xs text-muted">
              {analysis?.documentCategory || doc.formType}
              <span aria-hidden="true" className="mx-1.5">·</span>
              {doc.issuer}
              <span aria-hidden="true" className="mx-1.5">·</span>
              {doc.detectedLanguage}
            </span>
            {isTranslating && (
              <span className="inline-flex items-center gap-1 text-xs text-gblue-dark">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Translating…
              </span>
            )}
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-charcoal">
            {doc.formTitle}
          </h1>
          <p className="text-sm text-ink leading-relaxed">{displaySummary}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {documentMeta && (
            <button
              type="button"
              onClick={() => setShowPreview((p) => !p)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-charcoal bg-surface-container rounded-full hover:bg-surface-high transition-colors cursor-pointer whitespace-nowrap"
            >
              {showPreview ? (
                <>
                  <EyeOff className="w-3.5 h-3.5" />
                  Hide preview
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5" />
                  View original
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onOpenAssistant}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-medium text-white bg-gblue-dark rounded-full hover:bg-gblue-deep transition-colors cursor-pointer whitespace-nowrap m3-elev-1"
          >
            <MessageSquareText className="w-4 h-4" aria-hidden="true" />
            Ask Assistant
          </button>
        </div>
      </div>

      <div className={`grid grid-cols-1 ${showPreview && documentMeta ? "lg:grid-cols-12" : ""} gap-7 items-start`}>
        {showPreview && documentMeta && (
          <div className="lg:col-span-5 lg:sticky lg:top-32">
            <DocumentPreview document={documentMeta} />
          </div>
        )}

        <div className={`${showPreview && documentMeta ? "lg:col-span-7" : ""} space-y-6`}>
          {/* Key Extracted Facts */}
          {analysis && analysis.keyFacts.length > 0 && (
            <div className="rounded-3xl border border-line bg-canvas overflow-hidden m3-elev-1">
              <div className="px-6 py-4 bg-surface border-b border-line">
                <h2 className="text-sm font-bold text-charcoal">Key Extracted Information</h2>
              </div>
              <div className="divide-y divide-line">
                {analysis.keyFacts.map((fact, idx) => (
                  <div
                    key={idx}
                    className="px-6 py-3.5 grid grid-cols-1 sm:grid-cols-12 gap-2"
                  >
                    <span className="sm:col-span-4 text-xs font-semibold text-muted">
                      {fact.label}
                    </span>
                    <span className="sm:col-span-8 text-sm text-charcoal">
                      {fact.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Action Items */}
          {displayActions.length > 0 && (
            <div className="rounded-3xl bg-gblue-soft/60 p-6 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-charcoal">
                <CheckCircle2 className="w-4 h-4 text-gblue-dark" aria-hidden="true" />
                Action Items & Next Steps
              </div>
              <ul className="space-y-1.5 text-xs sm:text-sm text-ink list-disc pl-5 leading-relaxed">
                {displayActions.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Section Breakdown */}
          {displaySections.length > 0 && (
            <div className="rounded-3xl border border-line bg-canvas overflow-hidden m3-elev-1">
              <div className="px-6 py-4 bg-surface border-b border-line">
                <h2 className="text-sm font-bold text-charcoal">Section-by-Section Summary</h2>
              </div>
              <div className="divide-y divide-line">
                {displaySections.map((sec, idx) => (
                  <div key={idx} className="px-6 py-4 space-y-1.5">
                    <h3 className="text-sm font-semibold text-charcoal">
                      <span className="tabular-nums text-gblue-dark mr-1.5">0{idx + 1}.</span>
                      {sec.title}
                    </h3>
                    <p className="text-xs text-ink leading-relaxed">{sec.summary}</p>
                    {sec.keyPoints.length > 0 && (
                      <ul className="list-disc pl-5 text-xs text-muted space-y-0.5 pt-1">
                        {sec.keyPoints.map((kp, kIdx) => (
                          <li key={kIdx}>{kp}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Supported Document Types Info Card */}
          <div className="rounded-3xl bg-surface p-5 flex items-start gap-3">
            <Info className="w-4 h-4 text-gblue-dark shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-xs text-ink leading-relaxed space-y-1">
              <p className="font-semibold text-charcoal">Supported document modes</p>
              <p>
                {analysis?.supportedTypesNote ||
                  "FormSaathi AI supports Application Forms (guided completion & validation), Offer Letters (structured terms & clarification points), and general text or scanned PDF/JPG/PNG documents (summary & key details)."}
              </p>
            </div>
          </div>

          {/* Export Bar */}
          <div className="rounded-3xl bg-surface p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenExportStudio}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-gblue-dark rounded-full hover:bg-gblue-deep transition-colors cursor-pointer whitespace-nowrap"
              >
                <Lock className="w-3.5 h-3.5" />
                Secure Export Studio
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-charcoal bg-canvas border border-line rounded-full hover:bg-surface-container transition-colors cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                Print / Save PDF
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadBlob(
                    JSON.stringify(
                      {
                        exportedBy: "FormSaathi AI",
                        documentType: "other_document",
                        language,
                        title: doc.formTitle,
                        summary: displaySummary,
                        generalDocumentAnalysis: analysis,
                      },
                      null,
                      2
                    ),
                    "application/json;charset=utf-8",
                    "document-summary.json"
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-charcoal bg-canvas border border-line rounded-full hover:bg-surface-container transition-colors cursor-pointer whitespace-nowrap"
              >
                <FileJson className="w-3.5 h-3.5 text-ggreen-dark" />
                JSON
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadBlob(buildText(), "text/plain;charset=utf-8", "document-summary.txt")
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-charcoal bg-canvas border border-line rounded-full hover:bg-surface-container transition-colors cursor-pointer whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5 text-gyellow-dark" />
                Text
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-ink hover:text-charcoal cursor-pointer whitespace-nowrap"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-ggreen-dark" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy summary
                  </>
                )}
              </button>
            </div>
            <button
              type="button"
              onClick={onUploadAnother}
              className="text-xs font-medium text-gblue-dark hover:underline cursor-pointer whitespace-nowrap"
            >
              Analyze another document
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
