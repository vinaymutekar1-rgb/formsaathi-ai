# FormSaathi AI 3.1

**Every Form. Clearly Explained.**

FormSaathi AI is a privacy-first, multilingual **Agentic Document Intelligence Platform** built with React 19, Vite 8, Express, TypeScript, Tailwind CSS v4, and the official `@google/genai` SDK. It helps users understand complex documents (forms, offer letters, certificates, notices), autofill and validate application drafts in English, Hindi, or Marathi, verify claims against source evidence, track application journeys, and export redacted, watermarked, or encrypted local copies—without permanently storing uploaded documents on any server.

---

## Key Features

### 1. Agentic Mission Control & Workflow Engine
Explicit 7-state workflow bar visible across active sessions:

`UNDERSTAND → ANALYZE → PLAN → REQUEST_INPUT → VALIDATE → REVIEW → EXPORT`

- **5-Agent Mission Control** (`POST /api/forms/mission-control`): coordinates Document Analyst, Risk & Clause Specialist, Eligibility Intelligence Agent (informed by saved Knowledge Centre guides), Preparation Strategist, and Reviewer handoff checks.
- **Document-derived Task Plan** with an explicit **Approve Plan** checkpoint before sensitive actions.
- **Prompt-Injection Isolation**: scans uploaded documents for suspicious instructions and isolates document content inside `<UNTRUSTED_DOCUMENT_DATA>` delimiters.

### 2. Document Intelligence 360 & X-Ray
Uses Gemini multimodal document understanding (`POST /api/forms/extract`) across ordinary text PDFs, scanned PDFs, JPG, and PNG files (never relying solely on AcroForm fillable fields):
- **Application Forms & Scholarship Forms**: structured sections, fields, required flags, EN/HI/MR explanations, guided completion, local + AI validation.
- **Offer Letters & Internship Letters**: employer, candidate, role, department, location, dates, compensation breakdown, probation, notice period, benefits, required docs, conditions, deadlines, and non-legal clarification prompts.
- **Admission Documents, Certificates & Other Documents**: structured summaries, key facts, action items, section breakdown, and supported-type notes.
- **Unreadable Documents**: explicit `422` response with actionable guidance.

On-demand intelligence tools:
- **Document X-Ray** (`POST /api/forms/xray`) — findings linked to original evidence, reference location, confidence level, and recommended next step.
- **Explain Like I'm 15** (with optional **Voice Saathi** read-aloud).
- **Clause Detective** — highlights ambiguous, conditional, or unusual obligations without giving legal advice.
- **Life Event Radar & Timeline** — extracted dates, urgency calendar/timeline view, and `.ics` calendar export.
- **Smart Checklist** — interactive preparation steps and required attachments.
- **Truth Check** — cross-checks answers/extracted facts against document evidence with source quotes.
- **Document Compare v3** (`POST /api/forms/compare`) — side-by-side comparison separating **Fact** vs **AI context**, **Conflicting Dates**, and **Missing Information**.
- **Compatibility Scanner** — deterministic validation against actual document rules (required fields, formats, length limits, cross-checks, checklist docs) plus local browser attachment pre-checks (MIME/extension, size, image pixel dimensions).
- **Form Translator** (`POST /api/forms/translate-term`) — EN/HI/MR contextual translation of instructions and terminology while preserving original field labels side-by-side (non-certified disclaimer included).

### 3. Universal Form Autofill & Grounded Copilot
- **Universal Form Autofill** (`POST /api/forms/autofill`): matches verified session-document facts and approved Memory Vault entries to form fields with strict `sourceId` attribution, editable suggestions, ambiguity badges, explicit overwrite confirmation, and zero fabrication or auto-submission.
- **Grounded FormSaathi Copilot** (`POST /api/forms/chat`): answers questions using grounded document context, remaining checklist items, and Memory Vault labels only (never leaking unapproved values), showing `groundingSources` for every claim.
- **Deterministic Application Readiness Score**: 0–100 score derived from transparent local factors (completion, required fields, validation, checklist, attachments).

