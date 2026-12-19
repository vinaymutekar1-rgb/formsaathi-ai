import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileBarChart2,
  FilePlus2,
  FlaskConical,
  GitBranch,
  History,
  Loader2,
  Play,
  Printer,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { PRIMARY_DEMO_BUNDLE } from "../data/verifiableDemoBundles";
import {
  computeReadinessSummary,
  orchestrateVerifiableAnalysis,
  type AgentObservabilityEvent,
  type OrchestratedVerificationResult,
} from "../lib/agentOrchestrator";
import {
  extractDocumentTextApi,
  fetchVerifyRuntimeStatus,
  runFullHybridVerification,
  type RuntimeStatusResponse,
} from "../lib/verificationApi";
import {
  buildActionPlan,
  computeDocFingerprint,
} from "../lib/verificationEngine";
import type { BundleDocument, DocRole } from "../types/verification";
import { EvaluationLabPanel } from "./EvaluationLabPanel";
import { EvidenceGraph } from "./EvidenceGraph";
import { SaathiMascotMini } from "./FormSaathiIllustrations";

const RESUME_STORAGE_KEY = "formsaathi.verifiable.task.v1";

const JOURNEY_STEPS = [
  "Select Application",
  "Upload / Load Docs",
  "Requirement Compiler",
  "Parallel Evidence Map",
  "Consistency Engine",
  "Verification Agent",
  "Human Review",
  "Readiness Report",
  "Approve & Export",
];

type WorkspaceTab = "graph" | "audit" | "report" | "activity" | "lab";

interface SavedResumeSnapshot {
  savedAt: string;
  bundleId: string;
  bundleTitle: string;
  lastTab: WorkspaceTab;
  resolvedOverrides: Record<string, string>;
  docCount: number;
}

