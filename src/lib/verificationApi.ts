import type {
  BundleDocument,
  ConsistencyFinding,
  VerificationAuditFlag,
} from "../types/verification";
import {
  orchestrateVerifiableAnalysis,
  type AgentObservabilityEvent,
  type OrchestratedVerificationResult,
  type OrchestratorOptions,
} from "./agentOrchestrator";
import { getCurrentIdToken } from "./firebase";
import { buildActionPlan } from "./verificationEngine";

export interface SemanticAuditResponse {
  model: string;
  latencyMs: number;
  usage: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
  };
  semanticFindings: ConsistencyFinding[];
  verifierFlags: VerificationAuditFlag[];
  auditSummary: string;
  promptInjectionSignals: string[];
}

export interface RuntimeStatusResponse {
  gcpConfigured: boolean;
  service: string;
  structuredLogging: boolean;
  modelConfigured: boolean;
}

export async function fetchVerifyRuntimeStatus(): Promise<RuntimeStatusResponse> {
  const res = await fetch("/api/verify/runtime-status");
  if (!res.ok) {
    throw new Error("Could not fetch runtime status.");
  }
  return (await res.json()) as RuntimeStatusResponse;
}

export async function runSemanticAuditApi(
  bundleId: string,
  bundleTitle: string,
  documents: BundleDocument[]
): Promise<SemanticAuditResponse> {
  const token = await getCurrentIdToken();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch("/api/verify/semantic-audit", {
    method: "POST",
    headers,
    body: JSON.stringify({
      bundleId,
      bundleTitle,
      documents: documents.map((d) => ({
        id: d.id,
        name: d.name,
        role: d.role,
        mimeType: d.mimeType,
        qualityHint: d.qualityHint,
        languageHint: d.languageHint,
        issuedDate: d.issuedDate,
        pages: d.pages,
      })),
    }),
  });

  const payload = (await response.json().catch(() => ({}))) as SemanticAuditResponse & {
    error?: string;
  };
  if (!response.ok) {
    throw new Error(payload.error || "Semantic verification audit failed.");
  }
  return payload;
}

export async function extractDocumentTextApi(file: File): Promise<{
  mimeType: string;
  qualityHint: "clean" | "low_quality_scan" | "unreadable" | "incomplete";
  pages: Array<{ pageNumber: number; text: string }>;
  latencyMs: number;
  model: string;
}> {
  const form = new FormData();
  form.append("file", file);
  const token = await getCurrentIdToken();
  const response = await fetch("/api/verify/extract-doc-text", {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: form,
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error || "Could not extract text from uploaded file.");
  }
  return payload;
}

/**
 * Runs the orchestrated multi-agent pipeline (bounded parallel evidence mapping +
 * exact checks + independent guard), then augments with real server-side Gemini
 * semantic audit & independent verifier agent. Never fabricates AI responses:
 * throws if the Gemini call fails so the UI reports the real error transparently.
 */
export async function runFullHybridVerification(
  bundleId: string,
  bundleTitle: string,
  documents: BundleDocument[],
  options: OrchestratorOptions = {}
): Promise<OrchestratedVerificationResult> {
  const base = await orchestrateVerifiableAnalysis(bundleId, bundleTitle, documents, options);
  const semantic = await runSemanticAuditApi(bundleId, bundleTitle, documents);

  const mergedFindings = [
    ...base.validation.findings,
    ...semantic.semanticFindings.filter(
      (sf) =>
        !base.validation.findings.some(
          (bf) => bf.kind === sf.kind && bf.title.toLowerCase() === sf.title.toLowerCase()
        )
    ),
  ];

  const mergedFlags = [...base.verifier.flags, ...semantic.verifierFlags];
  const mergedInjections = Array.from(
    new Set([
      ...base.mapper.promptInjectionSignals,
      ...semantic.promptInjectionSignals,
    ])
  );

  const nextValidation = {
    ...base.validation,
    findings: mergedFindings,
    modelMeta: {
      provider: "gemini_server" as const,
      model: semantic.model,
      latencyMs: semantic.latencyMs,
      inputTokens: semantic.usage.inputTokens,
      outputTokens: semantic.usage.outputTokens,
      totalTokens: semantic.usage.totalTokens,
    },
  };

  const nextVerifier = {
    ...base.verifier,
    flags: mergedFlags,
    auditSummary: semantic.auditSummary
      ? `${base.verifier.auditSummary} AI Auditor: ${semantic.auditSummary}`
      : base.verifier.auditSummary,
    overallAuditState:
      mergedFlags.some((f) => f.severity === "high") ||
      mergedFindings.some((f) => f.severity === "critical")
        ? ("human_review_required" as const)
        : mergedFlags.length > 0
        ? ("passed_with_flags" as const)
        : ("passed" as const),
    modelMeta: {
      provider: "gemini_server" as const,
      model: semantic.model,
      latencyMs: semantic.latencyMs,
      inputTokens: semantic.usage.inputTokens,
      outputTokens: semantic.usage.outputTokens,
      totalTokens: semantic.usage.totalTokens,
    },
  };

  const nextPlanner = buildActionPlan(base.compiler, nextValidation, nextVerifier);

  const aiObsEvent: AgentObservabilityEvent = {
    eventId: `evt-ai-${Date.now().toString(36)}`,
    taskId: base.taskId,
    agentName: "Independent Verification Agent",
    workflowStage: "REVIEW",
    eventType: semantic.verifierFlags.length > 0 ? "verification_flagged" : "verification_succeeded",
    status: semantic.verifierFlags.length > 0 ? "warning" : "completed",
    timestamp: new Date().toISOString(),
    durationMs: semantic.latencyMs,
    retryCount: 0,
    toolMetadata: `model=${semantic.model}, tokens=${semantic.usage.totalTokens}`,
    evidenceRefs: [...semantic.semanticFindings.map((f) => f.id), ...semantic.verifierFlags.map((f) => f.id)],
    summary: `Server Gemini semantic audit completed: ${semantic.semanticFindings.length} note(s), ${semantic.verifierFlags.length} verifier flag(s).`,
  };
  options.onEvent?.(aiObsEvent);

  return {
    ...base,
    mode: "gemini_plus_deterministic",
    mapper: {
      ...base.mapper,
      promptInjectionSignals: mergedInjections,
    },
    validation: nextValidation,
    verifier: nextVerifier,
    planner: nextPlanner,
    observabilityEvents: [...base.observabilityEvents, aiObsEvent],
    trace: [
      ...base.trace,
      {
        id: "tr-ai-audit",
        timestamp: aiObsEvent.timestamp,
        stage: "verify",
        actor: `Gemini Verifier (${semantic.model})`,
        action: `Independent semantic audit (${semantic.usage.totalTokens} tokens, ${semantic.latencyMs}ms)`,
        outcome: `${semantic.semanticFindings.length} semantic note(s), ${semantic.verifierFlags.length} verifier flag(s)`,
        tone: semantic.verifierFlags.length > 0 ? "warn" : "ok",
        latencyMs: semantic.latencyMs,
      },
    ],
    totals: {
      latencyMs: base.totals.latencyMs + semantic.latencyMs,
      inputTokens: semantic.usage.inputTokens,
      outputTokens: semantic.usage.outputTokens,
      totalTokens: semantic.usage.totalTokens,
    },
  };
}
