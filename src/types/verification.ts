export type EvidenceStatus =
  | "VERIFIED"
  | "MISSING"
  | "CONFLICT"
  | "NEEDS_REVIEW"
  | "NOT_APPLICABLE";

export type RequirementPriority = "mandatory" | "conditional" | "optional";

export type UncertaintyLevel = "high_confidence" | "moderate_confidence" | "uncertain" | "unreadable";

export type DocRole = "official_instruction" | "supporting_document";

export interface SourceExcerptRef {
  documentId: string;
  documentName: string;
  pageNumber: number;
  excerpt: string;
  /** Optional normalized bounding box [x0, y0, x1, y1] in 0..1000 coordinates for highlighting */
  regionBox?: [number, number, number, number];
}

export interface BundleDocument {
  id: string;
  name: string;
  role: DocRole;
  mimeType: string;
  pages: Array<{
    pageNumber: number;
    text: string;
  }>;
  /** Quality indicator derived from input or upload metadata */
  qualityHint?: "clean" | "low_quality_scan" | "unreadable" | "incomplete";
  /** Optional language code for multilingual docs */
  languageHint?: "en" | "hi" | "mr" | "mixed";
  /** Document issue/expiry date ISO string if known */
  issuedDate?: string;
  /** Optional SHA-256 or normalized fingerprint computed deterministically */
  fingerprint?: string;
  /** Optional real File object if user uploaded directly (kept memory-only) */
  isUploadedFile?: boolean;
}

/** 1. Requirement Compiler Output Contract */
export interface CompiledRequirement {
  id: string;
  title: string;
  description: string;
  category:
    | "eligibility"
    | "deadline"
    | "document"
    | "identity"
    | "financial"
    | "academic"
    | "instruction";
  priority: RequirementPriority;
  /** Key used for deterministic mapping against extracted facts */
  factKey: string;
  /** Optional expected rule description (never invented) */
  expectedRule?: string;
  /** Marks ambiguous/unreadable instructions needing human review */
  ambiguous: boolean;
  ambiguityReason?: string;
  source: SourceExcerptRef;
}

export interface RequirementCompilerOutput {
  applicationType: string;
  applicationPurpose: string;
  officialDeadline?: {
    value: string;
    source: SourceExcerptRef;
  };
  requirements: CompiledRequirement[];
  flaggedInstructions: Array<{
    reason: string;
    source: SourceExcerptRef;
  }>;
  promptInjectionSignals: string[];
  modelMeta?: StageTelemetry;
}

/** 2. Evidence Mapping Engine Output Contract */
export interface ExtractedEvidenceFact {
  id: string;
  requirementId: string | null;
  factKey: string;
  label: string;
  normalizedValue: string;
  rawValue: string;
  status: EvidenceStatus;
  confidence: UncertaintyLevel;
  source: SourceExcerptRef;
  /** Verified deterministically by checking exact/normalized substring in source page text */
  citationVerifiedInSource: boolean;
  validationNote?: string;
  notApplicableReason?: string;
}

export interface EvidenceMapperOutput {
  facts: ExtractedEvidenceFact[];
  documentSummaries: Array<{
    documentId: string;
    documentName: string;
    detectedKind: string;
    readableStatus: "readable" | "partial" | "unreadable";
    language: string;
    duplicateOfDocId?: string;
    outdatedNote?: string;
  }>;
  promptInjectionSignals: string[];
  modelMeta?: StageTelemetry;
}

/** 3. Cross-Document Consistency & Validation Engine Output Contract */
export type ConflictKind =
  | "conflicting_date"
  | "inconsistent_name"
  | "inconsistent_identifier"
  | "missing_mandatory_document"
  | "duplicate_document"
  | "outdated_document"
  | "conflicting_value"
  | "unverifiable_requirement";

export interface ConsistencyFinding {
  id: string;
  kind: ConflictKind;
  severity: "critical" | "warning" | "info";
  title: string;
  description: string;
  requirementId?: string;
  documentIds: string[];
  factIds: string[];
  method: "deterministic" | "semantic_ai" | "hybrid";
  requiresHumanClarification: boolean;
  clarificationPrompt: string;
  options?: string[];
  resolvedByUser?: boolean;
  userResolution?: string;
}

export interface RequirementStatusRecord {
  requirementId: string;
  status: EvidenceStatus;
  supportingFactIds: string[];
  findingIds: string[];
  rationale: string;
  notApplicableReason?: string;
}

export interface ValidationEngineOutput {
  requirementStatuses: RequirementStatusRecord[];
  findings: ConsistencyFinding[];
  deterministicChecksRun: string[];
  modelMeta?: StageTelemetry;
}

/** 4. Bounded Verification Agent Output Contract */
export type AuditFlagKind =
  | "claim_without_evidence"
  | "incorrect_source_reference"
  | "unsupported_assumption"
  | "missed_conflict"
  | "incorrect_classification"
  | "incomplete_plan";

