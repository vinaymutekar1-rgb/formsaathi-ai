export type SupportedLanguage = "en" | "hi" | "mr";

export type DocumentType =
  | "application_form"
  | "scholarship_form"
  | "offer_letter"
  | "internship_letter"
  | "admission_document"
  | "certificate"
  | "other_document";

export type AgentStage =
  | "UNDERSTAND"
  | "ANALYZE"
  | "PLAN"
  | "REQUEST_INPUT"
  | "EXECUTE"
  | "VALIDATE"
  | "REVIEW"
  | "EXPORT";

export type SpecialistAgentId =
  | "analyst"
  | "eligibility"
  | "deadline"
  | "validation"
  | "reviewer";

export interface SpecialistFinding {
  title: string;
  status: "verified" | "satisfied" | "missing" | "attention" | "conflict" | "pending";
  detail: string;
  evidenceQuote: string;
  reference: string;
  recommendedAction: string;
}

export interface SpecialistAgentReport {
  agentId: SpecialistAgentId;
  agentName: string;
  status: "completed" | "needs_input" | "blocked";
  summary: string;
  reasoning: string;
  confidence: "high" | "medium" | "low";
  findings: SpecialistFinding[];
  disclaimer: string;
  completedAt: number;
}

export interface MissionControlResponse {
  orchestratedAt: number;
  reports: SpecialistAgentReport[];
  errors: Array<{ agentId: string; message: string }>;
}

export type XRayCategory =
  | "clause"
  | "date"
  | "financial"
  | "condition"
  | "missing"
  | "unusual"
  | "conflict"
  | "document_required"
  | "action";

export interface XRayFinding {
  id: string;
  category: XRayCategory;
  title: string;
  simpleExplanation: string;
  importance: "high" | "medium" | "low";
  originalEvidence: string;
  reference: string;
  recommendedNextStep: string;
  confidence: "high" | "medium" | "uncertain";
}

export interface XRayResult {
  overview: string;
  findings: XRayFinding[];
  disclaimer: string;
}

export interface CopilotGroundingSource {
  sourceType:
    | "document_verified"
    | "user_supplied"
    | "memory_vault"
    | "ai_suggestion"
    | "missing_uncertain";
  label: string;
  excerpt: string;
}

export interface AgentPlanStep {
  stepId: string;
  stage: AgentStage;
  title: string;
  reason: string;
  requiresApproval: boolean;
}

export interface TimelineEvent {
  date: string;
  title: string;
  category: "deadline" | "joining" | "issued" | "verification" | "milestone";
  sourceQuote: string;
  urgency: "high" | "medium" | "low";
}

export interface LifeEventReminder {
  id: string;
  dateText: string;
  title: string;
  note: string;
  acknowledged: boolean;
}

export interface PrivacyFinding {
  id: string;
  category: "phone" | "email" | "gov_id" | "bank_account" | "address" | "personal_name";
  label: string;
  value: string;
  maskedPreview: string;
  source: string;
  severity: "high" | "medium";
}

export interface ReadinessFactor {
  id: string;
  label: string;
  earned: number;
  max: number;
  status: "complete" | "partial" | "missing";
  detail: string;
  rule: string;
}

export interface ReadinessAssessment {
  score: number;
  label: string;
  factors: ReadinessFactor[];
  completedItems: string[];
  missingItems: string[];
  clarificationItems: string[];
  nextActions: string[];
  methodologyNote: string;
}

export interface SmartChecklistItem {
  id: string;
  item: string;
  category: "document" | "action" | "verify";
  required: boolean;
  sourceNote: string;
}

export type WorkflowStep = "upload" | "extract" | "complete" | "review";

export type FieldInputType =
  | "text"
  | "textarea"
  | "date"
  | "email"
  | "tel"
  | "number"
  | "select"
  | "radio"
  | "checkbox"
  | "address"
  | "id_number"
  | "currency"
  | "signature_note";

export interface FormSection {
  id: string;
  title: string;
  description: string;
}

export interface FormField {
  id: string;
  sectionId: string;
  label: string;
  inputType: FieldInputType;
  required: boolean;
  originalInstruction: string;
  formatHint: string;
  options: string[];
  pageNumber: number;
}

export interface CompensationComponent {
  label: string;
  amount: string;
  frequency: string;
  notes: string;
}

