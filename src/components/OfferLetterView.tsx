import { useState } from "react";
import {
  AlertTriangle,
  Briefcase,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  EyeOff,
  FileCheck2,
  FileJson,
  FileText,
  Info,
  Loader2,
  Lock,
  MapPin,
  MessageSquareText,
  Printer,
  ShieldAlert,
  Wallet,
} from "lucide-react";
import type {
  ExtractedForm,
  SupportedLanguage,
  TranslatedAnalysisBundle,
  UploadedDocumentMeta,
} from "../types/form";
import { DocumentPreview } from "./DocumentPreview";

interface OfferLetterViewProps {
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

function sanitizeFile(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "offer-letter-analysis"
  );
}

export function OfferLetterView({
  doc,
  documentMeta,
  language,
  translation,
  isTranslating,
  onOpenAssistant,
  onUploadAnother,
  onOpenExportStudio,
}: OfferLetterViewProps) {
  const offer = doc.offerLetterAnalysis;
  const [showPreview, setShowPreview] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  if (!offer) return null;

  const displaySummary = translation?.summary || doc.summary;
  const displaySections =
    translation?.sections && translation.sections.length > 0
      ? translation.sections
      : offer.sectionBreakdown;
  const displayClarifications =
    translation?.clarifications && translation.clarifications.length > 0
      ? translation.clarifications
      : offer.clarificationsNeeded;

  const buildPlainSummary = () => {
    const lines = [
      `Offer Letter Analysis — ${doc.formTitle}`,
      `Employer: ${offer.employerName}`,
      `Candidate: ${offer.candidateName}`,
      `Job Title: ${offer.jobTitle}`,
      `Department: ${offer.department}`,
      `Work Location: ${offer.workLocation}`,
      `Offer Date: ${offer.offerDate}`,
      `Joining Date: ${offer.joiningDate}`,
      `Compensation: ${offer.compensationDetails}`,
      `Probation Period: ${offer.probationPeriod}`,
      `Working Hours: ${offer.workingHours}`,
      `Notice Period: ${offer.noticePeriod}`,
      "",
      "SUMMARY",
      displaySummary,
      "",
    ];

    if (displayClarifications.length > 0) {
      lines.push("ITEMS TO CLARIFY (NOT LEGAL ADVICE)");
      displayClarifications.forEach((c) => {
        lines.push(`- ${c.topic}: ${c.detail}`);
        lines.push(`  Question to ask: ${c.suggestedQuestion}`);
      });
      lines.push("");
    }

    if (offer.benefits.length > 0) {
      lines.push("BENEFITS");
      offer.benefits.forEach((b) => lines.push(`- ${b}`));
      lines.push("");
    }

    if (offer.requiredDocuments.length > 0) {
      lines.push("REQUIRED DOCUMENTS");
      offer.requiredDocuments.forEach((d) => lines.push(`- ${d}`));
      lines.push("");
    }

    if (offer.deadlines.length > 0) {
      lines.push("DEADLINES");
      offer.deadlines.forEach((d) => lines.push(`- ${d}`));
      lines.push("");
    }

    return lines.join("\n");
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildPlainSummary());
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleDownloadJson = () => {
    downloadBlob(
      JSON.stringify(
        {
          exportedBy: "FormSaathi AI",
          documentType: "offer_letter",
          exportedAt: new Date().toISOString(),
          language,
          title: doc.formTitle,
          summary: displaySummary,
          offerLetterAnalysis: offer,
        },
        null,
        2
      ),
      "application/json;charset=utf-8",
      `${sanitizeFile(doc.formTitle)}.json`
    );
  };

  const handleDownloadText = () => {
    downloadBlob(
      buildPlainSummary(),
      "text/plain;charset=utf-8",
      `${sanitizeFile(doc.formTitle)}.txt`
    );
  };

  const detailPairs = [
    { icon: Building2, label: "Employer", value: offer.employerName },
    { icon: Briefcase, label: "Department", value: offer.department },
    { icon: MapPin, label: "Work Location", value: offer.workLocation },
    { icon: CalendarDays, label: "Offer Date", value: offer.offerDate },
    { icon: CalendarDays, label: "Joining Date", value: offer.joiningDate },
    { icon: Clock, label: "Working Hours", value: offer.workingHours },
    { icon: Clock, label: "Probation Period", value: offer.probationPeriod },
    { icon: ShieldAlert, label: "Notice Period", value: offer.noticePeriod },
  ];

  return (
    <>
      <section className="no-print max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fs-in space-y-7">
        {/* Top Header with Document-Type Badge */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-line">
          <div className="max-w-3xl space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-ggreen-soft text-ggreen-dark text-xs font-semibold">
                <Briefcase className="w-3.5 h-3.5" aria-hidden="true" />
                {doc.documentTypeLabel || "Offer Letter"}
              </span>
              <span className="text-xs text-muted">
                {offer.employerName}
                {offer.candidateName !== "Not specified" ? (
                  <>
                    <span aria-hidden="true" className="mx-1.5">·</span>
                    For {offer.candidateName}
                  </>
                ) : null}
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
              {offer.jobTitle !== "Not specified" ? offer.jobTitle : doc.formTitle}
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

        {/* 4 Structured Summary Cards (M3 tonal accents) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-3xl bg-gblue-soft p-5">
            <p className="text-xs font-medium text-ink">Role & Employer</p>
            <p className="text-base font-bold text-gblue-deep mt-1 leading-snug">
              {offer.jobTitle}
            </p>
            <p className="text-xs text-ink mt-1 truncate">{offer.employerName}</p>
          </div>

          <div className="rounded-3xl bg-ggreen-soft p-5">
            <p className="text-xs font-medium text-ink">Compensation</p>
            <p className="text-base font-bold text-ggreen-dark mt-1 leading-snug line-clamp-2">
              {offer.compensationDetails}
            </p>
          </div>

          <div className="rounded-3xl bg-gyellow-soft p-5">
            <p className="text-xs font-medium text-ink">Joining Date</p>
            <p className="text-base font-bold text-gyellow-dark mt-1 leading-snug">
              {offer.joiningDate}
            </p>
            <p className="text-xs text-ink mt-1">Probation: {offer.probationPeriod}</p>
          </div>

          <div className="rounded-3xl bg-gred-soft p-5">
            <p className="text-xs font-medium text-ink">Notice Period</p>
            <p className="text-base font-bold text-gred-dark mt-1 leading-snug">
              {offer.noticePeriod}
            </p>
            <p className="text-xs text-ink mt-1">
              {displayClarifications.length} item{displayClarifications.length === 1 ? "" : "s"} to clarify
            </p>
          </div>
        </div>

        <div className={`grid grid-cols-1 ${showPreview && documentMeta ? "lg:grid-cols-12" : ""} gap-7 items-start`}>
          {showPreview && documentMeta && (
            <div className="lg:col-span-5 lg:sticky lg:top-32">
              <DocumentPreview document={documentMeta} />
            </div>
          )}

          <div className={`${showPreview && documentMeta ? "lg:col-span-7" : ""} space-y-6`}>
            {/* Items to Clarify (Non-legal-judgment framing) */}
            {displayClarifications.length > 0 && (
              <div className="rounded-3xl border border-line bg-canvas overflow-hidden m3-elev-1">
                <div className="px-6 py-4 bg-gyellow-soft/60 border-b border-line flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-gyellow-dark shrink-0" aria-hidden="true" />
                    <h2 className="text-sm font-bold text-charcoal">
                      Details & clauses to clarify ({displayClarifications.length})
                    </h2>
                  </div>
                  <span className="text-[11px] text-ink">
                    Informational only · Not legal advice
                  </span>
                </div>

                <div className="divide-y divide-line">
                  {displayClarifications.map((item, idx) => (
                    <div key={idx} className="px-6 py-4 space-y-1.5">
                      <div className="flex items-start gap-2.5">
                        {item.severity === "attention" ? (
                          <AlertTriangle className="w-4 h-4 text-gred-dark shrink-0 mt-0.5" />
                        ) : (
                          <Info className="w-4 h-4 text-gblue-dark shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="text-sm font-semibold text-charcoal">{item.topic}</p>
                          <p className="text-xs text-ink leading-relaxed">{item.detail}</p>
                          <p className="text-xs text-gblue-deep pt-0.5">
                            <span className="font-semibold">Suggested question:</span>{" "}
                            {item.suggestedQuestion}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Key Offer Terms Grid */}
            <div className="rounded-3xl border border-line bg-canvas overflow-hidden m3-elev-1">
              <div className="px-6 py-4 bg-surface border-b border-line">
                <h2 className="text-sm font-bold text-charcoal">Key Offer Details</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 divide-line">
                {detailPairs.map((item) => {
                  const Icon = item.icon;
                  const missing = item.value === "Not specified";
                  return (
                    <div
                      key={item.label}
                      className="px-6 py-3.5 border-b border-line flex items-start gap-3"
                    >
                      <Icon className="w-4 h-4 text-muted shrink-0 mt-0.5" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-muted">{item.label}</p>
                        <p
                          className={`text-sm mt-0.5 ${
                            missing ? "text-muted italic" : "text-charcoal font-medium"
                          }`}
                        >
                          {item.value}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Compensation Components Table */}
            {offer.compensationComponents.length > 0 && (
              <div className="rounded-3xl border border-line bg-canvas overflow-hidden m3-elev-1">
                <div className="px-6 py-4 bg-surface border-b border-line flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-ggreen-dark" aria-hidden="true" />
                  <h2 className="text-sm font-bold text-charcoal">Compensation Breakdown</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="bg-surface/60 border-b border-line text-muted text-[11px] font-semibold">
                        <th className="px-6 py-3">Component</th>
                        <th className="px-4 py-3 text-right">Amount</th>
                        <th className="px-4 py-3">Frequency</th>
                        <th className="px-6 py-3">Notes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {offer.compensationComponents.map((comp, idx) => (
                        <tr key={idx} className="hover:bg-surface/50">
                          <td className="px-6 py-3 font-medium text-charcoal">{comp.label}</td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums text-charcoal whitespace-nowrap">
                            {comp.amount}
                          </td>
                          <td className="px-4 py-3 text-ink whitespace-nowrap">
                            {comp.frequency || "—"}
                          </td>
                          <td className="px-6 py-3 text-muted text-xs">{comp.notes || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Benefits, Required Documents, Conditions, Deadlines */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="rounded-3xl bg-surface p-6 space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-charcoal">
                  <CheckCircle2 className="w-4 h-4 text-ggreen-dark" aria-hidden="true" />
                  Benefits & Perks
                </div>
                {offer.benefits.length > 0 ? (
                  <ul className="space-y-1.5 text-xs text-ink list-disc pl-4 leading-relaxed">
                    {offer.benefits.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-muted italic">Not specified in this letter.</p>
                )}
              </div>

              <div className="rounded-3xl bg-surface p-6 space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-charcoal">
                  <FileCheck2 className="w-4 h-4 text-gblue-dark" aria-hidden="true" />
                  Required Documents
                </div>
                {offer.requiredDocuments.length > 0 ? (
                  <ul className="space-y-1.5 text-xs text-ink list-disc pl-4 leading-relaxed">
                    {offer.requiredDocuments.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-muted italic">No specific onboarding documents listed.</p>
                )}
              </div>

              <div className="rounded-3xl bg-surface p-6 space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-charcoal">
                  <ShieldAlert className="w-4 h-4 text-gyellow-dark" aria-hidden="true" />
                  Important Conditions
                </div>
                {offer.importantConditions.length > 0 ? (
                  <ul className="space-y-1.5 text-xs text-ink list-disc pl-4 leading-relaxed">
                    {offer.importantConditions.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-muted italic">No special contingencies mentioned.</p>
                )}
              </div>

              <div className="rounded-3xl bg-surface p-6 space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-charcoal">
                  <CalendarDays className="w-4 h-4 text-gred-dark" aria-hidden="true" />
                  Deadlines & Action Dates
                </div>
                {offer.deadlines.length > 0 ? (
                  <ul className="space-y-1.5 text-xs text-ink list-disc pl-4 leading-relaxed">
                    {offer.deadlines.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-muted italic">No explicit response deadline stated.</p>
                )}
              </div>
            </div>

            {/* Section-by-Section Analysis */}
            {displaySections.length > 0 && (
              <div className="rounded-3xl border border-line bg-canvas overflow-hidden m3-elev-1">
                <div className="px-6 py-4 bg-surface border-b border-line">
                  <h2 className="text-sm font-bold text-charcoal">Section-by-Section Analysis</h2>
                </div>
                <div className="divide-y divide-line">
                  {displaySections.map((sec, idx) => (
                    <div key={idx} className="px-6 py-4 space-y-1.5">
                      <h3 className="text-sm font-semibold text-charcoal">
                        <span className="tabular-nums text-gblue-dark mr-1.5">
                          0{idx + 1}.
                        </span>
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

            {/* Export & Actions Bar */}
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
                  onClick={handleDownloadJson}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-charcoal bg-canvas border border-line rounded-full hover:bg-surface-container transition-colors cursor-pointer whitespace-nowrap"
                >
                  <FileJson className="w-3.5 h-3.5 text-ggreen-dark" />
                  JSON
                </button>
                <button
                  type="button"
                  onClick={handleDownloadText}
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
                  {copiedSummary ? (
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

      {/* Print-only Unicode summary */}
      <div className="hidden print-only p-4 text-charcoal space-y-5">
        <div className="border-b-2 border-charcoal pb-3">
          <p className="text-xs font-semibold text-gblue-dark">
            FormSaathi AI · Offer Letter Analysis (Not Legal Advice)
          </p>
          <h1 className="text-2xl font-bold mt-1">{doc.formTitle}</h1>
          <p className="text-xs text-muted mt-1">
            {offer.employerName} · {offer.jobTitle} · Joining: {offer.joiningDate}
          </p>
        </div>
        <p className="text-sm leading-relaxed">{displaySummary}</p>
        {displayClarifications.length > 0 && (
          <div className="print-break-avoid space-y-2">
            <h2 className="text-sm font-bold border-b border-line pb-1">Items to Clarify</h2>
            {displayClarifications.map((c, i) => (
              <div key={i} className="text-xs">
                <p className="font-semibold">{c.topic}</p>
                <p>{c.detail}</p>
                <p className="italic">Question: {c.suggestedQuestion}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
