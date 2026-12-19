import { z } from "zod";

export const BundlePageSchema = z.object({
  pageNumber: z.number().int().min(1).max(200),
  text: z.string().max(40000),
});

export const BundleDocInputSchema = z.object({
  id: z.string().min(1).max(120),
  name: z.string().min(1).max(220),
  role: z.enum(["official_instruction", "supporting_document"]),
  mimeType: z.string().max(120),
  qualityHint: z.enum(["clean", "low_quality_scan", "unreadable", "incomplete"]).optional(),
  languageHint: z.enum(["en", "hi", "mr", "mixed"]).optional(),
  issuedDate: z.string().max(40).optional(),
  pages: z.array(BundlePageSchema).min(1).max(30),
});

export const VerifyBundleRequestSchema = z.object({
  bundleId: z.string().min(1).max(140),
  bundleTitle: z.string().min(1).max(240),
  documents: z.array(BundleDocInputSchema).min(1).max(16),
});

export const VERIFY_SEMANTIC_AUDIT_JSON_SCHEMA = {
  type: "object",
  properties: {
    semanticFindings: {
      type: "array",
      items: {
        type: "object",
        properties: {
          kind: {
            type: "string",
            enum: [
              "conflicting_date",
              "inconsistent_name",
              "inconsistent_identifier",
              "missing_mandatory_document",
              "duplicate_document",
              "outdated_document",
              "conflicting_value",
              "unverifiable_requirement",
            ],
          },
          severity: { type: "string", enum: ["critical", "warning", "info"] },
          title: { type: "string" },
          description: { type: "string" },
          clarificationPrompt: { type: "string" },
          documentIds: { type: "array", items: { type: "string" } },
        },
        required: [
          "kind",
          "severity",
          "title",
          "description",
          "clarificationPrompt",
          "documentIds",
        ],
      },
    },
    verifierFlags: {
      type: "array",
      items: {
        type: "object",
        properties: {
          kind: {
            type: "string",
            enum: [
              "claim_without_evidence",
              "incorrect_source_reference",
              "unsupported_assumption",
              "missed_conflict",
              "incorrect_classification",
              "incomplete_plan",
            ],
          },
          severity: { type: "string", enum: ["high", "medium", "low"] },
          message: { type: "string" },
          recommendedAction: { type: "string" },
        },
        required: ["kind", "severity", "message", "recommendedAction"],
      },
    },
    auditSummary: { type: "string" },
    promptInjectionSignals: { type: "array", items: { type: "string" } },
  },
  required: ["semanticFindings", "verifierFlags", "auditSummary", "promptInjectionSignals"],
};
