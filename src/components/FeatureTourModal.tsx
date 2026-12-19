import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  FileSearch,
  Lock,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  X,
} from "lucide-react";
import { SaathiMascotMini } from "./FormSaathiIllustrations";

interface TourStep {
  id: string;
  stepNum: number;
  title: string;
  subtitle: string;
  description: string;
  icon: typeof UploadCloud;
  toneClass: string;
  iconColor: string;
  sampleTitle: string;
  sampleRows: Array<{ label: string; value: string; status?: "ok" | "warn" | "info" }>;
}

const TOUR_STEPS: TourStep[] = [
  {
    id: "upload",
    stepNum: 1,
    title: "Upload a document",
    subtitle: "Text PDF, scanned PDF, JPG, or PNG",
    description:
      "Add application forms, scholarship notices, offer letters, or certificates without needing interactive AcroForm fields. Files stay in session memory only.",
    icon: UploadCloud,
    toneClass: "fs-tile-blue",
    iconColor: "text-gblue-dark",
    sampleTitle: "Sample Demonstration: Upload Preview",
    sampleRows: [
      { label: "File type", value: "Standard PDF or scanned image (up to 10 MB)", status: "info" },
      { label: "Detected category", value: "Scholarship Application Form", status: "ok" },
      { label: "Storage mode", value: "Session-only (never saved permanently)", status: "ok" },
    ],
  },
  {
    id: "understand",
    stepNum: 2,
    title: "Understand the document",
    subtitle: "Plain-language explanations in 3 languages",
    description:
      "FormSaathi AI reads sections, labels, instructions, and fine print—then explains each part clearly in English, Hindi, or Marathi without inventing personal details.",
    icon: FileSearch,
    toneClass: "fs-tile-cyan",
    iconColor: "text-teal",
    sampleTitle: "Sample Demonstration: Field Explanation",
    sampleRows: [
      { label: "Original label", value: "Domicile Certificate Serial No.", status: "info" },
      { label: "Simple meaning", value: "The unique number printed on your state residency certificate.", status: "ok" },
      { label: "Format pattern", value: "Letters + digits (example format only, no personal data)", status: "info" },
    ],
  },
  {
    id: "discover",
    stepNum: 3,
    title: "Discover important information",
    subtitle: "Dates, required evidence, and key clauses",
    description:
      "Automatically surface deadlines, compensation components, conditions, and supporting documents into Life Event Radar and Document X-Ray.",
    icon: Sparkles,
    toneClass: "fs-tile-amber",
    iconColor: "text-gyellow-dark",
    sampleTitle: "Sample Demonstration: Key Findings",
    sampleRows: [
      { label: "Sample deadline", value: "Last date for portal verification (placeholder)", status: "warn" },
      { label: "Evidence check", value: "Income certificate & bonafide letter listed", status: "info" },
      { label: "Clause highlight", value: "Renewal requires minimum attendance each term", status: "warn" },
    ],
  },
  {
    id: "validate",
    stepNum: 4,
    title: "Validate findings",
    subtitle: "Catch missing pieces before you submit",
    description:
      "Run structured local and specialist checks across required fields, formatting rules, potential date conflicts, and Vault consistency.",
    icon: ShieldCheck,
    toneClass: "fs-tile-green",
    iconColor: "text-ggreen-dark",
    sampleTitle: "Sample Demonstration: Validation Check",
    sampleRows: [
      { label: "Required fields", value: "Flags blank mandatory entries immediately", status: "ok" },
      { label: "Format audit", value: "Checks email, phone, and date pattern rules", status: "ok" },
      { label: "Clarification note", value: "Lists questions to ask the issuer or HR team", status: "warn" },
    ],
  },
  {
    id: "review",
    stepNum: 5,
    title: "Review requirements",
    subtitle: "5 specialist checks + human approval",
    description:
      "Coordinate Analyst, Eligibility, Deadline, Validation, and Final Review reports in Mission Control. You always review and approve every answer before exporting.",
    icon: ClipboardCheck,
    toneClass: "fs-tile-blue",
    iconColor: "text-gblue-dark",
    sampleTitle: "Sample Demonstration: Readiness Checklist",
    sampleRows: [
      { label: "Mission Control", value: "5 coordinated specialist review reports", status: "ok" },
      { label: "Memory Vault", value: "Reuses only user-approved profile items", status: "ok" },
      { label: "External submit", value: "Never submits externally on your behalf", status: "ok" },
    ],
  },
  {
    id: "export",
    stepNum: 6,
    title: "Prepare an export",
    subtitle: "Redact, watermark, and lock locally",
    description:
      "Use Secure Export Studio to detect sensitive fields, mask personal data, add optional watermarks, or create password-protected local PDF / ZIP drafts.",
    icon: Lock,
    toneClass: "fs-tile-red",
    iconColor: "text-gred-dark",
    sampleTitle: "Sample Demonstration: Safe Export",
    sampleRows: [
      { label: "Privacy Guardian", value: "Scans for ID numbers, phone & bank details", status: "ok" },
      { label: "Watermark option", value: "Add “Draft — Do Not Forward” locally", status: "info" },
      { label: "Encrypted bundle", value: "Optional encrypted PDF draft or ZIP archive", status: "ok" },
    ],
  },
];