export interface ClarificationItem {
  topic: string;
  detail: string;
  suggestedQuestion: string;
  severity: "attention" | "info";
}

export interface SectionSummaryItem {
  title: string;
  summary: string;
  keyPoints: string[];
}

export interface OfferLetterAnalysis {
  employerName: string;
  candidateName: string;
  jobTitle: string;
  department: string;
  workLocation: string;
  offerDate: string;
  joiningDate: string;
  compensationDetails: string;
  compensationComponents: CompensationComponent[];
  probationPeriod: string;
  workingHours: string;
  noticePeriod: string;
  benefits: string[];
  requiredDocuments: string[];
  importantConditions: string[];
  deadlines: string[];
  clarificationsNeeded: ClarificationItem[];
  sectionBreakdown: SectionSummaryItem[];
}

export interface GeneralDocumentAnalysis {
  documentCategory: string;
  keyFacts: Array<{ label: string; value: string }>;
  actionItems: string[];
  sectionBreakdown: SectionSummaryItem[];
  supportedTypesNote: string;
}

export interface TranslatedAnalysisBundle {
  language: SupportedLanguage;
  summary: string;
  sections: SectionSummaryItem[];
  clarifications: ClarificationItem[];
  actionItems: string[];
}

export interface ExtractedForm {
  documentType: DocumentType;
  documentTypeLabel: string;
  readabilityNote: string;
  formTitle: string;
  formType: string;
  issuer: string;
  summary: string;
  detectedLanguage: string;
  estimatedTimeMinutes: number;
  warnings: string[];
  promptInjectionSignals: string[];
  agentPlan: AgentPlanStep[];
  timelineEvents: TimelineEvent[];
  smartChecklist: SmartChecklistItem[];
  sections: FormSection[];
  fields: FormField[];
  offerLetterAnalysis: OfferLetterAnalysis | null;
  generalDocumentAnalysis: GeneralDocumentAnalysis | null;
}

export interface FieldExplanation {
  fieldId: string;
  translatedLabel: string;
  simpleExplanation: string;
  whyNeeded: string;
  exampleFormat: string;
  commonMistake: string;
}

export interface LocalizedExplanationBundle {
  language: SupportedLanguage;
  formSummaryLocalized: string;
  items: FieldExplanation[];
}

export interface ValidationIssue {
  fieldId: string;
  severity: "error" | "warning";
  category: "missing" | "format" | "unclear" | "incomplete";
  message: string;
  suggestion: string;
  source?: "local" | "ai";
}

export interface ValidationResult {
  overallSummary: string;
  issues: ValidationIssue[];
  checkedAt: number;
}

export interface UploadedDocumentMeta {
  name: string;
  size: number;
  type: "application/pdf" | "image/jpeg" | "image/png";
  previewUrl: string;
  isSample?: boolean;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  groundingSources?: CopilotGroundingSource[];
  timestamp: number;
}

export interface IntelligenceResult {
  mode: "eli15" | "clause_detective" | "truth_check";
  headline: string;
  plainExplanation: string;
  items: Array<{
    title: string;
    status: "verified" | "needs_review" | "missing_evidence" | "attention" | "info";
    detail: string;
    sourceQuote: string;
    suggestedQuestion: string;
  }>;
  disclaimer: string;
}

export interface DocumentCompareResult {
  overview: string;
  similarities: string[];
  differences: Array<{
    aspect: string;
    category?: "value_change" | "date_conflict" | "condition" | "missing_info" | "general";
    docAValue: string;
    docBValue: string;
    factualNote?: string;
    aiInterpretation?: string;
    note?: string;
  }>;
  missingInfo?: string[];
  conflictingDates?: string[];
  questionsToAsk: string[];
  disclaimer: string;
}

export interface SessionDocumentRecord {
  id: string;
  title: string;
  documentType: DocumentType;
  documentTypeLabel: string;
  issuer: string;
  summary: string;
  snapshot: string;
  extractedAt: number;
}

export interface MemoryVaultEntry {
  id: string;
  category: "education" | "skills" | "experience" | "projects" | "approved_answer";
  label: string;
  value: string;
  updatedAt: number;
}

export interface QuestHistoryItem {
  missionId: string;
  title: string;
  unlockedAt: number;
}

