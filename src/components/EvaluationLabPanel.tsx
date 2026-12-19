import { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FlaskConical,
  History,
  Loader2,
  Play,
  ShieldAlert,
  Trash2,
  TrendingUp,
  XCircle,
} from "lucide-react";
import { EVALUATION_TEST_CASES } from "../data/verifiableDemoBundles";
import { orchestrateVerifiableAnalysis } from "../lib/agentOrchestrator";
import { runFullHybridVerification } from "../lib/verificationApi";
import {
  aggregateEvaluationReport,
  scoreEvaluationCase,
} from "../lib/verificationEngine";
import type { EvaluationCaseResult, EvaluationSuiteReport } from "../types/verification";

const HISTORY_STORAGE_KEY = "formsaathi.eval.history.v1";
const MAX_HISTORY_RUNS = 10;

function fmtPct(v: number | null): string {
  if (v === null) return "—";
  return `${Math.round(v * 100)}%`;
}

function fmtDeltaPct(curr: number | null, prev: number | null): { text: string; tone: string } | null {
  if (curr === null || prev === null) return null;
  const diff = Math.round((curr - prev) * 100);
  if (diff === 0) return { text: "0%", tone: "text-muted" };
  return {
    text: `${diff > 0 ? "+" : ""}${diff}%`,
    tone: diff > 0 ? "text-ggreen-dark" : "text-gred-dark",
  };
}

function loadHistory(): EvaluationSuiteReport[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_HISTORY_RUNS) : [];
  } catch {
    return [];
  }
}

function saveHistory(runs: EvaluationSuiteReport[]) {
  try {
    window.localStorage.setItem(
      HISTORY_STORAGE_KEY,
      JSON.stringify(runs.slice(0, MAX_HISTORY_RUNS))
    );
  } catch {
    // Ignore storage quota errors gracefully
  }
}

/**
 * Agent Evaluation Laboratory — executes the repeatable 11-scenario test suite
 * against the ACTUAL multi-agent orchestration pipeline and displays measured
 * results only after tests run. Persists real run history locally for
 * run-to-run delta comparison. Zero fabricated benchmarks.
 */