interface FeatureTourModalProps {
  open: boolean;
  onClose: () => void;
  onStartUpload: () => void;
}

export function FeatureTourModal({ open, onClose, onStartUpload }: FeatureTourModalProps) {
  const [stepIdx, setStepIdx] = useState(0);

  if (!open) return null;

  const step = TOUR_STEPS[stepIdx];
  const Icon = step.icon;
  const isFirst = stepIdx === 0;
  const isLast = stepIdx === TOUR_STEPS.length - 1;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-scrim backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="feature-tour-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-canvas border border-line m3-elev-3 animate-fs-drawer"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-line flex items-center justify-between gap-3 sticky top-0 bg-canvas/95 backdrop-blur-md z-10">
          <div className="flex items-center gap-3 min-w-0">
            <SaathiMascotMini className="w-9 h-9 shrink-0" />
            <div className="min-w-0">
              <h2 id="feature-tour-title" className="text-sm sm:text-base font-bold text-charcoal truncate">
                Explore FormSaathi AI Features
              </h2>
              <p className="text-[11px] text-muted">
                Step {step.stepNum} of {TOUR_STEPS.length} · Sample Demonstration (no personal data required)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close feature tour"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-muted hover:text-charcoal hover:bg-surface-container cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step selector pills */}
        <div className="px-5 pt-4 flex items-center gap-1.5 overflow-x-auto pb-1">
          {TOUR_STEPS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStepIdx(idx)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                idx === stepIdx
                  ? "bg-gblue-dark text-white"
                  : idx < stepIdx
                  ? "bg-ggreen-soft text-ggreen-dark"
                  : "bg-surface text-muted hover:text-charcoal hover:bg-surface-container"
              }`}
            >
              {s.stepNum}. {s.title.split(" ")[0]}
            </button>
          ))}
        </div>

        {/* Active step content */}
        <div key={step.id} className="p-5 sm:p-6 space-y-5 animate-fs-in">
          <div className={`rounded-2xl p-5 flex items-start gap-4 ${step.toneClass}`}>
            <div className="w-11 h-11 rounded-xl bg-canvas flex items-center justify-center shrink-0 m3-elev-1">
              <Icon className={`w-5 h-5 ${step.iconColor}`} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                {step.subtitle}
              </p>
              <h3 className="text-lg font-bold text-charcoal mt-0.5">{step.title}</h3>
              <p className="text-xs sm:text-sm text-ink leading-relaxed mt-1.5">
                {step.description}
              </p>
            </div>
          </div>

          {/* Clearly labelled sample demonstration preview */}
          <div className="rounded-xl border border-line bg-surface p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-charcoal">{step.sampleTitle}</p>
              <span className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-md bg-gyellow-soft text-gyellow-dark shrink-0">
                Sample Demo
              </span>
            </div>
            <div className="divide-y divide-line">
              {step.sampleRows.map((row) => (
                <div key={row.label} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                  <span className="text-muted font-medium">{row.label}</span>
                  <span className="inline-flex items-center gap-1.5 text-charcoal font-medium">
                    {row.status === "ok" && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-ggreen-dark shrink-0" aria-hidden="true" />
                    )}
                    {row.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer controls */}
        <div className="px-5 py-4 border-t border-line bg-surface/60 flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={isFirst}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-ink bg-canvas border border-line hover:bg-surface-container disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Previous
          </button>

          {isLast ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onStartUpload();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-gblue-dark hover:bg-gblue-deep transition-colors cursor-pointer"
            >
              <UploadCloud className="w-3.5 h-3.5" />
              Try With a Document
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStepIdx((i) => Math.min(TOUR_STEPS.length - 1, i + 1))}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-gblue-dark hover:bg-gblue-deep transition-colors cursor-pointer"
            >
              Next Step
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
