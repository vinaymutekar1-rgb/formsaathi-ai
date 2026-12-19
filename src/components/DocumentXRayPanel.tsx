import { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Info,
  Loader2,
  ScanSearch,
} from "lucide-react";
import type { XRayCategory, XRayResult } from "../types/form";

interface DocumentXRayPanelProps {
  result: XRayResult | null;
  isLoading: boolean;
  error: string | null;
  onRun: () => void;
}

const CATEGORY_LABELS: Record<XRayCategory | "all", string> = {
  all: "All",
  clause: "Clauses",
  date: "Dates",
  financial: "Financial",
  condition: "Conditions",
  missing: "Missing",
  unusual: "Unusual",
  conflict: "Conflicts",
  document_required: "Docs Needed",
  action: "Actions",
};

export function DocumentXRayPanel({
  result,
  isLoading,
  error,
  onRun,
}: DocumentXRayPanelProps) {
  const [filter, setFilter] = useState<XRayCategory | "all">("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (isLoading) {
    return (
      <div className="py-8 flex items-center justify-center gap-2.5 text-sm text-gblue-dark">
        <Loader2 className="w-4 h-4 animate-spin" />
        Scanning document with Document X-Ray…
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl bg-gred-soft px-4 py-3 text-xs text-gred-dark flex items-center justify-between gap-3">
        <span className="flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </span>
        <button type="button" onClick={onRun} className="font-semibold underline cursor-pointer">
          Retry
        </button>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="py-6 text-center space-y-3">
        <p className="text-xs text-muted">
          Inspect clauses, dates, financial terms, missing items, conflicts, and source evidence quotes in one deep scan.
        </p>
        <button
          type="button"
          onClick={onRun}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-gblue-dark text-white hover:bg-gblue-deep cursor-pointer"
        >
          <ScanSearch className="w-3.5 h-3.5" />
          Run Document X-Ray
        </button>
      </div>
    );
  }

  const categoriesPresent = Array.from(new Set(result.findings.map((f) => f.category)));
  const visible =
    filter === "all"
      ? result.findings
      : result.findings.filter((f) => f.category === filter);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-3xl">
          <h3 className="text-base font-bold text-charcoal flex items-center gap-2">
            <ScanSearch className="w-4 h-4 text-gblue-dark" aria-hidden="true" />
            Document X-Ray
          </h3>
          <p className="text-xs sm:text-sm text-ink leading-relaxed mt-1">{result.overview}</p>
        </div>
        <button
          type="button"
          onClick={onRun}
          className="px-3.5 py-1.5 rounded-full text-xs font-medium bg-surface-container text-charcoal hover:bg-surface-high cursor-pointer whitespace-nowrap"
        >
          Re-scan
        </button>
      </div>

      {/* Category filter strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(["all", ...categoriesPresent] as Array<XRayCategory | "all">).map((cat) => {
          const active = filter === cat;
          const count =
            cat === "all"
              ? result.findings.length
              : result.findings.filter((f) => f.category === cat).length;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`px-3 py-1 rounded-full text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer border ${
                active
                  ? "bg-gblue-soft text-gblue-deep border-gblue/40 font-semibold"
                  : "bg-canvas text-ink border-line hover:bg-surface"
              }`}
            >
              {CATEGORY_LABELS[cat]} ({count})
            </button>
          );
        })}
      </div>

      {/* Findings with expandable evidence panels */}
      <div className="space-y-2.5">
        {visible.map((item) => {
          const isOpen = expandedId === item.id;
          const tone =
            item.importance === "high"
              ? { bg: "bg-gred-soft/50", text: "text-gred-dark", icon: AlertTriangle }
              : item.importance === "medium"
              ? { bg: "bg-gyellow-soft/60", text: "text-gyellow-dark", icon: Info }
              : { bg: "bg-surface", text: "text-gblue-dark", icon: Info };
          const Icon = tone.icon;

          return (
            <div key={item.id} className={`rounded-2xl border border-line overflow-hidden ${tone.bg}`}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setExpandedId(isOpen ? null : item.id)}
                className="w-full text-left px-4 py-3.5 flex items-start justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${tone.text}`} aria-hidden="true" />
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs sm:text-sm font-semibold text-charcoal">{item.title}</p>
                    <p className="text-[11px] text-muted">
                      {CATEGORY_LABELS[item.category]} · {item.importance} importance · Confidence:{" "}
                      {item.confidence}
                      {item.reference && item.reference !== "Not specified"
                        ? ` · Ref: ${item.reference}`
                        : ""}
                    </p>
                  </div>
                </div>
                {isOpen ? (
                  <ChevronUp className="w-4 h-4 text-muted shrink-0 mt-0.5" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-muted shrink-0 mt-0.5" />
                )}
              </button>

              {isOpen && (
                <div className="px-4 pb-4 pt-2 border-t border-line/70 bg-canvas space-y-2 text-xs">
                  <p className="text-ink leading-relaxed">{item.simpleExplanation}</p>
                  {item.originalEvidence ? (
                    <div className="rounded-xl bg-surface p-3 font-mono text-[11px] text-charcoal">
                      <span className="text-muted block mb-0.5 font-sans font-semibold">
                        Original Document Evidence ({item.reference || "Not specified"})
                      </span>
                      “{item.originalEvidence}”
                    </div>
                  ) : (
                    <p className="text-[11px] italic text-muted">
                      No direct quote found — item reflects missing or omitted information.
                    </p>
                  )}
                  <p className="text-gblue-deep">
                    <strong>Recommended next step:</strong> {item.recommendedNextStep}
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <p className="text-[11px] text-muted border-t border-line pt-2.5">{result.disclaimer}</p>
    </div>
  );
}
