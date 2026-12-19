import type { FormField, SupportedLanguage, ValidationIssue } from "../types/form";

const LOCAL_MESSAGES: Record<
  SupportedLanguage,
  {
    missing: string;
    missingSuggestion: string;
    emailInvalid: string;
    emailSuggestion: string;
    phoneInvalid: string;
    phoneSuggestion: string;
    numberInvalid: string;
    numberSuggestion: string;
    signatureNote: string;
    signatureSuggestion: string;
  }
> = {
  en: {
    missing: "This required field is currently empty.",
    missingSuggestion: "Enter the requested value from your official document before finalizing your draft.",
    emailInvalid: "This does not look like a valid email address.",
    emailSuggestion: "Use the format name@example.org with an '@' symbol and domain name.",
    phoneInvalid: "This phone number appears incomplete or contains invalid characters.",
    phoneSuggestion: "Enter digits only (typically 10 digits, or include a valid country code like +91).",
    numberInvalid: "Expected a numeric value.",
    numberSuggestion: "Enter digits without extra words.",
    signatureNote: "Signature confirmation not noted yet.",
    signatureSuggestion: "Remember to sign the printed draft in ink before submitting to the issuing office.",
  },
  hi: {
    missing: "यह आवश्यक फ़ील्ड अभी खाली है।",
    missingSuggestion: "ड्राफ़्ट पूरा करने से पहले अपने आधिकारिक दस्तावेज़ से जानकारी दर्ज करें।",
    emailInvalid: "यह ईमेल पता सही प्रारूप में नहीं दिख रहा है।",
    emailSuggestion: "name@example.org जैसे प्रारूप का उपयोग करें जिसमें '@' और डोमेन हो।",
    phoneInvalid: "यह फ़ोन नंबर अधूरा है या इसमें अमान्य अक्षर हैं।",
    phoneSuggestion: "केवल अंक दर्ज करें (आमतौर पर 10 अंक या +91 जैसा देश कोड)।",
    numberInvalid: "यहाँ केवल संख्या अपेक्षित है।",
    numberSuggestion: "अतिरिक्त शब्दों के बिना केवल अंक लिखें।",
    signatureNote: "हस्ताक्षर की पुष्टि अभी दर्ज नहीं की गई है।",
    signatureSuggestion: "अंतिम जमा करने से पहले प्रिंट किए गए ड्राफ़्ट पर स्वयं हस्ताक्षर करना न भूलें।",
  },
  mr: {
    missing: "हा आवश्यक रकाना सध्या रिकामा आहे.",
    missingSuggestion: "मसुदा पूर्ण करण्यापूर्वी तुमच्या अधिकृत कागदपत्रानुसार माहिती भरा.",
    emailInvalid: "हा ईमेल पत्ता योग्य स्वरूपात दिसत नाही.",
    emailSuggestion: "name@example.org सारखा '@' आणि डोमेन असलेला ईमेल लिहा.",
    phoneInvalid: "हा फोन नंबर अपूर्ण आहे किंवा त्यात चुकीची चिन्हे आहेत.",
    phoneSuggestion: "फक्त अंक लिहा (सामान्यतः 10 अंक किंवा +91 सारखा देश कोड).",
    numberInvalid: "येथे फक्त संख्या अपेक्षित आहे.",
    numberSuggestion: "इतर शब्दांशिवाय फक्त अंक प्रविष्ट करा.",
    signatureNote: "स्वाक्षरीची नोंद अद्याप केलेली नाही.",
    signatureSuggestion: "अर्ज जमा करण्यापूर्वी छापलेल्या मसुद्यावर स्वतःची स्वाक्षरी करायला विसरू नका.",
  },
};

export function runLocalValidation(
  fields: FormField[],
  answers: Record<string, string>,
  language: SupportedLanguage
): ValidationIssue[] {
  const m = LOCAL_MESSAGES[language];
  const issues: ValidationIssue[] = [];

  for (const field of fields) {
    const raw = (answers[field.id] ?? "").trim();

    if (field.inputType === "signature_note") {
      if (!raw) {
        issues.push({
          fieldId: field.id,
          severity: "warning",
          category: "incomplete",
          message: m.signatureNote,
          suggestion: m.signatureSuggestion,
          source: "local",
        });
      }
      continue;
    }

    if (field.required && !raw) {
      issues.push({
        fieldId: field.id,
        severity: "error",
        category: "missing",
        message: m.missing,
        suggestion: m.missingSuggestion,
        source: "local",
      });
      continue;
    }

    if (!raw) continue;

    if (field.inputType === "email") {
      const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(raw);
      if (!emailOk) {
        issues.push({
          fieldId: field.id,
          severity: "error",
          category: "format",
          message: m.emailInvalid,
          suggestion: m.emailSuggestion,
          source: "local",
        });
      }
    } else if (field.inputType === "tel") {
      const digits = raw.replace(/\D/g, "");
      if (digits.length < 7 || digits.length > 15 || !/^[+\d\s()-]+$/.test(raw)) {
        issues.push({
          fieldId: field.id,
          severity: "error",
          category: "format",
          message: m.phoneInvalid,
          suggestion: m.phoneSuggestion,
          source: "local",
        });
      }
    } else if (field.inputType === "number" || field.inputType === "currency") {
      const cleaned = raw.replace(/[,$\u20B9\s]/g, "");
      if (!/^-?\d+(\.\d+)?$/.test(cleaned)) {
        issues.push({
          fieldId: field.id,
          severity: "error",
          category: "format",
          message: m.numberInvalid,
          suggestion: m.numberSuggestion,
          source: "local",
        });
      }
    }
  }

  return issues;
}

export function mergeValidationIssues(
  localIssues: ValidationIssue[],
  aiIssues: ValidationIssue[]
): ValidationIssue[] {
  const merged = new Map<string, ValidationIssue>();

  for (const issue of localIssues) {
    merged.set(`${issue.fieldId}:${issue.category}`, issue);
  }
  for (const issue of aiIssues) {
    const key = `${issue.fieldId}:${issue.category}`;
    // Prefer richer Gemini feedback when it covers the same field and issue category
    merged.set(key, { ...issue, source: "ai" });
  }

  return Array.from(merged.values());
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