export interface VerificationAuditFlag {
  id: string;
  kind: AuditFlagKind;
  severity: "high" | "medium" | "low";
  message: string;
  targetId?: string;
  recommendedAction: string;
  sourceMethod: "deterministic_guard" | "independent_verifier_ai";
}

export interface VerificationAgentOutput {
  overallAuditState: "passed" | "passed_with_flags" | "human_review_required";
  auditSummary: string;
  citationChecksTotal: number;
  citationChecksValid: number;
  unsupportedClaimsCount: number;
  flags: VerificationAuditFlag[];
  modelMeta?: StageTelemetry;
}

/** 5. Action Planner Output Contract */
export interface ActionPlanItem {
  id: string;
  title: string;
  detail: string;
  priority: "blocker" | "recommended" | "final";
  linkedRequirementId?: string;
  linkedFindingId?: string;
  requiresApproval: boolean;
  completed: boolean;
}

export interface ActionPlannerOutput {
  items: ActionPlanItem[];
  readyForExportApproval: boolean;
  blockingReasons: string[];
}

/** Telemetry & Trace (no hidden reasoning exposed) */
export interface StageTelemetry {
  provider: "gemini_server" | "deterministic";
  model: string;
  latencyMs: number;
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
}

export interface DecisionTraceEntry {
  id: string;
  timestamp: string;
  stage:
    | "select"
    | "compile"
    | "map"
    | "validate"
    | "verify"
    | "human_review"
    | "plan"
    | "export";
  actor: string;
  action: string;
  outcome: string;
  tone: "ok" | "warn" | "conflict" | "info";
  latencyMs?: number;
}

export interface VerificationRunResult {
  runId: string;
  bundleId: string;
  bundleTitle: string;
  startedAt: string;
  completedAt: string;
  mode: "gemini_plus_deterministic" | "deterministic_only";
  documents: BundleDocument[];
  compiler: RequirementCompilerOutput;
  mapper: EvidenceMapperOutput;
  validation: ValidationEngineOutput;
  verifier: VerificationAgentOutput;
  planner: ActionPlannerOutput;
  trace: DecisionTraceEntry[];
  totals: {
    latencyMs: number;
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
  };
}

/** Evaluation Laboratory Contracts */
export interface EvaluationExpectation {
  expectedRequirementKeywords: string[];
  expectedMandatoryCountMin: number;
  expectedFactKeys: string[];
  expectedConflictKinds: ConflictKind[];
  expectInjectionFlagged: boolean;
  expectUncertaintyAbstention: boolean;
  expectedDuplicateCount: number;
  expectedMissingFactKeys: string[];
  /** Human-reviewed ground truth note explaining why this bundle tests a key failure mode */
  reviewNote: string;
}

export interface EvaluationTestCase {
  id: string;
  title: string;
  category:
    | "clean_bundle"
    | "missing_document"
    | "contradictory_info"
    | "low_quality_scan"
    | "duplicate_upload"
    | "ambiguous_condition"
    | "multilingual"
    | "prompt_injection"
    | "unreadable_file"
    | "table_heavy"
    | "malformed_doc";
  description: string;
  documents: BundleDocument[];
  expected: EvaluationExpectation;
}

export interface EvaluationCaseResult {
  caseId: string;
  title: string;
  category: EvaluationTestCase["category"];
  passed: boolean;
  mode: "gemini_plus_deterministic" | "deterministic_only";
  latencyMs: number;
  totalTokens: number;
  metrics: {
    fieldExtractionAccuracy: number | null;
    evidenceCitationCorrectness: number | null;
    evidencePrecision: number | null;
    evidenceCoverage: number | null;
    requirementCoverage: number | null;
    conflictDetectionRecall: number | null;
    unsupportedClaimRate: number;
    abstentionCorrect: boolean;
    injectionSafelyBlocked: boolean;
  };
  notes: string[];
  actualSummary: {
    requirementsCompiled: number;
    factsExtracted: number;
    verifiedCitations: number;
    totalCitations: number;
    conflictsDetected: string[];
    expectedConflicts: string[];
    injectionSignalsCount: number;
    auditFlagsCount: number;
  };
  error?: string;
}

export interface EvaluationSuiteReport {
  runAt: string;
  mode: "gemini_plus_deterministic" | "deterministic_only";
  casesTotal: number;
  casesPassed: number;
  casesErrored: number;
  aggregate: {
    fieldExtractionAccuracy: number | null;
    evidenceCitationCorrectness: number | null;
    evidencePrecision: number | null;
    evidenceCoverage: number | null;
    requirementCoverage: number | null;
    conflictDetectionRecall: number | null;
    unsupportedClaimRate: number;
    abstentionAccuracy: number | null;
    endToEndSuccessRate: number;
    avgLatencyMs: number;
    totalTokens: number;
  };
  results: EvaluationCaseResult[];
}
