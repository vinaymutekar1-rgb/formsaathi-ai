import type {
  AutofillSourceItem,
  ClarificationItem,
  CopilotGroundingSource,
  DocumentCompareResult,
  ExtractedForm,
  FormField,
  FormTranslatorResult,
  IntelligenceResult,
  KnowledgeSearchResponse,
  LocalizedExplanationBundle,
  MissionControlResponse,
  SectionSummaryItem,
  SpecialistAgentId,
  SupportedLanguage,
  TranslatedAnalysisBundle,
  ValidationResult,
  XRayResult,
} from "../types/form";
import { getCurrentIdToken } from "./firebase";

export interface BackendAuthStatus {
  configured: boolean;
  projectId: string | null;
  source: "env" | "applet-config" | "missing";
  expectedTargetProjectId: string;
  projectMatchesTarget: boolean;
}

export interface VerifiedBackendSession {
  authenticated: true;
  user: {
    uid: string;
    email: string | null;
    emailVerified: boolean;
    name: string | null;
    signInProvider: string | null;
  };
  projectId: string | null;
}

async function buildAuthHeaders(
  base: Record<string, string> = {}
): Promise<Record<string, string>> {
  const token = await getCurrentIdToken();
  if (!token) return { ...base };
  return {
    ...base,
    Authorization: `Bearer ${token}`,
  };
}

export async function fetchBackendAuthStatus(): Promise<BackendAuthStatus> {
  const response = await fetch("/api/auth/status");
  if (!response.ok) {
    throw new Error("Could not check backend authentication status.");
  }
  return (await response.json()) as BackendAuthStatus;
}

export async function verifyBackendSession(): Promise<VerifiedBackendSession> {
  const token = await getCurrentIdToken(false);
  if (!token) {
    throw new Error("Sign in first to verify your backend session.");
  }
  const response = await fetch("/api/auth/me", {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof data.error === "string"
        ? data.error
        : `Backend verification failed (HTTP ${response.status}).`
    );
  }
  return data as VerifiedBackendSession;
}

export function uploadAndExtractForm(
  file: File,
  onUploadProgress: (percent: number) => void
): Promise<ExtractedForm> {
  return new Promise((resolve, reject) => {
    void (async () => {
      const token = await getCurrentIdToken();
      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/api/forms/extract");
      if (token) {
        xhr.setRequestHeader("Authorization", `Bearer ${token}`);
      }

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          const pct = Math.min(100, Math.round((event.loaded / event.total) * 100));
          onUploadProgress(pct);
        }
      };

      xhr.onload = () => {
        let body: Record<string, unknown> = {};
        try {
          body = JSON.parse(xhr.responseText || "{}");
        } catch {
          reject(new Error("Received an unexpected response from the server."));
          return;
        }

        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(body as unknown as ExtractedForm);
          return;
        }

        const errorMsg =
          typeof body.error === "string"
            ? body.error
            : `Document analysis failed (HTTP ${xhr.status}). Please try again.`;
        reject(new Error(errorMsg));
      };

      xhr.onerror = () => {
        reject(
          new Error("Network error while uploading your document. Please check your connection.")
        );
      };

      xhr.ontimeout = () => {
        reject(
          new Error("The request timed out while analyzing your document. Please try again.")
        );
      };

      xhr.timeout = 120_000;

      const formData = new FormData();
      formData.append("file", file);
      xhr.send(formData);
    })();
  });
}

export async function runDocumentIntelligence(params: {
  mode: "eli15" | "clause_detective" | "truth_check";
  targetLanguage: SupportedLanguage;
  documentType: string;
  title: string;
  summary: string;
  evidenceSnapshot: string;
  claimsToCheck?: Array<{ label: string; value: string }>;
}): Promise<IntelligenceResult> {
  const response = await fetch("/api/forms/intelligence", {
    method: "POST",
    headers: await buildAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(params),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof data.error === "string"
        ? data.error
        : `Intelligence analysis failed (HTTP ${response.status}).`
    );
  }
  return data as IntelligenceResult;
}

