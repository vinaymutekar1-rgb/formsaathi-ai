import type {
  ActionPlannerOutput,
  BundleDocument,
  ConsistencyFinding,
  DecisionTraceEntry,
  EvidenceMapperOutput,
  ExtractedEvidenceFact,
  RequirementCompilerOutput,
  ValidationEngineOutput,
  VerificationAgentOutput,
  VerificationRunResult,
} from "../types/verification";
import {
  buildActionPlan,
  compileRequirementsDeterministic,
  computeDocFingerprint,
  mapEvidenceDeterministic,
  runConsistencyValidation,
  runVerificationAuditDeterministic,
} from "./verificationEngine";

export type AgentName =
  | "Orchestrator Agent"
  | "Requirement Analyst Agent"
  | "Evidence Mapping Agent"
  | "Consistency Auditor Agent"
  | "Independent Verification Agent"
  | "Action Planner";

export type ObservabilityEventType =
  | "task_created"
  | "document_analysed"
  | "requirements_extracted"
  | "evidence_matched"
  | "consistency_check_completed"
  | "conflict_detected"
  | "verification_succeeded"
  | "verification_flagged"
  | "user_clarification_requested"
  | "retry_attempted"
  | "duplicate_job_prevented"
  | "export_prepared";

export interface AgentObservabilityEvent {
  eventId: string;
  taskId: string;
  agentName: AgentName;
  workflowStage:
    | "UNDERSTAND"
    | "ANALYZE"
    | "PLAN"
    | "REQUEST_INPUT"
    | "VALIDATE"
    | "REVIEW"
    | "EXPORT";
  eventType: ObservabilityEventType;
  status: "started" | "completed" | "warning" | "error" | "skipped";
  timestamp: string;
  durationMs: number;
  concurrencyGroup?: string;
  retryCount: number;
  toolMetadata?: string;
  error?: string;
  /** References IDs only — never raw sensitive document contents or secrets */
  evidenceRefs: string[];
  summary: string;
}

export interface OrchestratorOptions {
  maxConcurrency?: number;
  perTaskTimeoutMs?: number;
  maxRetries?: number;
  onEvent?: (event: AgentObservabilityEvent) => void;
}

// Active job registry to prevent duplicate concurrent executions on the same bundle key
const activeBundleJobs = new Map<string, Promise<OrchestratedVerificationResult>>();

export interface OrchestratedVerificationResult extends VerificationRunResult {
  taskId: string;
  observabilityEvents: AgentObservabilityEvent[];
  parallelStats: {
    maxConcurrency: number;
    supportingDocsProcessed: number;
    peakInFlight: number;
    retriesExecuted: number;
  };
  readinessSummary: {
    totalRequirements: number;
    verified: number;
    missing: number;
    conflict: number;
    needsReview: number;
    notApplicable: number;
    docsAnalyzed: number;
    docsUnreadableOrPartial: number;
    /** Explicit formula-documented indicator; NEVER presented as a guarantee of approval */
    scorePercent: number | null;
    formulaNote: string;
  };
}

function nowIso(): string {
  return new Date().toISOString();
}

function mkEvent(
  taskId: string,
  partial: Omit<AgentObservabilityEvent, "eventId" | "taskId" | "timestamp">
): AgentObservabilityEvent {
  return {
    eventId: `evt-${Math.random().toString(36).slice(2, 9)}-${Date.now().toString(36)}`,
    taskId,
    timestamp: nowIso(),
    ...partial,
  };
}

/**
 * Runs an async task with a hard timeout and bounded retry limit.
 */
