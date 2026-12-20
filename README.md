 # FormSaathi AI 3.1

### The Verifiable Application Assistant

**Every Form. Clearly Explained.**

A privacy-first, multilingual, Gemini-powered Agentic Document Intelligence Platform that helps users understand complex documents, prepare applications, validate information and manage their application journeys.

\<p align="center">
&#x20; \<img src="YOUR_PROJECT_BANNER_URL" alt="FormSaathi AI Banner" width="100%">
\</p>

\<p align="center">
&#x20; \<strong>Understand • Validate • Prepare • Export\</strong>
\</p>

\<p align="center">
&#x20; \<a href="[https://formsaathi-ai-5.ai.studio/](https://formsaathi-ai-5.ai.studio/)">Live Demo\</a> ·
&#x20; \<a href="#features">Features\</a> ·
&#x20; \<a href="#architecture">Architecture\</a> ·
&#x20; \<a href="#getting-started">Getting Started\</a> ·
&#x20; \<a href="#developer">Developer\</a>
\</p>

---

## About the Project

FormSaathi AI is a multilingual Agentic Document Intelligence Platform designed to simplify complex application processes.

Whether someone is applying for a scholarship, admission, internship, government scheme or professional opportunity, understanding official documents and their requirements can be challenging.

FormSaathi AI uses Google's Gemini capabilities to transform complex documents into structured, understandable and actionable information.

Instead of acting like a conventional chatbot, it follows a structured agentic workflow that analyses documents, creates task plans, requests missing information, validates extracted facts and helps users prepare application drafts.

**The vision:** Make complicated application processes understandable and accessible to everyone, regardless of their language or technical background.

## Live Application