export interface QuestProgress {
  completedMissions: string[];
  xp: number;
  quizSolved: boolean;
  dailyDate?: string;
  dailyCompleted?: boolean;
  history?: QuestHistoryItem[];
}

export interface MemoryVaultData {
  entries: MemoryVaultEntry[];
  preferredLanguage: SupportedLanguage;
  accessibilityMode: boolean;
  quest: QuestProgress;
}

export function isFormDocument(docType: DocumentType | null | undefined): boolean {
  return docType === "application_form" || docType === "scholarship_form";
}

export function isOfferDocument(docType: DocumentType | null | undefined): boolean {
  return docType === "offer_letter" || docType === "internship_letter";
}

export function buildDocumentSnapshot(doc: ExtractedForm): string {
  const parts: string[] = [
    `Title: ${doc.formTitle}`,
    `Type: ${doc.documentTypeLabel}`,
    `Issuer: ${doc.issuer}`,
    `Summary: ${doc.summary}`,
  ];
  if (doc.offerLetterAnalysis) {
    const o = doc.offerLetterAnalysis;
    parts.push(
      `Employer: ${o.employerName}`,
      `Candidate: ${o.candidateName}`,
      `Job Title: ${o.jobTitle}`,
      `Department: ${o.department}`,
      `Location: ${o.workLocation}`,
      `Offer Date: ${o.offerDate}`,
      `Joining Date: ${o.joiningDate}`,
      `Compensation: ${o.compensationDetails}`,
      `Probation: ${o.probationPeriod}`,
      `Working Hours: ${o.workingHours}`,
      `Notice Period: ${o.noticePeriod}`
    );
    if (o.compensationComponents.length > 0) {
      parts.push(
        "Compensation Breakdown: " +
          o.compensationComponents.map((c) => `${c.label}: ${c.amount} ${c.frequency} (${c.notes})`).join("; ")
      );
    }
    if (o.benefits.length > 0) parts.push("Benefits: " + o.benefits.join("; "));
    if (o.requiredDocuments.length > 0) parts.push("Required Documents: " + o.requiredDocuments.join("; "));
    if (o.importantConditions.length > 0) parts.push("Conditions: " + o.importantConditions.join("; "));
    if (o.deadlines.length > 0) parts.push("Deadlines: " + o.deadlines.join("; "));
    if (o.sectionBreakdown.length > 0) {
      parts.push(
        "Sections: " +
          o.sectionBreakdown.map((s) => `${s.title}: ${s.summary} [${s.keyPoints.join(" / ")}]`).join(" | ")
      );
    }
  } else if (doc.generalDocumentAnalysis) {
    const g = doc.generalDocumentAnalysis;
    parts.push(`Category: ${g.documentCategory}`);
    if (g.keyFacts.length > 0) {
      parts.push("Key Facts: " + g.keyFacts.map((f) => `${f.label}: ${f.value}`).join("; "));
    }
    if (g.actionItems.length > 0) parts.push("Actions: " + g.actionItems.join("; "));
    if (g.sectionBreakdown.length > 0) {
      parts.push(
        "Sections: " +
          g.sectionBreakdown.map((s) => `${s.title}: ${s.summary} [${s.keyPoints.join(" / ")}]`).join(" | ")
      );
    }
  } else if (doc.fields.length > 0) {
    parts.push(
      "Fields: " +
        doc.fields
          .map(
            (f) =>
              `${f.label} (${f.inputType}, ${f.required ? "required" : "optional"}${
                f.originalInstruction ? `, note: ${f.originalInstruction}` : ""
              })`
          )
          .join("; ")
    );
  }
  if (doc.timelineEvents.length > 0) {
    parts.push(
      "Timeline: " +
        doc.timelineEvents.map((t) => `${t.date} - ${t.title} ("${t.sourceQuote}")`).join("; ")
    );
  }
  return parts.join("\n").slice(0, 11000);
}

// === FormSaathi AI 3.1 Types ===

export interface AutofillSourceItem {
  sourceId: string;
  sourceType: "memory_vault" | "session_document";
  sourceLabel: string;
  category: string;
  label: string;
  value: string;
}

export interface AutofillSuggestion {
  fieldId: string;
  fieldLabel: string;
  sourceId: string;
  sourceType: "memory_vault" | "session_document";
  sourceLabel: string;
  suggestedValue: string;
  confidence: "high" | "medium" | "low";
  reason: string;
  ambiguous: boolean;
  existingValue: string;
}

