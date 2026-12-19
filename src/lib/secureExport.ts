import { BlobWriter, TextReader, Uint8ArrayReader, ZipWriter } from "@zip.js/zip.js";
import { jsPDF } from "jspdf";
import type { ExtractedForm, ValidationResult, WatermarkConfig } from "../types/form";

function randomOwnerPassword(): string {
  const bytes = new Uint8Array(24);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function evaluatePasswordStrength(password: string): {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
} {
  if (!password) return { score: 0, label: "Enter a password" };
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score++;
  const capped = Math.min(4, score) as 0 | 1 | 2 | 3 | 4;
  const labels = ["Very weak", "Weak", "Fair", "Strong", "Very strong"];
  return { score: capped, label: labels[capped] };
}

function sanitizeFilename(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "formsaathi-export"
  );
}

function csvEscape(value: string): string {
  const safe = value.replace(/\r?\n/g, " ");
  // Guard against spreadsheet formula injection (=, +, -, @)
  const neutralized = /^[=+\-@\t\r]/.test(safe) ? `'${safe}` : safe;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function safeLatin(text: string): string {
  return text.replace(/[^\u0000-\u00FF]/g, "").trim() || "(Non-Latin text — see JSON/CSV or Print PDF)";
}

export function buildCsvExport(
  doc: ExtractedForm,
  answers: Record<string, string>
): string {
  const header = ["Section", "Item / Field", "Required", "Value / Answer"].map(csvEscape).join(",");
  const rows: string[] = [header];

  if (doc.fields.length > 0) {
    const sectionMap = new Map(doc.sections.map((s) => [s.id, s.title]));
    for (const field of doc.fields) {
      rows.push(
        [
          sectionMap.get(field.sectionId) || "General",
          field.label,
          field.required ? "Yes" : "No",
          (answers[field.id] ?? "").trim(),
        ]
          .map(csvEscape)
          .join(",")
      );
    }
  } else if (doc.offerLetterAnalysis) {
    const o = doc.offerLetterAnalysis;
    const pairs: Array<[string, string, string]> = [
      ["Overview", "Employer", o.employerName],
      ["Overview", "Candidate", o.candidateName],
      ["Overview", "Job Title", o.jobTitle],
      ["Overview", "Department", o.department],
      ["Overview", "Work Location", o.workLocation],
      ["Overview", "Offer Date", o.offerDate],
      ["Overview", "Joining Date", o.joiningDate],
      ["Terms", "Compensation", o.compensationDetails],
      ["Terms", "Probation Period", o.probationPeriod],
      ["Terms", "Working Hours", o.workingHours],
      ["Terms", "Notice Period", o.noticePeriod],
    ];
    for (const [sec, label, val] of pairs) {
      rows.push([sec, label, "Info", val].map(csvEscape).join(","));
    }
    for (const c of o.compensationComponents) {
      rows.push(["Compensation", c.label, c.frequency, `${c.amount} ${c.notes}`.trim()].map(csvEscape).join(","));
    }
  } else if (doc.generalDocumentAnalysis) {
    for (const fact of doc.generalDocumentAnalysis.keyFacts) {
      rows.push(["Key Facts", fact.label, "Info", fact.value].map(csvEscape).join(","));
    }
  }

  return rows.join("\r\n");
}

export function buildStructuredJsonExport(
  doc: ExtractedForm,
  answers: Record<string, string>,
  validation: ValidationResult | null
): string {
  return JSON.stringify(
    {
      exportedBy: "FormSaathi AI 3.1",
      notice: "Local draft export only. Never submitted externally.",
      exportedAt: new Date().toISOString(),
      documentType: doc.documentType,
      documentTypeLabel: doc.documentTypeLabel,
      title: doc.formTitle,
      issuer: doc.issuer,
      summary: doc.summary,
      timelineEvents: doc.timelineEvents,
      smartChecklist: doc.smartChecklist,
      fields: doc.fields.map((f) => ({
        id: f.id,
        label: f.label,
        required: f.required,
        answer: (answers[f.id] ?? "").trim(),
      })),
      offerLetterAnalysis: doc.offerLetterAnalysis,
      generalDocumentAnalysis: doc.generalDocumentAnalysis,
      validationIssues: validation?.issues ?? [],
    },
    null,
    2
  );
}

export function generatePdfBytes(
  doc: ExtractedForm,
  answers: Record<string, string>,
  validation: ValidationResult | null,
  password?: string,
  watermark?: WatermarkConfig
): { bytes: Uint8Array; filename: string; encrypted: boolean; unicodeNotice: boolean } {
  const hasPassword = Boolean(password && password.length > 0);
  const pdf = new jsPDF({
    unit: "pt",
    format: "a4",
    ...(hasPassword
      ? {
          encryption: {
            userPassword: password!,
            ownerPassword: randomOwnerPassword(),
            userPermissions: ["print"],
          },
        }
      : {}),
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 48;
  const contentWidth = pageWidth - margin * 2;
  let y = 52;
  let unicodeNotice = false;

  const clean = (input: string) => {
    if (/[^\u0000-\u00FF]/.test(input)) unicodeNotice = true;
    return safeLatin(input);
  };

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 52) {
      pdf.addPage();
      y = 52;
    }
  };

  // M3 Clean Charcoal / Blue header band
  pdf.setFillColor(26, 115, 232);
  pdf.rect(0, 0, pageWidth, 82, "F");
  pdf.setTextColor(232, 240, 254);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8.5);
  pdf.text(
    hasPassword
      ? "FORMSAATHI AI 3.1  |  PASSWORD-PROTECTED EXPORT"
      : "FORMSAATHI AI 3.1  |  DRAFT SUMMARY (NOT SUBMITTED)",
    margin,
    30
  );
  pdf.setTextColor(255, 255, 255);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(16);
  const titleLines = pdf.splitTextToSize(clean(doc.formTitle), contentWidth);
  pdf.text(titleLines[0] || "Document Export", margin, 55);

  y = 108;
  pdf.setTextColor(95, 99, 104);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  pdf.text(
    `Type: ${clean(doc.documentTypeLabel)}  |  Issuer: ${clean(doc.issuer)}  |  Date: ${new Date().toLocaleDateString()}`,
    margin,
    y
  );
  y += 22;

  pdf.setTextColor(60, 64, 67);
  pdf.setFontSize(10);
  const sumLines = pdf.splitTextToSize(clean(doc.summary), contentWidth);
  pdf.text(sumLines, margin, y);
  y += sumLines.length * 13 + 18;

  if (doc.fields.length > 0) {
    for (const section of doc.sections) {
      const sFields = doc.fields.filter((f) => f.sectionId === section.id);
      if (sFields.length === 0) continue;
      ensureSpace(44);
      pdf.setFillColor(248, 249, 250);
      pdf.rect(margin, y, contentWidth, 22, "F");
      pdf.setTextColor(32, 33, 36);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(10);
      pdf.text(clean(section.title), margin + 10, y + 15);
      y += 34;

      for (const f of sFields) {
        const ans = (answers[f.id] ?? "").trim() || "Not provided";
        const ansLines = pdf.splitTextToSize(clean(ans), contentWidth - 12);
        ensureSpace(22 + ansLines.length * 12);
        pdf.setTextColor(95, 99, 104);
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(8.5);
        pdf.text(clean(`${f.label}${f.required ? " *" : ""}`), margin, y);
        y += 13;
        pdf.setTextColor(32, 33, 36);
        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(10);
        pdf.text(ansLines, margin, y);
        y += ansLines.length * 13 + 8;
      }
    }
  } else if (doc.offerLetterAnalysis) {
    const o = doc.offerLetterAnalysis;
    const rows: Array<[string, string]> = [
      ["Employer", o.employerName],
      ["Candidate", o.candidateName],
      ["Job Title", o.jobTitle],
      ["Department", o.department],
      ["Work Location", o.workLocation],
      ["Offer Date", o.offerDate],
      ["Joining Date", o.joiningDate],
      ["Compensation", o.compensationDetails],
      ["Probation Period", o.probationPeriod],
      ["Working Hours", o.workingHours],
      ["Notice Period", o.noticePeriod],
    ];
    for (const [k, v] of rows) {
      const vLines = pdf.splitTextToSize(clean(v), contentWidth - 140);
      ensureSpace(vLines.length * 13 + 8);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(9);
      pdf.setTextColor(95, 99, 104);
      pdf.text(k, margin, y);
      pdf.setFont("helvetica", "normal");
      pdf.setTextColor(32, 33, 36);
      pdf.text(vLines, margin + 135, y);
      y += vLines.length * 13 + 6;
    }

    if (o.clarificationsNeeded.length > 0) {
      y += 12;
      ensureSpace(36);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(10.5);
      pdf.setTextColor(176, 96, 0);
      pdf.text("Items to Clarify (Not Legal Advice)", margin, y);
      y += 18;
      for (const c of o.clarificationsNeeded) {
        const lines = pdf.splitTextToSize(clean(`- ${c.topic}: ${c.detail}`), contentWidth);
        ensureSpace(lines.length * 12 + 6);
        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(9);
        pdf.setTextColor(60, 64, 67);
        pdf.text(lines, margin, y);
        y += lines.length * 12 + 5;
      }
    }
  } else if (doc.generalDocumentAnalysis) {
    for (const fact of doc.generalDocumentAnalysis.keyFacts) {
      const lines = pdf.splitTextToSize(clean(`${fact.label}: ${fact.value}`), contentWidth);
      ensureSpace(lines.length * 12 + 6);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(9.5);
      pdf.setTextColor(32, 33, 36);
      pdf.text(lines, margin, y);
      y += lines.length * 12 + 6;
    }
  }

  if (validation && validation.issues.length > 0) {
    y += 10;
    ensureSpace(30);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9.5);
    pdf.setTextColor(197, 34, 31);
    pdf.text(`Open Validation Items: ${validation.issues.length}`, margin, y);
  }

  const pageCount = pdf.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    pdf.setPage(i);
    pdf.setTextColor(128, 134, 139);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7.5);
    pdf.text(
      `FormSaathi AI 3.1 | Local export${watermark?.enabled && watermark.text.trim() ? ` | Watermarked` : ""} | Page ${i} of ${pageCount}`,
      margin,
      pageHeight - 24
    );

    // Optional Watermark Studio overlay (does not modify original uploaded file or prevent copying)
    if (watermark?.enabled && watermark.text.trim()) {
      const safeWm = safeLatin(watermark.text.trim().slice(0, 60));
      const clampedOpacity = Math.max(0.06, Math.min(0.45, watermark.opacity));
      const clampedFont = Math.max(12, Math.min(64, watermark.fontSize));
      const clampedAngle = Math.max(-60, Math.min(60, watermark.rotation));

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const pdfAny = pdf as any;
      if (typeof pdfAny.saveGraphicsState === "function" && typeof pdfAny.GState === "function") {
        pdfAny.saveGraphicsState();
        pdfAny.setGState(new pdfAny.GState({ opacity: clampedOpacity }));
      }
      pdf.setTextColor(110, 120, 135);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(clampedFont);

      if (watermark.position === "diagonal_tile") {
        for (let wy = 160; wy < pageHeight - 40; wy += 230) {
          for (let wx = 150; wx < pageWidth - 40; wx += 290) {
            pdf.text(safeWm, wx, wy, { align: "center", angle: clampedAngle });
          }
        }
      } else if (watermark.position === "top_right") {
        pdf.text(safeWm, pageWidth - margin, 118, { align: "right", angle: clampedAngle });
      } else if (watermark.position === "bottom_center") {
        pdf.text(safeWm, pageWidth / 2, pageHeight - 54, { align: "center", angle: clampedAngle });
      } else {
        pdf.text(safeWm, pageWidth / 2, pageHeight / 2, { align: "center", angle: clampedAngle });
      }

      if (typeof pdfAny.restoreGraphicsState === "function") {
        pdfAny.restoreGraphicsState();
      }
    }
  }

  const rawBuffer = pdf.output("arraybuffer");
  const suffix = hasPassword ? "-protected.pdf" : "-draft.pdf";
  return {
    bytes: new Uint8Array(rawBuffer),
    filename: `${sanitizeFilename(doc.formTitle)}${suffix}`,
    encrypted: hasPassword,
    unicodeNotice,
  };
}

