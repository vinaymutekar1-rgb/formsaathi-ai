import type { SupportedLanguage } from "../types/form";

export const LANGUAGE_OPTIONS: Array<{
  code: SupportedLanguage;
  label: string;
  nativeLabel: string;
}> = [
  { code: "en", label: "English", nativeLabel: "English" },
  { code: "hi", label: "Hindi", nativeLabel: "हिन्दी" },
  { code: "mr", label: "Marathi", nativeLabel: "मराठी" },
];

export const UI_COPY: Record<
  SupportedLanguage,
  {
    tagline: string;
    privacyShort: string;
    steps: { upload: string; extract: string; complete: string; review: string };
    uploadHeading: string;
    uploadSubtitle: string;
    dropPrompt: string;
    supportedTypes: string;
    analyzeButton: string;
    sampleHeading: string;
    sampleNote: string;
    startGuided: string;
    fieldsTitle: string;
    explanationHeading: string;
    whyNeededLabel: string;
    exampleLabel: string;
    avoidLabel: string;
    requiredLabel: string;
    optionalLabel: string;
    previous: string;
    saveNext: string;
    goToReview: string;
    runValidation: string;
    exportPdf: string;
    printUnicodePdf: string;
    exportJson: string;
    exportText: string;
    resetSession: string;
    noSubmitNotice: string;
  }
