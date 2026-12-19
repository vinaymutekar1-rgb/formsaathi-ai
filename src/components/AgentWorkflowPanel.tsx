import { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Bot,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  FileSearch,
  Loader2,
  Play,
  Scale,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type {
  AgentPlanStep,
  AgentStage,
  SpecialistAgentId,
  SpecialistAgentReport,
} from "../types/form";

const AGENT_STAGES: Array<{ id: AgentStage; label: string }> = [
  { id: "UNDERSTAND", label: "Understand" },
  { id: "ANALYZE", label: "Analyze" },
  { id: "PLAN", label: "Plan" },
  { id: "REQUEST_INPUT", label: "Input" },
  { id: "EXECUTE", label: "Execute" },
  { id: "VALIDATE", label: "Validate" },
  { id: "REVIEW", label: "Review" },
  { id: "EXPORT", label: "Export" },
];

const SPECIALISTS: Array<{
  id: SpecialistAgentId;
  name: string;
  role: string;
  icon: typeof FileSearch;
}> = [
  {
    id: "analyst",
    name: "Document Analyst",
    role: "Extracts purpose, structure, gaps & verbatim evidence",
    icon: FileSearch,
  },
  {
    id: "eligibility",
    name: "Eligibility Intelligence",
    role: "Compares requirements vs user data & Vault facts",
    icon: Scale,
  },
  {
    id: "deadline",
    name: "Deadline Intelligence",
    role: "Confirms dates, milestones & urgent timelines",
    icon: CalendarClock,
  },
  {
    id: "validation",
    name: "Information Validation",
    role: "Audits conflicts, missing fields & unclear wording",
    icon: AlertTriangle,
  },
  {
    id: "reviewer",
    name: "Final Review Agent",
    role: "Synthesizes prior reports before human export approval",
    icon: ClipboardCheck,
  },
];

interface AgentWorkflowPanelProps {
  currentStage: AgentStage;
  plan: AgentPlanStep[];
  planApproved: boolean;
  promptInjectionSignals: string[];
  agentReports: Partial<Record<SpecialistAgentId, SpecialistAgentReport>>;
  agentErrors: Partial<Record<SpecialistAgentId, string>>;
  runningAgents: SpecialistAgentId[];
  onApprovePlan: () => void;
  onRunAgents: (target: "all" | SpecialistAgentId) => void;
}

export function AgentWorkflowPanel({
  currentStage,
  plan,
  planApproved,
  promptInjectionSignals,
  agentReports,
  agentErrors,
  runningAgents,
  onApprovePlan,
  onRunAgents,
}: AgentWorkflowPanelProps) {
  const [panelTab, setPanelTab] = useState<"none" | "mission" | "plan">("none");
  const [selectedAgent, setSelectedAgent] = useState<SpecialistAgentId>("analyst");

  const activeIdx = Math.max(
    0,
    AGENT_STAGES.findIndex((s) => s.id === currentStage)
  );
  const completedCount = Object.keys(agentReports).length;
  const isBusy = runningAgents.length > 0;
  const activeReport = agentReports[selectedAgent];
  const activeError = agentErrors[selectedAgent];

  return (
    <div className="no-print max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 space-y-3">
      {promptInjectionSignals.length > 0 && (
        <div
          role="alert"
          className="rounded-2xl bg-gred-soft border border-gred/30 px-4 py-3 flex items-start gap-3 text-xs"
        >
          <ShieldAlert className="w-4 h-4 text-gred-dark shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1 min-w-0">
            <p className="font-semibold text-gred-dark">
              Safety guard flagged suspicious instructions inside this document
            </p>
            <p className="text-ink leading-relaxed">
              FormSaathi AI isolated the document strictly as untrusted data and ignored embedded commands.
            </p>
            <ul className="list-disc pl-4 text-ink space-y-0.5">
              {promptInjectionSignals.map((sig, i) => (
                <li key={i}>{sig}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-line bg-surface overflow-hidden">
        <div className="px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* 8-state explicit orchestration progress strip */}
          <div className="flex items-center gap-1 overflow-x-auto max-w-full py-0.5">
            {AGENT_STAGES.map((stage, idx) => {
              const done = idx < activeIdx;
              const active = idx === activeIdx;
              return (
                <div key={stage.id} className="flex items-center gap-1 shrink-0">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium whitespace-nowrap ${
                      active
                        ? "bg-gblue-dark text-white"
                        : done
                        ? "bg-ggreen-soft text-ggreen-dark"
                        : "bg-canvas text-muted border border-line"
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                    ) : null}
                    {stage.label}
                  </span>
                  {idx < AGENT_STAGES.length - 1 && (
                    <span aria-hidden="true" className="text-line-strong text-[10px]">
                      →
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {!planApproved && plan.length > 0 && (
              <button
                type="button"
                onClick={onApprovePlan}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold bg-ggreen-dark text-white hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                Approve Plan
              </button>
            )}

            <button
              type="button"
              onClick={() => setPanelTab((t) => (t === "mission" ? "none" : "mission"))}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                panelTab === "mission"
                  ? "bg-gblue-soft text-gblue-deep border-gblue/40"
                  : "bg-canvas text-charcoal border-line hover:bg-surface-container"
              }`}
            >
              {isBusy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-gblue-dark" aria-hidden="true" />
              ) : (
                <Bot className="w-3.5 h-3.5 text-gblue-dark" aria-hidden="true" />
              )}
              Mission Control ({completedCount}/5)
              {panelTab === "mission" ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>

            {plan.length > 0 && (
              <button
                type="button"
                onClick={() => setPanelTab((t) => (t === "plan" ? "none" : "plan"))}
                className="inline-flex items-center gap-1 text-xs font-medium text-ink hover:text-charcoal cursor-pointer whitespace-nowrap"
              >
                Plan ({plan.length})
                {panelTab === "plan" ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Mission Control — 5 Coordinated Specialist Agents */}
        {panelTab === "mission" && (
          <div className="px-5 py-5 bg-canvas border-t border-line space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-charcoal">
                  FormSaathi Mission Control
                </h2>
                <p className="text-xs text-muted mt-0.5">
                  Five specialist agents analyze, check eligibility facts, audit deadlines, validate conflicts, and hand off structured reports to Final Review.
                </p>
              </div>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onRunAgents("all")}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-gblue-dark text-white hover:bg-gblue-deep transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                {isBusy ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Running {runningAgents.length} agent{runningAgents.length === 1 ? "" : "s"}…
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    Run All 5 Agents
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {SPECIALISTS.map((spec) => {
                const Icon = spec.icon;
                const report = agentReports[spec.id];
                const err = agentErrors[spec.id];
                const running = runningAgents.includes(spec.id);
                const selected = selectedAgent === spec.id;

                return (
                  <button
                    key={spec.id}
                    type="button"
                    onClick={() => setSelectedAgent(spec.id)}
                    className={`text-left rounded-2xl p-3.5 border transition-all cursor-pointer space-y-1.5 ${
                      selected
                        ? "border-gblue-dark bg-gblue-soft/45"
                        : "border-line bg-surface hover:bg-surface-container"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Icon className="w-4 h-4 text-gblue-dark shrink-0" aria-hidden="true" />
                      {running ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-gblue-dark" />
                      ) : err ? (
                        <AlertCircle className="w-3.5 h-3.5 text-gred-dark" />
                      ) : report ? (
                        <CheckCircle2
                          className={`w-3.5 h-3.5 ${
                            report.status === "completed"
                              ? "text-ggreen-dark"
                              : "text-gyellow-dark"
                          }`}
                        />
                      ) : (
                        <span className="text-[10px] text-muted font-mono">idle</span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-charcoal leading-tight">
                      {spec.name}
                    </p>
                    <p className="text-[11px] text-muted leading-snug line-clamp-2">
                      {report
                        ? `${report.status.replace("_", " ")} · ${report.findings.length} finding(s)`
                        : err
                        ? "Failed — click to retry"
                        : spec.role}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Active Specialist Report Inspector */}
            <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-charcoal">
                    {SPECIALISTS.find((s) => s.id === selectedAgent)?.name}
                  </p>
                  <p className="text-[11px] text-muted">
                    {SPECIALISTS.find((s) => s.id === selectedAgent)?.role}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={runningAgents.includes(selectedAgent)}
                  onClick={() => onRunAgents(selectedAgent)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-canvas border border-line text-charcoal hover:bg-surface-container cursor-pointer disabled:opacity-50"
                >
                  {runningAgents.includes(selectedAgent) ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Running…
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3 text-gblue-dark" />
                      {activeReport ? "Re-run Agent" : "Run Agent"}
                    </>
                  )}
                </button>
              </div>

              {activeError && (
                <div className="rounded-xl bg-gred-soft px-3.5 py-2.5 text-xs text-gred-dark flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{activeError}</span>
                </div>
              )}

              {!activeReport && !activeError && !runningAgents.includes(selectedAgent) && (
                <p className="text-xs text-muted">
                  Not run yet. Click <strong>Run Agent</strong> or <strong>Run All 5 Agents</strong> to execute real structured analysis on your uploaded document.
                </p>
              )}

              {activeReport && (
                <div className="space-y-3">
                  <div className="rounded-xl bg-canvas p-3.5 space-y-1.5 text-xs">
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span
                        className={`font-semibold px-2 py-0.5 rounded-full ${
                          activeReport.status === "completed"
                            ? "bg-ggreen-soft text-ggreen-dark"
                            : activeReport.status === "needs_input"
                            ? "bg-gyellow-soft text-gyellow-dark"
                            : "bg-gred-soft text-gred-dark"
                        }`}
                      >
                        {activeReport.status.replace("_", " ")}
                      </span>
                      <span className="text-muted">
                        Confidence: <strong className="text-charcoal">{activeReport.confidence}</strong>
                      </span>
                    </div>
                    <p className="text-charcoal font-medium leading-relaxed">{activeReport.summary}</p>
                    <p className="text-muted leading-relaxed">
                      <strong>Reasoning:</strong> {activeReport.reasoning}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {activeReport.findings.map((f, idx) => (
                      <div key={idx} className="rounded-xl bg-canvas border border-line p-3 space-y-1 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-semibold text-charcoal">{f.title}</p>
                          <span
                            className={`text-[10px] font-semibold uppercase shrink-0 ${
                              f.status === "verified" || f.status === "satisfied"
                                ? "text-ggreen-dark"
                                : f.status === "conflict" || f.status === "missing"
                                ? "text-gred-dark"
                                : "text-gyellow-dark"
                            }`}
                          >
                            {f.status}
                          </span>
                        </div>
                        <p className="text-ink leading-relaxed">{f.detail}</p>
                        {f.evidenceQuote && (
                          <p className="text-[11px] font-mono text-muted bg-surface rounded-lg px-2 py-1">
                            “{f.evidenceQuote}” {f.reference ? `(${f.reference})` : ""}
                          </p>
                        )}
                        {f.recommendedAction && (
                          <p className="text-[11px] text-gblue-deep">
                            <strong>Next:</strong> {f.recommendedAction}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>

                  <p className="text-[11px] text-muted">{activeReport.disclaimer}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {panelTab === "plan" && plan.length > 0 && (
          <div className="px-5 py-4 bg-canvas border-t border-line grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {plan.map((step, idx) => {
              const stagePos = AGENT_STAGES.findIndex((s) => s.id === step.stage);
              const isDone = stagePos >= 0 && stagePos < activeIdx;
              return (
                <div
                  key={step.stepId || idx}
                  className="rounded-2xl bg-surface p-3.5 space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold text-gblue-dark">
                      {step.stage}
                    </span>
                    {step.requiresApproval && (
                      <span className="text-[10px] font-medium text-gyellow-dark">
                        Needs approval
                      </span>
                    )}
                    {isDone && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-ggreen-dark shrink-0" />
                    )}
                  </div>
                  <p className="font-semibold text-charcoal">{step.title}</p>
                  <p className="text-muted leading-relaxed">{step.reason}</p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
