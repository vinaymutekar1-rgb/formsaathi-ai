import type {
  CompatibilityCheck,
  CompatibilityReport,
  ExtractedForm,
  MemoryVaultEntry,
} from "../types/form";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_DIGITS_RE = /^\d{10,13}$/;
const ISO_OR_SLASH_DATE_RE = /^(?:\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{4})$/;

interface ParsedConstraints {
  allowedExtensions: string[];
  maxSizeBytes: number | null;
  maxSizeLabel: string | null;
  dimensionsLabel: string | null;
  expectedWidth: number | null;
  expectedHeight: number | null;
  rawNotes: string[];
}

function parseByteSize(numStr: string, unit: string): number {
  const n = Number(numStr);
  if (!Number.isFinite(n) || n <= 0) return 0;
  const u = unit.toLowerCase();
  if (u === "gb") return n * 1024 * 1024 * 1024;
  if (u === "mb") return n * 1024 * 1024;
  if (u === "kb") return n * 1024;
  return n;
}

/**
 * Extracts ONLY explicit submission constraints verbatim from the uploaded document.
 * Never invents file formats, size limits, or dimension requirements.
 */
export function extractDocumentConstraints(doc: ExtractedForm): ParsedConstraints {
  const corpus = [
    doc.summary,
    ...doc.warnings,
    ...doc.smartChecklist.map((c) => `${c.item} ${c.sourceNote}`),
    ...doc.fields.map((f) => `${f.label} ${f.originalInstruction} ${f.formatHint}`),
    ...(doc.offerLetterAnalysis?.requiredDocuments ?? []),
    ...(doc.generalDocumentAnalysis?.actionItems ?? []),
  ].join("\n");

  const allowedExtensions = new Set<string>();
  const extMatches = corpus.match(/\b(?:pdf|jpg|jpeg|png|docx|doc)\b/gi) ?? [];
  for (const ext of extMatches) {
    const low = ext.toLowerCase();
    allowedExtensions.add(low === "jpeg" ? "jpg" : low);
  }

  let maxSizeBytes: number | null = null;
  let maxSizeLabel: string | null = null;
  const sizeMatch = corpus.match(
    /(?:max(?:imum)?|under|less than|up to|not exceed(?:ing)?|size limit)\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*(kb|mb|gb)\b/i
  );
  if (sizeMatch) {
    maxSizeBytes = parseByteSize(sizeMatch[1], sizeMatch[2]);
    maxSizeLabel = `${sizeMatch[1]} ${sizeMatch[2].toUpperCase()}`;
  }

  let dimensionsLabel: string | null = null;
  let expectedWidth: number | null = null;
  let expectedHeight: number | null = null;
  const pxMatch = corpus.match(/\b(\d{2,4})\s*[x×]\s*(\d{2,4})\s*(px|pixels)\b/i);
  if (pxMatch) {
    expectedWidth = Number(pxMatch[1]);
    expectedHeight = Number(pxMatch[2]);
    dimensionsLabel = `${pxMatch[1]}×${pxMatch[2]} px`;
  } else {
    const cmMatch = corpus.match(/\b(\d+(?:\.\d+)?)\s*(cm|mm|in)\s*[x×]\s*(\d+(?:\.\d+)?)\s*(cm|mm|in)\b/i);
    if (cmMatch) {
      dimensionsLabel = `${cmMatch[1]}${cmMatch[2]} × ${cmMatch[3]}${cmMatch[4]}`;
    }
  }

  const rawNotes: string[] = [];
  if (allowedExtensions.size > 0) {
    rawNotes.push(`Mentioned file formats: ${Array.from(allowedExtensions).map((e) => e.toUpperCase()).join(", ")}`);
  }
  if (maxSizeLabel) {
    rawNotes.push(`Mentioned max file size: ${maxSizeLabel}`);
  }
  if (dimensionsLabel) {
    rawNotes.push(`Mentioned image dimensions: ${dimensionsLabel}`);
  }

  return {
    allowedExtensions: Array.from(allowedExtensions),
    maxSizeBytes,
    maxSizeLabel,
    dimensionsLabel,
    expectedWidth,
    expectedHeight,
    rawNotes,
  };
}

