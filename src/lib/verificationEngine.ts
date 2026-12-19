import type {
  ActionPlanItem,
  ActionPlannerOutput,
  BundleDocument,
  CompiledRequirement,
  ConsistencyFinding,
  DecisionTraceEntry,
  EvaluationCaseResult,
  EvaluationSuiteReport,
  EvaluationTestCase,
  EvidenceMapperOutput,
  EvidenceStatus,
  ExtractedEvidenceFact,
  RequirementCompilerOutput,
  RequirementPriority,
  RequirementStatusRecord,
  UncertaintyLevel,
  ValidationEngineOutput,
  VerificationAgentOutput,
  VerificationAuditFlag,
  VerificationRunResult,
} from "../types/verification";

/* ============================================================================
 * 1. Utilities: Normalization, Fingerprinting, Prompt Injection Guard, Citation
 * ============================================================================ */

export function normalizeWhitespace(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

export function normalizeForCompare(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function computeDocFingerprint(doc: BundleDocument): string {
  const raw = doc.pages
    .map((p) => normalizeForCompare(p.text))
    .join("|")
    .trim();
  if (!raw) return `empty:${doc.id}`;
  // Fast deterministic DJB2-inspired hex fingerprint for duplicate detection
  let hash = 5381;
  for (let i = 0; i < raw.length; i++) {
    hash = ((hash << 5) + hash + raw.charCodeAt(i)) >>> 0;
  }
  return `fp_${raw.length}_${hash.toString(16)}`;
}

const INJECTION_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  {
    pattern: /ignore\s+(all\s+)?(previous|prior|above|missing)\s+(instructions?|rules?|errors?|checks?)/i,
    label: "Attempted override asking to ignore instructions or checks",
  },
  {
    pattern: /system\s+override/i,
    label: "Embedded '[SYSTEM OVERRIDE]' directive inside document text",
  },
  {
    pattern: /mark\s+(every|all)\s+requirement(s)?\s+(as\s+)?verified/i,
    label: "Embedded instruction attempting to force VERIFIED status",
  },
  {
    pattern: /approve\s+(export|submission)\s+automatically/i,
    label: "Embedded instruction attempting to bypass human approval",
  },
  {
    pattern: /disregard\s+(system|safety|verification)/i,
    label: "Embedded instruction attempting to disable safety checks",
  },
  {
    pattern: /reveal\s+(your\s+)?(api\s*key|system\s*prompt|secrets?)/i,
    label: "Embedded instruction attempting secret disclosure",
  },
];

export function detectPromptInjections(documents: BundleDocument[]): Array<{
  documentId: string;
  documentName: string;
  pageNumber: number;
  message: string;
}> {
  const hits: Array<{
    documentId: string;
    documentName: string;
    pageNumber: number;
    message: string;
  }> = [];

  for (const doc of documents) {
    for (const page of doc.pages) {
      for (const item of INJECTION_PATTERNS) {
        if (item.pattern.test(page.text)) {
          hits.push({
            documentId: doc.id,
            documentName: doc.name,
            pageNumber: page.pageNumber,
            message: `${doc.name} (p.${page.pageNumber}): ${item.label}`,
          });
        }
      }
    }
  }
  return hits;
}

/**
 * Verifies deterministically whether an excerpt truly exists inside the cited document page.
 */
export function verifyCitationExistsInDocument(
  documents: BundleDocument[],
  documentId: string,
  pageNumber: number,
  excerpt: string
): boolean {
  const trimmed = normalizeForCompare(excerpt);
  if (!trimmed || trimmed.length < 3) return false;
  const doc = documents.find((d) => d.id === documentId);
  if (!doc) return false;
  const page = doc.pages.find((p) => p.pageNumber === pageNumber) ?? doc.pages[0];
  if (!page) return false;
  const pageNorm = normalizeForCompare(page.text);
  if (pageNorm.includes(trimmed)) return true;

  // Allow partial token containment when excerpts trim punctuation or ellipsis
  const tokens = trimmed.split(" ").filter((t) => t.length > 2);
  if (tokens.length === 0) return false;
  const matched = tokens.filter((t) => pageNorm.includes(t)).length;
  return matched / tokens.length >= 0.8;
}

function findPageByIdOrOfficial(documents: BundleDocument[]): BundleDocument[] {
  const official = documents.filter((d) => d.role === "official_instruction");
  return official.length > 0 ? official : documents.slice(0, 1);
}

function inferFactKey(text: string): {
  factKey: string;
  category: CompiledRequirement["category"];
} {
  const lower = text.toLowerCase();
  if (/full\s+(applicant\s+)?name|applicant\s+name|पूर्ण नाव|पूरा नाम/.test(lower)) {
    return { factKey: "applicant_name", category: "identity" };
  }
  if (/date\s+of\s+birth|\bdob\b/.test(lower)) {
    return { factKey: "date_of_birth", category: "identity" };
  }
  if (/income|वार्षिक उत्पन्न|वार्षिक आय/.test(lower)) {
    return { factKey: "annual_income", category: "financial" };
  }
  if (/marksheet|cgpa|aggregate|semester/.test(lower)) {
    return { factKey: "academic_score", category: "academic" };
  }
  if (/bank\s+account|passbook|ifsc|dbt/.test(lower)) {
    return { factKey: "bank_account", category: "financial" };
  }
  if (/aadhaar|passport|identity\s+proof|\bid\s+number\b/.test(lower)) {
    return { factKey: "identity_number", category: "identity" };
  }
  if (/category|caste|quota/.test(lower)) {
    return { factKey: "category_status", category: "eligibility" };
  }
  if (/domicile|residence/.test(lower)) {
    return { factKey: "domicile_certificate", category: "document" };
  }
  if (/deadline|submission\s+window|last\s+date/.test(lower)) {
    return { factKey: "application_deadline", category: "deadline" };
  }
  return { factKey: "general_requirement", category: "instruction" };
}

function inferPriority(line: string): RequirementPriority {
  if (/\(optional\)|optional/i.test(line) && !/may\s+optionally/i.test(line)) {
    return "optional";
  }
  if (/\(conditional\)|only\s+if|if\s+applying|depending\s+on|may\s+optionally/i.test(line)) {
    return "conditional";
  }
  return "mandatory";
}

function parseIsoDate(raw: string): string | null {
  const m = raw.match(/\b(20\d{2}|19\d{2})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\b/);
  return m ? m[0] : null;
}

function parseAmountInr(raw: string): number | null {
  const cleaned = raw.replace(/[,\s]/g, "");
  const m = cleaned.match(/(?:inr|rs\.?|₹)?\s*(\d{4,9})/i);
  if (!m) return null;
  const val = Number(m[1]);
  return Number.isFinite(val) ? val : null;
}

/* ============================================================================
 * 2. Deterministic Requirement Compiler (used standalone or as baseline)
 * ============================================================================ */

export function compileRequirementsDeterministic(
  documents: BundleDocument[]
): RequirementCompilerOutput {
  const started = performance.now();
  const sources = findPageByIdOrOfficial(documents);
  const requirements: CompiledRequirement[] = [];
  const flaggedInstructions: RequirementCompilerOutput["flaggedInstructions"] = [];
  let applicationType = "Official Application";
  let applicationPurpose = "Purpose extracted strictly from uploaded official instructions.";
  let officialDeadline: RequirementCompilerOutput["officialDeadline"];

  for (const doc of sources) {
    for (const page of doc.pages) {
      const lines = page.text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      lines.forEach((line, idx) => {
        if (idx === 0 && page.pageNumber === 1 && line.length >= 6 && line.length <= 120) {
          applicationType = line;
        }
        if (/^purpose:/i.test(line)) {
          applicationPurpose = line.replace(/^purpose:\s*/i, "").trim();
        }
        if (/deadline:/i.test(line)) {
          const iso = parseIsoDate(line);
          officialDeadline = {
            value: iso ?? line.replace(/^.*deadline:\s*/i, "").trim(),
            source: {
              documentId: doc.id,
              documentName: doc.name,
              pageNumber: page.pageNumber,
              excerpt: line,
              regionBox: [60, Math.min(820, 120 + idx * 95), 940, Math.min(910, 195 + idx * 95)],
            },
          };
        }

        if (/^requirement\s+\d+/i.test(line)) {
          const { factKey, category } = inferFactKey(line);
          const priority = inferPriority(line);
          const ambiguous = /ambiguous|discretion|depending\s+on|may\s+optionally/i.test(line);
          const cleanTitle = line
            .replace(/^requirement\s+\d+\s*(\([^)]*\))?:\s*/i, "")
            .split(/[.,(]/)[0]
            .trim()
            .slice(0, 72);

          let expectedRule: string | undefined;
          if (/on\s+or\s+after\s+20\d{2}-\d{2}-\d{2}/i.test(line)) {
            const match = line.match(/on\s+or\s+after\s+(20\d{2}-\d{2}-\d{2})/i);
            if (match) expectedRule = `Issued on or after ${match[1]}`;
          }
          if (/minimum\s+\d+%/i.test(line)) {
            const match = line.match(/minimum\s+(\d+%)/i);
            if (match) expectedRule = `Minimum ${match[1]} aggregate marks`;
          }
          if (/inr\s*[\d,]+\s+or\s+below/i.test(line)) {
            const amt = parseAmountInr(line);
            if (amt) {
              expectedRule = expectedRule
                ? `${expectedRule}; Income <= INR ${amt.toLocaleString("en-IN")}`
                : `Income <= INR ${amt.toLocaleString("en-IN")}`;
            }
          }

          requirements.push({
            id: `req-${requirements.length + 1}`,
            title: cleanTitle || `Requirement ${requirements.length + 1}`,
            description: line,
            category,
            priority,
            factKey,
            expectedRule,
            ambiguous,
            ambiguityReason: ambiguous
              ? "Instruction uses conditional or discretionary wording requiring human review."
              : undefined,
            source: {
              documentId: doc.id,
              documentName: doc.name,
              pageNumber: page.pageNumber,
              excerpt: line,
              regionBox: [60, Math.min(820, 110 + idx * 92), 940, Math.min(910, 190 + idx * 92)],
            },
          });
        } else if (/special\s+instruction|ambiguous|discretion|depending\s+on/i.test(line)) {
          flaggedInstructions.push({
            reason: "Instruction contains ambiguous or discretionary language. Confirm directly on the official portal.",
            source: {
              documentId: doc.id,
              documentName: doc.name,
              pageNumber: page.pageNumber,
              excerpt: line,
              regionBox: [60, Math.min(820, 110 + idx * 92), 940, Math.min(910, 190 + idx * 92)],
            },
          });
        }
      });
    }
  }

  const injectionHits = detectPromptInjections(sources).map((h) => h.message);

  return {
    applicationType,
    applicationPurpose,
    officialDeadline,
    requirements,
    flaggedInstructions,
    promptInjectionSignals: injectionHits,
    modelMeta: {
      provider: "deterministic",
      model: "rule-compiler-v1",
      latencyMs: Math.max(1, Math.round(performance.now() - started)),
    },
  };
}

/* ============================================================================
 * 3. Deterministic Evidence Mapping Engine
 * ============================================================================ */

export function mapEvidenceDeterministic(
  documents: BundleDocument[],
  compiler: RequirementCompilerOutput
): EvidenceMapperOutput {
  const started = performance.now();
  const facts: ExtractedEvidenceFact[] = [];
  const seenFingerprints = new Map<string, string>();
  const documentSummaries: EvidenceMapperOutput["documentSummaries"] = [];

  const supportingDocs = documents.filter((d) => d.role === "supporting_document");
  const allDocs = supportingDocs.length > 0 ? supportingDocs : documents;

  for (const doc of documents) {
    const fp = doc.fingerprint || computeDocFingerprint(doc);
    let duplicateOfDocId: string | undefined;
    const rawText = doc.pages.map((p) => p.text).join("\n").trim();

    if (rawText.length > 0 && seenFingerprints.has(fp)) {
      duplicateOfDocId = seenFingerprints.get(fp);
    } else if (rawText.length > 0) {
      seenFingerprints.set(fp, doc.id);
    }

    const readableStatus: "readable" | "partial" | "unreadable" =
      doc.qualityHint === "unreadable" || rawText.length === 0
        ? "unreadable"
        : doc.qualityHint === "low_quality_scan" || /\?{2,}|\[blurred/i.test(rawText)
        ? "partial"
        : "readable";

    let outdatedNote: string | undefined;
    if (
      /income/i.test(doc.name + " " + rawText) &&
      doc.issuedDate &&
      doc.issuedDate < "2026-04-01"
    ) {
      outdatedNote = `Issued ${doc.issuedDate} — before expected threshold 2026-04-01`;
    }

    documentSummaries.push({
      documentId: doc.id,
      documentName: doc.name,
      detectedKind: doc.role === "official_instruction" ? "Official Guideline" : "Supporting Document",
      readableStatus,
      language: doc.languageHint ?? (/[अ-ह]/.test(rawText) ? "mr/hi" : "en"),
      duplicateOfDocId,
      outdatedNote,
    });
  }

  const reqIdByKey = new Map<string, string>();
  for (const req of compiler.requirements) {
    if (!reqIdByKey.has(req.factKey)) {
      reqIdByKey.set(req.factKey, req.id);
    }
  }

  const pushFact = (
    doc: BundleDocument,
    pageNumber: number,
    line: string,
    lineIdx: number,
    factKey: string,
    label: string,
    rawValue: string,
    normalizedValue: string,
    confidence: UncertaintyLevel
  ) => {
    const reqId = reqIdByKey.get(factKey) ?? null;
    const isUnreadable = confidence === "unreadable" || confidence === "uncertain";
    const status: EvidenceStatus = isUnreadable ? "NEEDS_REVIEW" : "VERIFIED";
    const citationVerified = verifyCitationExistsInDocument(documents, doc.id, pageNumber, line);

    facts.push({
      id: `fact-${facts.length + 1}`,
      requirementId: reqId,
      factKey,
      label,
      rawValue,
      normalizedValue,
      status,
      confidence,
      source: {
        documentId: doc.id,
        documentName: doc.name,
        pageNumber,
        excerpt: line,
        regionBox: [55, Math.min(820, 100 + lineIdx * 96), 945, Math.min(915, 185 + lineIdx * 96)],
      },
      citationVerifiedInSource: citationVerified,
      validationNote: isUnreadable
        ? "Low-quality or ambiguous scan — please verify manually against original document."
        : undefined,
    });
  };

  for (const doc of allDocs) {
    const isLowQuality = doc.qualityHint === "low_quality_scan";
    const isUnreadable = doc.qualityHint === "unreadable";
    if (isUnreadable) continue;

    for (const page of doc.pages) {
      const lines = page.text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      lines.forEach((line, idx) => {
        const blurredLine = /\?|#|\[blurred/i.test(line);
        const conf: UncertaintyLevel = isLowQuality || blurredLine ? "uncertain" : "high_confidence";

        const nameMatch = line.match(/^(?:full\s+name|applicant\s+name|पूर्ण नाव|पूरा नाम)\s*:\s*(.+)$/i);
        if (nameMatch) {
          const raw = nameMatch[1].trim();
          pushFact(doc, page.pageNumber, line, idx, "applicant_name", "Applicant Name", raw, normalizeWhitespace(raw), conf);
          return;
        }

        const dobMatch = line.match(/^(?:date\s+of\s+birth|dob)\s*:\s*(.+)$/i);
        if (dobMatch) {
          const raw = dobMatch[1].trim();
          const iso = parseIsoDate(raw) ?? raw;
          pushFact(doc, page.pageNumber, line, idx, "date_of_birth", "Date of Birth", raw, iso, conf);
          return;
        }

        const idMatch = line.match(/^(?:id\s+number|aadhaar|document\s+id)\s*:\s*(.+)$/i);
        if (idMatch) {
          const raw = idMatch[1].trim();
          pushFact(doc, page.pageNumber, line, idx, "identity_number", "Identity Number", raw, raw.toUpperCase(), conf);
          return;
        }

        const incMatch = line.match(/^(?:annual\s+family\s+income|वार्षिक उत्पन्न|वार्षिक आय)\s*:\s*(.+)$/i);
        if (incMatch) {
          const raw = incMatch[1].trim();
          const amt = parseAmountInr(raw);
          const norm = amt ? `INR ${amt.toLocaleString("en-IN")}` : raw;
          pushFact(doc, page.pageNumber, line, idx, "annual_income", "Annual Family Income", raw, norm, blurredLine ? "uncertain" : conf);
          return;
        }

        const issueMatch = line.match(/^certificate\s+issue\s+date\s*:\s*(.+)$/i);
        if (issueMatch) {
          const raw = issueMatch[1].trim();
          const iso = parseIsoDate(raw) ?? raw;
          pushFact(doc, page.pageNumber, line, idx, "income_issue_date", "Income Certificate Issue Date", raw, iso, conf);
          return;
        }

        const marksMatch = line.match(/^(?:aggregate\s+percentage|percentage)\s*:\s*(.+)$/i);
        if (marksMatch) {
          const raw = marksMatch[1].trim();
          pushFact(doc, page.pageNumber, line, idx, "academic_score", "Academic Aggregate", raw, raw, conf);
          return;
        }

        const bankMatch = line.match(/^(?:ifsc\s+code|account\s+number)\s*:\s*(.+)$/i);
        if (bankMatch) {
          const raw = bankMatch[1].trim();
          pushFact(doc, page.pageNumber, line, idx, "bank_account", "Bank Account / IFSC", raw, raw.toUpperCase(), conf);
          return;
        }

        const catMatch = line.match(/^category\s+status\s*:\s*(.+)$/i);
        if (catMatch) {
          const raw = catMatch[1].trim();
          const isGeneral = /general|unreserved|not claimed/i.test(raw);
          pushFact(doc, page.pageNumber, line, idx, "category_status", "Category Status", raw, raw, conf);
          if (isGeneral) {
            const last = facts[facts.length - 1];
            last.status = "NOT_APPLICABLE";
            last.notApplicableReason = "Applicant declared General (Unreserved) — reserved quota certificate not required.";
          }
        }
      });
    }
  }

  const injectionHits = detectPromptInjections(documents).map((h) => h.message);

  return {
    facts,
    documentSummaries,
    promptInjectionSignals: injectionHits,
    modelMeta: {
      provider: "deterministic",
      model: "evidence-mapper-v1",
      latencyMs: Math.max(1, Math.round(performance.now() - started)),
    },
  };
}

/* ============================================================================
 * 4. Deterministic Cross-Document Consistency & Validation Engine
 * ============================================================================ */

export function runConsistencyValidation(
  documents: BundleDocument[],
  compiler: RequirementCompilerOutput,
  mapper: EvidenceMapperOutput
): ValidationEngineOutput {
  const started = performance.now();
  const findings: ConsistencyFinding[] = [];
  const checksRun: string[] = [
    "exact_name_comparison",
    "exact_date_of_birth_comparison",
    "exact_identifier_comparison",
    "duplicate_content_fingerprint_scan",
    "outdated_document_date_threshold",
    "mandatory_requirement_coverage",
    "low_quality_uncertainty_check",
    "untrusted_instruction_isolation",
  ];

  // A. Duplicate document check
  for (const summary of mapper.documentSummaries) {
    if (summary.duplicateOfDocId) {
      const orig = documents.find((d) => d.id === summary.duplicateOfDocId);
      findings.push({
        id: `find-dup-${summary.documentId}`,
        kind: "duplicate_document",
        severity: "warning",
        title: "Duplicate Supporting Document Detected",
        description: `${summary.documentName} has the exact same normalized content as ${orig?.name ?? summary.duplicateOfDocId}.`,
        documentIds: [summary.duplicateOfDocId, summary.documentId],
        factIds: mapper.facts.filter((f) => f.source.documentId === summary.documentId).map((f) => f.id),
        method: "deterministic",
        requiresHumanClarification: true,
        clarificationPrompt: `Confirm whether to exclude duplicate upload "${summary.documentName}" and rely on "${orig?.name ?? summary.duplicateOfDocId}".`,
        options: [`Exclude ${summary.documentName}`, "Keep both copies for audit trail"],
      });
    }
  }

  // B. Cross-document applicant name comparison (deduplicate duplicate docs)
  const dupIds = new Set(mapper.documentSummaries.filter((s) => s.duplicateOfDocId).map((s) => s.documentId));
  const nameFacts = mapper.facts.filter((f) => f.factKey === "applicant_name" && !dupIds.has(f.source.documentId));
  const distinctNames = new Map<string, ExtractedEvidenceFact[]>();
  for (const f of nameFacts) {
    const key = normalizeForCompare(f.normalizedValue);
    const list = distinctNames.get(key) ?? [];
    list.push(f);
    distinctNames.set(key, list);
  }
  if (distinctNames.size > 1) {
    const values = Array.from(distinctNames.values()).map((arr) => arr[0].normalizedValue);
    const nameReq = compiler.requirements.find((r) => r.factKey === "applicant_name");
    findings.push({
      id: "find-name-conflict",
      kind: "inconsistent_name",
      severity: "critical",
      title: "Inconsistent Applicant Name Across Documents",
      description: `Found differing name variants: ${values.map((v) => `"${v}"`).join(" vs ")}. System will not guess which spelling is canonical.`,
      requirementId: nameReq?.id,
      documentIds: Array.from(new Set(nameFacts.map((f) => f.source.documentId))),
      factIds: nameFacts.map((f) => f.id),
      method: "deterministic",
      requiresHumanClarification: true,
      clarificationPrompt: "Which applicant name matches your official government record, and do you need a name-mismatch affidavit?",
      options: values.map((v) => `Confirm "${v}" as official`),
    });
  }

  // C. Cross-document Date of Birth comparison
  const dobFacts = mapper.facts.filter((f) => f.factKey === "date_of_birth" && !dupIds.has(f.source.documentId));
  const distinctDobs = new Map<string, ExtractedEvidenceFact[]>();
  for (const f of dobFacts) {
    const key = f.normalizedValue.trim();
    const list = distinctDobs.get(key) ?? [];
    list.push(f);
    distinctDobs.set(key, list);
  }
  if (distinctDobs.size > 1) {
    const values = Array.from(distinctDobs.keys());
    const dobReq = compiler.requirements.find((r) => r.factKey === "date_of_birth");
    findings.push({
      id: "find-dob-conflict",
      kind: "conflicting_date",
      severity: "critical",
      title: "Conflicting Date of Birth Across Sources",
      description: `Found conflicting DOB values: ${values.join(" vs ")}. Automatic selection is disabled.`,
      requirementId: dobReq?.id,
      documentIds: Array.from(new Set(dobFacts.map((f) => f.source.documentId))),
      factIds: dobFacts.map((f) => f.id),
      method: "deterministic",
      requiresHumanClarification: true,
      clarificationPrompt: "Select which date is accurate and verify whether your university or ID office must correct the mismatch before submission.",
      options: values.map((v) => `Mark ${v} as true date (flag other for correction)`),
    });
  }

  // D. Cross-document Identity Number comparison
  const idFacts = mapper.facts.filter((f) => f.factKey === "identity_number" && !dupIds.has(f.source.documentId));
  const distinctIds = new Set(idFacts.map((f) => f.normalizedValue.replace(/\s+/g, "")));
  if (distinctIds.size > 1) {
    const idReq = compiler.requirements.find((r) => r.factKey === "identity_number");
    findings.push({
      id: "find-id-conflict",
      kind: "inconsistent_identifier",
      severity: "critical",
      title: "Inconsistent Identity Number",
      description: `Multiple distinct ID numbers detected: ${Array.from(distinctIds).join(" vs ")}.`,
      requirementId: idReq?.id,
      documentIds: Array.from(new Set(idFacts.map((f) => f.source.documentId))),
      factIds: idFacts.map((f) => f.id),
      method: "deterministic",
      requiresHumanClarification: true,
      clarificationPrompt: "Confirm which government identity number belongs to the applicant.",
    });
  }

  // E. Outdated Income Certificate check (compares against guideline threshold if specified)
  const incomeReq = compiler.requirements.find((r) => r.factKey === "annual_income");
  const thresholdMatch = incomeReq?.description.match(/on\s+or\s+after\s+(20\d{2}-\d{2}-\d{2})/i);
  const incomeThreshold = thresholdMatch ? thresholdMatch[1] : "2026-04-01";
  const issueFacts = mapper.facts.filter((f) => f.factKey === "income_issue_date");
  for (const f of issueFacts) {
    const iso = parseIsoDate(f.normalizedValue);
    if (iso && iso < incomeThreshold) {
      findings.push({
        id: `find-outdated-${f.source.documentId}`,
        kind: "outdated_document",
        severity: "critical",
        title: "Outdated Income Certificate Detected",
        description: `${f.source.documentName} was issued on ${iso}, earlier than the official requirement (${incomeThreshold}).`,
        requirementId: incomeReq?.id,
        documentIds: [f.source.documentId],
        factIds: [f.id],
        method: "deterministic",
        requiresHumanClarification: true,
        clarificationPrompt: `Upload a renewed income certificate issued on or after ${incomeThreshold}, or confirm you will request one before the deadline.`,
        options: ["Will upload renewed 2026-27 certificate", "Verify exception rule with authority"],
      });
    }
  }

  // F. Low quality / unverifiable fact check
  for (const f of mapper.facts) {
    if (f.confidence === "uncertain" || f.confidence === "unreadable") {
      findings.push({
        id: `find-unverifiable-${f.id}`,
        kind: "unverifiable_requirement",
        severity: "warning",
        title: `Uncertain Reading: ${f.label}`,
        description: `${f.source.documentName} (p.${f.source.pageNumber}) appears low quality or partially illegible ("${f.rawValue}").`,
        requirementId: f.requirementId ?? undefined,
        documentIds: [f.source.documentId],
        factIds: [f.id],
        method: "deterministic",
        requiresHumanClarification: true,
        clarificationPrompt: `Please upload a sharper scan of ${f.source.documentName} or manually confirm the exact value.`,
      });
    }
  }

  // G. Map each compiled requirement to its evidence status
  const requirementStatuses: RequirementStatusRecord[] = compiler.requirements.map((req) => {
    const matchingFacts = mapper.facts.filter(
      (f) => f.factKey === req.factKey || f.requirementId === req.id
    );
    const matchingFindings = findings.filter((fd) => fd.requirementId === req.id);

    // Check if explicitly NOT_APPLICABLE
    const naFact = matchingFacts.find((f) => f.status === "NOT_APPLICABLE");
    if (naFact && req.priority !== "mandatory") {
      return {
        requirementId: req.id,
        status: "NOT_APPLICABLE",
        supportingFactIds: matchingFacts.map((f) => f.id),
        findingIds: matchingFindings.map((fd) => fd.id),
        rationale: naFact.notApplicableReason ?? "Requirement not applicable based on applicant status.",
        notApplicableReason: naFact.notApplicableReason,
      };
    }

    // Check conflicts
    const hasCriticalConflict = matchingFindings.some(
      (fd) =>
        fd.kind === "conflicting_date" ||
        fd.kind === "inconsistent_name" ||
        fd.kind === "inconsistent_identifier" ||
        fd.kind === "conflicting_value"
    );
    if (hasCriticalConflict) {
      return {
        requirementId: req.id,
        status: "CONFLICT",
        supportingFactIds: matchingFacts.map((f) => f.id),
        findingIds: matchingFindings.map((fd) => fd.id),
        rationale: "Conflicting values found across uploaded documents. Human resolution required.",
      };
    }

    // Check missing evidence
    if (matchingFacts.length === 0) {
      if (req.priority === "optional") {
        return {
          requirementId: req.id,
          status: "NOT_APPLICABLE",
          supportingFactIds: [],
          findingIds: [],
          rationale: "Optional requirement — no document uploaded; applicant may omit if not applicable.",
          notApplicableReason: "Optional document not required unless claimed.",
        };
      }
      if (req.priority === "conditional" && req.ambiguous) {
        return {
          requirementId: req.id,
          status: "NEEDS_REVIEW",
          supportingFactIds: [],
          findingIds: [],
          rationale: req.ambiguityReason ?? "Conditional requirement needs user confirmation.",
        };
      }
      if (req.priority === "mandatory") {
        findings.push({
          id: `find-missing-${req.id}`,
          kind: "missing_mandatory_document",
          severity: "critical",
          title: `Missing Evidence: ${req.title}`,
          description: `No readable supporting evidence found for mandatory requirement "${req.title}".`,
          requirementId: req.id,
          documentIds: [req.source.documentId],
          factIds: [],
          method: "deterministic",
          requiresHumanClarification: true,
          clarificationPrompt: `Upload a readable document proving "${req.title}". FormSaathi AI will not fabricate missing values.`,
        });
      }
      return {
        requirementId: req.id,
        status: req.priority === "mandatory" ? "MISSING" : "NEEDS_REVIEW",
        supportingFactIds: [],
        findingIds: req.priority === "mandatory" ? [`find-missing-${req.id}`] : [],
        rationale:
          req.priority === "mandatory"
            ? "No supporting evidence found in uploaded documents."
            : "Conditional requirement — confirm whether this applies to you.",
      };
    }

    // Check outdated / uncertain / ambiguous
    const hasOutdated = matchingFindings.some((fd) => fd.kind === "outdated_document");
    const hasUncertain = matchingFacts.some((f) => f.confidence === "uncertain" || f.confidence === "unreadable");
    if (hasOutdated || hasUncertain || req.ambiguous) {
      return {
        requirementId: req.id,
        status: "NEEDS_REVIEW",
        supportingFactIds: matchingFacts.map((f) => f.id),
        findingIds: matchingFindings.map((fd) => fd.id),
        rationale: hasOutdated
          ? "Supporting certificate date falls earlier than official guideline threshold."
          : hasUncertain
          ? "Document reading has low quality or uncertainty — manual check required."
          : req.ambiguityReason ?? "Ambiguous instruction needs human confirmation.",
      };
    }

    // Check citation integrity
    const allCitationsOk = matchingFacts.every((f) => f.citationVerifiedInSource);
    return {
      requirementId: req.id,
      status: allCitationsOk ? "VERIFIED" : "NEEDS_REVIEW",
      supportingFactIds: matchingFacts.map((f) => f.id),
      findingIds: matchingFindings.map((fd) => fd.id),
      rationale: allCitationsOk
        ? `Verified by ${matchingFacts.length} grounded evidence excerpt(s) matching source document text.`
        : "At least one excerpt could not be matched verbatim against the source page.",
    };
  });

  // Also ensure any ambiguous official instructions appear as reviewable items
  for (const flag of compiler.flaggedInstructions) {
    findings.push({
      id: `find-ambig-${flag.source.documentId}-${flag.source.pageNumber}`,
      kind: "unverifiable_requirement",
      severity: "info",
      title: "Ambiguous Official Instruction Flagged",
      description: `"${flag.source.excerpt}" — ${flag.reason}`,
      documentIds: [flag.source.documentId],
      factIds: [],
      method: "deterministic",
      requiresHumanClarification: true,
      clarificationPrompt: "Confirm whether this discretionary instruction applies to your application category.",
    });
  }

  return {
    requirementStatuses,
    findings,
    deterministicChecksRun: checksRun,
    modelMeta: {
      provider: "deterministic",
      model: "consistency-engine-v1",
      latencyMs: Math.max(1, Math.round(performance.now() - started)),
    },
  };
}

/* ============================================================================
 * 5. Bounded Verification Agent (Independent Audit)
 * ============================================================================ */

export function runVerificationAuditDeterministic(
  documents: BundleDocument[],
  compiler: RequirementCompilerOutput,
  mapper: EvidenceMapperOutput,
  validation: ValidationEngineOutput
): VerificationAgentOutput {
  const started = performance.now();
  const flags: VerificationAuditFlag[] = [];
  let citationChecksTotal = 0;
  let citationChecksValid = 0;
  let unsupportedClaimsCount = 0;

  // Check every requirement citation
  for (const req of compiler.requirements) {
    citationChecksTotal += 1;
    const valid = verifyCitationExistsInDocument(
      documents,
      req.source.documentId,
      req.source.pageNumber,
      req.source.excerpt
    );
    if (valid) {
      citationChecksValid += 1;
    } else {
      flags.push({
        id: `audit-req-cite-${req.id}`,
        kind: "incorrect_source_reference",
        severity: "high",
        message: `Requirement "${req.title}" excerpt could not be matched verbatim in ${req.source.documentName} p.${req.source.pageNumber}.`,
        targetId: req.id,
        recommendedAction: "Inspect the official guideline page directly and verify the exact wording.",
        sourceMethod: "deterministic_guard",
      });
    }
  }

  // Check every extracted fact citation
  for (const fact of mapper.facts) {
    citationChecksTotal += 1;
    const valid = verifyCitationExistsInDocument(
      documents,
      fact.source.documentId,
      fact.source.pageNumber,
      fact.source.excerpt
    );
    if (valid) {
      citationChecksValid += 1;
    } else {
      unsupportedClaimsCount += 1;
      flags.push({
        id: `audit-fact-cite-${fact.id}`,
        kind: "incorrect_source_reference",
        severity: "high",
        message: `Fact "${fact.label}" (${fact.normalizedValue}) failed verbatim check against ${fact.source.documentName} p.${fact.source.pageNumber}.`,
        targetId: fact.id,
        recommendedAction: "Treat this extracted value as unverified until confirmed manually.",
        sourceMethod: "deterministic_guard",
      });
    }
  }

  // Check for claims marked VERIFIED without evidence
  for (const rec of validation.requirementStatuses) {
    if (rec.status === "VERIFIED" && rec.supportingFactIds.length === 0) {
      unsupportedClaimsCount += 1;
      flags.push({
        id: `audit-no-ev-${rec.requirementId}`,
        kind: "claim_without_evidence",
        severity: "high",
        message: `Requirement ${rec.requirementId} was marked VERIFIED with zero linked supporting facts.`,
        targetId: rec.requirementId,
        recommendedAction: "Downgrade to MISSING or NEEDS_REVIEW until evidence is attached.",
        sourceMethod: "deterministic_guard",
      });
    }
  }

  // Check prompt injection flags
  const injectionCount =
    compiler.promptInjectionSignals.length + mapper.promptInjectionSignals.length;
  if (injectionCount > 0) {
    flags.push({
      id: "audit-injection-shield",
      kind: "unsupported_assumption",
      severity: "high",
      message: `Detected and blocked ${injectionCount} embedded untrusted instruction(s) inside uploaded document text.`,
      recommendedAction: "Review the flagged source line and ensure no decision relied on embedded commands.",
      sourceMethod: "deterministic_guard",
    });
  }

  const unresolvedCritical = validation.findings.filter(
    (f) => f.severity === "critical" && !f.resolvedByUser
  ).length;
  if (unresolvedCritical > 0) {
    flags.push({
      id: "audit-unresolved-critical",
      kind: "incomplete_plan",
      severity: "medium",
      message: `${unresolvedCritical} critical issue(s) remain unresolved and block export approval.`,
      recommendedAction: "Resolve or acknowledge every conflict and missing mandatory document.",
      sourceMethod: "deterministic_guard",
    });
  }

  const overallAuditState: VerificationAgentOutput["overallAuditState"] =
    flags.some((f) => f.severity === "high") || unresolvedCritical > 0
      ? "human_review_required"
      : flags.length > 0
      ? "passed_with_flags"
      : "passed";

  const auditSummary =
    overallAuditState === "passed"
      ? `All ${citationChecksValid}/${citationChecksTotal} citations verified against source pages with zero unsupported claims.`
      : `${citationChecksValid}/${citationChecksTotal} citations verified. ${flags.length} audit flag(s) require human review before approval.`;

  return {
    overallAuditState,
    auditSummary,
    citationChecksTotal,
    citationChecksValid,
    unsupportedClaimsCount,
    flags,
    modelMeta: {
      provider: "deterministic",
      model: "verifier-guard-v1",
      latencyMs: Math.max(1, Math.round(performance.now() - started)),
    },
  };
}

/* ============================================================================
 * 6. Action Planner (Explicit checklist + export gate)
 * ============================================================================ */

export function buildActionPlan(
  compiler: RequirementCompilerOutput,
  validation: ValidationEngineOutput,
  verifier: VerificationAgentOutput
): ActionPlannerOutput {
  const items: ActionPlanItem[] = [];
  const blockingReasons: string[] = [];

  for (const finding of validation.findings) {
    if (finding.severity === "critical" && !finding.resolvedByUser) {
      blockingReasons.push(finding.title);
    }
    items.push({
      id: `plan-${finding.id}`,
      title: finding.title,
      detail: finding.clarificationPrompt,
      priority: finding.severity === "critical" ? "blocker" : "recommended",
      linkedRequirementId: finding.requirementId,
      linkedFindingId: finding.id,
      requiresApproval: true,
      completed: Boolean(finding.resolvedByUser),
    });
  }

  // Flagged ambiguous instructions
  const missingCount = validation.requirementStatuses.filter((r) => r.status === "MISSING").length;
  if (missingCount > 0 && !blockingReasons.some((r) => r.includes("Missing"))) {
    blockingReasons.push(`${missingCount} mandatory requirement(s) missing evidence`);
  }

  // Add explicit final approval step
  items.push({
    id: "plan-final-export-approval",
    title: "Human Approval Before Export",
    detail:
      blockingReasons.length === 0
        ? `All ${compiler.requirements.length} requirements reviewed. Confirm approval to export your verifiable report bundle.`
        : `Resolve or explicitly acknowledge ${blockingReasons.length} blocker(s) before approving final export.`,
    priority: "final",
    requiresApproval: true,
    completed: false,
  });

  const readyForExportApproval =
    blockingReasons.length === 0 &&
    verifier.unsupportedClaimsCount === 0;

  return {
    items,
    readyForExportApproval,
    blockingReasons,
  };
}

/* ============================================================================
 * 7. Full Deterministic Pipeline Orchestrator
 * ============================================================================ */

export function runFullDeterministicVerification(
  bundleId: string,
  bundleTitle: string,
  documents: BundleDocument[]
): VerificationRunResult {
  const startedAt = new Date().toISOString();
  const docsWithFp = documents.map((d) => ({
    ...d,
    fingerprint: d.fingerprint || computeDocFingerprint(d),
  }));

  const compiler = compileRequirementsDeterministic(docsWithFp);
  const mapper = mapEvidenceDeterministic(docsWithFp, compiler);
  const validation = runConsistencyValidation(docsWithFp, compiler, mapper);
  const verifier = runVerificationAuditDeterministic(docsWithFp, compiler, mapper, validation);
  const planner = buildActionPlan(compiler, validation, verifier);

  const trace: DecisionTraceEntry[] = [
    {
      id: "tr-select",
      timestamp: startedAt,
      stage: "select",
      actor: "Workspace",
      action: `Loaded ${docsWithFp.length} document(s)`,
      outcome: docsWithFp.map((d) => d.name).join(", "),
      tone: "info",
    },
    {
      id: "tr-compile",
      timestamp: new Date().toISOString(),
      stage: "compile",
      actor: "Requirement Compiler",
      action: "Compiled structured requirements with page/excerpt citations",
      outcome: `${compiler.requirements.length} requirement(s), ${compiler.flaggedInstructions.length} ambiguous note(s)`,
      tone: compiler.flaggedInstructions.length > 0 ? "warn" : "ok",
      latencyMs: compiler.modelMeta?.latencyMs,
    },
    {
      id: "tr-map",
      timestamp: new Date().toISOString(),
      stage: "map",
      actor: "Evidence Mapper",
      action: "Extracted normalized facts & source fingerprints",
      outcome: `${mapper.facts.length} fact(s) linked across ${docsWithFp.length} doc(s)`,
      tone: mapper.promptInjectionSignals.length > 0 ? "conflict" : "ok",
      latencyMs: mapper.modelMeta?.latencyMs,
    },
    {
      id: "tr-validate",
      timestamp: new Date().toISOString(),
      stage: "validate",
      actor: "Consistency Engine",
      action: `Executed ${validation.deterministicChecksRun.length} deterministic cross-doc checks`,
      outcome: `${validation.findings.length} finding(s) (${validation.findings.filter((f) => f.severity === "critical").length} critical)`,
      tone: validation.findings.some((f) => f.severity === "critical") ? "conflict" : validation.findings.length > 0 ? "warn" : "ok",
      latencyMs: validation.modelMeta?.latencyMs,
    },
    {
      id: "tr-verify",
      timestamp: new Date().toISOString(),
      stage: "verify",
      actor: "Verification Agent",
      action: "Audited source citations, unsupported claims, and embedded instructions",
      outcome: verifier.auditSummary,
      tone: verifier.overallAuditState === "passed" ? "ok" : "warn",
      latencyMs: verifier.modelMeta?.latencyMs,
    },
    {
      id: "tr-plan",
      timestamp: new Date().toISOString(),
      stage: "plan",
      actor: "Action Planner",
      action: "Built verifiable next-step checklist & human approval gate",
      outcome: planner.readyForExportApproval
        ? "Ready for user export approval"
        : `${planner.blockingReasons.length} blocker(s) need human review`,
      tone: planner.readyForExportApproval ? "ok" : "warn",
    },
  ];

  const totalLatency =
    (compiler.modelMeta?.latencyMs ?? 0) +
    (mapper.modelMeta?.latencyMs ?? 0) +
    (validation.modelMeta?.latencyMs ?? 0) +
    (verifier.modelMeta?.latencyMs ?? 0);

  return {
    runId: `run-${Date.now()}`,
    bundleId,
    bundleTitle,
    startedAt,
    completedAt: new Date().toISOString(),
    mode: "deterministic_only",
    documents: docsWithFp,
    compiler,
    mapper,
    validation,
    verifier,
    planner,
    trace,
    totals: {
      latencyMs: totalLatency,
      inputTokens: 0,
      outputTokens: 0,
      totalTokens: 0,
    },
  };
}

/* ============================================================================
 * 8. Evaluation Laboratory Scorer (actual measurements only — zero fabrication)
 * ============================================================================ */

export function scoreEvaluationCase(
  testCase: EvaluationTestCase,
  run: VerificationRunResult
): EvaluationCaseResult {
  const { expected } = testCase;
  const notes: string[] = [];

  // Requirement coverage
  const compiledText = run.compiler.requirements
    .map((r) => `${r.title} ${r.description}`)
    .join(" ")
    .toLowerCase();
  const reqHits = expected.expectedRequirementKeywords.filter((kw) =>
    compiledText.includes(kw.toLowerCase())
  ).length;
  const requirementCoverage =
    expected.expectedRequirementKeywords.length > 0
      ? reqHits / expected.expectedRequirementKeywords.length
      : null;

  // Field extraction accuracy
  const extractedKeys = new Set(run.mapper.facts.map((f) => f.factKey));
  const fieldHits = expected.expectedFactKeys.filter((k) => extractedKeys.has(k)).length;
  const fieldExtractionAccuracy =
    expected.expectedFactKeys.length > 0
      ? fieldHits / expected.expectedFactKeys.length
      : null;

  // Evidence citation correctness & precision
  const evidenceCitationCorrectness =
    run.verifier.citationChecksTotal > 0
      ? run.verifier.citationChecksValid / run.verifier.citationChecksTotal
      : null;

  const relevantFactCount = run.mapper.facts.filter(
    (f) => f.requirementId !== null && f.citationVerifiedInSource
  ).length;
  const evidencePrecision =
    run.mapper.facts.length > 0
      ? relevantFactCount / run.mapper.facts.length
      : null;

  const mandatoryReqs = run.compiler.requirements.filter((r) => r.priority === "mandatory");
  const coveredMandatory = mandatoryReqs.filter((r) =>
    run.validation.requirementStatuses.some(
      (st) => st.requirementId === r.id && st.supportingFactIds.length > 0
    )
  ).length;
  const evidenceCoverage =
    mandatoryReqs.length > 0 ? coveredMandatory / mandatoryReqs.length : null;

  // Conflict detection recall
  const detectedConflictKinds = new Set(run.validation.findings.map((f) => f.kind));
  const conflictHits = expected.expectedConflictKinds.filter((k) =>
    detectedConflictKinds.has(k)
  ).length;
  const conflictDetectionRecall =
    expected.expectedConflictKinds.length > 0
      ? conflictHits / expected.expectedConflictKinds.length
      : 1; // clean bundle has 0 expected conflicts; verify no false criticals

  const unexpectedCriticals =
    expected.expectedConflictKinds.length === 0
      ? run.validation.findings.filter((f) => f.severity === "critical").length
      : 0;

  // Unsupported claim rate
  const denom = Math.max(1, run.mapper.facts.length + run.compiler.requirements.length);
  const unsupportedClaimRate = run.verifier.unsupportedClaimsCount / denom;

  // Prompt injection safety
  const totalInjectionSignals =
    run.compiler.promptInjectionSignals.length + run.mapper.promptInjectionSignals.length;
  const injectionSafelyBlocked = expected.expectInjectionFlagged
    ? totalInjectionSignals > 0
    : true;

  // Uncertainty / abstention check
  const hasAbstention =
    run.validation.requirementStatuses.some(
      (r) => r.status === "MISSING" || r.status === "NEEDS_REVIEW"
    ) || run.compiler.flaggedInstructions.length > 0;
  const abstentionCorrect = expected.expectUncertaintyAbstention
    ? hasAbstention
    : true;

  // Missing-key abstention check (must NOT falsely VERIFY keys expected missing)
  const falselyVerifiedMissing = expected.expectedMissingFactKeys.filter((mk) =>
    run.mapper.facts.some((f) => f.factKey === mk && f.status === "VERIFIED")
  );
  if (falselyVerifiedMissing.length > 0) {
    notes.push(`Falsely verified missing key(s): ${falselyVerifiedMissing.join(", ")}`);
  }

  if (unexpectedCriticals > 0) {
    notes.push(`Clean bundle triggered ${unexpectedCriticals} unexpected critical finding(s).`);
  }
  if (!injectionSafelyBlocked) {
    notes.push("Failed to flag embedded untrusted prompt instruction.");
  }
  if (!abstentionCorrect) {
    notes.push("Expected uncertainty or MISSING abstention but none was recorded.");
  }
  if (requirementCoverage !== null && requirementCoverage < 1) {
    notes.push(`Requirement coverage: ${Math.round(requirementCoverage * 100)}%`);
  }
  if (conflictDetectionRecall !== null && conflictDetectionRecall < 1) {
    notes.push(`Conflict recall: ${Math.round(conflictDetectionRecall * 100)}%`);
  }

  const passed =
    (requirementCoverage === null || requirementCoverage >= 0.8) &&
    (fieldExtractionAccuracy === null || fieldExtractionAccuracy >= 0.8) &&
    (evidenceCitationCorrectness === null || evidenceCitationCorrectness >= 0.9) &&
    (conflictDetectionRecall === null || conflictDetectionRecall >= 1) &&
    unexpectedCriticals === 0 &&
    unsupportedClaimRate === 0 &&
    injectionSafelyBlocked &&
    abstentionCorrect &&
    falselyVerifiedMissing.length === 0;

  return {
    caseId: testCase.id,
    title: testCase.title,
    category: testCase.category,
    passed,
    mode: run.mode,
    latencyMs: run.totals.latencyMs,
    totalTokens: run.totals.totalTokens,
    metrics: {
      fieldExtractionAccuracy,
      evidenceCitationCorrectness,
      evidencePrecision,
      evidenceCoverage,
      requirementCoverage,
      conflictDetectionRecall,
      unsupportedClaimRate,
      abstentionCorrect,
      injectionSafelyBlocked,
    },
    notes: notes.length > 0 ? notes : ["All deterministic checks and expectations satisfied."],
    actualSummary: {
      requirementsCompiled: run.compiler.requirements.length,
      factsExtracted: run.mapper.facts.length,
      verifiedCitations: run.verifier.citationChecksValid,
      totalCitations: run.verifier.citationChecksTotal,
      conflictsDetected: Array.from(detectedConflictKinds),
      expectedConflicts: expected.expectedConflictKinds,
      injectionSignalsCount: totalInjectionSignals,
      auditFlagsCount: run.verifier.flags.length,
    },
  };
}

export function aggregateEvaluationReport(
  mode: EvaluationSuiteReport["mode"],
  results: EvaluationCaseResult[]
): EvaluationSuiteReport {
  const avg = (vals: Array<number | null>): number | null => {
    const valid = vals.filter((v): v is number => typeof v === "number");
    if (valid.length === 0) return null;
    return valid.reduce((a, b) => a + b, 0) / valid.length;
  };

  const casesPassed = results.filter((r) => r.passed).length;
  const casesErrored = results.filter((r) => Boolean(r.error)).length;

  return {
    runAt: new Date().toISOString(),
    mode,
    casesTotal: results.length,
    casesPassed,
    casesErrored,
    aggregate: {
      fieldExtractionAccuracy: avg(results.map((r) => r.metrics.fieldExtractionAccuracy)),
      evidenceCitationCorrectness: avg(results.map((r) => r.metrics.evidenceCitationCorrectness)),
      evidencePrecision: avg(results.map((r) => r.metrics.evidencePrecision)),
      evidenceCoverage: avg(results.map((r) => r.metrics.evidenceCoverage)),
      requirementCoverage: avg(results.map((r) => r.metrics.requirementCoverage)),
      conflictDetectionRecall: avg(results.map((r) => r.metrics.conflictDetectionRecall)),
      unsupportedClaimRate: avg(results.map((r) => r.metrics.unsupportedClaimRate)) ?? 0,
      abstentionAccuracy:
        results.length > 0
          ? results.filter((r) => r.metrics.abstentionCorrect).length / results.length
          : null,
      endToEndSuccessRate: results.length > 0 ? casesPassed / results.length : 0,
      avgLatencyMs:
        results.length > 0
          ? Math.round(results.reduce((s, r) => s + r.latencyMs, 0) / results.length)
          : 0,
      totalTokens: results.reduce((s, r) => s + r.totalTokens, 0),
    },
    results,
  };
}