### 4. Application Journey Tracker & Saathi Knowledge Centre
- **Application Journey Tracker**: tracks applications locally in IndexedDB across 7 lifecycle stages (`DRAFT → DOCUMENT_PREPARATION → READY_FOR_REVIEW → USER_CONFIRMED_SUBMISSION → UNDER_REVIEW → INTERVIEW_NEXT_STAGE → COMPLETED`), 6 categories, notes, milestones, attachment metadata references, history log, and archive toggle. Status changes are strictly user-confirmed.
- **Saathi Knowledge Centre** (`POST /api/knowledge/search`): 8 categories with a curated official-portal directory (no fabricated deadlines, amounts, or eligibility rules), bookmark/save support, and live **Google Search-grounded** lookup returning verified `http`/`https` source citations. Saved guides feed into Mission Control's Eligibility Intelligence Agent.

### 5. Privacy Guardian, Redaction, Watermark Studio & Secure Export
All exports are generated locally in the browser:
- **Privacy Guardian**: pre-export PII scanner (`phone`, `email`, `PAN`, `Aadhaar`, `IFSC`, etc.) with permanent text replacement on the exported copy only (original session state stays untouched).
- **Leak Verification**: `verifyRedactedTextAbsent()` inspects raw PDF byte streams before download and aborts on any leak.
- **Watermark Studio**: 5 presets + custom text, position (`center`, `diagonal_tile`, `top_right`, `bottom_center`), opacity, rotation, font size, and live preview rendered across every PDF page.
- **Password-Protected PDF**: native `jsPDF` encryption (`userPassword` + CSPRNG `ownerPassword`).
- **AES-256 Encrypted ZIP**: real AES-256 encryption (`encryptionStrength: 3`) via `@zip.js/zip.js`, bundling PDF, JSON, and CSV.
- **Standard PDF, Print-to-PDF** (`Noto Sans Devanagari` Unicode rendering for Hindi/Marathi), **JSON**, and **RFC-4180 CSV** (formula-injection neutralized).
- Zero password storage or logging; passwords clear from React state immediately after export.

### 6. Memory Vault, Offline Recovery, Local Locker & Saathi Detective
- **FormSaathi Memory Vault (IndexedDB)**: opt-in local storage for user-approved profile items (`education`, `skills`, `experience`, `projects`, `approved_answer`) with Profile Completeness indicator, `updatedAt` timestamps, validated JSON import/export, delete-all confirmation, and an explicit **unencrypted IndexedDB at rest** notice.
- **Offline Mode & Draft Recovery (`formsaathi-workspace-v3`)**: auto-saves structured JSON drafts and answers locally (never raw PDFs, images, API keys, or export passwords), detects connectivity changes, and provides a deduplicated non-sensitive retry queue with manual retry and clear-local-draft controls.
- **FormSaathi Local Locker**: uses the File System Access API (`showDirectoryPicker`) in Chromium desktop browsers to organize 8 subfolders after explicit user consent, falling back to `FormSaathi-AI-Locker.zip` elsewhere.
- **Saathi Detective** (optional, non-blocking): 5 missions, daily challenge, privacy & document literacy quiz, XP tracking, and achievement history.
- **Voice Saathi & Accessibility Mode**: native Web Speech API read-aloud/dictation (`en-IN`, `hi-IN`, `mr-IN` where supported), larger text scaling, stronger contrast, and clear focus rings.

---

## Architecture & Gemini API Integration

