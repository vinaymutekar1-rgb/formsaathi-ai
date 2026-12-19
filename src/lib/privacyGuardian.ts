import type { ExtractedForm, PrivacyFinding } from "../types/form";

function maskValue(value: string, category: PrivacyFinding["category"]): string {
  const clean = value.trim();
  if (!clean) return "[REDACTED]";
  if (category === "email") {
    const [local, domain] = clean.split("@");
    if (!domain) return "[REDACTED EMAIL]";
    return `${(local ?? "").slice(0, 1)}***@${domain}`;
  }
  if (category === "phone") {
    const digits = clean.replace(/\D/g, "");
    return `[REDACTED PHONE ****${digits.slice(-2)}]`;
  }
  if (category === "gov_id") {
    return `[REDACTED ID ****${clean.slice(-3)}]`;
  }
  if (category === "bank_account") {
    return `[REDACTED ACCOUNT ****${clean.slice(-3)}]`;
  }
  if (category === "address") {
    return "[REDACTED ADDRESS]";
  }
  return `[REDACTED ${clean.slice(0, 1)}***]`;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function collectTextSources(doc: ExtractedForm, answers: Record<string, string>) {
  const items: Array<{ source: string; label: string; text: string }> = [];

  for (const field of doc.fields) {
    const ans = (answers[field.id] ?? "").trim();
    if (ans) {
      items.push({ source: `Field: ${field.label}`, label: field.label, text: ans });
    }
  }

  if (doc.offerLetterAnalysis) {
    const o = doc.offerLetterAnalysis;
    if (o.candidateName && o.candidateName !== "Not specified") {
      items.push({ source: "Offer Letter", label: "Candidate Name", text: o.candidateName });
    }
    if (o.compensationDetails && o.compensationDetails !== "Not specified") {
      items.push({ source: "Offer Letter", label: "Compensation", text: o.compensationDetails });
    }
    if (o.workLocation && o.workLocation !== "Not specified") {
      items.push({ source: "Offer Letter", label: "Work Location", text: o.workLocation });
    }
  }

  if (doc.generalDocumentAnalysis) {
    for (const fact of doc.generalDocumentAnalysis.keyFacts) {
      if (fact.value) {
        items.push({ source: "Key Fact", label: fact.label, text: fact.value });
      }
    }
  }

  if (doc.summary) {
    items.push({ source: "Document Summary", label: "Summary", text: doc.summary });
  }

  return items;
}

const REGEX_DETECTORS: Array<{
  category: PrivacyFinding["category"];
  label: string;
  severity: "high" | "medium";
  pattern: RegExp;
}> = [
  {
    category: "email",
    label: "Email address",
    severity: "medium",
    pattern: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
  },
  {
    category: "phone",
    label: "Phone number",
    severity: "high",
    pattern: /(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{3,5}\)?[\s-]?)?\d{3,4}[\s-]?\d{4}\b/g,
  },
  {
    category: "gov_id",
    label: "PAN-style ID",
    severity: "high",
    pattern: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/g,
  },
  {
    category: "gov_id",
    label: "Aadhaar-style 12-digit ID",
    severity: "high",
    pattern: /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g,
  },
  {
    category: "gov_id",
    label: "SSN-style ID",
    severity: "high",
    pattern: /\b\d{3}-\d{2}-\d{4}\b/g,
  },
  {
    category: "bank_account",
    label: "IFSC bank code",
    severity: "high",
    pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
  },
  {
    category: "bank_account",
    label: "Long bank/account number",
    severity: "high",
    pattern: /\b\d{11,18}\b/g,
  },
];

/**
 * Local-only Privacy Guardian scanner. Detects sensitive PII across the document
 * summary, extracted fields, and user-entered form answers before export.
 */