export async function compareDocuments(params: {
  targetLanguage: SupportedLanguage;
  docA: { title: string; documentType: string; issuer: string; summary: string; snapshot: string };
  docB: { title: string; documentType: string; issuer: string; summary: string; snapshot: string };
}): Promise<DocumentCompareResult> {
  const response = await fetch("/api/forms/compare", {
    method: "POST",
    headers: await buildAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(params),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof data.error === "string"
        ? data.error
        : `Document comparison failed (HTTP ${response.status}).`
    );
  }
  return data as DocumentCompareResult;
}

export async function runMissionControl(params: {
  targetLanguage: SupportedLanguage;
  documentType: string;
  title: string;
  summary: string;
  evidenceSnapshot: string;
  fields?: Array<{ id: string; label: string; required: boolean; answer: string }>;
  vaultFacts?: Array<{ category: string; label: string; value: string }>;
  timelineDates?: Array<{ date: string; title: string; category: string; sourceQuote: string }>;
  requestedAgent?: "all" | SpecialistAgentId;
  knowledgeReferences?: Array<{
    title: string;
    portalName: string;
    url: string;
    verifiedDate: string;
  }>;
}): Promise<MissionControlResponse> {
  const response = await fetch("/api/forms/mission-control", {
    method: "POST",
    headers: await buildAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(params),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof data.error === "string"
        ? data.error
        : `Mission Control failed (HTTP ${response.status}).`
    );
  }
  return data as MissionControlResponse;
}

export async function runDocumentXRay(params: {
  targetLanguage: SupportedLanguage;
  documentType: string;
  title: string;
  summary: string;
  evidenceSnapshot: string;
}): Promise<XRayResult> {
  const response = await fetch("/api/forms/xray", {
    method: "POST",
    headers: await buildAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(params),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof data.error === "string"
        ? data.error
        : `Document X-Ray failed (HTTP ${response.status}).`
    );
  }
  return data as XRayResult;
}