export interface AutofillResponse {
  suggestions: AutofillSuggestion[];
  missingFieldIds: string[];
  note: string;
  mode: "local_plus_ai" | "local_only";
}

export type CompatibilityCheckStatus = "passed" | "failed" | "warning" | "missing";

export interface CompatibilityCheck {
  id: string;
  category:
    | "required_field"
    | "format"
    | "length"
    | "attachment"
    | "file_rule"
    | "consistency";
  title: string;
  status: CompatibilityCheckStatus;
  detail: string;
  recommendation: string;
  sourceRule: string;
  fieldId?: string;
  checklistId?: string;
}

export interface CompatibilityReport {
  checkedAt: number;
  passedCount: number;
  failedCount: number;
  warningCount: number;
  missingCount: number;
  extractedConstraints: string[];
  checks: CompatibilityCheck[];
}

export type ApplicationStage =
  | "DRAFT"
  | "DOCUMENT_PREPARATION"
  | "READY_FOR_REVIEW"
  | "USER_CONFIRMED_SUBMISSION"
  | "UNDER_REVIEW"
  | "INTERVIEW_NEXT_STAGE"
  | "COMPLETED";

export type ApplicationCategory =
  | "internship"
  | "scholarship"
  | "college_admission"
  | "job"
  | "competition"
  | "certification";

export interface ApplicationMilestone {
  id: string;
  title: string;
  dateText: string;
  done: boolean;
}

export interface ApplicationHistoryEntry {
  id: string;
  timestamp: number;
  event: string;
  userConfirmed: boolean;
}

export interface ApplicationAttachmentRef {
  id: string;
  name: string;
  documentType: string;
  addedAt: number;
}

export interface ApplicationJourneyRecord {
  id: string;
  title: string;
  organization: string;
  category: ApplicationCategory;
  stage: ApplicationStage;
  submissionDate?: string;
  portalUrl?: string;
  notes: string;
  archived: boolean;
  attachments: ApplicationAttachmentRef[];
  milestones: ApplicationMilestone[];
  history: ApplicationHistoryEntry[];
  createdAt: number;
  updatedAt: number;
}

export type WatermarkPosition = "center" | "diagonal_tile" | "top_right" | "bottom_center";

export interface WatermarkConfig {
  enabled: boolean;
  text: string;
  position: WatermarkPosition;
  opacity: number; // 0.08 - 0.40
  rotation: number; // -60 - 60
  fontSize: number; // 14 - 64
}

export interface OfflineDraftSnapshot {
  id: "active_draft";
  savedAt: number;
  doc: ExtractedForm;
  answers: Record<string, string>;
  checkedChecklistIds: string[];
  planApproved: boolean;
  activeFieldId: string;
  language: SupportedLanguage;
}

export interface QueuedOperation {
  id: string;
  dedupeKey: string;
  kind: "explain" | "validate" | "translate_analysis" | "xray";
  label: string;
  createdAt: number;
  attempts: number;
  lastError?: string;
}

export interface TranslationTermItem {
  originalTerm: string;
  translatedTerm: string;
  simpleMeaning: string;
  exampleContext: string;
}

export interface FormTranslatorResult {
  language: SupportedLanguage;
  instructionsTranslation: string;
  instructionsSimpleExplanation: string;
  fieldTranslations: Array<{
    fieldId: string;
    originalLabel: string;
    translatedLabel: string;
    simpleExplanation: string;
  }>;
  terminology: TranslationTermItem[];
  disclaimer: string;
}

export type KnowledgeCategory =
  | "scholarships"
  | "admissions"
  | "internships"
  | "employment"
  | "government_schemes"
  | "education_docs"
  | "certifications"
  | "general";

export interface KnowledgeGuide {
  id: string;
  category: KnowledgeCategory;
  title: string;
  summary: string;
  steps: string[];
  requiredDocuments: string[];
  eligibilityNote: string;
  officialPortalName: string;
  officialUrl: string;
  lastVerified: string;
  verificationStatus: "portal_verified" | "verify_live";
  dynamicNotice: string;
}

export interface KnowledgeSearchResponse {
  query: string;
  answer: string;
  sources: Array<{ url: string; title: string }>;
  verifiedAt: string;
  disclaimer: string;
}