async function runWithTimeoutAndRetry<T>(
  fn: () => Promise<T>,
  timeoutMs: number,
  maxRetries: number,
  onRetry: (attempt: number, reason: string) => void
): Promise<{ result: T; retriesUsed: number }> {
  let retriesUsed = 0;
  let lastErr: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const result = await new Promise<T>((resolve, reject) => {
        const timer = setTimeout(() => {
          reject(new Error(`Task timed out after ${timeoutMs}ms`));
        }, timeoutMs);
        fn()
          .then((val) => {
            clearTimeout(timer);
            resolve(val);
          })
          .catch((err) => {
            clearTimeout(timer);
            reject(err);
          });
      });
      return { result, retriesUsed };
    } catch (err) {
      lastErr = err;
      if (attempt < maxRetries) {
        retriesUsed += 1;
        onRetry(retriesUsed, err instanceof Error ? err.message : "Transient error");
        await new Promise((r) => setTimeout(r, 80 * Math.pow(2, attempt)));
      }
    }
  }
  throw lastErr;
}

/**
 * Executes tasks over items with a strict bounded concurrency pool.
 */
async function runBoundedPool<T, R>(
  items: T[],
  maxConcurrency: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<{ results: R[]; peakInFlight: number }> {
  const results = new Array<R>(items.length);
  let nextIdx = 0;
  let inFlight = 0;
  let peakInFlight = 0;

  const runner = async () => {
    while (true) {
      const idx = nextIdx;
      nextIdx += 1;
      if (idx >= items.length) return;
      inFlight += 1;
      if (inFlight > peakInFlight) peakInFlight = inFlight;
      try {
        results[idx] = await worker(items[idx], idx);
      } finally {
        inFlight -= 1;
      }
    }
  };

  const workers = Array.from(
    { length: Math.min(Math.max(1, maxConcurrency), Math.max(1, items.length)) },
    () => runner()
  );
  await Promise.all(workers);
  return { results, peakInFlight };
}

export function computeReadinessSummary(
  documents: BundleDocument[],
  validation: ValidationEngineOutput,
  mapper: EvidenceMapperOutput
): OrchestratedVerificationResult["readinessSummary"] {
  const statuses = validation.requirementStatuses;
  const totalRequirements = statuses.length;
  const verified = statuses.filter((s) => s.status === "VERIFIED").length;
  const missing = statuses.filter((s) => s.status === "MISSING").length;
  const conflict = statuses.filter((s) => s.status === "CONFLICT").length;
  const needsReview = statuses.filter((s) => s.status === "NEEDS_REVIEW").length;
  const notApplicable = statuses.filter((s) => s.status === "NOT_APPLICABLE").length;

  const applicable = totalRequirements - notApplicable;
  const scorePercent =
    applicable > 0 ? Math.round((verified / applicable) * 100) : null;

  const docsUnreadableOrPartial = mapper.documentSummaries.filter(
    (d) => d.readableStatus === "unreadable" || d.readableStatus === "partial"
  ).length;

  return {
    totalRequirements,
    verified,
    missing,
    conflict,
    needsReview,
    notApplicable,
    docsAnalyzed: documents.length,
    docsUnreadableOrPartial,
    scorePercent,
    formulaNote:
      applicable > 0
        ? `Calculated strictly as Verified (${verified}) ÷ Applicable Requirements (${applicable}) = ${scorePercent}%. Excludes ${notApplicable} Not Applicable item(s). This is a documentation completeness check, never a guarantee of eligibility or approval.`
        : "No applicable requirements identified yet.",
  };
}

/**
 * Orchestrator Agent — Coordinates the 5 bounded logical agents with:
 * - Bounded parallel Evidence Mapping across supporting documents
 * - Strict dependency ordering (Compile -> Parallel Map -> Audit -> Verify -> Plan)
 * - Timeout, retry limit, error recovery & duplicate-job protection
 * - Privacy-safe structured observability event stream (zero PII/secrets/CoT)
 */
export async function orchestrateVerifiableAnalysis(
  bundleId: string,
  bundleTitle: string,
  documents: BundleDocument[],
  options: OrchestratorOptions = {}
): Promise<OrchestratedVerificationResult> {
  const dedupeKey = `${bundleId}:${documents.map((d) => d.id).sort().join(",")}`;
  const existing = activeBundleJobs.get(dedupeKey);
  if (existing) {
    return existing;
  }

  const jobPromise = executeOrchestratedPipeline(bundleId, bundleTitle, documents, options);
  activeBundleJobs.set(dedupeKey, jobPromise);
  try {
    return await jobPromise;
  } finally {
    activeBundleJobs.delete(dedupeKey);
  }
}

async function executeOrchestratedPipeline(
  bundleId: string,
  bundleTitle: string,
  documents: BundleDocument[],
  options: OrchestratorOptions
): Promise<OrchestratedVerificationResult> {
  const maxConcurrency = Math.min(Math.max(options.maxConcurrency ?? 3, 1), 6);
  const perTaskTimeoutMs = options.perTaskTimeoutMs ?? 8000;
  const maxRetries = options.maxRetries ?? 2;

  const taskId = `task-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const startedAt = nowIso();
  const events: AgentObservabilityEvent[] = [];
  let retriesExecuted = 0;

  const emit = (evt: Omit<AgentObservabilityEvent, "eventId" | "taskId" | "timestamp">) => {
    const full = mkEvent(taskId, evt);
    events.push(full);
    options.onEvent?.(full);
  };

  const docsWithFp = documents.map((d) => ({
    ...d,
    fingerprint: d.fingerprint || computeDocFingerprint(d),
  }));

  emit({
    agentName: "Orchestrator Agent",
    workflowStage: "UNDERSTAND",
    eventType: "task_created",
    status: "started",
    durationMs: 0,
    retryCount: 0,
    toolMetadata: `maxConcurrency=${maxConcurrency}, timeoutMs=${perTaskTimeoutMs}, maxRetries=${maxRetries}`,
    evidenceRefs: docsWithFp.map((d) => d.id),
    summary: `Orchestrating analysis of ${docsWithFp.length} document(s) for "${bundleTitle}".`,
  });

  // STAGE 1: Requirement Analyst Agent (runs on official guidelines)
  const tCompile = performance.now();
  const { result: compiler, retriesUsed: rCompile } = await runWithTimeoutAndRetry<RequirementCompilerOutput>(
    async () => compileRequirementsDeterministic(docsWithFp),
    perTaskTimeoutMs,
    maxRetries,
    (attempt, reason) => {
      retriesExecuted += 1;
      emit({
        agentName: "Requirement Analyst Agent",
        workflowStage: "UNDERSTAND",
        eventType: "retry_attempted",
        status: "warning",
        durationMs: 0,
        retryCount: attempt,
        error: reason,
        evidenceRefs: [],
        summary: `Retry #${attempt} for requirement compilation.`,
      });
    }
  );
  emit({
    agentName: "Requirement Analyst Agent",
    workflowStage: "ANALYZE",
    eventType: "requirements_extracted",
    status: compiler.flaggedInstructions.length > 0 ? "warning" : "completed",
    durationMs: Math.max(1, Math.round(performance.now() - tCompile)),
    retryCount: rCompile,
    toolMetadata: compiler.modelMeta?.model,
    evidenceRefs: compiler.requirements.map((r) => r.id),
    summary: `Compiled ${compiler.requirements.length} requirement(s), ${compiler.flaggedInstructions.length} ambiguous instruction(s), ${compiler.promptInjectionSignals.length} safety signal(s).`,
  });

  // STAGE 2: Evidence Mapping Agent — BOUNDED PARALLEL execution per supporting document
  const supportingDocs = docsWithFp.filter((d) => d.role === "supporting_document");
  const officialDocs = docsWithFp.filter((d) => d.role === "official_instruction");
  const parallelTargets = supportingDocs.length > 0 ? supportingDocs : docsWithFp;

  const { results: perDocMaps, peakInFlight } = await runBoundedPool(
    parallelTargets,
    maxConcurrency,
    async (doc, idx) => {
      const tDoc = performance.now();
      const singleSet = [...officialDocs, doc];
      const { result: partialMap, retriesUsed } = await runWithTimeoutAndRetry<EvidenceMapperOutput>(
        async () => mapEvidenceDeterministic(singleSet, compiler),
        perTaskTimeoutMs,
        maxRetries,
        (attempt, reason) => {
          retriesExecuted += 1;
          emit({
            agentName: "Evidence Mapping Agent",
            workflowStage: "ANALYZE",
            eventType: "retry_attempted",
            status: "warning",
            durationMs: 0,
            concurrencyGroup: "parallel-doc-map",
            retryCount: attempt,
            error: reason,
            evidenceRefs: [doc.id],
            summary: `Retry #${attempt} mapping document ${doc.id}.`,
          });
        }
      );

      // Keep only facts sourced from this worker's document for deterministic deduplicated merge
      const ownFacts = partialMap.facts.filter((f) => f.source.documentId === doc.id);
      const ownSummary = partialMap.documentSummaries.find((s) => s.documentId === doc.id);

      emit({
        agentName: "Evidence Mapping Agent",
        workflowStage: "ANALYZE",
        eventType: "document_analysed",
        status: ownSummary?.readableStatus === "unreadable" ? "warning" : "completed",
        durationMs: Math.max(1, Math.round(performance.now() - tDoc)),
        concurrencyGroup: `parallel-doc-map#${idx + 1}`,
        retryCount: retriesUsed,
        toolMetadata: `docRole=${doc.role}, readable=${ownSummary?.readableStatus ?? "unknown"}`,
        evidenceRefs: [doc.id, ...ownFacts.map((f) => f.id)],
        summary: `Mapped ${ownFacts.length} fact(s) from "${doc.name}" (${ownSummary?.readableStatus ?? "readable"}).`,
      });

      return { doc, ownFacts, ownSummary, injections: partialMap.promptInjectionSignals };
    }
  );

  // Deterministic Merge: recompute global duplicate fingerprints across ALL docs + assign stable unique fact IDs
  const fullMapperBaseline = mapEvidenceDeterministic(docsWithFp, compiler);
  const mergedFacts: ExtractedEvidenceFact[] = [];
  for (const item of perDocMaps) {
    for (const f of item.ownFacts) {
      mergedFacts.push({ ...f, id: `fact-${mergedFacts.length + 1}` });
    }
  }
  const mapper: EvidenceMapperOutput = {
    ...fullMapperBaseline,
    facts: mergedFacts.length > 0 ? mergedFacts : fullMapperBaseline.facts,
    promptInjectionSignals: Array.from(
      new Set([
        ...fullMapperBaseline.promptInjectionSignals,
        ...perDocMaps.flatMap((m) => m.injections),
      ])
    ),
  };

  emit({
    agentName: "Orchestrator Agent",
    workflowStage: "PLAN",
    eventType: "evidence_matched",
    status: "completed",
    durationMs: 1,
    retryCount: 0,
    toolMetadata: `peakInFlight=${peakInFlight}`,
    evidenceRefs: mapper.facts.map((f) => f.id),
    summary: `Merged ${mapper.facts.length} evidence fact(s) deterministically from ${parallelTargets.length} parallel worker(s) (peak concurrency ${peakInFlight}).`,
  });

  // STAGE 3: Consistency Auditor Agent (depends on Stage 1 + Stage 2)
  const tVal = performance.now();
  const validation: ValidationEngineOutput = runConsistencyValidation(docsWithFp, compiler, mapper);
  const criticalFindings: ConsistencyFinding[] = validation.findings.filter(
    (f) => f.severity === "critical"
  );
  emit({
    agentName: "Consistency Auditor Agent",
    workflowStage: "VALIDATE",
    eventType: criticalFindings.length > 0 ? "conflict_detected" : "consistency_check_completed",
    status: criticalFindings.length > 0 ? "warning" : "completed",
    durationMs: Math.max(1, Math.round(performance.now() - tVal)),
    retryCount: 0,
    toolMetadata: `checks=${validation.deterministicChecksRun.length}`,
    evidenceRefs: validation.findings.map((f) => f.id),
    summary: `Completed ${validation.deterministicChecksRun.length} exact checks: ${validation.findings.length} finding(s) (${criticalFindings.length} critical).`,
  });

  // STAGE 4: Independent Verification Agent (audits claims & citations)
  const tVer = performance.now();
  const verifier: VerificationAgentOutput = runVerificationAuditDeterministic(
    docsWithFp,
    compiler,
    mapper,
    validation
  );
  emit({
    agentName: "Independent Verification Agent",
    workflowStage: "REVIEW",
    eventType:
      verifier.overallAuditState === "passed"
        ? "verification_succeeded"
        : "verification_flagged",
    status: verifier.overallAuditState === "passed" ? "completed" : "warning",
    durationMs: Math.max(1, Math.round(performance.now() - tVer)),
    retryCount: 0,
    toolMetadata: `citations=${verifier.citationChecksValid}/${verifier.citationChecksTotal}`,
    evidenceRefs: verifier.flags.map((f) => f.id),
    summary: verifier.auditSummary,
  });

  // STAGE 5: Action Planner & Human Approval Gate
  const planner: ActionPlannerOutput = buildActionPlan(compiler, validation, verifier);
  if (planner.blockingReasons.length > 0) {
    emit({
      agentName: "Orchestrator Agent",
      workflowStage: "REQUEST_INPUT",
      eventType: "user_clarification_requested",
      status: "warning",
      durationMs: 0,
      retryCount: 0,
      evidenceRefs: planner.items.filter((i) => i.priority === "blocker").map((i) => i.id),
      summary: `Paused for human review: ${planner.blockingReasons.length} blocker(s) require user resolution before export.`,
    });
  } else {
    emit({
      agentName: "Action Planner",
      workflowStage: "EXPORT",
      eventType: "export_prepared",
      status: "completed",
      durationMs: 0,
      retryCount: 0,
      evidenceRefs: planner.items.map((i) => i.id),
      summary: "All requirements ready for final human review and export approval.",
    });
  }

  const trace: DecisionTraceEntry[] = events.map((ev) => ({
    id: ev.eventId,
    timestamp: ev.timestamp,
    stage:
      ev.workflowStage === "UNDERSTAND"
        ? "select"
        : ev.workflowStage === "ANALYZE"
        ? "map"
        : ev.workflowStage === "VALIDATE"
        ? "validate"
        : ev.workflowStage === "REVIEW"
        ? "verify"
        : ev.workflowStage === "REQUEST_INPUT"
        ? "human_review"
        : ev.workflowStage === "EXPORT"
        ? "export"
        : "plan",
    actor: ev.agentName,
    action: `${ev.eventType.replace(/_/g, " ")}${ev.concurrencyGroup ? ` [${ev.concurrencyGroup}]` : ""}`,
    outcome: ev.summary,
    tone:
      ev.status === "error" || ev.eventType === "conflict_detected"
        ? "conflict"
        : ev.status === "warning"
        ? "warn"
        : ev.status === "completed"
        ? "ok"
        : "info",
    latencyMs: ev.durationMs,
  }));

  const readinessSummary = computeReadinessSummary(docsWithFp, validation, mapper);
  const totalLatency = events.reduce((s, e) => s + e.durationMs, 0);

  return {
    runId: taskId,
    taskId,
    bundleId,
    bundleTitle,
    startedAt,
    completedAt: nowIso(),
    mode: "deterministic_only",
    documents: docsWithFp,
    compiler,
    mapper,
    validation,
    verifier,
    planner,
    trace,
    observabilityEvents: events,
    parallelStats: {
      maxConcurrency,
      supportingDocsProcessed: parallelTargets.length,
      peakInFlight,
      retriesExecuted,
    },
    readinessSummary,
    totals: {
      latencyMs: totalLatency,
      inputTokens: 0,
      outputTokens: 0,
      totalTokens: 0,
    },
  };
}