/**
 * Checks raw PDF bytes (Latin-1 stream scan) to verify none of the redacted
 * secrets remain recoverable in plaintext inside the exported PDF copy.
 */
export function verifyRedactedTextAbsent(
  bytes: Uint8Array,
  redactedValues: string[]
): string[] {
  if (redactedValues.length === 0) return [];
  const decoder = new TextDecoder("latin1");
  const raw = decoder.decode(bytes).toLowerCase();
  return redactedValues.filter((v) => v.trim().length >= 4 && raw.includes(v.trim().toLowerCase()));
}

export async function generateEncryptedZipBytes(params: {
  doc: ExtractedForm;
  answers: Record<string, string>;
  validation: ValidationResult | null;
  password?: string;
  watermark?: WatermarkConfig;
}): Promise<{ blob: Blob; filename: string; encrypted: boolean }> {
  const { doc, answers, validation, password, watermark } = params;
  const hasPassword = Boolean(password && password.length > 0);
  const baseName = sanitizeFilename(doc.formTitle);

  const writer = new ZipWriter(new BlobWriter("application/zip"), {
    ...(hasPassword
      ? {
          password,
          encryptionStrength: 3, // Genuine AES-256 encryption via @zip.js/zip.js
        }
      : {}),
  });

  const pdfResult = generatePdfBytes(doc, answers, validation, undefined, watermark);
  const jsonContent = buildStructuredJsonExport(doc, answers, validation);
  const csvContent = buildCsvExport(doc, answers);
  const readmeContent = [
    "FormSaathi AI 2.0 — Secure Export Archive",
    `Document: ${doc.formTitle}`,
    `Type: ${doc.documentTypeLabel}`,
    `Encryption: ${hasPassword ? "AES-256 password-protected archive" : "Unencrypted local bundle"}`,
    `Exported: ${new Date().toISOString()}`,
    "",
    "Contents:",
    `- ${baseName}.pdf`,
    `- ${baseName}.json`,
    `- ${baseName}.csv`,
    "",
    "Verify every entry before submitting on an official portal.",
    "FormSaathi AI never stores passwords or files on a cloud server.",
  ].join("\n");

  await writer.add(`${baseName}.pdf`, new Uint8ArrayReader(pdfResult.bytes));
  await writer.add(`${baseName}.json`, new TextReader(jsonContent));
  await writer.add(`${baseName}.csv`, new TextReader(csvContent));
  await writer.add("README.txt", new TextReader(readmeContent));

  const blob = await writer.close();
  return {
    blob,
    filename: `${baseName}${hasPassword ? "-aes256-vault.zip" : "-bundle.zip"}`,
    encrypted: hasPassword,
  };
}

export function triggerFileDownload(data: Blob | Uint8Array | string, filename: string, mime?: string) {
  const blob =
    data instanceof Blob
      ? data
      : typeof data === "string"
      ? new Blob([data], { type: mime || "text/plain;charset=utf-8" })
      : new Blob([new Uint8Array(data)], { type: mime || "application/octet-stream" });

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
