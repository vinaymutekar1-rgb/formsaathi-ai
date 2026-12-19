import type { KnowledgeCategory, KnowledgeGuide } from "../types/form";

export const KNOWLEDGE_CATEGORIES: Array<{ id: "all" | KnowledgeCategory; label: string }> = [
  { id: "all", label: "All Topics" },
  { id: "scholarships", label: "Scholarships" },
  { id: "admissions", label: "Admissions" },
  { id: "internships", label: "Internships" },
  { id: "employment", label: "Employment" },
  { id: "government_schemes", label: "Government Schemes" },
  { id: "education_docs", label: "Education Docs" },
  { id: "certifications", label: "Certifications" },
  { id: "general", label: "General Guidance" },
];

/**
 * Curated official-portal reference directory.
 * IMPORTANT: Contains ZERO invented deadlines, amounts, or eligibility cutoffs.
 * All dynamic policy/date information directs users to verify on the official portal.
 */
export const KNOWLEDGE_GUIDES: KnowledgeGuide[] = [
  {
    id: "nsp-portal",
    category: "scholarships",
    title: "National Scholarship Portal (NSP) — General Application Process",
    summary:
      "Official Government of India portal hosting central, state, and AICTE/UGC scholarship schemes.",
    steps: [
      "Complete One-Time Registration (OTR) on the official NSP portal.",
      "Review scheme-specific guidelines before starting an application.",
      "Prepare supporting PDF/JPG scans matching the size limits shown inside the active form.",
      "Submit only after previewing every field and saving your acknowledgement slip.",
    ],
    requiredDocuments: [
      "Proof of identity (as accepted by the chosen scheme)",
      "Academic marksheets / bonafide student certificate",
      "Income or category certificate (only if required by the scheme)",
      "Bank account details linked in the applicant's name (where required)",
    ],
    eligibilityNote:
      "Eligibility rules, income limits, and award amounts vary by scheme and academic year. Always confirm on the official NSP portal.",
    officialPortalName: "National Scholarship Portal (Gov. of India)",
    officialUrl: "https://scholarships.gov.in/",
    lastVerified: "2026-12",
    verificationStatus: "portal_verified",
    dynamicNotice: "Deadlines and award amounts change each cycle — verify live on scholarships.gov.in.",
  },
  {
    id: "digilocker-docs",
    category: "education_docs",
    title: "DigiLocker — Verified Digital Certificates & Academic Records",
    summary:
      "Government of India platform for issuing and verifying digital academic marksheets, degrees, and identity records.",
    steps: [
      "Sign in on the official DigiLocker website or app using your registered mobile number or ID.",
      "Search for your issuing board, university, or government department.",
      "Fetch authentic issued records directly into your locker.",
      "Download official PDFs when forms ask for self-attested or verified copies.",
    ],
    requiredDocuments: [
      "Active mobile number for OTP verification",
      "Board/University roll number or registration year (for fetching marksheets)",
    ],
    eligibilityNote:
      "Available to residents whose issuing authority participates in DigiLocker. Check supported issuers directly on the portal.",
    officialPortalName: "DigiLocker (Gov. of India)",
    officialUrl: "https://www.digilocker.gov.in/",
    lastVerified: "2026-12",
    verificationStatus: "portal_verified",
    dynamicNotice: "Check issuer availability directly on digilocker.gov.in.",
  },
  {
    id: "nta-admissions",
    category: "admissions",
    title: "National Testing Agency (NTA) — Entrance & Admission Applications",
    summary:
      "Official portal conducting major national higher-education entrance examinations and publishing information bulletins.",
    steps: [
      "Read the official Information Bulletin for the exact exam session before registering.",
      "Confirm photograph and signature pixel/file-size requirements inside the bulletin.",
      "Use FormSaathi Compatibility Scanner to pre-check local file formats and sizes.",
      "Retain your confirmation page and fee receipt.",
    ],
    requiredDocuments: [
      "Recent passport-size photograph & signature scan",
      "Valid photo ID details",
      "Qualifying exam marksheets or appearing status",
      "Category / PwD certificates where applicable",
    ],
    eligibilityNote:
      "Age limits, subject requirements, and exam dates are strictly defined in each session's Information Bulletin.",
    officialPortalName: "National Testing Agency (India)",
    officialUrl: "https://nta.ac.in/",
    lastVerified: "2026-12",
    verificationStatus: "verify_live",
    dynamicNotice: "Always download the latest Information Bulletin for current-year rules and dates.",
  },
  {
    id: "aicte-internship",
    category: "internships",
    title: "AICTE National Internship Portal — Student Internships",
    summary:
      "Official AICTE portal connecting students with public-sector, government, and industry internship listings.",
    steps: [
      "Create a student profile with verified college/institution details.",
      "Browse opportunities filtered by domain, location, and duration.",
      "Compare offer terms (stipend, duration, NDA, hours) using FormSaathi Document Compare.",
      "Confirm onboarding dates and required letters directly with the host organization.",
    ],
    requiredDocuments: [
      "Student ID / bonafide letter from institution",
      "Updated resume (matching factual coursework and projects)",
      "No Objection Certificate (NOC) if required by your college",
    ],
    eligibilityNote:
      "Eligibility depends on each individual internship posting. Never assume stipend or certificate terms unless written in the offer letter.",
    officialPortalName: "AICTE Internship Portal",
    officialUrl: "https://internship.aicte-india.org/",
    lastVerified: "2026-12",
    verificationStatus: "verify_live",
    dynamicNotice: "Verify open listings and NOC rules directly on internship.aicte-india.org.",
  },
  {
    id: "ncs-employment",
    category: "employment",
    title: "National Career Service (NCS) — Employment Applications",
    summary:
      "Ministry of Labour & Employment portal for verified job postings, career counseling, and skill resources.",
    steps: [
      "Register as a job seeker and verify your contact details.",
      "Review employer job descriptions carefully before sharing sensitive documents.",
      "Run Privacy Guardian redaction when sharing sample resumes or offer letters for review.",
      "Clarify compensation breakdowns, probation, and notice periods before signing any offer.",
    ],
    requiredDocuments: [
      "Accurate resume / CV",
      "Academic and prior experience certificates",
      "Reference contacts (when requested during final stages)",
    ],
    eligibilityNote:
      "Specific qualifications vary per employer listing. Verify recruiter authenticity before paying any fees (legitimate employers rarely charge application fees).",
    officialPortalName: "National Career Service (India)",
    officialUrl: "https://www.ncs.gov.in/",
    lastVerified: "2026-12",
    verificationStatus: "portal_verified",
    dynamicNotice: "Check live openings and employer policies directly on ncs.gov.in.",
  },
  {
    id: "myscheme-gov",
    category: "government_schemes",
    title: "myScheme — Official Government Schemes Discovery Portal",
    summary:
      "National platform helping citizens discover central and state government welfare and education schemes.",
    steps: [
      "Select your state and relevant life-stage category on myScheme.",
      "Read the linked official scheme notification and required document list.",
      "Track your application steps inside FormSaathi Application Journey Tracker.",
    ],
    requiredDocuments: [
      "Depends on the specific scheme (always read the official notification)",
      "Commonly identity proof, residence proof, and income/caste proof where applicable",
    ],
    eligibilityNote:
      "FormSaathi AI does not determine official scheme eligibility. Always rely on the official ministry notification linked on myScheme.",
    officialPortalName: "myScheme (Gov. of India)",
    officialUrl: "https://www.myscheme.gov.in/",
    lastVerified: "2026-12",
    verificationStatus: "verify_live",
    dynamicNotice: "Scheme benefits and eligibility criteria may be updated by ministries.",
  },
  {
    id: "swayam-certifications",
    category: "certifications",
    title: "SWAYAM — Online Courses & Proctored Certification Guidance",
    summary:
      "Government of India platform offering academic courses and optional certification exams through national coordinators.",
    steps: [
      "Check the course enrollment window and exam registration link on the course page.",
      "Confirm whether your institution accepts credit transfer before enrolling.",
      "Save exam hall ticket dates inside Life Event Radar.",
    ],
    requiredDocuments: [
      "Student email or account credentials",
      "Photo ID required at proctored exam centers",
    ],
    eligibilityNote:
      "Exam fees and credit-transfer rules vary by coordinator (NPTEL, UGC, AICTE, etc.). Verify directly on swayam.gov.in.",
    officialPortalName: "SWAYAM (Ministry of Education)",
    officialUrl: "https://swayam.gov.in/",
    lastVerified: "2026-12",
    verificationStatus: "portal_verified",
    dynamicNotice: "Check semester exam dates and coordinator rules on swayam.gov.in.",
  },
  {
    id: "general-prep-checklist",
    category: "general",
    title: "Universal Application Preparation & Safe Submission Checklist",
    summary:
      "Practical baseline checklist before uploading documents or submitting any important application online.",
    steps: [
      "Double-check your exact legal name and date of birth across ID and marksheets.",
      "Scan documents clearly with all four corners visible, upright, and glare-free.",
      "Verify every required field, file format, and size limit using Compatibility Scanner.",
      "Export a redacted or password-protected copy for your personal archive before final submission.",
      "Only mark an application 'Submitted' after you receive an official confirmation number.",
    ],
    requiredDocuments: [
      "High-clarity scans of required supporting documents",
      "Written proof/acknowledgement copy after portal submission",
    ],
    eligibilityNote:
      "General preparation advice only. Official instructions inside each application form always take priority.",
    officialPortalName: "Digital India Portal Directory",
    officialUrl: "https://www.india.gov.in/",
    lastVerified: "2026-12",
    verificationStatus: "portal_verified",
    dynamicNotice: "Always follow the specific instructions published by the receiving institution.",
  },
];