> = {
  en: {
    tagline: "Your Personal Document Intelligence Agent",
    privacyShort: "Session-only processing. Files are not permanently saved.",
    steps: {
      upload: "Upload",
      extract: "Understand",
      complete: "Complete",
      review: "Review & Export",
    },
    uploadHeading: "Upload any form, offer letter, or PDF document",
    uploadSubtitle:
      "Add an ordinary text PDF, scanned PDF, JPG, or PNG. FormSaathi AI detects whether it is an application form, offer letter, or general document—and explains it clearly in English, Hindi, or Marathi.",
    dropPrompt: "Drop your document here or browse files",
    supportedTypes: "PDF (text or scanned), JPG, or PNG · Up to 10 MB · Session memory only",
    analyzeButton: "Analyze Document",
    sampleHeading: "Try a blank sample form",
    sampleNote: "No personal data included. Each sample runs through live AI extraction.",
    startGuided: "Start Guided Completion",
    fieldsTitle: "Extracted Form Structure",
    explanationHeading: "Simple explanation",
    whyNeededLabel: "Why it is asked",
    exampleLabel: "Format pattern (not personal data)",
    avoidLabel: "Common mistake to avoid",
    requiredLabel: "Required",
    optionalLabel: "Optional",
    previous: "Previous",
    saveNext: "Save & Next",
    goToReview: "Review Draft",
    runValidation: "Check Answers with AI",
    exportPdf: "Download PDF Draft",
    printUnicodePdf: "Print / Save PDF",
    exportJson: "Download JSON",
    exportText: "Download Text",
    resetSession: "Clear Session",
    noSubmitNotice:
      "Draft only — FormSaathi AI never submits forms to any external website.",
  },
  hi: {
    tagline: "आपका व्यक्तिगत दस्तावेज़ इंटेलिजेंस एजेंट",
    privacyShort: "केवल इस सत्र के लिए प्रोसेसिंग। आपकी फ़ाइलें स्थायी रूप से सेव नहीं होतीं।",
    steps: {
      upload: "अपलोड",
      extract: "समझें",
      complete: "फ़ॉर्म भरें",
      review: "जाँच व डाउनलोड",
    },
    uploadHeading: "कोई भी फ़ॉर्म, ऑफ़र लेटर या PDF दस्तावेज़ अपलोड करें",
    uploadSubtitle:
      "सामान्य टेक्स्ट PDF, स्कैन PDF, JPG या PNG जोड़ें। FormSaathi AI पहचानता है कि यह आवेदन फ़ॉर्म है, ऑफ़र लेटर है या सामान्य दस्तावेज़—और सरल हिन्दी, मराठी या अंग्रेज़ी में समझाता है।",
    dropPrompt: "दस्तावेज़ यहाँ ड्रॉप करें या फ़ाइल चुनें",
    supportedTypes: "PDF (टेक्स्ट या स्कैन), JPG या PNG · अधिकतम 10 MB · केवल अस्थायी मेमोरी",
    analyzeButton: "दस्तावेज़ का विश्लेषण करें",
    sampleHeading: "खाली सैंपल फ़ॉर्म आज़माएँ",
    sampleNote: "कोई वास्तविक व्यक्तिगत डेटा नहीं। हर सैंपल लाइव AI विश्लेषण से गुज़रता है।",
    startGuided: "चरण-दर-चरण भरना शुरू करें",
    fieldsTitle: "फ़ॉर्म के सेक्शन और फ़ील्ड",
    explanationHeading: "आसान व्याख्या",
    whyNeededLabel: "यह क्यों पूछा जाता है",
    exampleLabel: "सही प्रारूप (व्यक्तिगत डेटा नहीं)",
    avoidLabel: "सामान्य गलती से बचें",
    requiredLabel: "आवश्यक",
    optionalLabel: "वैकल्पिक",
    previous: "पिछला",
    saveNext: "सेव करें व आगे बढ़ें",
    goToReview: "ड्राफ़्ट की जाँच करें",
    runValidation: "AI से उत्तर जाँचें",
    exportPdf: "PDF ड्राफ़्ट डाउनलोड करें",
    printUnicodePdf: "प्रिंट / PDF सेव करें",
    exportJson: "JSON डाउनलोड करें",
    exportText: "टेक्स्ट डाउनलोड करें",
    resetSession: "सत्र साफ़ करें",
    noSubmitNotice:
      "केवल ड्राफ़्ट — FormSaathi AI किसी भी बाहरी वेबसाइट पर फ़ॉर्म जमा नहीं करता।",
  },
  mr: {
    tagline: "तुमचा वैयक्तिक दस्तऐवज इंटेलिजन्स एजंट",
    privacyShort: "फक्त या सत्रापुरती प्रक्रिया. तुमच्या फाइल्स कायमस्वरूपी जतन केल्या जात नाहीत.",
    steps: {
      upload: "अपलोड",
      extract: "समजून घ्या",
      complete: "फॉर्म भरा",
      review: "तपासणी व डाउनलोड",
    },
    uploadHeading: "कोणताही फॉर्म, ऑफर लेटर किंवा PDF कागदपत्र अपलोड करा",
    uploadSubtitle:
      "साधी टेक्स्ट PDF, स्कॅन केलेली PDF, JPG किंवा PNG जोडा. FormSaathi AI हे अर्ज, ऑफर लेटर किंवा सामान्य कागदपत्र ओळखून मराठी, हिन्दी किंवा इंग्रजीत स्पष्ट समजावते.",
    dropPrompt: "कागदपत्र येथे ड्रॉप करा किंवा फाइल निवडा",
    supportedTypes: "PDF (टेक्स्ट किंवा स्कॅन), JPG किंवा PNG · कमाल 10 MB · फक्त तात्पुरत्या मेमरीत",
    analyzeButton: "कागदपत्राचे विश्लेषण करा",
    sampleHeading: "रिकामे नमुना फॉर्म वापरून पहा",
    sampleNote: "कोणतीही वैयक्तिक माहिती नाही. प्रत्येक नमुना थेट AI विश्लेषणातून जातो.",
    startGuided: "टप्प्याटप्प्याने भरणे सुरू करा",
    fieldsTitle: "फॉर्ममधील विभाग आणि रकाने",
    explanationHeading: "सोपे स्पष्टीकरण",
    whyNeededLabel: "हे का विचारले जाते",
    exampleLabel: "योग्य नमुना स्वरूप (वैयक्तिक माहिती नाही)",
    avoidLabel: "टाळावयाची सामान्य चूक",
    requiredLabel: "आवश्यक",
    optionalLabel: "ऐच्छिक",
    previous: "मागे",
    saveNext: "जतन करा व पुढे जा",
    goToReview: "मसुदा तपासा",
    runValidation: "AI कडून उत्तरे तपासा",
    exportPdf: "PDF मसुदा डाउनलोड करा",
    printUnicodePdf: "प्रिंट / PDF जतन करा",
    exportJson: "JSON डाउनलोड करा",
    exportText: "मजकूर डाउनलोड करा",
    resetSession: "सत्र साफ करा",
    noSubmitNotice:
      "फक्त मसुदा — FormSaathi AI कोणत्याही बाहेरील वेबसाइटवर फॉर्म सबमिट करत नाही.",
  },
};