function extractLengthConstraint(text: string): { maxChars?: number; maxWords?: number; label?: string } {
  const charMatch = text.match(/(?:max(?:imum)?|up to|limit(?:ed to)?|within)\s*(\d{2,5})\s*(?:chars?|characters?)\b/i);
  if (charMatch) {
    return { maxChars: Number(charMatch[1]), label: `max ${charMatch[1]} characters` };
  }
  const wordMatch = text.match(/(?:max(?:imum)?|up to|limit(?:ed to)?|within)\s*(\d{2,4})\s*words?\b/i);
  if (wordMatch) {
    return { maxWords: Number(wordMatch[1]), label: `max ${wordMatch[1]} words` };
  }
  return {};
}

export function runCompatibilityScan(params: {
  doc: ExtractedForm;
  answers: Record<string, string>;
  checkedChecklistIds: string[];
  vaultEntries: MemoryVaultEntry[];
}): CompatibilityReport {
  const { doc, answers, checkedChecklistIds, vaultEntries } = params;
  const checks: CompatibilityCheck[] = [];
  const constraints = extractDocumentConstraints(doc);

  // 1. Required fields check
  for (const field of doc.fields) {
    const val = (answers[field.id] ?? "").trim();

    if (field.required) {
      if (!val) {
        checks.push({
          id: `req-${field.id}`,
          category: "required_field",
          title: `Required field: ${field.label}`,
          status: "missing",
          detail: "This required field does not have an answer yet.",
          recommendation: `Fill in "${field.label}" matching your supporting document.`,
          sourceRule: `Field marked required in ${doc.formTitle}`,
          fieldId: field.id,
        });
      } else {
        checks.push({
          id: `req-${field.id}`,
          category: "required_field",
          title: `Required field: ${field.label}`,
          status: "passed",
          detail: "Completed.",
          recommendation: "Double-check spelling before final export.",
          sourceRule: `Field marked required in ${doc.formTitle}`,
          fieldId: field.id,
        });
      }
    }

    if (!val) continue;

    // 2. Format validation (email, phone, date)
    if (field.inputType === "email") {
      const ok = EMAIL_RE.test(val);
      checks.push({
        id: `fmt-email-${field.id}`,
        category: "format",
        title: `Email format: ${field.label}`,
        status: ok ? "passed" : "failed",
        detail: ok ? `"${val}" looks like a valid email format.` : `"${val}" is not a valid email address format.`,
        recommendation: ok ? "No action needed." : "Use format name@example.com with no spaces.",
        sourceRule: "Email input type on form",
        fieldId: field.id,
      });
    } else if (field.inputType === "tel") {
      const digits = val.replace(/\D/g, "");
      const ok = PHONE_DIGITS_RE.test(digits);
      checks.push({
        id: `fmt-tel-${field.id}`,
        category: "format",
        title: `Phone format: ${field.label}`,
        status: ok ? "passed" : "failed",
        detail: ok ? `${digits.length} digits detected.` : `Expected 10–13 digits; found ${digits.length}.`,
        recommendation: ok ? "Verify country code if required." : "Enter a complete phone number with valid digits.",
        sourceRule: "Phone input type on form",
        fieldId: field.id,
      });
    } else if (field.inputType === "date") {
      const ok = ISO_OR_SLASH_DATE_RE.test(val);
      checks.push({
        id: `fmt-date-${field.id}`,
        category: "format",
        title: `Date format: ${field.label}`,
        status: ok ? "passed" : "warning",
        detail: ok ? `Valid structured date (${val}).` : `"${val}" may not match the expected date format.`,
        recommendation: field.formatHint ? `Follow hint: ${field.formatHint}` : "Use YYYY-MM-DD or DD/MM/YYYY.",
        sourceRule: field.formatHint || "Date input type on form",
        fieldId: field.id,
      });
    }

    // 3. Explicit length restrictions extracted from instructions/hints ONLY
    const lenRule = extractLengthConstraint(`${field.originalInstruction} ${field.formatHint}`);
    if (lenRule.maxChars) {
      const ok = val.length <= lenRule.maxChars;
      checks.push({
        id: `len-char-${field.id}`,
        category: "length",
        title: `Length limit: ${field.label}`,
        status: ok ? "passed" : "failed",
        detail: `${val.length} / ${lenRule.maxChars} characters used.`,
        recommendation: ok ? "Within specified character limit." : `Shorten by ${val.length - lenRule.maxChars} characters.`,
        sourceRule: lenRule.label || "Document instruction",
        fieldId: field.id,
      });
    } else if (lenRule.maxWords) {
      const words = val.split(/\s+/).filter(Boolean).length;
      const ok = words <= lenRule.maxWords;
      checks.push({
        id: `len-word-${field.id}`,
        category: "length",
        title: `Word limit: ${field.label}`,
        status: ok ? "passed" : "failed",
        detail: `${words} / ${lenRule.maxWords} words used.`,
        recommendation: ok ? "Within specified word limit." : `Trim by ${words - lenRule.maxWords} words.`,
        sourceRule: lenRule.label || "Document instruction",
        fieldId: field.id,
      });
    }

    // 4. Consistency check against saved Memory Vault approved answers (exact label match)
    const vaultEntry = vaultEntries.find(
      (e) =>
        e.category === "approved_answer" &&
        e.label.trim().toLowerCase() === field.label.trim().toLowerCase()
    );
    if (vaultEntry && vaultEntry.value.trim().toLowerCase() !== val.toLowerCase()) {
      checks.push({
        id: `cons-${field.id}`,
        category: "consistency",
        title: `Consistency check: ${field.label}`,
        status: "warning",
        detail: `Current answer ("${val}") differs from your saved Memory Vault value ("${vaultEntry.value}").`,
        recommendation: "Confirm which value is current and accurate for this application.",
        sourceRule: "Cross-check with opt-in Memory Vault",
        fieldId: field.id,
      });
    }
  }

  // 5. Required attachments / Smart Checklist sync
  for (const item of doc.smartChecklist) {
    if (item.category !== "document" && !item.required) continue;
    const done = checkedChecklistIds.includes(item.id);
    checks.push({
      id: `chk-${item.id}`,
      category: "attachment",
      title: `${item.category === "document" ? "Attachment" : "Checklist item"}: ${item.item}`,
      status: done ? "passed" : item.required ? "missing" : "warning",
      detail: done
        ? "Marked ready in Smart Checklist."
        : item.required
        ? "Required supporting document or step is not marked complete."
        : "Recommended supporting item not yet checked.",
      recommendation: done ? "Keep the file ready for upload." : "Check this off once prepared.",
      sourceRule: item.sourceNote || "Smart Checklist extracted from document",
      checklistId: item.id,
    });
  }

  // 6. Explicit file restriction reminders (if found verbatim in document)
  for (const note of constraints.rawNotes) {
    checks.push({
      id: `rule-${note.slice(0, 20)}`,
      category: "file_rule",
      title: note,
      status: "warning",
      detail: "Explicitly mentioned in the uploaded document instructions. Verify files locally below.",
      recommendation: "Use the local attachment pre-checker to test your file before uploading to the official portal.",
      sourceRule: "Extracted directly from document text",
    });
  }

  return {
    checkedAt: Date.now(),
    passedCount: checks.filter((c) => c.status === "passed").length,
    failedCount: checks.filter((c) => c.status === "failed").length,
    warningCount: checks.filter((c) => c.status === "warning").length,
    missingCount: checks.filter((c) => c.status === "missing").length,
    extractedConstraints: constraints.rawNotes,
    checks,
  };
}

