import { jsPDF } from "jspdf";
import type {
  ExtractedForm,
  LocalizedExplanationBundle,
  SupportedLanguage,
  ValidationResult,
} from "../types/form";

function containsNonLatinScript(text: string): boolean {
  return /[^\u0000-\u00FF]/.test(text);
}

function sanitizeFilename(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "formsaathi-draft"
  );
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildPlainTextDraft(
  form: ExtractedForm,
  answers: Record<string, string>,
  language: SupportedLanguage,
  explanations?: LocalizedExplanationBundle
): string {
  const explainMap = new Map(explanations?.items.map((item) => [item.fieldId, item]) ?? []);
  const lines: string[] = [
    "FormSaathi AI — Completed Form Draft",
    "Notice: Draft copy only. Not submitted to any external website.",
    `Generated: ${new Date().toLocaleString()}`,
    `Language: ${language.toUpperCase()}`,
    "",
    `Form Title: ${form.formTitle}`,
    `Issuer: ${form.issuer}`,
    `Category: ${form.formType}`,
    "------------------------------------------------------------",
    "",
  ];

  for (const section of form.sections) {
    const sectionFields = form.fields.filter((f) => f.sectionId === section.id);
    if (sectionFields.length === 0) continue;
    lines.push(section.title.toUpperCase());
    if (section.description) lines.push(section.description);
    lines.push("");

    for (const field of sectionFields) {
      const answer = (answers[field.id] ?? "").trim();
      const loc = explainMap.get(field.id);
      const displayLabel =
        loc && loc.translatedLabel && loc.translatedLabel !== field.label
          ? `${field.label} (${loc.translatedLabel})`
          : field.label;
      lines.push(`${displayLabel}${field.required ? " *" : ""}`);
      lines.push(`  Answer: ${answer || "[Not provided]"}`);
      lines.push("");
    }
  }

  return lines.join("\n");
}

export function downloadJsonDraft(
  form: ExtractedForm,
  answers: Record<string, string>,
  language: SupportedLanguage,
  validation: ValidationResult | null
) {
  const payload = {
    exportedBy: "FormSaathi AI",
    notice: "Draft only. Not submitted to any external website. Generated in-browser from session state.",
    exportedAt: new Date().toISOString(),
    selectedLanguage: language,
    form: {
      title: form.formTitle,
      type: form.formType,
      issuer: form.issuer,
      detectedLanguage: form.detectedLanguage,
      sections: form.sections,
      fields: form.fields.map((field) => ({
        id: field.id,
        sectionId: field.sectionId,
        label: field.label,
        inputType: field.inputType,
        required: field.required,
        answer: (answers[field.id] ?? "").trim(),
      })),
    },
    validationIssues: validation?.issues ?? [],
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  triggerDownload(blob, `${sanitizeFilename(form.formTitle)}-draft.json`);
}

export function downloadTextDraft(
  form: ExtractedForm,
  answers: Record<string, string>,
  language: SupportedLanguage,
  explanations?: LocalizedExplanationBundle
) {
  const text = buildPlainTextDraft(form, answers, language, explanations);
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  triggerDownload(blob, `${sanitizeFilename(form.formTitle)}-draft.txt`);
}

export function downloadPdfDraft(
  form: ExtractedForm,
  answers: Record<string, string>,
  validation: ValidationResult | null
): { usedUnicodeNotice: boolean } {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 48;
  const contentWidth = pageWidth - margin * 2;
  let y = 52;
  let usedUnicodeNotice = false;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 52) {
      doc.addPage();
      y = 52;
    }
  };

  const safePdfText = (input: string) => {
    if (containsNonLatinScript(input)) {
      usedUnicodeNotice = true;
      return input.replace(/[^\u0000-\u00FF]/g, "").trim() || "(See Print / Save PDF for non-Latin script)";
    }
    return input;
  };

  // Header
  doc.setFillColor(11, 31, 58);
  doc.rect(0, 0, pageWidth, 84, "F");
  doc.setTextColor(125, 211, 252);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("FORMSAATHI AI  ·  DRAFT SUMMARY (NOT SUBMITTED)", margin, 32);

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  const titleLines = doc.splitTextToSize(safePdfText(form.formTitle), contentWidth);
  doc.text(titleLines[0] || "Application Draft", margin, 56);

  y = 108;
  doc.setTextColor(71, 85, 105);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(
    `Issuer: ${safePdfText(form.issuer)}  |  Category: ${safePdfText(form.formType)}  |  Prepared: ${new Date().toLocaleDateString()}`,
    margin,
    y
  );
  y += 18;

  const totalIssues = validation?.issues.length ?? 0;
  doc.text(
    `Fields: ${form.fields.length}  |  Open review items: ${totalIssues}  |  Session-only export`,
    margin,
    y
  );
  y += 22;

  for (const section of form.sections) {
    const sectionFields = form.fields.filter((f) => f.sectionId === section.id);
    if (sectionFields.length === 0) continue;

    ensureSpace(46);
    doc.setFillColor(246, 248, 251);
    doc.rect(margin, y, contentWidth, 24, "F");
    doc.setDrawColor(226, 232, 240);
    doc.rect(margin, y, contentWidth, 24, "S");
    doc.setTextColor(11, 31, 58);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.text(safePdfText(section.title), margin + 10, y + 16);
    y += 38;

    for (const field of sectionFields) {
      const answerRaw = (answers[field.id] ?? "").trim();
      const labelText = safePdfText(`${field.label}${field.required ? " *" : ""}`);
      const answerText = safePdfText(answerRaw || "Not provided");
      const answerLines = doc.splitTextToSize(answerText, contentWidth - 16);
      const blockHeight = 20 + answerLines.length * 13 + 12;

      ensureSpace(blockHeight);
      doc.setTextColor(100, 116, 139);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.text(labelText, margin, y);
      y += 14;

      doc.setTextColor(answerRaw ? 15 : 148, answerRaw ? 23 : 163, answerRaw ? 42 : 184);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10.5);
      doc.text(answerLines, margin, y);
      y += answerLines.length * 13 + 4;

      doc.setDrawColor(226, 232, 240);
      doc.line(margin, y, margin + contentWidth, y);
      y += 14;
    }

    y += 6;
  }

  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setTextColor(148, 163, 184);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(
      `FormSaathi AI draft copy. Verify all entries before submitting on the official portal. Page ${i} of ${pageCount}`,
      margin,
      pageHeight - 24
    );
  }

  doc.save(`${sanitizeFilename(form.formTitle)}-draft.pdf`);
  return { usedUnicodeNotice };
}