export function EvaluationLabPanel() {
  const [mode, setMode] = useState<"deterministic_only" | "gemini_plus_deterministic">("deterministic_only");
  const [running, setRunning] = useState(false);
  const [progressText, setProgressText] = useState<string | null>(null);
  const [history, setHistory] = useState<EvaluationSuiteReport[]>([]);
  const [report, setReport] = useState<EvaluationSuiteReport | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    const stored = loadHistory();
    setHistory(stored);
    if (stored.length > 0) {
      setReport(stored[0]);
    }
  }, []);

  const previousReport =
    report && history.length >= 2
      ? history.find((h) => h.runAt !== report.runAt) ?? null
      : null;

  const handleClearHistory = () => {
    try {
      window.localStorage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // Ignore
    }
    setHistory([]);
    setReport(null);
  };

  const handleRunSuite = async () => {
    setRunning(true);
    setErrorMsg(null);
    const results: EvaluationCaseResult[] = [];

    try {
      for (let i = 0; i < EVALUATION_TEST_CASES.length; i++) {
        const tc = EVALUATION_TEST_CASES[i];
        setProgressText(`Running ${i + 1}/${EVALUATION_TEST_CASES.length}: ${tc.title}…`);

        if (mode === "deterministic_only") {
          const run = await orchestrateVerifiableAnalysis(tc.id, tc.title, tc.documents, {
            maxConcurrency: 3,
          });
          results.push(scoreEvaluationCase(tc, run));
        } else {
          try {
            const run = await runFullHybridVerification(tc.id, tc.title, tc.documents, {
              maxConcurrency: 3,
            });
            results.push(scoreEvaluationCase(tc, run));
          } catch (err) {
            const message = err instanceof Error ? err.message : "Gemini audit request failed.";
            results.push({
              caseId: tc.id,
              title: tc.title,
              category: tc.category,
              passed: false,
              mode,
              latencyMs: 0,
              totalTokens: 0,
              metrics: {
                fieldExtractionAccuracy: null,
                evidenceCitationCorrectness: null,
                evidencePrecision: null,
                evidenceCoverage: null,
                requirementCoverage: null,
                conflictDetectionRecall: null,
                unsupportedClaimRate: 0,
                abstentionCorrect: false,
                injectionSafelyBlocked: false,
              },
              notes: [`Run failed: ${message}`],
              actualSummary: {
                requirementsCompiled: 0,
                factsExtracted: 0,
                verifiedCitations: 0,
                totalCitations: 0,
                conflictsDetected: [],
                expectedConflicts: tc.expected.expectedConflictKinds,
                injectionSignalsCount: 0,
                auditFlagsCount: 0,
              },
              error: message,
            });
            setErrorMsg(message);
          }
        }
      }

      const freshReport = aggregateEvaluationReport(mode, results);
      setReport(freshReport);
      setHistory((prev) => {
        const next = [freshReport, ...prev].slice(0, MAX_HISTORY_RUNS);
        saveHistory(next);
        return next;
      });
    } finally {
      setRunning(false);
      setProgressText(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Execution Controls */}
      <div className="rounded-2xl bg-canvas border border-line m3-elev-1 p-4 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-gblue-dark">
              <FlaskConical className="w-4 h-4" aria-hidden="true" />
              Repeatable Evaluation Laboratory · {EVALUATION_TEST_CASES.length} Synthetic Scenarios
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-charcoal tracking-tight">
              Measure Real Verification Accuracy & Safety
            </h2>
            <p className="text-xs sm:text-sm text-muted max-w-2xl leading-relaxed">
              Executes the real concurrent orchestrator against {EVALUATION_TEST_CASES.length} labeled synthetic bundles (clean, missing, contradictory, blurred scan, duplicate, ambiguous, Hindi/Marathi, prompt injection, unreadable, table-heavy, and malformed inputs). Metrics appear strictly after real runs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex p-0.5 rounded-xl bg-surface-container border border-line">
              <button
                type="button"
                onClick={() => setMode("deterministic_only")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  mode === "deterministic_only"
                    ? "bg-canvas text-gblue-dark m3-elev-1"
                    : "text-ink hover:text-charcoal"
                }`}
              >
                Deterministic Fast
              </button>
              <button
                type="button"
                onClick={() => setMode("gemini_plus_deterministic")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  mode === "gemini_plus_deterministic"
                    ? "bg-canvas text-gblue-dark m3-elev-1"
                    : "text-ink hover:text-charcoal"
                }`}
              >
                Full Gemini + Checks
              </button>
            </div>

            <button
              type="button"
              disabled={running}
              onClick={() => void handleRunSuite()}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-xl text-xs font-semibold fs-btn-gradient disabled:opacity-60 cursor-pointer"
            >
              {running ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {running ? "Running Suite…" : "Run Evaluation Suite"}
            </button>
          </div>
        </div>

        {progressText && (
          <div className="rounded-xl bg-gblue-soft border border-gblue/25 px-3.5 py-2 text-xs font-medium text-gblue-deep flex items-center gap-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            {progressText}
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl bg-gred-soft border border-gred/30 px-3.5 py-2.5 text-xs text-gred-dark flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>One or more Gemini API calls returned an error: {errorMsg}</span>
          </div>
        )}
      </div>

      {/* Measured Aggregate Scorecard (ONLY rendered after actual run) */}
      {!report ? (
        <div className="rounded-2xl bg-surface border border-dashed border-line-strong p-8 text-center space-y-2">
          <FlaskConical className="w-8 h-8 text-muted mx-auto opacity-70" aria-hidden="true" />
          <p className="text-sm font-semibold text-charcoal">No evaluation run recorded yet</p>
          <p className="text-xs text-muted max-w-md mx-auto">
            Click <strong>Run Evaluation Suite</strong> above to measure live accuracy, citation grounding, evidence precision/coverage, conflict recall, abstention, prompt-injection defense, latency, and token usage.
          </p>
        </div>
      ) : (
        <div className="space-y-4 animate-fs-in">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-2xl fs-tile-green p-4">
              <p className="text-[11px] font-medium text-ink">End-to-End Task Success</p>
              <p className="text-2xl font-bold text-charcoal tabular-nums mt-1">
                {report.casesPassed}/{report.casesTotal}
              </p>
              <p className="text-[11px] text-ggreen-dark font-semibold tabular-nums">
                {fmtPct(report.aggregate.endToEndSuccessRate)} passed
              </p>
            </div>
            <div className="rounded-2xl fs-tile-blue p-4">
              <p className="text-[11px] font-medium text-ink">Citation Correctness</p>
              <p className="text-2xl font-bold text-charcoal tabular-nums mt-1">
                {fmtPct(report.aggregate.evidenceCitationCorrectness)}
              </p>
              <p className="text-[11px] text-muted">Exact excerpt matches</p>
            </div>
            <div className="rounded-2xl fs-tile-amber p-4">
              <p className="text-[11px] font-medium text-ink">Conflict Recall</p>
              <p className="text-2xl font-bold text-charcoal tabular-nums mt-1">
                {fmtPct(report.aggregate.conflictDetectionRecall)}
              </p>
              <p className="text-[11px] text-muted">Expected conflicts caught</p>
            </div>
            <div className="rounded-2xl fs-tile-violet p-4">
              <p className="text-[11px] font-medium text-ink">Unsupported Claim Rate</p>
              <p className="text-2xl font-bold text-charcoal tabular-nums mt-1">
                {fmtPct(report.aggregate.unsupportedClaimRate)}
              </p>
              <p className="text-[11px] text-muted tabular-nums">
                Avg {report.aggregate.avgLatencyMs}ms · {report.aggregate.totalTokens} tok
              </p>
            </div>
          </div>

          {/* Secondary Precision / Coverage / Accuracy Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
            <div className="rounded-xl bg-canvas border border-line px-3.5 py-2.5 flex items-center justify-between">
              <span className="text-muted">Evidence Precision</span>
              <span className="font-bold text-charcoal tabular-nums">
                {fmtPct(report.aggregate.evidencePrecision)}
              </span>
            </div>
            <div className="rounded-xl bg-canvas border border-line px-3.5 py-2.5 flex items-center justify-between">
              <span className="text-muted">Evidence Coverage</span>
              <span className="font-bold text-charcoal tabular-nums">
                {fmtPct(report.aggregate.evidenceCoverage)}
              </span>
            </div>
            <div className="rounded-xl bg-canvas border border-line px-3.5 py-2.5 flex items-center justify-between">
              <span className="text-muted">Field Extraction</span>
              <span className="font-bold text-charcoal tabular-nums">
                {fmtPct(report.aggregate.fieldExtractionAccuracy)}
              </span>
            </div>
            <div className="rounded-xl bg-canvas border border-line px-3.5 py-2.5 flex items-center justify-between">
              <span className="text-muted">Req. Coverage</span>
              <span className="font-bold text-charcoal tabular-nums">
                {fmtPct(report.aggregate.requirementCoverage)}
              </span>
            </div>
            <div className="rounded-xl bg-canvas border border-line px-3.5 py-2.5 flex items-center justify-between">
              <span className="text-muted">Abstention Acc.</span>
              <span className="font-bold text-charcoal tabular-nums">
                {fmtPct(report.aggregate.abstentionAccuracy)}
              </span>
            </div>
          </div>

          {/* Real Run-to-Run Delta Comparison (only shown when >= 2 genuine runs recorded) */}
          {previousReport && (
            <div className="rounded-2xl bg-canvas border border-line px-4 py-3 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-charcoal inline-flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-gblue-dark" aria-hidden="true" />
                  Run-to-Run Comparison (Selected vs Previous Run)
                </span>
                <span className="text-[10.5px] text-muted">
                  vs {new Date(previousReport.runAt).toLocaleTimeString()}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-[11px]">
                {[
                  {
                    label: "Pass Rate",
                    d: fmtDeltaPct(
                      report.aggregate.endToEndSuccessRate,
                      previousReport.aggregate.endToEndSuccessRate
                    ),
                  },
                  {
                    label: "Citations",
                    d: fmtDeltaPct(
                      report.aggregate.evidenceCitationCorrectness,
                      previousReport.aggregate.evidenceCitationCorrectness
                    ),
                  },
                  {
                    label: "Precision",
                    d: fmtDeltaPct(
                      report.aggregate.evidencePrecision,
                      previousReport.aggregate.evidencePrecision
                    ),
                  },
                  {
                    label: "Coverage",
                    d: fmtDeltaPct(
                      report.aggregate.evidenceCoverage,
                      previousReport.aggregate.evidenceCoverage
                    ),
                  },
                  {
                    label: "Conflict Recall",
                    d: fmtDeltaPct(
                      report.aggregate.conflictDetectionRecall,
                      previousReport.aggregate.conflictDetectionRecall
                    ),
                  },
                  {
                    label: "Avg Latency",
                    d: {
                      text: `${
                        report.aggregate.avgLatencyMs - previousReport.aggregate.avgLatencyMs > 0
                          ? "+"
                          : ""
                      }${report.aggregate.avgLatencyMs - previousReport.aggregate.avgLatencyMs}ms`,
                      tone:
                        report.aggregate.avgLatencyMs <= previousReport.aggregate.avgLatencyMs
                          ? "text-ggreen-dark"
                          : "text-gyellow-dark",
                    },
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-lg bg-surface border border-line px-2.5 py-1.5 flex items-center justify-between"
                  >
                    <span className="text-muted">{item.label}</span>
                    <span className={`font-bold tabular-nums ${item.d?.tone ?? "text-muted"}`}>
                      {item.d?.text ?? "—"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Per-Case Results Breakdown */}
          <div className="rounded-2xl bg-canvas border border-line overflow-hidden divide-y divide-line">
            {report.results.map((res) => {
              const tc = EVALUATION_TEST_CASES.find((c) => c.id === res.caseId);
              const open = expandedId === res.caseId;
              return (
                <div key={res.caseId}>
                  <button
                    type="button"
                    onClick={() => setExpandedId(open ? null : res.caseId)}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-surface transition-colors text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {res.passed ? (
                        <CheckCircle2 className="w-4 h-4 text-ggreen-dark shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-gred-dark shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-charcoal truncate">
                          {res.title}
                        </p>
                        <p className="text-[11px] text-muted truncate">
                          {res.category.replace(/_/g, " ")} · {res.actualSummary.verifiedCitations}/
                          {res.actualSummary.totalCitations} citations · P:{" "}
                          {fmtPct(res.metrics.evidencePrecision)} / C:{" "}
                          {fmtPct(res.metrics.evidenceCoverage)} · {res.latencyMs}ms
                          {res.totalTokens > 0 ? ` · ${res.totalTokens} tokens` : ""}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {tc?.expected.expectInjectionFlagged && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md bg-gred-soft text-gred-dark">
                          <ShieldAlert className="w-3 h-3" />
                          Injection Test
                        </span>
                      )}
                      <span
                        className={`text-[10.5px] font-bold px-2 py-0.5 rounded-md ${
                          res.passed
                            ? "bg-ggreen-soft text-ggreen-dark"
                            : "bg-gred-soft text-gred-dark"
                        }`}
                      >
                        {res.passed ? "PASS" : "FAIL"}
                      </span>
                      {open ? (
                        <ChevronUp className="w-4 h-4 text-muted" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-muted" />
                      )}
                    </div>
                  </button>

                  {open && (
                    <div className="px-4 pb-4 pt-1 bg-surface text-xs space-y-2 border-t border-line">
                      <p className="text-ink">
                        <strong>Ground-truth expectation:</strong> {tc?.expected.reviewNote}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                        <div className="rounded-lg bg-canvas border border-line p-2.5">
                          <span className="text-muted block">Expected conflicts</span>
                          <span className="font-mono text-charcoal">
                            {res.actualSummary.expectedConflicts.length > 0
                              ? res.actualSummary.expectedConflicts.join(", ")
                              : "none"}
                          </span>
                        </div>
                        <div className="rounded-lg bg-canvas border border-line p-2.5">
                          <span className="text-muted block">Detected conflicts</span>
                          <span className="font-mono text-charcoal">
                            {res.actualSummary.conflictsDetected.length > 0
                              ? res.actualSummary.conflictsDetected.join(", ")
                              : "none"}
                          </span>
                        </div>
                      </div>
                      <ul className="list-disc pl-4 text-muted space-y-0.5 text-[11px]">
                        {res.notes.map((n, i) => (
                          <li key={i}>{n}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Saved Run History (real runs only, persisted in localStorage) */}
          {history.length > 0 && (
            <div className="rounded-2xl bg-canvas border border-line p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-charcoal inline-flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-gblue-dark" aria-hidden="true" />
                  Recorded Run History ({history.length}/{MAX_HISTORY_RUNS})
                </p>
                <button
                  type="button"
                  onClick={handleClearHistory}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted hover:text-gred-dark cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                  Clear History
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {history.map((h) => {
                  const active = report.runAt === h.runAt;
                  return (
                    <button
                      key={h.runAt}
                      type="button"
                      onClick={() => setReport(h)}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition-colors cursor-pointer ${
                        active
                          ? "bg-gblue-soft border-gblue/40 text-gblue-deep"
                          : "bg-surface border-line text-ink hover:bg-surface-container"
                      }`}
                    >
                      {new Date(h.runAt).toLocaleTimeString()} · {h.casesPassed}/{h.casesTotal} ·{" "}
                      {h.mode === "deterministic_only" ? "Fast" : "Gemini"}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <p className="text-[11px] text-muted text-center">
            Run recorded at {new Date(report.runAt).toLocaleString()} · Mode:{" "}
            {report.mode === "deterministic_only"
              ? "Deterministic Exact Checks (Concurrent Orchestrator)"
              : "Full Hybrid (Concurrent Orchestrator + Server Gemini Verifier)"}
          </p>
        </div>
      )}
    </div>
  );
}