export async function fetchFieldExplanations(params: {
  formTitle: string;
  formType: string;
  targetLanguage: SupportedLanguage;
  sections: Array<{ id: string; title: string }>;
  fields: FormField[];
}): Promise<LocalizedExplanationBundle> {
  const sectionTitleMap = new Map(params.sections.map((s) => [s.id, s.title]));
  const response = await fetch("/api/forms/explain", {
    method: "POST",
    headers: await buildAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({
      formTitle: params.formTitle,
      formType: params.formType,
      targetLanguage: params.targetLanguage,
      fields: params.fields.map((f) => ({
        id: f.id,
        sectionTitle: sectionTitleMap.get(f.sectionId) || "General",
        label: f.label,
        originalInstruction: f.originalInstruction,
        inputType: f.inputType,
        required: f.required,
        options: f.options,
        formatHint: f.formatHint,
      })),
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof data.error === "string"
        ? data.error
        : `Could not load explanations (HTTP ${response.status}).`
    );
  }

  return data as LocalizedExplanationBundle;
}

export async function runAiValidation(params: {
  formTitle: string;
  targetLanguage: SupportedLanguage;
  fields: FormField[];
  answers: Record<string, string>;
}): Promise<Omit<ValidationResult, "checkedAt">> {
  const response = await fetch("/api/forms/validate", {
    method: "POST",
    headers: await buildAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({
      formTitle: params.formTitle,
      targetLanguage: params.targetLanguage,
      fields: params.fields.map((f) => ({
        id: f.id,
        label: f.label,
        originalInstruction: f.originalInstruction,
        inputType: f.inputType,
        required: f.required,
        options: f.options,
        formatHint: f.formatHint,
      })),
      answers: params.answers,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof data.error === "string"
        ? data.error
        : `Could not validate answers (HTTP ${response.status}).`
    );
  }

  return data as Omit<ValidationResult, "checkedAt">;
}

export async function translateDocumentAnalysis(params: {
  targetLanguage: SupportedLanguage;
  documentType: string;
  title: string;
  summary: string;
  sections: SectionSummaryItem[];
  clarifications?: ClarificationItem[];
  actionItems?: string[];
}): Promise<TranslatedAnalysisBundle> {
  const response = await fetch("/api/forms/translate-analysis", {
    method: "POST",
    headers: await buildAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(params),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof data.error === "string"
        ? data.error
        : `Could not translate analysis (HTTP ${response.status}).`
    );
  }

  return data as TranslatedAnalysisBundle;
}

export async function sendAssistantMessage(params: {
  targetLanguage: SupportedLanguage;
  documentType?: string;
  formTitle?: string;
  formType?: string;
  documentSummary?: string;
  evidenceSnapshot?: string;
  activeField?: {
    label: string;
    inputType: string;
    required: boolean;
    originalInstruction?: string;
    formatHint?: string;
  } | null;
  fieldSummary?: Array<{ label: string; required: boolean; filled: boolean }>;
  offerHighlights?: Array<{ label: string; value: string }>;
  vaultLabels?: Array<{ category: string; label: string }>;
  remainingChecklist?: string[];
  history: Array<{ role: "user" | "assistant"; text: string }>;
  message: string;
}): Promise<{ reply: string; groundingSources: CopilotGroundingSource[] }> {
  const response = await fetch("/api/forms/chat", {
    method: "POST",
    headers: await buildAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(params),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof data.error === "string"
        ? data.error
        : `Copilot unavailable (HTTP ${response.status}).`
    );
  }

  return {
    reply: typeof data.reply === "string" ? data.reply : "",
    groundingSources: Array.isArray(data.groundingSources) ? data.groundingSources : [],
  };
}

export async function requestAutofillSuggestions(params: {
  targetLanguage: SupportedLanguage;
  formTitle: string;
  fields: FormField[];
  sources: AutofillSourceItem[];
  existingAnswers: Record<string, string>;
}): Promise<{
  suggestions: Array<{
    fieldId: string;
    sourceId: string;
    suggestedValue: string;
    confidence: "high" | "medium" | "low";
    reason: string;
    ambiguous: boolean;
  }>;
  missingFieldIds: string[];
  note: string;
}> {
  const response = await fetch("/api/forms/autofill", {
    method: "POST",
    headers: await buildAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({
      targetLanguage: params.targetLanguage,
      formTitle: params.formTitle,
      fields: params.fields.map((f) => ({
        id: f.id,
        label: f.label,
        inputType: f.inputType,
        required: f.required,
        formatHint: f.formatHint,
        options: f.options,
      })),
      sources: params.sources,
      existingAnswers: params.existingAnswers,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof data.error === "string"
        ? data.error
        : `Autofill matching failed (HTTP ${response.status}).`
    );
  }
  return data;
}

export async function translateFormTerms(params: {
  targetLanguage: SupportedLanguage;
  documentTitle: string;
  documentType: string;
  instructionsText?: string;
  fields?: Array<{ id: string; label: string; originalInstruction?: string }>;
  customTerm?: string;
}): Promise<FormTranslatorResult> {
  const response = await fetch("/api/forms/translate-term", {
    method: "POST",
    headers: await buildAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(params),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof data.error === "string"
        ? data.error
        : `Translation failed (HTTP ${response.status}).`
    );
  }
  return data as FormTranslatorResult;
}

export async function searchKnowledgeCentre(params: {
  query: string;
  category: string;
  targetLanguage: SupportedLanguage;
}): Promise<KnowledgeSearchResponse> {
  const response = await fetch("/api/knowledge/search", {
    method: "POST",
    headers: await buildAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(params),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof data.error === "string"
        ? data.error
        : `Knowledge search failed (HTTP ${response.status}).`
    );
  }
  return data as KnowledgeSearchResponse;
}
