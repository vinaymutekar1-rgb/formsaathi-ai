import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Eye,
  UploadCloud,
  X,
} from "lucide-react";
import type { ReadinessAssessment } from "../types/form";
import { EmptyStateIllustration } from "./FormSaathiIllustrations";

interface ReadinessDetailsModalProps {
  open: boolean;
  readiness: ReadinessAssessment | null;
  activeDocTitle?: string | null;
  onClose: () => void;
  onUploadDocument: () => void;
  onOpenMissionControl: () => void;
}

const SAMPLE_DEMO_READINESS = {
  score: 68,
  label: "Sample Demonstration — Not Real Data",
  completedItems: [
    "Sample form structure detected (4 sections)",
    "Basic instructions summarized in plain language",
  ],
  missingItems: [
    "Income certificate serial number (sample missing field)",
    "Signature declaration confirmation (sample pending item)",
  ],
  clarificationItems: [
    "Verify whether photocopy or self-attested scan is required",
  ],
  nextActions: [
    "Upload your real document to calculate an authentic readiness score",
    "Use Mission Control to inspect eligibility facts and deadlines",
  ],
};

export function ReadinessDetailsModal({
  open,
  readiness,
  activeDocTitle,
  onClose,
  onUploadDocument,
  onOpenMissionControl,
}: ReadinessDetailsModalProps) {
  const [showSampleDemo, setShowSampleDemo] = useState(false);

  if (!open) return null;

  const isDemo = !readiness && showSampleDemo;
  const activeScore = readiness ? readiness.score : isDemo ? SAMPLE_DEMO_READINESS.score : null;
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const offset =
    activeScore === null ? circumference : circumference * (1 - Math.min(100, Math.max(0, activeScore)) / 100);

  const ringColor =
    activeScore === null
      ? "var(--fs-line-strong)"
      : activeScore >= 80
      ? "var(--fs-ggreen)"
      : activeScore >= 50
      ? "var(--fs-gblue-btn)"
      : "var(--fs-gyellow-dark)";

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-scrim backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="readiness-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-canvas border border-line m3-elev-3 animate-fs-drawer"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-line flex items-center justify-between gap-3 sticky top-0 bg-canvas/95 backdrop-blur-md z-10">
          <div className="min-w-0">
            <h2 id="readiness-modal-title" className="text-sm sm:text-base font-bold text-charcoal">
              Application Readiness Details
            </h2>
            <p className="text-[11px] text-muted truncate">
              {readiness
                ? activeDocTitle || "Active session document"
                : isDemo
                ? "Sample Demonstration Preview (clearly labelled mock example)"
                : "Calculated strictly from your active analyzed document"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close readiness details"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-muted hover:text-charcoal hover:bg-surface-container cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {!readiness && !showSampleDemo ? (
            <div className="rounded-2xl bg-surface border border-line p-8 text-center space-y-3">
              <EmptyStateIllustration className="w-24 h-20 mx-auto" />
              <h3 className="text-base font-bold text-charcoal">No readiness score yet</h3>
              <p className="text-xs sm:text-sm text-muted max-w-md mx-auto leading-relaxed">
                FormSaathi AI never invents a readiness percentage. Upload and analyze a document to calculate real completeness, missing requirements, and review items.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onUploadDocument();
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-gblue-dark hover:bg-gblue-deep transition-colors cursor-pointer"
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  Upload Document
                </button>
                <button
                  type="button"
                  onClick={() => setShowSampleDemo(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium text-ink bg-canvas border border-line hover:bg-surface-container transition-colors cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Preview Sample Demo
                </button>
              </div>
            </div>
          ) : (
            <>
              {isDemo && (
                <div className="rounded-xl bg-gyellow-soft border border-gyellow/40 px-4 py-2.5 flex items-center justify-between gap-2 text-xs text-gyellow-dark">
                  <span className="font-semibold">
                    Sample Demonstration Data — Not a real document score.
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowSampleDemo(false)}
                    className="underline font-medium shrink-0 cursor-pointer"
                  >
                    Hide demo
                  </button>
                </div>
              )}

              {/* Ring summary */}
              <div className="rounded-2xl fs-tile-blue p-5 flex flex-col sm:flex-row items-center gap-5">
                <div className="relative w-28 h-28 shrink-0">
                  <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90" aria-hidden="true">
                    <circle
                      cx="50"
                      cy="50"
                      r={radius}
                      fill="none"
                      stroke="var(--fs-surface-high)"
                      strokeWidth="9"
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r={radius}
                      fill="none"
                      stroke={ringColor}
                      strokeWidth="9"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={offset}
                      className="fs-ring-progress"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-2xl font-bold text-charcoal tabular-nums">
                      {activeScore}%
                    </span>
                    <span className="text-[10px] text-muted font-medium">Ready</span>
                  </div>
                </div>
                <div className="min-w-0 text-center sm:text-left space-y-1">
                  <p className="text-xs font-semibold text-gblue-dark">
                    {readiness ? readiness.label : SAMPLE_DEMO_READINESS.label}
                  </p>
                  <p className="text-xs text-ink leading-relaxed">
                    {readiness
                      ? readiness.methodologyNote
                      : "This preview illustrates how FormSaathi AI breaks down completed items, missing requirements, and review actions."}
                  </p>
                </div>
              </div>

              {/* Completed vs Missing */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="rounded-xl bg-surface border border-line p-4 space-y-2">
                  <p className="text-xs font-semibold text-ggreen-dark flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    Completed Items
                  </p>
                  <ul className="space-y-1.5 text-xs text-ink">
                    {(readiness ? readiness.completedItems : SAMPLE_DEMO_READINESS.completedItems).length === 0 ? (
                      <li className="text-muted">None completed yet.</li>
                    ) : (
                      (readiness ? readiness.completedItems : SAMPLE_DEMO_READINESS.completedItems).map((item, idx) => (
                        <li key={idx} className="leading-snug">• {item}</li>
                      ))
                    )}
                  </ul>
                </div>

                <div className="rounded-xl bg-surface border border-line p-4 space-y-2">
                  <p className="text-xs font-semibold text-gred-dark flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    Missing Requirements
                  </p>
                  <ul className="space-y-1.5 text-xs text-ink">
                    {(readiness ? readiness.missingItems : SAMPLE_DEMO_READINESS.missingItems).length === 0 ? (
                      <li className="text-muted">No missing requirements detected.</li>
                    ) : (
                      (readiness ? readiness.missingItems : SAMPLE_DEMO_READINESS.missingItems).map((item, idx) => (
                        <li key={idx} className="leading-snug">• {item}</li>
                      ))
                    )}
                  </ul>
                </div>
              </div>

              {/* Suggested next actions */}
              <div className="rounded-xl bg-surface border border-line p-4 space-y-2">
                <p className="text-xs font-semibold text-charcoal flex items-center gap-1.5">
                  <ClipboardList className="w-4 h-4 text-gblue-dark shrink-0" />
                  Suggested Next Actions
                </p>
                <ul className="space-y-1.5 text-xs text-ink">
                  {(readiness ? readiness.nextActions : SAMPLE_DEMO_READINESS.nextActions).map((act, idx) => (
                    <li key={idx} className="leading-snug">→ {act}</li>
                  ))}
                </ul>
              </div>

              {readiness && readiness.factors.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-charcoal">Scoring Breakdown</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {readiness.factors.map((f) => (
                      <div key={f.id} className="rounded-lg bg-surface border border-line p-3 text-xs space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-charcoal">{f.label}</span>
                          <span className="font-semibold tabular-nums text-gblue-dark">
                            {f.earned}/{f.max}
                          </span>
                        </div>
                        <p className="text-[11px] text-muted leading-snug">{f.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-1">
                {readiness ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenMissionControl();
                    }}
                    className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-gblue-dark hover:bg-gblue-deep transition-colors cursor-pointer"
                  >
                    Open Mission Control
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onUploadDocument();
                    }}
                    className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-gblue-dark hover:bg-gblue-deep transition-colors cursor-pointer"
                  >
                    Upload Real Document
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