export function scanSensitiveInformation(
  doc: ExtractedForm,
  answers: Record<string, string>
): PrivacyFinding[] {
  const sources = collectTextSources(doc, answers);
  const findings: PrivacyFinding[] = [];
  const seenValues = new Set<string>();

  for (const item of sources) {
    const labelLower = item.label.toLowerCase();

    // Label-based sensitive detection (addresses, explicit IDs, bank fields, candidate names)
    if (
      (labelLower.includes("address") || labelLower.includes("residential")) &&
      item.text.length >= 6 &&
      !seenValues.has(`addr:${item.text.toLowerCase()}`)
    ) {
      seenValues.add(`addr:${item.text.toLowerCase()}`);
      findings.push({
        id: `pf-${findings.length + 1}`,
        category: "address",
        label: `Address (${item.label})`,
        value: item.text,
        maskedPreview: maskValue(item.text, "address"),
        source: item.source,
        severity: "high",
      });
    } else if (
      (labelLower.includes("account") || labelLower.includes("iban") || labelLower.includes("bank")) &&
      item.text.length >= 4 &&
      !seenValues.has(`bank:${item.text.toLowerCase()}`)
    ) {
      seenValues.add(`bank:${item.text.toLowerCase()}`);
      findings.push({
        id: `pf-${findings.length + 1}`,
        category: "bank_account",
        label: `Bank Detail (${item.label})`,
        value: item.text,
        maskedPreview: maskValue(item.text, "bank_account"),
        source: item.source,
        severity: "high",
      });
    } else if (
      (labelLower.includes("id number") ||
        labelLower.includes("passport") ||
        labelLower.includes("aadhaar") ||
        labelLower.includes("ssn") ||
        labelLower.includes("pan")) &&
      item.text.length >= 4 &&
      !seenValues.has(`id:${item.text.toLowerCase()}`)
    ) {
      seenValues.add(`id:${item.text.toLowerCase()}`);
      findings.push({
        id: `pf-${findings.length + 1}`,
        category: "gov_id",
        label: `ID Number (${item.label})`,
        value: item.text,
        maskedPreview: maskValue(item.text, "gov_id"),
        source: item.source,
        severity: "high",
      });
    } else if (
      (labelLower === "candidate name" || labelLower === "full name") &&
      item.text !== "Not specified" &&
      item.text.length >= 2 &&
      !seenValues.has(`name:${item.text.toLowerCase()}`)
    ) {
      seenValues.add(`name:${item.text.toLowerCase()}`);
      findings.push({
        id: `pf-${findings.length + 1}`,
        category: "personal_name",
        label: `Personal Name (${item.label})`,
        value: item.text,
        maskedPreview: maskValue(item.text, "personal_name"),
        source: item.source,
        severity: "medium",
      });
    }

    // Pattern-based detection inside text
    for (const detector of REGEX_DETECTORS) {
      const matches = item.text.match(detector.pattern) ?? [];
      for (const match of matches) {
        const cleaned = match.trim();
        // Avoid flagging obvious calendar years/amounts with too few digits for phones
        if (detector.category === "phone") {
          const digits = cleaned.replace(/\D/g, "");
          if (digits.length < 10 || digits.length > 13) continue;
        }
        const key = `${detector.category}:${cleaned.toLowerCase()}`;
        if (seenValues.has(key)) continue;
        seenValues.add(key);
        findings.push({
          id: `pf-${findings.length + 1}`,
          category: detector.category,
          label: detector.label,
          value: cleaned,
          maskedPreview: maskValue(cleaned, detector.category),
          source: item.source,
          severity: detector.severity,
        });
      }
    }
  }

  return findings;
}

/**
 * Produces genuinely redacted copies of `doc` and `answers` for export ONLY.
 * Never mutates the original in-memory document.
 */
export function applyRedactionsToExport(
  doc: ExtractedForm,
  answers: Record<string, string>,
  findingsToRedact: PrivacyFinding[]
): {
  redactedDoc: ExtractedForm;
  redactedAnswers: Record<string, string>;
  redactedCount: number;
  residualLeaks: string[];
} {
  if (findingsToRedact.length === 0) {
    return {
      redactedDoc: doc,
      redactedAnswers: answers,
      redactedCount: 0,
      residualLeaks: [],
    };
  }

  // Sort longest-first so partial substring matches never corrupt longer secrets
  const ordered = [...findingsToRedact].sort((a, b) => b.value.length - a.value.length);

  const redactString = (input: string): string => {
    if (!input) return input;
    let out = input;
    for (const f of ordered) {
      const re = new RegExp(escapeRegExp(f.value), "gi");
      out = out.replace(re, f.maskedPreview);
    }
    return out;
  };

  const redactedAnswers: Record<string, string> = {};
  for (const [k, v] of Object.entries(answers)) {
    redactedAnswers[k] = redactString(v);
  }

  const redactedDoc: ExtractedForm = {
    ...doc,
    summary: redactString(doc.summary),
    warnings: doc.warnings.map(redactString),
    timelineEvents: doc.timelineEvents.map((e) => ({
      ...e,
      title: redactString(e.title),
      sourceQuote: redactString(e.sourceQuote),
    })),
    offerLetterAnalysis: doc.offerLetterAnalysis
      ? {
          ...doc.offerLetterAnalysis,
          candidateName: redactString(doc.offerLetterAnalysis.candidateName),
          workLocation: redactString(doc.offerLetterAnalysis.workLocation),
          compensationDetails: redactString(doc.offerLetterAnalysis.compensationDetails),
          clarificationsNeeded: doc.offerLetterAnalysis.clarificationsNeeded.map((c) => ({
            ...c,
            detail: redactString(c.detail),
          })),
          sectionBreakdown: doc.offerLetterAnalysis.sectionBreakdown.map((s) => ({
            ...s,
            summary: redactString(s.summary),
            keyPoints: s.keyPoints.map(redactString),
          })),
        }
      : null,
    generalDocumentAnalysis: doc.generalDocumentAnalysis
      ? {
          ...doc.generalDocumentAnalysis,
          keyFacts: doc.generalDocumentAnalysis.keyFacts.map((f) => ({
            ...f,
            value: redactString(f.value),
          })),
          actionItems: doc.generalDocumentAnalysis.actionItems.map(redactString),
          sectionBreakdown: doc.generalDocumentAnalysis.sectionBreakdown.map((s) => ({
            ...s,
            summary: redactString(s.summary),
            keyPoints: s.keyPoints.map(redactString),
          })),
        }
      : null,
  };

  // Verify zero selected values remain in serialized export copy
  const serializedCheck = JSON.stringify({ redactedDoc, redactedAnswers }).toLowerCase();
  const residualLeaks = ordered
    .filter((f) => f.value.length >= 4 && serializedCheck.includes(f.value.toLowerCase()))
    .map((f) => f.label);

  return {
    redactedDoc,
    redactedAnswers,
    redactedCount: ordered.length,
    residualLeaks,
  };
}