/**
 * Tests a user-selected attachment file locally in the browser against constraints
 * extracted from the uploaded form (never uploads the file to any server).
 */
export async function checkLocalAttachmentFile(
  file: File,
  doc: ExtractedForm
): Promise<CompatibilityCheck[]> {
  const constraints = extractDocumentConstraints(doc);
  const results: CompatibilityCheck[] = [];
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  const normalizedExt = ext === "jpeg" ? "jpg" : ext;

  // Format check (against document rules if present, otherwise report detected type neutrally)
  if (constraints.allowedExtensions.length > 0) {
    const ok = constraints.allowedExtensions.includes(normalizedExt);
    results.push({
      id: "att-ext",
      category: "file_rule",
      title: `File format (${ext.toUpperCase() || "unknown"})`,
      status: ok ? "passed" : "failed",
      detail: ok
        ? `Matches mentioned formats (${constraints.allowedExtensions.join(", ").toUpperCase()}).`
        : `Document mentions ${constraints.allowedExtensions.join(", ").toUpperCase()}, but selected file is .${ext}.`,
      recommendation: ok ? "Format looks compatible." : "Convert or re-export the file to a supported format.",
      sourceRule: "Document instructions",
    });
  } else {
    results.push({
      id: "att-ext",
      category: "file_rule",
      title: `File format detected: ${ext.toUpperCase() || file.type || "unknown"}`,
      status: "warning",
      detail: "The uploaded form did not explicitly list allowed file extensions.",
      recommendation: "Verify acceptable formats directly on the official submission portal.",
      sourceRule: "No explicit format restriction in document",
    });
  }

  // File size check
  const sizeKb = Math.round(file.size / 1024);
  const sizeLabel = sizeKb >= 1024 ? `${(sizeKb / 1024).toFixed(2)} MB` : `${sizeKb} KB`;
  if (constraints.maxSizeBytes && constraints.maxSizeLabel) {
    const ok = file.size <= constraints.maxSizeBytes;
    results.push({
      id: "att-size",
      category: "file_rule",
      title: `File size (${sizeLabel})`,
      status: ok ? "passed" : "failed",
      detail: ok
        ? `Within the stated ${constraints.maxSizeLabel} limit.`
        : `Exceeds the stated ${constraints.maxSizeLabel} limit.`,
      recommendation: ok ? "Size is compatible." : "Compress the PDF or resize the image to fit under the limit.",
      sourceRule: `Document limit: ${constraints.maxSizeLabel}`,
    });
  } else {
    results.push({
      id: "att-size",
      category: "file_rule",
      title: `File size: ${sizeLabel}`,
      status: "passed",
      detail: "No explicit maximum file size was mentioned in this document.",
      recommendation: "Check portal upload limits before submitting.",
      sourceRule: "No explicit size restriction in document",
    });
  }

  // Image dimensions check if image file
  if (file.type.startsWith("image/")) {
    try {
      const dims = await new Promise<{ w: number; h: number }>((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
          URL.revokeObjectURL(url);
          resolve({ w: img.naturalWidth, h: img.naturalHeight });
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          reject(new Error("Could not read image dimensions."));
        };
        img.src = url;
      });
      if (constraints.expectedWidth && constraints.expectedHeight) {
        const ok = dims.w === constraints.expectedWidth && dims.h === constraints.expectedHeight;
        results.push({
          id: "att-dim",
          category: "file_rule",
          title: `Image dimensions (${dims.w}×${dims.h} px)`,
          status: ok ? "passed" : "failed",
          detail: ok
            ? `Exact match for stated ${constraints.dimensionsLabel}.`
            : `Document states ${constraints.dimensionsLabel}, but image is ${dims.w}×${dims.h} px.`,
          recommendation: ok ? "Dimensions match." : `Resize image to ${constraints.dimensionsLabel}.`,
          sourceRule: `Document dimensions: ${constraints.dimensionsLabel}`,
        });
      } else {
        results.push({
          id: "att-dim",
          category: "file_rule",
          title: `Image dimensions: ${dims.w}×${dims.h} px`,
          status: "passed",
          detail: constraints.dimensionsLabel
            ? `Document specifies physical size (${constraints.dimensionsLabel}); verify aspect ratio.`
            : "No explicit pixel dimension limit detected in document.",
          recommendation: "Ensure text/photo is sharp and upright.",
          sourceRule: constraints.dimensionsLabel || "Local browser inspection",
        });
      }
    } catch {
      results.push({
        id: "att-dim",
        category: "file_rule",
        title: "Image dimension check",
        status: "warning",
        detail: "Could not inspect image dimensions locally.",
        recommendation: "Confirm image opens cleanly on your device.",
        sourceRule: "Local browser inspection",
      });
    }
  }

  return results;
}