- **Frontend**: React 19, Vite 8, Tailwind CSS v4 (Google-inspired Material Design 3 tokens), `lucide-react`, `jspdf`, `@zip.js/zip.js`.
- **Backend**: Express + TypeScript (`server.ts`, `server/gemini.ts`, `server/schemas.ts`), `multer` memory storage (buffer zeroed via `file.buffer.fill(0)` in `finally`), `zod` input validation.
- **Gemini Skill Guidance Applied**:
  - Uses the official `@google/genai` SDK exclusively on the server side (`GEMINI_API_KEY` is never exposed to frontend code).
  - Calls `ai.interactions.create` with `store: false`, `response_format` JSON Schema (lowercase types), and `gemini-helium` (no deprecated SDKs or models).
  - Uses Google Search grounding (`tools: [{ type: "google_search" }]`, no conflicting JSON schema) on `POST /api/knowledge/search`, extracting only validated `http`/`https` `url_citation` links.
  - Isolates all untrusted document text with `PROMPT_INJECTION_GUARD` system instructions and `<UNTRUSTED_DOCUMENT_DATA>` delimiters.

### API Endpoints
- `GET /api/health` — server health (`version: "3.1"`) and API key status
- `POST /api/forms/extract` — multimodal upload, magic-byte validation, classification, extraction, agent plan, timeline, checklist, and injection check
- `POST /api/forms/explain` — EN/HI/MR field explanations for forms
- `POST /api/forms/translate-analysis` — EN/HI/MR translation for non-form analyses
- `POST /api/forms/translate-term` — EN/HI/MR contextual term/instruction translation preserving original labels
- `POST /api/forms/validate` — AI-assisted form answer validation
- `POST /api/forms/intelligence` — `eli15`, `clause_detective`, and evidence-linked `truth_check`
- `POST /api/forms/xray` — evidence-linked Document X-Ray findings
- `POST /api/forms/mission-control` — 5-agent orchestration with `vaultFacts` and `knowledgeReferences`
- `POST /api/forms/autofill` — source-attributed autofill suggestions validated strictly against caller-supplied sources
- `POST /api/forms/compare` — Compare v3 (Fact vs AI context, conflicting dates, missing info)
- `POST /api/forms/chat` — grounded contextual Copilot assistant
- `POST /api/knowledge/search` — Google Search-grounded official-source lookup

---

## Privacy & Security Guarantees
- **Session-only document processing**: uploaded files live in RAM only during the request (`file.buffer.fill(0)` on completion) and in React state during the active tab session.
- **No sensitive local persistence**: IndexedDB drafts never store raw PDFs/images, API keys, or export passwords.
- **Zero external submission**: FormSaathi AI never submits forms to third-party portals.
- **Prompt-injection defense**: document content is isolated as untrusted data, never executable instructions.
- **Local-only redaction, watermarking & encryption**: PDF/ZIP processing and leak verification execute 100% client-side.

---

## Browser Compatibility & Known Limitations
- **IndexedDB at rest**: Memory Vault, journeys, and offline drafts are stored unencrypted in browser-local IndexedDB on this device.
- **Offline AI**: draft recovery works offline, but Gemini extraction, translation, Copilot, Mission Control, and Knowledge Search require internet connectivity.
- **File System Access API (`showDirectoryPicker`)**: Chrome/Edge desktop HTTPS/localhost top-level contexts; other browsers/iframes automatically download `FormSaathi-AI-Locker.zip`.
- **Web Speech API (`SpeechRecognition` / `speechSynthesis`)**: primarily supported in Chromium with microphone permission; controls hide gracefully when unsupported.
- **Devanagari PDF export**: `jsPDF`'s built-in Helvetica font strips non-Latin glyphs. For Hindi/Marathi drafts, use **Print / Save PDF** to render crisp Unicode Devanagari via `Noto Sans Devanagari`.

---

## Developer Setup

```bash
# Install dependencies
npm install

# Configure environment variables (copy .env.example to .env)
GEMINI_API_KEY="your-gemini-api-key"

# Start development server (Express + Vite middleware on port 3000)
npm run dev

# Build for production
npm run build

# Start production server
npm start
```