**Try FormSaathi AI:** [https://formsaathi-ai-5.ai.studio/](https://formsaathi-ai-5.ai.studio/)

The application supports English, Hindi and Marathi interactions.

## Features

### 1. Agentic Mission Control

A structured seven-stage workflow:

UNDERSTAND → ANALYZE → PLAN → REQUEST_INPUT → VALIDATE → REVIEW → EXPORT

Powered by a five-agent orchestration system:

- Document Analyst
- Risk & Clause Specialist
- Eligibility Intelligence Agent
- Preparation Strategist
- Reviewer

Additional capabilities include document-derived task planning, explicit user approval checkpoints and prompt-injection isolation using untrusted-document boundaries.

### 2. Document Intelligence 360

Multimodal document understanding powered by Gemini.

Supported document categories:

- Application Forms
- Scholarship Forms
- Offer Letters
- Internship Letters
- Admission Documents
- Certificates
- Other Documents

The system processes ordinary and scanned PDFs, JPG and PNG files, extracting relevant information and organising it into structured results.

Additional tools:

- Document X-Ray
- Explain Like I'm 15
- Clause Detective
- Life Event Radar & Timeline
- Smart Checklist
- Truth Check
- Document Compare v3
- Compatibility Scanner
- Form Translator

### 3. Universal Form Autofill & Grounded Copilot

Helps users prepare application forms using verified facts from uploaded documents and explicitly approved Memory Vault entries.

Capabilities include:

- Source-attributed autofill suggestions.
- Editable field recommendations.
- Ambiguity detection.
- Explicit overwrite confirmation.
- Grounded Copilot responses.
- Evidence references for generated claims.
- Deterministic Application Readiness Score.

The system does not fabricate missing personal details or automatically submit applications.

### 4. Application Journey Tracker

Helps users organise and monitor their application progress through seven lifecycle stages:

DRAFT → DOCUMENT_PREPARATION → READY_FOR_REVIEW → USER_CONFIRMED_SUBMISSION → UNDER_REVIEW → INTERVIEW_NEXT_STAGE → COMPLETED

Includes application categories, notes, milestones, attachment metadata references and activity history.

### 5. Saathi Knowledge Centre

A curated knowledge centre containing eight information categories and official-portal references.

Features:

- Official information discovery.
- Google Search-grounded source lookup.
- Source citations.
- Saved guides and bookmarks.
- Eligibility-related knowledge references for Mission Control.

The system avoids inventing official deadlines, scholarship amounts or eligibility rules.

### 6. Privacy Guardian & Secure Export Studio

Designed around privacy-conscious document processing and user-controlled exports.

Features:

- Personally identifiable information detection.
- Local PDF redaction.
- Redaction leak verification.
- Custom PDF watermarking.
- Password-protected PDF exports.
- AES-256 encrypted ZIP exports.
- Standard PDF and Print-to-PDF.
- JSON and CSV exports.

Sensitive export passwords are not stored or logged.

### 7. Memory Vault & Offline Recovery

The FormSaathi Memory Vault uses browser-local IndexedDB storage for explicitly approved profile information.

Additional capabilities:

- Profile completeness indicator.
- Validated JSON import and export.
- Offline draft recovery.
- Connectivity detection.
- Retry queue.
- Local Locker.
- Saathi Detective missions and achievements.

Uploaded document contents are not automatically stored as long-term memory.

### 8. Voice Saathi & Accessibility

Designed to make the platform accessible to a wider range of users.

Includes:

- Browser-supported speech recognition.
- Read-aloud functionality.
- English, Hindi and Marathi language support where available.
- Larger text scaling.
- Enhanced contrast.
- Visible keyboard focus indicators.

---

## Technology Stack

| Layer           | Technologies                                  |
| --------------- | --------------------------------------------- |
| Frontend        | React 19, TypeScript                          |
| Build Tool      | Vite 8                                        |
| Styling         | Tailwind CSS v4                               |
| Backend         | Node.js, Express, TypeScript                  |
| AI Integration  | Official Google GenAI SDK                     |
| AI Models       | Gemini                                        |
| Authentication  | Firebase Authentication                       |
| Data Management | IndexedDB, Firebase services where configured |
| Validation      | Zod                                           |
| PDF Processing  | jsPDF                                         |
| Encrypted ZIP   | @zip.js/zip.js                                |
| Deployment      | Google Cloud Run                              |

## Architecture

The platform separates frontend interaction, backend processing, Gemini intelligence and client-side data management.

Main application flow:

1. User uploads a document.
2. Backend validates the file and processes the request.
3. Gemini performs multimodal document understanding.
4. Structured results are validated and returned.
5. The workflow engine manages the next action.
6. The user reviews and confirms important information.
7. The export engine prepares the final output locally.

### Gemini API Integration

FormSaathi AI uses the official `@google/genai` SDK exclusively on the server side.

Key implementation practices:

- Server-side Gemini API key management.
- Structured JSON Schema responses.
- Gemini Interactions API integration.
- `store: false` where configured.
- Google Search grounding for knowledge discovery.
- Prompt-injection safeguards.
- Input validation and controlled processing.

## API Endpoints

| Endpoint                             | Purpose                          |
| ------------------------------------ | -------------------------------- |
| GET `/api/health`                    | Server health                    |
| POST `/api/forms/extract`            | Document extraction              |
| POST `/api/forms/explain`            | Form explanations                |
| POST `/api/forms/translate-analysis` | Analysis translation             |
| POST `/api/forms/translate-term`     | Contextual translation           |
| POST `/api/forms/validate`           | Answer validation                |
| POST `/api/forms/intelligence`       | Document intelligence            |
| POST `/api/forms/xray`               | Evidence-linked document X-Ray   |
| POST `/api/forms/mission-control`    | Multi-agent orchestration        |
| POST `/api/forms/autofill`           | Application autofill suggestions |
| POST `/api/forms/compare`            | Document comparison              |
| POST `/api/forms/chat`               | Grounded Copilot                 |
| POST `/api/knowledge/search`         | Knowledge discovery              |

## Security & Privacy

Privacy and user control are central design principles.

- Uploaded document processing uses temporary in-memory handling.
- Input content is treated as untrusted data.
- API keys remain server-side.
- Sensitive documents are not automatically added to long-term memory.
- Local exports are processed in the browser.
- Redaction verification checks exported PDF content.
- Application submission is always user-controlled.
- Authentication is integrated through Firebase where configured.

The Memory Vault and local drafts use browser IndexedDB, which is not encrypted at rest by default. Users should avoid storing highly sensitive information in unencrypted browser storage.

## Getting Started

### Prerequisites

- Node.js compatible with the project dependencies.
- npm.
- A Gemini API key.
- Firebase configuration if using account-based authentication.

### 1. Clone the repository

```bash
git clone YOUR_PUBLIC_REPOSITORY_URL
cd formsaathi-ai
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Copy the example configuration:

```bash
cp .env.example .env
```

Add the required environment variables from `.env.example`.

At minimum, configure the server-side Gemini API key:

```env
GEMINI_API_KEY=your-gemini-api-key
```

Configure Firebase variables only when the corresponding Firebase features are enabled.

Never commit your actual `.env` file or private credentials.

### 4. Start the development server

```bash
npm run dev
```

The development server runs on port 3000.

### 5. Build for production

```bash
npm run build
```

### 6. Start the production server

```bash
npm start
```

Refer to `CLOUD_RUN_DEPLOY.md` for deployment configuration.

## Project Structure

```text
formsaathi-ai/
│
├── public/
├── scripts/
├── server/
├── src/
│
├── .env.example
├── .gitignore
├── CLOUD_RUN_DEPLOY.md
├── Dockerfile
├── README.md
├── bun.lock
├── firebase-applet-config.json
├── firebase-blueprint.json
├── firestore.rules
├── index.html
├── metadata.json
├── package.json
├── security_spec.md
├── server.ts
├── tsconfig.json
└── vite.config.ts
```

## Browser Compatibility & Known Limitations

- Offline draft recovery works without internet, but Gemini-powered functionality requires connectivity.
- IndexedDB data is stored locally and is not encrypted at rest by default.
- File System Access API support is primarily available in Chromium desktop browsers.
- Other browsers use a ZIP-download fallback.
- Web Speech API capabilities vary by browser and operating system.
- For Hindi and Marathi PDF output, Print / Save PDF provides Unicode rendering through Noto Sans Devanagari.
- The platform does not automatically submit forms to third-party organisations.

## Roadmap

Future development priorities:

- More advanced source-linked evidence verification.
- Stronger cross-document consistency analysis.
- Expanded multilingual document understanding.
- Improved agent evaluation and observability.
- More robust application journey recovery.
- Additional accessibility improvements.

## Developer

### Developed by Vinay Mutekar

**Vinay Mutekar** is a Computer Engineering undergraduate interested in Artificial Intelligence, Generative AI, cloud technologies and building practical technology solutions.

He serves as Assistant Technical Secretary of the Student Council at Dr. D. Y. Patil College of Engineering & Innovation and as AI & Tech Head of BRAIN (Bharat Research AI in NextGen), contributing to student technology initiatives and community activities.

His experience includes:

- Leading PeerNova, a student hackathon project team.
- Advancing through the Smart India Hackathon 2026 journey.
- Building AI-powered applications and prototypes, including VAJRA AI and FormSaathi AI.
- Delivering an invited session on "AI & Prompt Engineering: From Ideas to Intelligent Action".
- Exploring Google Cloud, AWS, Gemini and modern AI development workflows.

**Areas of Interest**

Artificial Intelligence · Generative AI · Agentic Systems · Full-Stack Development · Cloud Computing · Document Intelligence · Developer Communities

### Connect with the Developer

LinkedIn: https://www.linkedin.com/in/vinay-mutekar-461b61450/

---

## Acknowledgements

Built using Google's Gemini capabilities and the Google AI ecosystem.

Thanks to the open-source developers and communities whose tools and resources help make projects like FormSaathi AI possible.

---

\<p align="center">   \<strong>FormSaathi AI\</strong>\<br>   Every Form. Clearly Explained.   \<br>\<br>   Developed with curiosity, engineering and a vision for accessible AI.   \<br>   \<strong>Developed by Vinay Mutekar\</strong> \</p>
