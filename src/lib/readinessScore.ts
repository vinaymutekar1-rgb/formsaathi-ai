import type {
  ExtractedForm,
  ReadinessAssessment,
  ReadinessFactor,
  ValidationIssue,
} from "../types/form";
import { isFormDocument, isOfferDocument } from "../types/form";

/**
 * Transparent, deterministic Application Readiness Score calculator.
 * Measures task preparation completeness ONLY — never an official eligibility
 * probability, approval prediction, or legal/hiring guarantee.
 */
export function calculateReadinessScore(params: {
  doc: ExtractedForm;
  answers: Record<string, string>;
  validationIssues: ValidationIssue[];
  checkedChecklistIds: string[];
  planApproved: boolean;
  hasRunAiValidation: boolean;
  hasRunXRay: boolean;
  acknowledgedReminderIds: string[];
}): ReadinessAssessment {
  const {
    doc,
    answers,
    validationIssues,
    checkedChecklistIds,
    planApproved,
    hasRunAiValidation,
    hasRunXRay,
    acknowledgedReminderIds,
  } = params;

  const isForm = isFormDocument(doc.documentType);
  const isOffer = isOfferDocument(doc.documentType);

  const factors: ReadinessFactor[] = [];
  const completedItems: string[] = [];
  const missingItems: string[] = [];
  const clarificationItems: string[] = [];
  const nextActions: string[] = [];

  // Factor 1: Core Information Completeness (35 pts)
  if (isForm && doc.fields.length > 0) {
    const requiredFields = doc.fields.filter((f) => f.required);
    const targetFields = requiredFields.length > 0 ? requiredFields : doc.fields;
    const filled = targetFields.filter((f) => Boolean((answers[f.id] ?? "").trim()));
    const empty = targetFields.filter((f) => !(answers[f.id] ?? "").trim());
    const earned = Math.round((filled.length / targetFields.length) * 35);
    factors.push({
      id: "completeness",
      label: "Required information completeness",
      earned,
      max: 35,
      status: earned === 35 ? "complete" : earned > 0 ? "partial" : "missing",
      detail: `${filled.length} of ${targetFields.length} required fields filled.`,
      rule: "Weight 35%: proportional to answered required fields (or all fields if none marked required).",
    });
    if (filled.length === targetFields.length) {
      completedItems.push(`All ${targetFields.length} required fields completed.`);
    } else {
      missingItems.push(`${empty.length} required field(s): ${empty.slice(0, 4).map((f) => f.label).join(", ")}`);
      nextActions.push(`Complete the remaining ${empty.length} required form field(s).`);
    }
  } else if (isOffer && doc.offerLetterAnalysis) {
    const o = doc.offerLetterAnalysis;
    const keyFields = [
      ["Employer", o.employerName],
      ["Job Title", o.jobTitle],
      ["Work Location", o.workLocation],
      ["Joining Date", o.joiningDate],
      ["Compensation", o.compensationDetails],
      ["Probation Period", o.probationPeriod],
      ["Notice Period", o.noticePeriod],
    ] as const;
    const present = keyFields.filter(([, val]) => val && val !== "Not specified");
    const absent = keyFields.filter(([, val]) => !val || val === "Not specified");
    const earned = Math.round((present.length / keyFields.length) * 35);
    factors.push({
      id: "completeness",
      label: "Key terms captured",
      earned,
      max: 35,
      status: earned === 35 ? "complete" : earned > 0 ? "partial" : "missing",
      detail: `${present.length} of ${keyFields.length} core offer details explicitly stated in the letter.`,
      rule: "Weight 35%: proportional to core offer terms present (not 'Not specified').",
    });
    if (absent.length > 0) {
      clarificationItems.push(`Missing in letter: ${absent.map(([k]) => k).join(", ")}.`);
      nextActions.push(`Ask the issuer to confirm: ${absent.slice(0, 3).map(([k]) => k).join(", ")}.`);
    } else {
      completedItems.push("All 7 core offer terms are explicitly stated.");
    }
  } else {
    const factCount = doc.generalDocumentAnalysis?.keyFacts.length ?? 0;
    const sectionCount = doc.generalDocumentAnalysis?.sectionBreakdown.length ?? doc.sections.length;
    const earned = factCount > 0 || sectionCount > 0 ? 35 : 15;
    factors.push({
      id: "completeness",
      label: "Document content extracted",
      earned,
      max: 35,
      status: earned === 35 ? "complete" : "partial",
      detail: `${factCount} key facts across ${sectionCount} section(s) extracted.`,
      rule: "Weight 35%: full credit when structured facts or sections were extracted.",
    });
    completedItems.push("Document structure and key facts extracted.");
  }

  // Factor 2: Supporting Document Checklist (20 pts)
  const reqChecklist = doc.smartChecklist.filter((c) => c.required);
  const checklistPool = reqChecklist.length > 0 ? reqChecklist : doc.smartChecklist;
  if (checklistPool.length === 0) {
    factors.push({
      id: "checklist",
      label: "Supporting document checklist",
      earned: 20,
      max: 20,
      status: "complete",
      detail: "No extra supporting documents were listed in this file.",
      rule: "Weight 20%: full credit when no external attachments are required.",
    });
  } else {
    const checked = checklistPool.filter((c) => checkedChecklistIds.includes(c.id));
    const earned = Math.round((checked.length / checklistPool.length) * 20);
    factors.push({
      id: "checklist",
      label: "Supporting document checklist",
      earned,
      max: 20,
      status: earned === 20 ? "complete" : earned > 0 ? "partial" : "missing",
      detail: `${checked.length} of ${checklistPool.length} checklist items marked ready.`,
      rule: "Weight 20%: proportional to checked items in Smart Checklist.",
    });
    if (checked.length === checklistPool.length) {
      completedItems.push("Smart Checklist items marked ready.");
    } else {
      const rem = checklistPool.length - checked.length;
      missingItems.push(`${rem} Smart Checklist item(s) still unchecked.`);
      nextActions.push(`Verify and tick off the remaining ${rem} item(s) in Smart Checklist.`);
    }
  }

  // Factor 3: Consistency & Unresolved Issues (20 pts)
  const errorCount = validationIssues.filter((i) => i.severity === "error").length;
  const clarCount = doc.offerLetterAnalysis?.clarificationsNeeded.length ?? 0;
  const warningCount = validationIssues.filter((i) => i.severity === "warning").length;
  const issuePenalty = isForm
    ? Math.min(20, errorCount * 5 + warningCount * 2)
    : Math.min(20, clarCount * 4 + doc.warnings.length * 3);
  const consistencyEarned = Math.max(0, 20 - issuePenalty);
  factors.push({
    id: "consistency",
    label: "Consistency & open clarifications",
    earned: consistencyEarned,
    max: 20,
    status: consistencyEarned >= 16 ? "complete" : consistencyEarned >= 8 ? "partial" : "missing",
    detail: isForm
      ? `${errorCount} error(s) and ${warningCount} warning(s) detected.`
      : `${clarCount} clause clarification(s) and ${doc.warnings.length} document warning(s).`,
    rule: "Weight 20%: starts at 20, deducting 5/error and 2/warning (forms) or 4/clarification and 3/warning (other docs).",
  });
  if (isForm && errorCount > 0) {
    clarificationItems.push(`${errorCount} validation error(s) need correction before export.`);
  }
  if (!isForm && clarCount > 0) {
    clarificationItems.push(`${clarCount} clause(s) flagged for clarification with the issuer.`);
  }

  // Factor 4: Deadline Awareness (15 pts)
  if (doc.timelineEvents.length === 0) {
    factors.push({
      id: "deadlines",
      label: "Deadline awareness",
      earned: 15,
      max: 15,
      status: "complete",
      detail: "No explicit deadlines were stated in this document.",
      rule: "Weight 15%: full credit when no dates require tracking.",
    });
  } else {
    const ackCount = doc.timelineEvents.filter((_, idx) =>
      acknowledgedReminderIds.includes(`ev-${idx}`)
    ).length;
    const earned = Math.round((ackCount / doc.timelineEvents.length) * 15);
    factors.push({
      id: "deadlines",
      label: "Deadline awareness",
      earned,
      max: 15,
      status: earned === 15 ? "complete" : earned > 0 ? "partial" : "missing",
      detail: `${ackCount} of ${doc.timelineEvents.length} timeline dates reviewed/acknowledged.`,
      rule: "Weight 15%: proportional to acknowledged dates in Life Event Radar.",
    });
    if (ackCount < doc.timelineEvents.length) {
      nextActions.push("Review and acknowledge important dates in Life Event Radar.");
    } else {
      completedItems.push("All extracted timeline dates acknowledged.");
    }
  }

  // Factor 5: Review & Plan Approval (10 pts)
  let reviewEarned = 0;
  if (planApproved) {
    reviewEarned += 5;
    completedItems.push("Mission Control plan approved.");
  } else {
    nextActions.push("Review and approve the recommended action plan.");
  }
  if ((isForm && hasRunAiValidation) || hasRunXRay) {
    reviewEarned += 5;
    completedItems.push(isForm ? "AI validation review completed." : "Document X-Ray deep check completed.");
  } else {
    nextActions.push(
      isForm
        ? "Run AI Validation in the Review step."
        : "Run Document X-Ray to inspect clauses and evidence."
    );
  }
  factors.push({
    id: "review",
    label: "Review & human approval",
    earned: reviewEarned,
    max: 10,
    status: reviewEarned === 10 ? "complete" : reviewEarned > 0 ? "partial" : "missing",
    detail: `${reviewEarned}/10 earned (5 pts plan approval + 5 pts validation/X-Ray review).`,
    rule: "Weight 10%: 5 points for approving the plan, 5 points for completing validation or Document X-Ray.",
  });

  const score = Math.min(
    100,
    Math.max(0, factors.reduce((sum, f) => sum + f.earned, 0))
  );
  const label =
    score >= 85
      ? "Ready for final review"
      : score >= 60
      ? "Good progress — items remaining"
      : score >= 35
      ? "Needs more information"
      : "Just getting started";

  return {
    score,
    label,
    factors,
    completedItems,
    missingItems,
    clarificationItems,
    nextActions: Array.from(new Set(nextActions)),
    methodologyNote:
      "Deterministic readiness score calculated strictly from completeness (35%), Smart Checklist (20%), consistency/clarifications (20%), deadline acknowledgement (15%), and review approval (10%). This is NOT an official eligibility decision, approval probability, or guarantee.",
  };
}
