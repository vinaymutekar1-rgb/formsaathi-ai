import { useState } from "react";
import { CheckCircle2, ChevronDown, ChevronUp, Gauge, Info } from "lucide-react";
import type { ReadinessAssessment } from "../types/form";

interface ReadinessScorePanelProps {
  assessment: ReadinessAssessment;
}

export function ReadinessScorePanel({ assessment }: ReadinessScorePanelProps) {
  const [expanded, setExpanded] = useState(false);

  const barColor =
    assessment.score >= 85
      ? "bg-ggreen-dark"
      : assessment.score >= 60
      ? "bg-gblue-dark"
      : assessment.score >= 35
      ? "bg-gyellow-dark"
      : "bg-gred-dark";

  const textColor =
    assessment.score >= 85
      ? "text-ggreen-dark"
      : assessment.score >= 60
      ? "text-gblue-dark"
      : assessment.score >= 35
      ? "text-gyellow-dark"
      : "text-gred-dark";

  return (
    <div className="no-print max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-3">
      <div className="rounded-2xl border border-line bg-canvas overflow-hidden">
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((e) => !e)}
          className="w-full px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-surface/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <Gauge className={`w-4 h-4 shrink-0 ${textColor}`} aria-hidden="true" />
            <span className="text-xs font-bold text-charcoal whitespace-nowrap">
              Application Readiness Score:
            </span>
            <span className={`text-sm font-bold tabular-nums ${textColor}`}>
              {assessment.score}%
            </span>
            <span className="text-xs text-muted hidden sm:inline truncate">
              · {assessment.label}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="w-28 h-2 rounded-full bg-surface-container overflow-hidden hidden sm:block">
              <div
                className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                style={{ width: `${assessment.score}%` }}
              />
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-ink">
              {expanded ? "Hide rules" : "How it's calculated"}
              {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </span>
          </div>
        </button>

        {expanded && (
          <div className="px-5 py-4 bg-surface border-t border-line space-y-4 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
              {assessment.factors.map((f) => (
                <div key={f.id} className="rounded-xl bg-canvas border border-line p-3 space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-semibold text-charcoal leading-tight">{f.label}</span>
                    <span className="font-mono tabular-nums text-gblue-dark shrink-0">
                      {f.earned}/{f.max}
                    </span>
                  </div>
                  <p className="text-ink leading-snug">{f.detail}</p>
                  <p className="text-[10px] text-muted">{f.rule}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {assessment.completedItems.length > 0 && (
                <div className="rounded-xl bg-ggreen-soft/50 p-3 space-y-1">
                  <p className="font-semibold text-ggreen-dark flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Completed
                  </p>
                  <ul className="list-disc pl-4 space-y-0.5 text-ink">
                    {assessment.completedItems.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
              {(assessment.missingItems.length > 0 || assessment.clarificationItems.length > 0) && (
                <div className="rounded-xl bg-gyellow-soft/60 p-3 space-y-1">
                  <p className="font-semibold text-gyellow-dark">Missing / Needs Clarification</p>
                  <ul className="list-disc pl-4 space-y-0.5 text-ink">
                    {assessment.missingItems.map((item, i) => (
                      <li key={`m-${i}`}>{item}</li>
                    ))}
                    {assessment.clarificationItems.map((item, i) => (
                      <li key={`c-${i}`}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
              {assessment.nextActions.length > 0 && (
                <div className="rounded-xl bg-gblue-soft/60 p-3 space-y-1">
                  <p className="font-semibold text-gblue-deep">Recommended Next Actions</p>
                  <ul className="list-disc pl-4 space-y-0.5 text-ink">
                    {assessment.nextActions.slice(0, 5).map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <p className="text-[11px] text-muted flex items-start gap-1.5">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{assessment.methodologyNote}</span>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