function loadResumeSnapshot(): SavedResumeSnapshot | null {
  try {
    const raw = window.localStorage.getItem(RESUME_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedResumeSnapshot;
    if (!parsed || typeof parsed.bundleId !== "string") return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveResumeSnapshot(snap: SavedResumeSnapshot) {
  try {
    window.localStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify(snap));
  } catch {
    // Ignore storage errors gracefully
  }
}

export function VerifiableAgentView() {
  const [tab, setTab] = useState<WorkspaceTab>("graph");
  const [bundleTitle, setBundleTitle] = useState<string>(PRIMARY_DEMO_BUNDLE.title);
  const [bundleId, setBundleId] = useState<string>(PRIMARY_DEMO_BUNDLE.id);
  const [documents, setDocuments] = useState<BundleDocument[]>(PRIMARY_DEMO_BUNDLE.documents);
  const [runMode, setRunMode] = useState<"deterministic" | "hybrid">("deterministic");

  const [runResult, setRunResult] = useState<OrchestratedVerificationResult | null>(null);
  const [liveEvents, setLiveEvents] = useState<AgentObservabilityEvent[]>([]);
  const [runtimeStatus, setRuntimeStatus] = useState<RuntimeStatusResponse | null>(null);
  const [resumeBanner, setResumeBanner] = useState<SavedResumeSnapshot | null>(null);
  const [needsRerun, setNeedsRerun] = useState(false);

  const [isRunning, setIsRunning] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [approvalModalOpen, setApprovalModalOpen] = useState(false);
  const [exportConfirmedMsg, setExportConfirmedMsg] = useState<string | null>(null);
  const [userAcknowledgedExport, setUserAcknowledgedExport] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadRoleRef = useRef<DocRole>("supporting_document");

  useEffect(() => {
    const saved = loadResumeSnapshot();
    if (saved) setResumeBanner(saved);
    fetchVerifyRuntimeStatus()
      .then(setRuntimeStatus)
      .catch(() => setRuntimeStatus(null));
  }, []);

  // Persist minimal resume metadata (NEVER secrets or raw file buffers)
  useEffect(() => {
    if (!runResult) return;
    const overrides: Record<string, string> = {};
    for (const fd of runResult.validation.findings) {
      if (fd.resolvedByUser && fd.userResolution) {
        overrides[fd.id] = fd.userResolution;
      }
    }
    saveResumeSnapshot({
      savedAt: new Date().toISOString(),
      bundleId,
      bundleTitle,
      lastTab: tab,
      resolvedOverrides: overrides,
      docCount: documents.length,
    });
  }, [runResult, tab, bundleId, bundleTitle, documents.length]);

  const activeJourneyStep = useMemo(() => {
    if (exportConfirmedMsg) return 8;
    if (!runResult) return documents.length > 0 ? 1 : 0;
    const unresolvedCritical = runResult.validation.findings.filter(
      (f) => f.severity === "critical" && !f.resolvedByUser
    ).length;
    if (unresolvedCritical > 0) return 6;
    if (!runResult.planner.readyForExportApproval) return 7;
    return 8;
  }, [runResult, documents.length, exportConfirmedMsg]);

  const handleLoadDemoBundle = () => {
    setBundleId(PRIMARY_DEMO_BUNDLE.id);
    setBundleTitle(PRIMARY_DEMO_BUNDLE.title);
    setDocuments(PRIMARY_DEMO_BUNDLE.documents);
    setRunResult(null);
    setLiveEvents([]);
    setNeedsRerun(false);
    setErrorMsg(null);
    setExportConfirmedMsg(null);
    setUploadNotice("Controlled demo bundle loaded (6 synthetic anonymized documents).");
  };

  const handleClearSavedResume = () => {
    try {
      window.localStorage.removeItem(RESUME_STORAGE_KEY);
    } catch {
      // Ignore
    }
    setResumeBanner(null);
  };

  const handleResumePreviousTask = async () => {
    if (!resumeBanner) return;
    setIsRunning(true);
    setErrorMsg(null);
    try {
      const targetDocs =
        resumeBanner.bundleId === PRIMARY_DEMO_BUNDLE.id
          ? PRIMARY_DEMO_BUNDLE.documents
          : documents;
      const res = await orchestrateVerifiableAnalysis(
        resumeBanner.bundleId,
        resumeBanner.bundleTitle,
        targetDocs,
        { maxConcurrency: 3 }
      );
      // Re-apply saved user-confirmed overrides safely
      const patchedFindings = res.validation.findings.map((fd) =>
        resumeBanner.resolvedOverrides[fd.id]
          ? {
              ...fd,
              resolvedByUser: true,
              userResolution: resumeBanner.resolvedOverrides[fd.id],
            }
          : fd
      );
      const nextValidation = { ...res.validation, findings: patchedFindings };
      const nextPlanner = buildActionPlan(res.compiler, nextValidation, res.verifier);
      setRunResult({
        ...res,
        validation: nextValidation,
        planner: nextPlanner,
        readinessSummary: computeReadinessSummary(res.documents, nextValidation, res.mapper),
      });
      setLiveEvents(res.observabilityEvents);
      setTab(resumeBanner.lastTab === "lab" ? "graph" : resumeBanner.lastTab);
      setResumeBanner(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not resume previous task.");
    } finally {
      setIsRunning(false);
    }
  };

  const handleTriggerUpload = (role: DocRole) => {
    uploadRoleRef.current = role;
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setErrorMsg(null);
    setUploadNotice(null);
    setIsUploading(true);
    const role = uploadRoleRef.current;

    try {
      if (file.type === "text/plain" || file.name.toLowerCase().endsWith(".txt")) {
        const text = await file.text();
        const doc: BundleDocument = {
          id: `up-${Date.now()}`,
          name: file.name,
          role,
          mimeType: "text/plain",
          qualityHint: text.trim().length > 0 ? "clean" : "unreadable",
          pages: [{ pageNumber: 1, text }],
          isUploadedFile: true,
        };
        doc.fingerprint = computeDocFingerprint(doc);
        setDocuments((prev) => [...prev, doc]);
        setUploadNotice(
          `Added "${file.name}" (${role === "official_instruction" ? "Official Guideline" : "Supporting Document"}).`
        );
      } else {
        const extracted = await extractDocumentTextApi(file);
        const doc: BundleDocument = {
          id: `up-${Date.now()}`,
          name: file.name,
          role,
          mimeType: extracted.mimeType,
          qualityHint: extracted.qualityHint,
          pages:
            extracted.pages.length > 0
              ? extracted.pages
              : [{ pageNumber: 1, text: "" }],
          isUploadedFile: true,
        };
        doc.fingerprint = computeDocFingerprint(doc);
        setDocuments((prev) => [...prev, doc]);
        setUploadNotice(
          `Extracted ${doc.pages.length} page(s) from "${file.name}" in ${extracted.latencyMs}ms using ${extracted.model}.`
        );
      }
      if (runResult) setNeedsRerun(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not process uploaded file.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemoveDoc = (id: string) => {
    setDocuments((prev) => prev.filter((d) => d.id !== id));
    if (runResult) setNeedsRerun(true);
  };

  const handleRunPipeline = async () => {
    if (documents.length === 0) {
      setErrorMsg("Add at least one official guideline or supporting document first.");
      return;
    }
    setErrorMsg(null);
    setExportConfirmedMsg(null);
    setNeedsRerun(false);
    setIsRunning(true);
    setLiveEvents([]);

    try {
      const onEvent = (evt: AgentObservabilityEvent) => {
        setLiveEvents((prev) => [...prev, evt]);
      };
      if (runMode === "deterministic") {
        const result = await orchestrateVerifiableAnalysis(bundleId, bundleTitle, documents, {
          maxConcurrency: 3,
          perTaskTimeoutMs: 8000,
          maxRetries: 2,
          onEvent,
        });
        setRunResult(result);
        setLiveEvents(result.observabilityEvents);
      } else {
        const result = await runFullHybridVerification(bundleId, bundleTitle, documents, {
          maxConcurrency: 3,
          perTaskTimeoutMs: 8000,
          maxRetries: 2,
          onEvent,
        });
        setRunResult(result);
        setLiveEvents(result.observabilityEvents);
      }
      setResumeBanner(null);
      if (tab === "lab") setTab("graph");
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Verification pipeline encountered an error. Please retry or run Exact Checks."
      );
    } finally {
      setIsRunning(false);
    }
  };

  const handleResolveFinding = (findingId: string, resolution: string) => {
    setRunResult((prev) => {
      if (!prev) return prev;
      const nextFindings = prev.validation.findings.map((fd) =>
        fd.id === findingId
          ? { ...fd, resolvedByUser: true, userResolution: resolution }
          : fd
      );
      const nextValidation = { ...prev.validation, findings: nextFindings };
      const nextPlanner = buildActionPlan(prev.compiler, nextValidation, prev.verifier);
      const nextReadiness = computeReadinessSummary(prev.documents, nextValidation, prev.mapper);
      const userEvent: AgentObservabilityEvent = {
        eventId: `evt-usr-${Date.now().toString(36)}`,
        taskId: prev.taskId,
        agentName: "Orchestrator Agent",
        workflowStage: "REQUEST_INPUT",
        eventType: "user_clarification_requested",
        status: "completed",
        timestamp: new Date().toISOString(),
        durationMs: 0,
        retryCount: 0,
        evidenceRefs: [findingId],
        summary: `User confirmed resolution for ${findingId}.`,
      };
      setLiveEvents((ev) => [...ev, userEvent]);
      return {
        ...prev,
        validation: nextValidation,
        planner: nextPlanner,
        readinessSummary: nextReadiness,
        observabilityEvents: [...prev.observabilityEvents, userEvent],
        trace: [
          ...prev.trace,
          {
            id: `tr-res-${Date.now()}`,
            timestamp: userEvent.timestamp,
            stage: "human_review",
            actor: "User Approval",
            action: `Resolved finding "${findingId}"`,
            outcome: resolution,
            tone: "ok",
          },
        ],
      };
    });
  };

  const handleClearTelemetry = () => {
    setLiveEvents([]);
    setRunResult((prev) => (prev ? { ...prev, observabilityEvents: [] } : prev));
  };

  const handleExportTelemetryJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      privacyNote:
        "Operational metadata only. Contains zero raw document contents, secrets, passwords, or hidden reasoning.",
      taskId: runResult?.taskId ?? "none",
      parallelStats: runResult?.parallelStats ?? null,
      events: liveEvents,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `formsaathi-agent-telemetry-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleConfirmExport = () => {
    if (!runResult || !userAcknowledgedExport) return;
    const payload = {
      exportedAt: new Date().toISOString(),
      disclaimer:
        "Verifiable application readiness export generated locally with explicit user approval. Never guarantees official approval and never submitted externally.",
      taskId: runResult.taskId,
      bundleTitle: runResult.bundleTitle,
      mode: runResult.mode,
      readinessSummary: runResult.readinessSummary,
      parallelStats: runResult.parallelStats,
      requirements: runResult.compiler.requirements,
      requirementStatuses: runResult.validation.requirementStatuses,
      facts: runResult.mapper.facts,
      findings: runResult.validation.findings,
      verificationAudit: runResult.verifier,
      actionPlan: runResult.planner,
      decisionTrace: runResult.trace,
      measuredTotals: runResult.totals,
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `formsaathi-verifiable-audit-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);

    setApprovalModalOpen(false);
    setUserAcknowledgedExport(false);
    setExportConfirmedMsg(
      "Approved verifiable audit & readiness report exported locally as JSON. Nothing was submitted externally."
    );
  };

  const totalInjections =
    (runResult?.compiler.promptInjectionSignals.length ?? 0) +
    (runResult?.mapper.promptInjectionSignals.length ?? 0);

  return (
    <div className="max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-5 pb-14">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,.txt"
        onChange={(e) => void handleFileChange(e)}
        className="hidden"
      />

      {/* Interrupted Task Resume Banner (real localStorage state only) */}
      {resumeBanner && !runResult && (
        <div className="rounded-2xl bg-gblue-soft border border-gblue/30 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="space-y-0.5">
            <p className="font-bold text-gblue-deep">
              Resume previous verification task: {resumeBanner.bundleTitle}
            </p>
            <p className="text-ink">
              Saved {new Date(resumeBanner.savedAt).toLocaleString()} ·{" "}
              {Object.keys(resumeBanner.resolvedOverrides).length} user decision(s) preserved locally (no raw documents stored).
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleResumePreviousTask()}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-gblue-dark text-white hover:bg-gblue-deep cursor-pointer"
            >
              Resume Analysis
            </button>
            <button
              type="button"
              onClick={handleClearSavedResume}
              className="px-2.5 py-1.5 rounded-xl text-xs font-semibold text-ink hover:bg-canvas cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Top Hero Card */}
      <section className="relative overflow-hidden rounded-3xl fs-hero-surface text-white p-5 sm:p-7 print:bg-white print:text-charcoal print:border print:border-line">
        <div className="absolute top-0 inset-x-0 h-[3px] fs-spectrum-bar pointer-events-none" aria-hidden="true" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#FDD663]">
              Verifiable Application Agent · Multi-Agent Orchestrator
            </p>
            <h1 className="font-display text-[clamp(1.35rem,2.4vw,2rem)] font-bold tracking-tight leading-tight">
              Every conclusion backed by evidence. Every uncertainty visible.
            </h1>
            <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
              Coordinates Requirement Analyst, bounded-parallel Evidence Mapping, Consistency Auditor, Independent Verification Agent, and Action Planner with traceable source citations and human approval gates.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0 print:hidden">
            <button
              type="button"
              onClick={handleLoadDemoBundle}
              className="px-4 py-2.5 min-h-[42px] rounded-xl text-xs font-semibold text-white bg-white/15 border border-white/25 hover:bg-white/25 transition-colors cursor-pointer"
            >
              Load Controlled Demo
            </button>
            <button
              type="button"
              disabled={isRunning}
              onClick={() => void handleRunPipeline()}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] rounded-xl text-xs font-bold text-[#174EA6] bg-white hover:bg-[#E8F0FE] transition-colors cursor-pointer shadow-lg disabled:opacity-60"
            >
              {isRunning ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current" />
              )}
              {isRunning ? "Orchestrating…" : "Run Verifiable Agent"}
            </button>
          </div>
        </div>
      </section>

      {/* 9-Stage End-to-End Demo Journey Rail */}
      <section className="rounded-2xl bg-canvas border border-line p-3.5 sm:p-4 overflow-x-auto print:hidden">
        <div className="flex items-center gap-1.5 min-w-max">
          {JOURNEY_STEPS.map((label, idx) => {
            const done = idx < activeJourneyStep;
            const active = idx === activeJourneyStep;
            return (
              <div key={label} className="flex items-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? "bg-gblue-dark text-white"
                      : done
                      ? "bg-ggreen-soft text-ggreen-dark"
                      : "bg-surface text-muted border border-line"
                  }`}
                >
                  {done && <CheckCircle2 className="w-3 h-3 shrink-0" />}
                  <span className="tabular-nums opacity-75">{idx + 1}.</span>
                  {label}
                </span>
                {idx < JOURNEY_STEPS.length - 1 && (
                  <span className="text-line-strong text-[10px]" aria-hidden="true">→</span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Bundle Document Controls + Mode Selector */}
      <section className="rounded-2xl bg-canvas border border-line p-4 sm:p-5 space-y-4 print:hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="text-sm font-bold text-charcoal">{bundleTitle}</h2>
            <p className="text-xs text-muted">
              {documents.length} document(s) in bundle · Official instructions isolated from supporting documents
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-0.5 rounded-xl bg-surface-container border border-line">
              <button
                type="button"
                onClick={() => setRunMode("deterministic")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  runMode === "deterministic"
                    ? "bg-canvas text-gblue-dark m3-elev-1"
                    : "text-ink hover:text-charcoal"
                }`}
              >
                Exact Checks
              </button>
              <button
                type="button"
                onClick={() => setRunMode("hybrid")}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  runMode === "hybrid"
                    ? "bg-canvas text-gblue-dark m3-elev-1"
                    : "text-ink hover:text-charcoal"
                }`}
              >
                <Sparkles className="w-3 h-3" />
                Gemini + Checks
              </button>
            </div>

            <button
              type="button"
              disabled={isUploading}
              onClick={() => handleTriggerUpload("official_instruction")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-surface hover:bg-surface-container border border-line text-charcoal cursor-pointer disabled:opacity-60"
            >
              <FilePlus2 className="w-3.5 h-3.5 text-gblue-dark" />
              Add Guideline
            </button>
            <button
              type="button"
              disabled={isUploading}
              onClick={() => handleTriggerUpload("supporting_document")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-surface hover:bg-surface-container border border-line text-charcoal cursor-pointer disabled:opacity-60"
            >
              <UploadCloud className="w-3.5 h-3.5 text-ggreen-dark" />
              Add Supporting Doc
            </button>
          </div>
        </div>

        {/* Document chips */}
        <div className="flex flex-wrap gap-2">
          {documents.map((doc) => (
            <div
              key={doc.id}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs border ${
                doc.role === "official_instruction"
                  ? "bg-gblue-soft border-gblue/30 text-gblue-deep"
                  : "bg-surface border-line text-charcoal"
              }`}
            >
              <span className="font-semibold truncate max-w-[190px]">{doc.name}</span>
              <span className="text-[10px] opacity-75">
                {doc.role === "official_instruction" ? "Guideline" : `${doc.pages.length}p`}
              </span>
              <button
                type="button"
                onClick={() => handleRemoveDoc(doc.id)}
                aria-label={`Remove ${doc.name}`}
                className="text-muted hover:text-gred-dark cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>

        {needsRerun && (
          <div className="rounded-xl bg-gyellow-soft border border-gyellow/45 px-3.5 py-2 text-xs text-gyellow-dark flex items-center justify-between gap-2">
            <span className="font-medium">
              Document bundle changed since the last verification run.
            </span>
            <button
              type="button"
              onClick={() => void handleRunPipeline()}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-canvas border border-line font-bold text-charcoal hover:border-gblue-dark cursor-pointer shrink-0"
            >
              <RefreshCw className="w-3 h-3" />
              Re-run Verification
            </button>
          </div>
        )}

        {isUploading && (
          <p className="text-xs text-gblue-dark flex items-center gap-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Extracting verbatim page text in server memory (never saved to disk)…
          </p>
        )}
        {uploadNotice && (
          <p className="text-xs text-ggreen-dark bg-ggreen-soft border border-ggreen/25 rounded-xl px-3 py-2">
            {uploadNotice}
          </p>
        )}
        {errorMsg && (
          <div className="text-xs text-gred-dark bg-gred-soft border border-gred/30 rounded-xl px-3.5 py-2.5 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
        {exportConfirmedMsg && (
          <div className="text-xs text-ggreen-dark bg-ggreen-soft border border-ggreen/35 rounded-xl px-3.5 py-2.5 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{exportConfirmedMsg}</span>
          </div>
        )}
      </section>

      {/* Prompt Injection Isolation Banner */}
      {totalInjections > 0 && (
        <div
          role="alert"
          className="rounded-2xl bg-gred-soft border border-gred/35 px-4 py-3 flex items-start gap-3 text-xs animate-fs-in"
        >
          <ShieldAlert className="w-5 h-5 text-gred-dark shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold text-gred-dark">
              Untrusted embedded instruction detected and isolated ({totalInjections})
            </p>
            <p className="text-ink">
              FormSaathi AI strictly treated uploaded document text as untrusted data and ignored commands trying to alter verification status or bypass human approval.
            </p>
            <ul className="list-disc pl-4 text-ink space-y-0.5">
              {[
                ...(runResult?.compiler.promptInjectionSignals ?? []),
                ...(runResult?.mapper.promptInjectionSignals ?? []),
              ].map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Main Workspace Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div
          role="tablist"
          className="inline-flex flex-wrap p-1 rounded-2xl bg-surface-container border border-line gap-0.5"
        >
          {[
            { id: "graph", label: "Evidence Graph", icon: GitBranch },
            { id: "audit", label: "Audit & Action Plan", icon: ShieldCheck },
            { id: "report", label: "Readiness Report", icon: FileBarChart2 },
            { id: "activity", label: "Agent Activity", icon: Activity },
            { id: "lab", label: "Evaluation Lab", icon: FlaskConical },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id as WorkspaceTab)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? "bg-canvas text-gblue-deep m3-elev-1"
                    : "text-ink hover:text-charcoal"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {runResult && tab !== "lab" && (
          <button
            type="button"
            onClick={() => setApprovalModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold fs-btn-gradient cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Review & Approve Export
          </button>
        )}
      </div>

      {/* TAB 1: BIDIRECTIONAL EVIDENCE GRAPH */}
      {tab === "graph" &&
        (runResult ? (
          <EvidenceGraph run={runResult} onResolveFinding={handleResolveFinding} />
        ) : (
          <div className="rounded-2xl bg-canvas border border-line p-8 sm:p-12 text-center space-y-4 m3-elev-1">
            <SaathiMascotMini className="w-16 h-16 mx-auto" />
            <div className="space-y-1 max-w-md mx-auto">
              <h3 className="text-base font-bold text-charcoal">
                Ready to Build Your Bidirectional Evidence Graph
              </h3>
              <p className="text-xs sm:text-sm text-muted leading-relaxed">
                Click <strong>Run Verifiable Agent</strong> to launch the bounded-parallel orchestrator, compile requirements, map source evidence, verify citations, and audit consistency.
              </p>
            </div>
            <button
              type="button"
              disabled={isRunning}
              onClick={() => void handleRunPipeline()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold fs-btn-gradient cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              Run Verifiable Agent Now
            </button>
          </div>
        ))}

      {/* TAB 2: BOUNDED VERIFICATION AUDIT, ACTION PLAN & DECISION TRACE */}
      {tab === "audit" &&
        (runResult ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-7 space-y-4">
              <div className="rounded-2xl bg-canvas border border-line p-4 sm:p-5 space-y-3 m3-elev-1">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-charcoal flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-gblue-dark" />
                      Independent Verification Agent Audit
                    </h3>
                    <p className="text-xs text-muted mt-0.5">{runResult.verifier.auditSummary}</p>
                  </div>
                  <span
                    className={`text-[10.5px] font-bold px-2.5 py-1 rounded-full shrink-0 ${
                      runResult.verifier.overallAuditState === "passed"
                        ? "bg-ggreen-soft text-ggreen-dark"
                        : "bg-gyellow-soft text-gyellow-dark"
                    }`}
                  >
                    {runResult.verifier.overallAuditState.replace(/_/g, " ").toUpperCase()}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="rounded-xl bg-surface border border-line p-3">
                    <p className="text-[10.5px] text-muted">Citations Verified</p>
                    <p className="font-bold text-charcoal tabular-nums text-base">
                      {runResult.verifier.citationChecksValid}/{runResult.verifier.citationChecksTotal}
                    </p>
                  </div>
                  <div className="rounded-xl bg-surface border border-line p-3">
                    <p className="text-[10.5px] text-muted">Unsupported Claims</p>
                    <p className="font-bold text-charcoal tabular-nums text-base">
                      {runResult.verifier.unsupportedClaimsCount}
                    </p>
                  </div>
                  <div className="rounded-xl bg-surface border border-line p-3">
                    <p className="text-[10.5px] text-muted">Latency / Tokens</p>
                    <p className="font-bold text-charcoal tabular-nums text-sm">
                      {runResult.totals.latencyMs}ms · {runResult.totals.totalTokens}t
                    </p>
                  </div>
                </div>

                {runResult.verifier.flags.length > 0 && (
                  <div className="space-y-2 pt-1">
                    {runResult.verifier.flags.map((flag) => (
                      <div
                        key={flag.id}
                        className="rounded-xl bg-gyellow-soft/70 border border-gyellow/35 p-3 text-xs space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-charcoal flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 text-gyellow-dark shrink-0" />
                            {flag.kind.replace(/_/g, " ")}
                          </span>
                          <span className="text-[10px] font-mono text-muted">
                            {flag.sourceMethod === "deterministic_guard" ? "Guard" : "AI Verifier"}
                          </span>
                        </div>
                        <p className="text-ink">{flag.message}</p>
                        <p className="text-[11px] text-muted">Next: {flag.recommendedAction}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-canvas border border-line p-4 sm:p-5 space-y-3 m3-elev-1">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-charcoal flex items-center gap-2">
                    <ClipboardCheck className="w-4 h-4 text-ggreen-dark" />
                    Action Planner Checklist
                  </h3>
                  <span className="text-[11px] text-muted tabular-nums">
                    {runResult.planner.items.filter((i) => i.completed).length}/{runResult.planner.items.length} done
                  </span>
                </div>
                <div className="space-y-2">
                  {runResult.planner.items.map((item) => (
                    <div
                      key={item.id}
                      className={`rounded-xl border p-3 text-xs flex items-start justify-between gap-3 ${
                        item.completed
                          ? "bg-ggreen-soft/70 border-ggreen/30"
                          : item.priority === "blocker"
                          ? "bg-gred-soft/70 border-gred/30"
                          : "bg-surface border-line"
                      }`}
                    >
                      <div className="space-y-0.5 min-w-0">
                        <p className="font-bold text-charcoal">{item.title}</p>
                        <p className="text-ink leading-snug">{item.detail}</p>
                      </div>
                      {!item.completed && item.linkedFindingId && (
                        <button
                          type="button"
                          onClick={() =>
                            handleResolveFinding(
                              item.linkedFindingId!,
                              "Reviewed and noted for follow-up prior to portal submission"
                            )
                          }
                          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-canvas border border-line hover:border-gblue-dark text-charcoal cursor-pointer shrink-0"
                        >
                          Acknowledge
                        </button>
                      )}
                      {item.completed && (
                        <CheckCircle2 className="w-4 h-4 text-ggreen-dark shrink-0 mt-0.5" />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl bg-canvas border border-line p-4 sm:p-5 space-y-3 m3-elev-1">
              <h3 className="text-sm font-bold text-charcoal flex items-center gap-2">
                <History className="w-4 h-4 text-gblue-dark" />
                Concise Decision Trace
              </h3>
              <p className="text-[11px] text-muted">
                Observable execution trace with zero hidden model reasoning exposed.
              </p>
              <div className="space-y-2.5">
                {runResult.trace.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-xl bg-surface border border-line p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-charcoal">{entry.actor}</span>
                      <span className="text-[10px] font-mono text-muted">
                        {entry.latencyMs ? `${entry.latencyMs}ms` : entry.stage}
                      </span>
                    </div>
                    <p className="text-ink">{entry.action}</p>
                    <p
                      className={`text-[11px] font-medium ${
                        entry.tone === "conflict"
                          ? "text-gred-dark"
                          : entry.tone === "warn"
                          ? "text-gyellow-dark"
                          : entry.tone === "ok"
                          ? "text-ggreen-dark"
                          : "text-muted"
                      }`}
                    >
                      {entry.outcome}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-canvas border border-line p-8 text-center text-xs text-muted">
            Run the Verifiable Agent pipeline first to inspect audit flags, action items, and decision trace.
          </div>
        ))}

      {/* TAB 3: APPLICATION READINESS REPORT (explicit formula, non-guarantee disclaimer) */}
      {tab === "report" &&
        (runResult ? (
          <div className="space-y-4">
            <div className="rounded-2xl bg-canvas border border-line m3-elev-1 p-5 sm:p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-gblue-dark">
                    Application Readiness Report
                  </p>
                  <h2 className="text-xl font-bold text-charcoal">
                    {runResult.bundleTitle}
                  </h2>
                  <p className="text-xs text-muted">
                    Task ID: <span className="font-mono">{runResult.taskId}</span> · Generated{" "}
                    {new Date(runResult.completedAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-2 print:hidden shrink-0">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-surface border border-line hover:bg-surface-container text-charcoal cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Print / Save PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setApprovalModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold fs-btn-gradient cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export JSON
                  </button>
                </div>
              </div>

              {/* Explicit Formula-Documented Completeness Counts */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-center">
                {[
                  { label: "Total Req.", val: runResult.readinessSummary.totalRequirements, cls: "fs-tile-blue" },
                  { label: "Verified", val: runResult.readinessSummary.verified, cls: "fs-tile-green" },
                  { label: "Missing", val: runResult.readinessSummary.missing, cls: "bg-gred-soft border border-gred/25" },
                  { label: "Conflicting", val: runResult.readinessSummary.conflict, cls: "bg-gred-soft border border-gred/40" },
                  { label: "Needs Review", val: runResult.readinessSummary.needsReview, cls: "fs-tile-amber" },
                  { label: "Not Applicable", val: runResult.readinessSummary.notApplicable, cls: "bg-surface border border-line" },
                ].map((c) => (
                  <div key={c.label} className={`rounded-2xl p-3 ${c.cls}`}>
                    <p className="text-[11px] font-medium text-ink">{c.label}</p>
                    <p className="text-2xl font-bold text-charcoal tabular-nums mt-0.5">{c.val}</p>
                  </div>
                ))}
              </div>

              {/* Formula & Non-Guarantee Disclaimer */}
              <div className="rounded-xl bg-surface border border-line p-4 space-y-1.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-charcoal">
                    Document Completeness Indicator:{" "}
                    {runResult.readinessSummary.scorePercent !== null
                      ? `${runResult.readinessSummary.scorePercent}%`
                      : "N/A"}
                  </span>
                  <span className="text-muted">
                    {runResult.readinessSummary.docsAnalyzed} doc(s) analyzed ·{" "}
                    {runResult.readinessSummary.docsUnreadableOrPartial} unreadable/partial
                  </span>
                </div>
                <p className="text-ink leading-relaxed">{runResult.readinessSummary.formulaNote}</p>
              </div>

              {/* Extracted Official Deadline */}
              {runResult.compiler.officialDeadline && (
                <div className="rounded-xl bg-gblue-soft border border-gblue/25 px-4 py-3 text-xs flex items-center gap-3">
                  <Calendar className="w-4 h-4 text-gblue-dark shrink-0" />
                  <div>
                    <p className="font-bold text-gblue-deep">
                      Official Deadline: {runResult.compiler.officialDeadline.value}
                    </p>
                    <p className="text-ink">
                      Source: {runResult.compiler.officialDeadline.source.documentName}, p.
                      {runResult.compiler.officialDeadline.source.pageNumber}
                    </p>
                  </div>
                </div>
              )}

              {/* Per-Requirement Status Table */}
              <div className="overflow-x-auto rounded-2xl border border-line">
                <table className="w-full text-xs text-left">
                  <thead className="bg-surface-container text-muted uppercase text-[10px]">
                    <tr>
                      <th className="px-4 py-2.5">Requirement</th>
                      <th className="px-4 py-2.5">Priority</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5">Official Source</th>
                      <th className="px-4 py-2.5">Findings / Rationale</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line bg-canvas">
                    {runResult.compiler.requirements.map((req) => {
                      const st = runResult.validation.requirementStatuses.find(
                        (s) => s.requirementId === req.id
                      );
                      return (
                        <tr key={req.id}>
                          <td className="px-4 py-3 font-semibold text-charcoal">{req.title}</td>
                          <td className="px-4 py-3 text-muted uppercase text-[10px] font-bold">
                            {req.priority}
                          </td>
                          <td className="px-4 py-3 font-bold">
                            <span
                              className={
                                st?.status === "VERIFIED"
                                  ? "text-ggreen-dark"
                                  : st?.status === "MISSING" || st?.status === "CONFLICT"
                                  ? "text-gred-dark"
                                  : "text-gyellow-dark"
                              }
                            >
                              {st?.status ?? "NEEDS_REVIEW"}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono text-[11px] text-muted">
                            {req.source.documentName} p.{req.source.pageNumber}
                          </td>
                          <td className="px-4 py-3 text-ink max-w-md">{st?.rationale}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-canvas border border-line p-8 text-center text-xs text-muted">
            Run the Verifiable Agent pipeline to generate an auditable Application Readiness Report.
          </div>
        ))}

      {/* TAB 4: AGENT ACTIVITY & PRIVACY-SAFE OBSERVABILITY TIMELINE */}
      {tab === "activity" && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-canvas border border-line m3-elev-1 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h3 className="text-sm font-bold text-charcoal flex items-center gap-2">
                  <Activity className="w-4 h-4 text-gblue-dark" />
                  Structured Agent Observability Timeline
                </h3>
                <p className="text-xs text-muted">
                  Operational metadata only — task IDs, agents, stages, concurrency groups, durations, retries, and evidence IDs. Zero raw document contents, secrets, or hidden reasoning.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {liveEvents.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={handleExportTelemetryJson}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-surface border border-line hover:bg-surface-container text-charcoal cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Export JSON
                    </button>
                    <button
                      type="button"
                      onClick={handleClearTelemetry}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-surface border border-line hover:text-gred-dark text-muted cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Clear Telemetry
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Bounded Parallel Execution & Runtime Status Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
              <div className="rounded-xl bg-surface border border-line p-3">
                <span className="text-[10.5px] text-muted block">Parallel Pool</span>
                <span className="font-bold text-charcoal tabular-nums">
                  {runResult
                    ? `Peak ${runResult.parallelStats.peakInFlight} / Max ${runResult.parallelStats.maxConcurrency}`
                    : "Not run yet"}
                </span>
              </div>
              <div className="rounded-xl bg-surface border border-line p-3">
                <span className="text-[10.5px] text-muted block">Docs Mapped in Parallel</span>
                <span className="font-bold text-charcoal tabular-nums">
                  {runResult ? runResult.parallelStats.supportingDocsProcessed : 0}
                </span>
              </div>
              <div className="rounded-xl bg-surface border border-line p-3">
                <span className="text-[10.5px] text-muted block">Retries Executed</span>
                <span className="font-bold text-charcoal tabular-nums">
                  {runResult ? runResult.parallelStats.retriesExecuted : 0}
                </span>
              </div>
              <div className="rounded-xl bg-surface border border-line p-3">
                <span className="text-[10.5px] text-muted block">Cloud Logging</span>
                <span className="font-bold text-charcoal">
                  {runtimeStatus?.gcpConfigured
                    ? "GCP Runtime Active"
                    : "Local Memory (Not GCP)"}
                </span>
              </div>
            </div>

            {liveEvents.length === 0 ? (
              <div className="rounded-xl bg-surface border border-dashed border-line-strong p-8 text-center text-xs text-muted">
                No agent activity recorded in this session yet. Click <strong>Run Verifiable Agent</strong> to emit structured execution events.
              </div>
            ) : (
              <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
                {liveEvents.map((ev) => (
                  <div
                    key={ev.eventId}
                    className="rounded-xl bg-surface border border-line p-3 text-xs space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            ev.status === "completed"
                              ? "bg-ggreen-soft text-ggreen-dark"
                              : ev.status === "warning"
                              ? "bg-gyellow-soft text-gyellow-dark"
                              : ev.status === "error"
                              ? "bg-gred-soft text-gred-dark"
                              : "bg-gblue-soft text-gblue-deep"
                          }`}
                        >
                          {ev.workflowStage}
                        </span>
                        <span className="font-bold text-charcoal">{ev.agentName}</span>
                        <span className="font-mono text-[10px] text-muted">{ev.eventType}</span>
                      </div>
                      <span className="font-mono text-[10px] text-muted tabular-nums">
                        {ev.durationMs}ms · retries:{ev.retryCount}
                        {ev.concurrencyGroup ? ` · ${ev.concurrencyGroup}` : ""}
                      </span>
                    </div>
                    <p className="text-ink">{ev.summary}</p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] font-mono text-muted">
                      <span>task: {ev.taskId}</span>
                      {ev.toolMetadata && <span>meta: {ev.toolMetadata}</span>}
                      {ev.evidenceRefs.length > 0 && (
                        <span>refs: [{ev.evidenceRefs.slice(0, 6).join(", ")}{ev.evidenceRefs.length > 6 ? "…" : ""}]</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: EVALUATION LABORATORY */}
      {tab === "lab" && <EvaluationLabPanel />}

      {/* Human Approval Gate Modal before Export */}
      {approvalModalOpen && runResult && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Human approval before exporting verifiable audit"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim backdrop-blur-[2px]"
          onClick={() => setApprovalModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-3xl bg-canvas border border-line m3-elev-3 p-5 sm:p-6 space-y-4 animate-fs-drawer"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-charcoal">
                Confirm Before Exporting Audit Report
              </h3>
              <p className="text-xs text-muted leading-relaxed">
                FormSaathi AI never submits applications automatically and never alters your source documents. Review what is included before exporting locally.
              </p>
            </div>

            {runResult.planner.blockingReasons.length > 0 && (
              <div className="rounded-xl bg-gred-soft border border-gred/30 p-3 text-xs space-y-1">
                <p className="font-bold text-gred-dark">
                  {runResult.planner.blockingReasons.length} unresolved blocker(s) remain flagged:
                </p>
                <ul className="list-disc pl-4 text-ink space-y-0.5">
                  {runResult.planner.blockingReasons.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="rounded-xl bg-surface border border-line p-3 text-xs space-y-1">
              <p className="font-semibold text-charcoal">Export Summary</p>
              <p className="text-ink">
                {runResult.compiler.requirements.length} requirements · {runResult.mapper.facts.length} facts ·{" "}
                {runResult.verifier.citationChecksValid}/{runResult.verifier.citationChecksTotal} verified citations · Completeness:{" "}
                {runResult.readinessSummary.scorePercent ?? "N/A"}%
              </p>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={userAcknowledgedExport}
                onChange={(e) => setUserAcknowledgedExport(e.target.checked)}
                className="w-4 h-4 mt-0.5 rounded accent-[var(--fs-gblue-btn)] shrink-0"
              />
              <span>
                I have reviewed the Evidence Graph, Readiness Report, and flagged uncertainties, and I approve downloading this audit report locally.
              </span>
            </label>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setApprovalModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-ink hover:bg-surface-container cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!userAcknowledgedExport}
                onClick={handleConfirmExport}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold fs-btn-gradient disabled:opacity-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Approve & Download JSON
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
