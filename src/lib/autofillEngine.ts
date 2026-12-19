import type {
  AutofillResponse,
  AutofillSourceItem,
  AutofillSuggestion,
  ExtractedForm,
  FormField,
  MemoryVaultEntry,
  SessionDocumentRecord,
} from "../types/form";

function normalize(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

const SYNONYM_GROUPS: string[][] = [
  ["full name", "applicant name", "candidate name", "student name", "name"],
  ["email", "email address", "e mail", "mail id"],
  ["phone", "mobile", "phone number", "mobile number", "contact number", "telephone", "tel"],
  ["address", "residential address", "permanent address", "current address", "correspondence address"],
  ["education", "qualification", "highest qualification", "degree", "academic background", "course"],
  ["institution", "college", "university", "school", "institute", "college name"],
  ["skills", "technical skills", "key skills", "competencies", "languages"],
  ["experience", "internship experience", "work experience", "employment", "role", "job title"],
  ["project", "projects", "key project", "portfolio"],
  ["dob", "date of birth", "birth date"],
  ["employer", "company", "organization", "organisation"],
  ["location", "work location", "city", "preferred location"],
];

function groupMatchScore(a: string, b: string): number {
  const na = normalize(a);
  const nb = normalize(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1.0;
  if (na.includes(nb) || nb.includes(na)) return 0.85;

  for (const group of SYNONYM_GROUPS) {
    const aIn = group.some((g) => na.includes(g));
    const bIn = group.some((g) => nb.includes(g));
    if (aIn && bIn) return 0.78;
  }

  const aTokens = new Set(na.split(" ").filter((t) => t.length > 2));
  const bTokens = new Set(nb.split(" ").filter((t) => t.length > 2));
  if (aTokens.size === 0 || bTokens.size === 0) return 0;

  let overlap = 0;
  for (const t of aTokens) {
    if (bTokens.has(t)) overlap++;
  }
  const union = new Set([...aTokens, ...bTokens]).size;
  return overlap / union;
}

/**
 * Collects ONLY verified, user-approved Memory Vault entries and factual fields
 * extracted from documents analyzed in this active session.
 */
export function collectAutofillSources(
  vaultEntries: MemoryVaultEntry[],
  currentDoc: ExtractedForm | null,
  sessionDocs: SessionDocumentRecord[]
): AutofillSourceItem[] {
  const sources: AutofillSourceItem[] = [];
  const seen = new Set<string>();

  const pushUnique = (item: AutofillSourceItem) => {
    const cleanVal = item.value.trim();
    if (!cleanVal || cleanVal.toLowerCase() === "not specified") return;
    const key = `${item.sourceType}:${normalize(item.label)}:${normalize(cleanVal)}`;
    if (seen.has(key)) return;
    seen.add(key);
    sources.push({ ...item, value: cleanVal });
  };

  for (const entry of vaultEntries) {
    pushUnique({
      sourceId: `mv:${entry.id}`,
      sourceType: "memory_vault",
      sourceLabel: `Memory Vault (${entry.category.replace("_", " ")})`,
      category: entry.category,
      label: entry.label,
      value: entry.value,
    });
  }

  const extractFromOfferLike = (
    docId: string,
    title: string,
    offer: NonNullable<ExtractedForm["offerLetterAnalysis"]>
  ) => {
    const pairs: Array<[string, string]> = [
      ["Candidate Name", offer.candidateName],
      ["Employer", offer.employerName],
      ["Job Title", offer.jobTitle],
      ["Department", offer.department],
      ["Work Location", offer.workLocation],
      ["Joining Date", offer.joiningDate],
    ];
    for (const [label, value] of pairs) {
      pushUnique({
        sourceId: `doc:${docId}:${normalize(label)}`,
        sourceType: "session_document",
        sourceLabel: `Session Doc: ${title}`,
        category: "document_fact",
        label,
        value,
      });
    }
  };

  if (currentDoc?.offerLetterAnalysis) {
    extractFromOfferLike("current", currentDoc.formTitle, currentDoc.offerLetterAnalysis);
  }
  if (currentDoc?.generalDocumentAnalysis) {
    currentDoc.generalDocumentAnalysis.keyFacts.forEach((fact, idx) => {
      pushUnique({
        sourceId: `doc:current:fact_${idx}`,
        sourceType: "session_document",
        sourceLabel: `Session Doc: ${currentDoc.formTitle}`,
        category: "document_fact",
        label: fact.label,
        value: fact.value,
      });
    });
  }

  // Also parse simple key: value lines from earlier session documents (e.g., uploaded offer/certificate)
  for (const rec of sessionDocs.slice(0, 5)) {
    const lines = rec.snapshot.split("\n");
    lines.forEach((line, idx) => {
      const colonIdx = line.indexOf(":");
      if (colonIdx <= 1 || colonIdx > 38) return;
      const key = line.slice(0, colonIdx).trim();
      const val = line.slice(colonIdx + 1).trim();
      if (
        ["title", "type", "summary", "fields", "timeline", "sections", "actions"].includes(
          key.toLowerCase()
        )
      ) {
        return;
      }
      if (val.length > 0 && val.length <= 220) {
        pushUnique({
          sourceId: `sdoc:${rec.id}:${idx}`,
          sourceType: "session_document",
          sourceLabel: `Session Doc: ${rec.title}`,
          category: "document_fact",
          label: key,
          value: val,
        });
      }
    });
  }

  return sources.slice(0, 80);
}

/**
 * Deterministic local matching that works offline and never invents values.
 */
export function computeLocalAutofill(
  fields: FormField[],
  sources: AutofillSourceItem[],
  existingAnswers: Record<string, string>
): AutofillResponse {
  const suggestions: AutofillSuggestion[] = [];
  const missingFieldIds: string[] = [];

  for (const field of fields) {
    const scored = sources
      .map((src) => {
        let score = Math.max(
          groupMatchScore(field.label, src.label),
          src.category !== "approved_answer" && src.category !== "document_fact"
            ? groupMatchScore(field.label, src.category) * 0.92
            : 0
        );
        // Prefer Memory Vault approved_answer slightly over generic document fact on ties
        if (src.sourceType === "memory_vault") score += 0.03;
        return { src, score };
      })
      .filter((x) => x.score >= 0.5)
      .sort((a, b) => b.score - a.score);

    if (scored.length === 0) {
      missingFieldIds.push(field.id);
      continue;
    }

    const best = scored[0];
    const second = scored[1];
    const ambiguous = Boolean(
      second &&
        second.score >= 0.65 &&
        normalize(second.src.value) !== normalize(best.src.value)
    );

    const confidence: "high" | "medium" | "low" =
      best.score >= 0.85 && !ambiguous
        ? "high"
        : best.score >= 0.68
        ? "medium"
        : "low";

    suggestions.push({
      fieldId: field.id,
      fieldLabel: field.label,
      sourceId: best.src.sourceId,
      sourceType: best.src.sourceType,
      sourceLabel: best.src.sourceLabel,
      suggestedValue: best.src.value,
      confidence,
      reason: ambiguous
        ? `Matched "${best.src.label}" (${scored.length} possible sources found — review carefully).`
        : `Matched verified item "${best.src.label}" from ${best.src.sourceLabel}.`,
      ambiguous,
      existingValue: (existingAnswers[field.id] ?? "").trim(),
    });
  }

  return {
    suggestions,
    missingFieldIds,
    note:
      sources.length === 0
        ? "Add approved details to your Memory Vault or upload a reference document to enable Autofill suggestions."
        : "Review and approve each suggestion individually. Existing answers are never silently overwritten.",
    mode: "local_only",
  };
}

/**
 * Merges server-verified AI matches back into rich AutofillSuggestion records.
 * Strictly drops any suggestion whose sourceId does not exist in `sources`.
 */
export function hydrateAiAutofillResponse(
  fields: FormField[],
  sources: AutofillSourceItem[],
  existingAnswers: Record<string, string>,
  aiResult: {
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
  }
): AutofillResponse {
  const fieldMap = new Map(fields.map((f) => [f.id, f]));
  const sourceMap = new Map(sources.map((s) => [s.sourceId, s]));

  const suggestions: AutofillSuggestion[] = [];
  const coveredFieldIds = new Set<string>();

  for (const s of aiResult.suggestions) {
    const field = fieldMap.get(s.fieldId);
    const src = sourceMap.get(s.sourceId);
    if (!field || !src) continue;
    coveredFieldIds.add(field.id);
    suggestions.push({
      fieldId: field.id,
      fieldLabel: field.label,
      sourceId: src.sourceId,
      sourceType: src.sourceType,
      sourceLabel: src.sourceLabel,
      suggestedValue: s.suggestedValue,
      confidence: s.confidence,
      reason: s.reason,
      ambiguous: s.ambiguous,
      existingValue: (existingAnswers[field.id] ?? "").trim(),
    });
  }

  const missingFieldIds = fields
    .filter((f) => !coveredFieldIds.has(f.id))
    .map((f) => f.id);

  return {
    suggestions,
    missingFieldIds,
    note: aiResult.note || "Review each verified suggestion before applying.",
    mode: "local_plus_ai",
  };
}
