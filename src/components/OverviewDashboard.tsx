import { useState } from "react";
import {
  Activity,
  ArrowRight,
  Bot,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  FileText,
  Play,
  ShieldCheck,
  Trophy,
  UploadCloud,
} from "lucide-react";
import type {
  AgentStage,
  ApplicationJourneyRecord,
  ExtractedForm,
  ReadinessAssessment,
  SpecialistAgentId,
  SpecialistAgentReport,
  SupportedLanguage,
  TimelineEvent,
} from "../types/form";
import type { ActivityRecord } from "../types/activity";
import { UI_COPY } from "../lib/i18n";
import type { AppRoute } from "./AppShell";
import { ContinueWorkSection } from "./ContinueWorkSection";
import {
  EmptyStateIllustration,
  HeroDocumentIllustration,
  SaathiMascotMini,
} from "./FormSaathiIllustrations";

export interface ActivityLogItem {
  id: string;
  title: string;
  detail: string;
  timestamp: number;
  kind: "document" | "checklist" | "knowledge" | "application" | "validation" | "vault";
}

interface OverviewDashboardProps {
  language: SupportedLanguage;
  activeDoc: ExtractedForm | null;
  currentAgentStage: AgentStage;
  planApproved: boolean;
  hasRunAiValidation: boolean;
  readiness: ReadinessAssessment | null;
  agentReports: Partial<Record<SpecialistAgentId, SpecialistAgentReport>>;
  journeys: ApplicationJourneyRecord[];
  activityLog: ActivityLogItem[];
  savedGuidesCount: number;
  questCompletedCount: number;
  questXp: number;
  checkedChecklistCount: number;
  persistedActivities: ActivityRecord[];
  trackingEnabled: boolean;
  onResumeActivity: (activity: ActivityRecord) => void;
  onViewActivityDetails: (activity: ActivityRecord) => void;
  onRenameActivity: (activity: ActivityRecord, nextTitle: string) => void;
  onDeleteActivity: (activity: ActivityRecord) => void;
  onNavigate: (route: AppRoute) => void;
  onOpenDocWorkspace: () => void;
  onOpenFeatureTour: () => void;
  onOpenReadinessDetails: () => void;
}

interface WorkflowStageMeta {
  id: AgentStage;
  label: string;
  shortLabel: string;
  purpose: string;
  inputs: string;
  actions: string;
  validation: string;
  nextStage: string;
  demoFinding: string;
}

const SEVEN_STAGES: WorkflowStageMeta[] = [
  {
    id: "UNDERSTAND",
    label: "Understand",
    shortLabel: "Understand",
    purpose: "Classify whether the uploaded file is an application form, offer letter, notice, or general PDF.",
    inputs: "Session PDF, JPG, or PNG document (up to 10 MB).",
    actions: "Extract structure, sections, instructions, and detected language.",
    validation: "Checks readability and flags any suspicious embedded instructions.",
    nextStage: "Analyze",
    demoFinding: "Sample demo: Classified as a 4-section Scholarship Application Form.",
  },
  {
    id: "ANALYZE",
    label: "Analyze",
    shortLabel: "Analyze",
    purpose: "Map out required fields, clauses, deadlines, and supporting evidence.",
    inputs: "Structured extraction from Understand stage.",
    actions: "Surface key facts, plain-language explanations, and timeline dates.",
    validation: "Cross-checks extracted quotes against original document sections.",
    nextStage: "Plan",
    demoFinding: "Sample demo: Identified 14 fields, 2 dates, and 3 required attachments.",
  },
  {
    id: "PLAN",
    label: "Plan",
    shortLabel: "Plan",
    purpose: "Organize a clear step-by-step completion and verification checklist.",
    inputs: "Extracted requirements & Memory Vault labels (when opted in).",
    actions: "Generate ordered tasks and flag items requiring human approval.",
    validation: "Waits for your explicit approval before advancing.",
    nextStage: "Request Input",
    demoFinding: "Sample demo: Built a 5-step checklist prioritizing missing certificates.",
  },
  {
    id: "REQUEST_INPUT",
    label: "Request Input",
    shortLabel: "Input",
    purpose: "Guide you through entering your own answers without inventing personal data.",
    inputs: "Your typed entries or user-approved Memory Vault suggestions.",
    actions: "Provide English, Hindi, or Marathi explanations and format hints.",
    validation: "Runs immediate local format checks as you type.",
    nextStage: "Validate",
    demoFinding: "Sample demo: Highlights format patterns for ID, phone, and date fields.",
  },
  {
    id: "VALIDATE",
    label: "Validate",
    shortLabel: "Validate",
    purpose: "Detect missing answers, conflicting dates, and unclear phrasing.",
    inputs: "Completed draft answers, extracted rules, and checklist state.",
    actions: "Run local validators plus optional AI & specialist consistency checks.",
    validation: "Clearly separates confirmed rules from suggestions needing review.",
    nextStage: "Review",
    demoFinding: "Sample demo: Flagged 1 blank required field and 1 date to double-check.",
  },
  {
    id: "REVIEW",
    label: "Review",
    shortLabel: "Review",
    purpose: "Synthesize all findings and readiness metrics for final human sign-off.",
    inputs: "Specialist reports, validation notes, and readiness assessment.",
    actions: "Present clear completed, missing, and clarification summaries.",
    validation: "Requires human inspection before generating any export.",
    nextStage: "Export",
    demoFinding: "Sample demo: Ready for human review prior to generating redacted draft.",
  },
  {
    id: "EXPORT",
    label: "Export",
    shortLabel: "Export",
    purpose: "Prepare safe, local-only PDF, text, JSON, or encrypted archive drafts.",
    inputs: "Approved answers, Privacy Guardian redaction choices, and optional watermark.",
    actions: "Mask sensitive data and generate local files (never submits externally).",
    validation: "Scans output for unmasked sensitive values before download.",
    nextStage: "Complete",
    demoFinding: "Sample demo: Prepared watermarked draft with sensitive IDs masked.",
  },
];

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function mapStageToSevenIndex(stage: AgentStage): number {
  const normalized: AgentStage = stage === "EXECUTE" ? "VALIDATE" : stage;
  const idx = SEVEN_STAGES.findIndex((s) => s.id === normalized);
  return idx >= 0 ? idx : 0;
}

export function OverviewDashboard({
  language,
  activeDoc,
  currentAgentStage,
  planApproved,
  hasRunAiValidation,
  readiness,
  agentReports,
  journeys,
  activityLog,
  savedGuidesCount,
  questCompletedCount,
  questXp,
  checkedChecklistCount,
  persistedActivities,
  trackingEnabled,
  onResumeActivity,
  onViewActivityDetails,
  onRenameActivity,
  onDeleteActivity,
  onNavigate,
  onOpenDocWorkspace,
  onOpenFeatureTour,
  onOpenReadinessDetails,
}: OverviewDashboardProps) {
  const copy = UI_COPY[language];
  const activeJourneys = journeys.filter((j) => !j.archived);
  const completedAgents = Object.keys(agentReports).length;
  const deadlines: TimelineEvent[] = activeDoc?.timelineEvents ?? [];
  const nearestDeadline = deadlines[0] ?? null;

  // Interactive workflow state (real mode vs clearly labelled demo mode)
  const [demoMode, setDemoMode] = useState(false);
  const [demoStageIdx, setDemoStageIdx] = useState(0);
  const [selectedStageIdx, setSelectedStageIdx] = useState<number | null>(null);
  const [expandedJourneyKey, setExpandedJourneyKey] = useState<string>("prep");

  const realStageIdx = activeDoc ? mapStageToSevenIndex(currentAgentStage) : -1;
  const effectiveActiveIdx = demoMode ? demoStageIdx : realStageIdx;
  const inspectedIdx = selectedStageIdx ?? (demoMode ? demoStageIdx : Math.max(0, realStageIdx));
  const inspectedStage = SEVEN_STAGES[inspectedIdx] ?? SEVEN_STAGES[0];

  const connectorPct =
    effectiveActiveIdx <= 0
      ? 0
      : Math.min(100, Math.round((effectiveActiveIdx / (SEVEN_STAGES.length - 1)) * 100));

  // Readiness ring math (honest null when no document exists)
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const readinessPct = readiness ? Math.min(100, Math.max(0, readiness.score)) : null;
  const ringOffset =
    readinessPct === null ? circumference : circumference * (1 - readinessPct / 100);
  const ringStroke =
    readinessPct === null
      ? "var(--fs-line-strong)"
      : readinessPct >= 80
      ? "var(--fs-ggreen)"
      : readinessPct >= 50
      ? "var(--fs-gblue-btn)"
      : "var(--fs-gyellow-dark)";

  const totalChecklist = activeDoc?.smartChecklist.length ?? 0;
  const reviewPendingCount = readiness
    ? readiness.missingItems.length + readiness.clarificationItems.length
    : 0;

  // Derive Application Journey timeline honestly from real state (NEVER claims submitted unless confirmed!)
  const hasConfirmedSubmission = activeJourneys.some(
    (j) =>
      j.stage === "USER_CONFIRMED_SUBMISSION" ||
      j.stage === "UNDER_REVIEW" ||
      j.stage === "INTERVIEW_NEXT_STAGE" ||
      j.stage === "COMPLETED"
  );
  const hasCompletedJourney = activeJourneys.some((j) => j.stage === "COMPLETED");
  const hasFollowUp = activeJourneys.some(
    (j) => j.stage === "UNDER_REVIEW" || j.stage === "INTERVIEW_NEXT_STAGE" || j.stage === "COMPLETED"
  );
  const primaryJourney = activeJourneys[0] ?? null;

  const journeyTimeline = [
    {
      key: "prep",
      title: "Preparation",
      status: activeDoc || activeJourneys.length > 0 ? (planApproved ? "done" : "active") : "pending",
      dateLabel: activeDoc ? "Active session" : "Not started",
      detail: activeDoc
        ? `Analyzing “${activeDoc.formTitle}”${planApproved ? " — plan approved." : " — plan awaiting your approval."}`
        : "Upload a document or create an application record in Applications.",
      tasks: activeDoc
        ? ["Review extracted sections & instructions", "Approve your step-by-step plan in Mission Control"]
        : ["Upload PDF, JPG, or PNG document", "Confirm document category and key fields"],
    },
    {
      key: "docs",
      title: "Document Collection",
      status:
        totalChecklist > 0 && checkedChecklistCount >= totalChecklist
          ? "done"
          : checkedChecklistCount > 0 || (primaryJourney?.attachments.length ?? 0) > 0
          ? "active"
          : "pending",
      dateLabel: totalChecklist > 0 ? `${checkedChecklistCount}/${totalChecklist} checked` : "Pending",
      detail:
        totalChecklist > 0
          ? `${checkedChecklistCount} of ${totalChecklist} checklist items marked ready.`
          : "Required supporting documents will appear here after document analysis.",
      tasks:
        activeDoc && activeDoc.smartChecklist.length > 0
          ? activeDoc.smartChecklist.slice(0, 3).map((c) => c.item)
          : ["Attach or verify supporting certificates once extracted"],
    },
    {
      key: "submit",
      title: "Submission",
      status: hasConfirmedSubmission ? "done" : hasRunAiValidation ? "active" : "pending",
      dateLabel: hasConfirmedSubmission
        ? primaryJourney?.submissionDate || "Confirmed by you"
        : "Not submitted yet",
      detail: hasConfirmedSubmission
        ? "Marked as submitted by your own confirmation in Applications."
        : "FormSaathi AI never submits externally. Record submission only after you submit on the official portal.",
      tasks: [
        "Complete validation & Privacy Guardian review",
        "Submit directly on the official portal and log confirmation",
      ],
    },
    {
      key: "followup",
      title: "Follow-up",
      status: hasFollowUp ? (hasCompletedJourney ? "done" : "active") : "pending",
      dateLabel: hasFollowUp ? "In progress" : "Awaiting submission",
      detail: hasFollowUp
        ? "Track verification updates, interviews, or pending clarifications."
        : "No follow-up milestone active until submission is confirmed.",
      tasks: ["Keep portal acknowledgement number safe", "Watch Life Event Radar for verification dates"],
    },
    {
      key: "complete",
      title: "Completion",
      status: hasCompletedJourney ? "done" : "pending",
      dateLabel: hasCompletedJourney ? "Completed" : "Upcoming",
      detail: hasCompletedJourney
        ? "Application recorded as completed in your local journey tracker."
        : "Archive completed records cleanly once final outcomes are confirmed.",
      tasks: ["Export redacted local copy for your records", "Archive completed application"],
    },
  ] as const;

  const activityIcon = (kind: ActivityLogItem["kind"]) => {
    switch (kind) {
      case "document":
        return <FileText className="w-3.5 h-3.5 text-gblue-dark" />;
      case "checklist":
        return <CheckCircle2 className="w-3.5 h-3.5 text-ggreen-dark" />;
      case "knowledge":
        return <Compass className="w-3.5 h-3.5 text-teal" />;
      case "application":
        return <Briefcase className="w-3.5 h-3.5 text-gyellow-dark" />;
      case "validation":
        return <ShieldCheck className="w-3.5 h-3.5 text-gblue-dark" />;
      case "vault":
        return <ShieldCheck className="w-3.5 h-3.5 text-ggreen-dark" />;
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 lg:py-7 space-y-4 sm:space-y-6 animate-fs-in">
      {/* SECTION A & B — Welcome Hero + Application Readiness Ring */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
        {/* Welcome Hero Banner — Material 3 4-Color Editorial Composition */}
        <section className="lg:col-span-8 rounded-3xl fs-hero-surface text-white p-5 sm:p-7 lg:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 overflow-hidden relative">
          <div className="absolute top-0 inset-x-0 h-[3px] fs-spectrum-bar pointer-events-none z-20" aria-hidden="true" />
          <div className="absolute inset-0 fs-grid-overlay opacity-55 pointer-events-none" aria-hidden="true" />
          <div
            className="absolute -top-20 -right-16 w-64 h-64 rounded-full opacity-35 blur-3xl pointer-events-none animate-fs-aurora"
            style={{ background: "#FBBC04" }}
            aria-hidden="true"
          />
          <div
            className="absolute -bottom-24 left-12 w-60 h-60 rounded-full opacity-30 blur-3xl pointer-events-none animate-fs-aurora"
            style={{ background: "#34A853", animationDelay: "-4s" }}
            aria-hidden="true"
          />
          <div
            className="absolute -bottom-16 right-1/3 w-48 h-48 rounded-full opacity-25 blur-3xl pointer-events-none animate-fs-pulse-soft"
            style={{ background: "#EA4335" }}
            aria-hidden="true"
          />

          <div className="relative z-10 max-w-xl min-w-0 space-y-3.5">
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#FDD663]">
                {getTimeGreeting()} · {copy.tagline}
              </p>
              <h1 className="font-display text-[1.5rem] sm:text-[1.95rem] lg:text-[2.25rem] font-extrabold tracking-tight text-white leading-[1.12]">
                Intelligent assistance made approachable.
              </h1>
              <p className="text-[13px] sm:text-sm text-white/85 leading-relaxed pt-0.5">
                Understand • Plan • Complete • Protect — in English, Hindi, or Marathi. Upload a form, offer letter, or scan to begin privately.
              </p>
            </div>

            <div className="flex flex-col min-[420px]:flex-row flex-wrap items-stretch min-[420px]:items-center gap-2.5 pt-1.5">
              <button
                type="button"
                onClick={() => (activeDoc ? onOpenDocWorkspace() : onNavigate("documents"))}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl text-sm font-bold text-[#174EA6] bg-white hover:bg-[#E8F0FE] transition-all cursor-pointer whitespace-nowrap shadow-lg"
              >
                <UploadCloud className="w-4 h-4 shrink-0 text-[#1A73E8]" aria-hidden="true" />
                {activeDoc ? "Open Active Document" : "Upload Document"}
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = document.getElementById("continue-work-heading");
                  if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
                  else onNavigate("history");
                }}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold text-white bg-white/12 border border-white/25 hover:bg-white/20 transition-all cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 shrink-0 text-[#81C995]" aria-hidden="true" />
                Continue Work
              </button>
              <button
                type="button"
                onClick={onOpenFeatureTour}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[44px] rounded-xl text-xs font-semibold text-white/85 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Explore Features
              </button>
            </div>
          </div>

          <div className="relative z-10 flex justify-center sm:justify-end shrink-0 sm:w-[235px] lg:w-[285px]">
            <HeroDocumentIllustration className="w-[230px] sm:w-full max-w-[285px] h-auto" />
          </div>
        </section>

        {/* Application Readiness Card */}
        <section className="lg:col-span-4 rounded-3xl fs-tile-violet p-5 sm:p-6 flex flex-col justify-between gap-4 m3-elev-1">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-charcoal">Application Readiness</h2>
              <p className="text-xs text-muted mt-0.5">
                {readiness ? readiness.label : "No active document analyzed"}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenReadinessDetails}
              className="text-xs font-semibold text-gblue-dark hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              View Details
            </button>
          </div>

          <div className="flex items-center gap-4 sm:gap-5">
            <button
              type="button"
              onClick={onOpenReadinessDetails}
              aria-label="Inspect Application Readiness details"
              className="relative w-24 h-24 shrink-0 cursor-pointer group"
            >
              <svg viewBox="0 0 92 92" className="w-full h-full -rotate-90" aria-hidden="true">
                <circle
                  cx="46"
                  cy="46"
                  r={radius}
                  fill="none"
                  stroke="var(--fs-surface-container)"
                  strokeWidth="8"
                />
                <circle
                  cx="46"
                  cy="46"
                  r={radius}
                  fill="none"
                  stroke={ringStroke}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={ringOffset}
                  className="fs-ring-progress"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-bold text-charcoal tabular-nums group-hover:text-gblue-dark transition-colors">
                  {readinessPct !== null ? `${readinessPct}%` : "—"}
                </span>
                <span className="text-[10px] text-muted font-medium">
                  {readinessPct !== null ? "Ready" : "Waiting"}
                </span>
              </div>
            </button>

            <div className="flex-1 min-w-0 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted truncate">Completeness</span>
                <span className="font-semibold text-charcoal tabular-nums shrink-0">
                  {readinessPct !== null ? `${readinessPct}%` : "—"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted truncate">Checklist ready</span>
                <span className="font-semibold text-ggreen-dark tabular-nums shrink-0">
                  {totalChecklist > 0 ? `${checkedChecklistCount}/${totalChecklist}` : "0"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted truncate">Review pending</span>
                <span
                  className={`font-semibold tabular-nums shrink-0 ${
                    reviewPendingCount > 0 ? "text-gyellow-dark" : "text-muted"
                  }`}
                >
                  {readiness ? reviewPendingCount : "0"}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenReadinessDetails}
            className="w-full py-2 rounded-xl text-xs font-semibold bg-surface hover:bg-surface-container border border-line text-charcoal transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {readiness ? "Inspect Readiness Breakdown" : "Open Readiness Panel"}
            <ArrowRight className="w-3.5 h-3.5 text-gblue-dark" aria-hidden="true" />
          </button>
        </section>
      </div>

      {/* CONTINUE WHERE YOU LEFT OFF — Real Persisted Local Checkpoints */}
      <ContinueWorkSection
        activities={persistedActivities}
        trackingEnabled={trackingEnabled}
        onResume={onResumeActivity}
        onViewDetails={onViewActivityDetails}
        onRename={onRenameActivity}
        onDelete={onDeleteActivity}
        onViewAll={() => onNavigate("history")}
        onStartUpload={() => onNavigate("documents")}
      />

      {/* SECTION C — Four Colour-Coordinated Summary Cards */}
      <section
        aria-label="Workspace summary"
        className="grid grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
      >
        <button
          type="button"
          onClick={() => onNavigate("mission")}
          className="text-left rounded-2xl fs-tile-blue p-4 sm:p-5 flex flex-col justify-between h-full min-w-0 fs-card-interactive cursor-pointer gap-3"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="w-10 h-10 rounded-xl bg-canvas flex items-center justify-center shrink-0 m3-elev-1">
              <Bot className="w-5 h-5 text-gblue-dark" aria-hidden="true" />
            </div>
            <ArrowRight className="w-4 h-4 text-gblue-dark/70 shrink-0" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-semibold text-gblue-deep">Mission Control</p>
            <p className="text-xl sm:text-2xl font-bold text-charcoal tabular-nums mt-0.5">
              {completedAgents} / 5
            </p>
            <p className="text-[11px] sm:text-xs text-muted leading-snug mt-1">
              {completedAgents > 0 ? "Specialist reports complete" : "Ready when you upload"}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("applications")}
          className="text-left rounded-2xl fs-tile-cyan p-4 sm:p-5 flex flex-col justify-between h-full min-w-0 fs-card-interactive cursor-pointer gap-3"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="w-10 h-10 rounded-xl bg-canvas flex items-center justify-center shrink-0 m3-elev-1">
              <Briefcase className="w-5 h-5 text-teal" aria-hidden="true" />
            </div>
            <ArrowRight className="w-4 h-4 text-teal/75 shrink-0" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-semibold text-teal">Active Applications</p>
            <p className="text-xl sm:text-2xl font-bold text-charcoal tabular-nums mt-0.5">
              {activeJourneys.length}
            </p>
            <p className="text-[11px] sm:text-xs text-muted leading-snug mt-1">
              {activeJourneys.length > 0 ? "Saved locally on this device" : "Track journeys locally"}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("quest")}
          className="text-left rounded-2xl fs-tile-green p-4 sm:p-5 flex flex-col justify-between h-full min-w-0 fs-card-interactive cursor-pointer gap-3"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="w-10 h-10 rounded-xl bg-canvas flex items-center justify-center shrink-0 m3-elev-1">
              <Trophy className="w-5 h-5 text-ggreen-dark" aria-hidden="true" />
            </div>
            <ArrowRight className="w-4 h-4 text-ggreen-dark/75 shrink-0" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-semibold text-ggreen-dark">Form Quest Progress</p>
            <p className="text-xl sm:text-2xl font-bold text-charcoal tabular-nums mt-0.5">
              {questCompletedCount} / 5
            </p>
            <p className="text-[11px] sm:text-xs text-muted leading-snug mt-1">
              {questXp} XP · {savedGuidesCount} saved guide{savedGuidesCount === 1 ? "" : "s"}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("radar")}
          className="text-left rounded-2xl fs-tile-red p-4 sm:p-5 flex flex-col justify-between h-full min-w-0 fs-card-interactive cursor-pointer gap-3"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="w-10 h-10 rounded-xl bg-canvas flex items-center justify-center shrink-0 m3-elev-1">
              <CalendarClock className="w-5 h-5 text-gred-dark" aria-hidden="true" />
            </div>
            {nearestDeadline && (
              <span
                className={`text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded-md ${
                  nearestDeadline.urgency === "high"
                    ? "bg-gred-soft text-gred-dark"
                    : "bg-gyellow-soft text-gyellow-dark"
                }`}
              >
                {nearestDeadline.urgency}
              </span>
            )}
          </div>
          <div>
            <p className="text-xs font-semibold text-gred-dark">Upcoming Deadlines</p>
            <p className="text-base sm:text-lg font-bold text-charcoal tabular-nums mt-1 leading-tight truncate">
              {nearestDeadline ? nearestDeadline.date : "None detected"}
            </p>
            <p className="text-[11px] sm:text-xs text-muted leading-snug mt-1 line-clamp-1">
              {nearestDeadline ? nearestDeadline.title : "Open Life Event Radar"}
            </p>
          </div>
        </button>
      </section>

      {/* SECTION D.1 — Interactive 7-Stage Agent Mission Control Workflow */}
      <section className="rounded-2xl bg-canvas border border-line p-4 sm:p-6 space-y-5 m3-elev-1">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <SaathiMascotMini className="w-11 h-11 shrink-0 hidden min-[400px]:block" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm sm:text-base font-bold text-charcoal">
                  Agent Mission Control
                </h2>
                {demoMode ? (
                  <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-md bg-gyellow-soft text-gyellow-dark">
                    Sample Demo Mode
                  </span>
                ) : activeDoc ? (
                  <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-md bg-ggreen-soft text-ggreen-dark">
                    Live Document State
                  </span>
                ) : (
                  <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-md bg-surface-container text-muted">
                    Idle
                  </span>
                )}
              </div>
              <p className="text-xs text-muted mt-0.5 leading-snug">
                {demoMode
                  ? "Interactive demonstration only — step through stages below to explore the workflow."
                  : activeDoc
                  ? `Active stage reflects “${activeDoc.formTitle}”. Click any stage to inspect details.`
                  : "Upload a document to run the live workflow, or preview with Step-Through Demo."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setDemoMode((prev) => {
                  const next = !prev;
                  if (next) {
                    setDemoStageIdx(0);
                    setSelectedStageIdx(0);
                  } else {
                    setSelectedStageIdx(null);
                  }
                  return next;
                });
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                demoMode
                  ? "bg-gyellow-soft text-gyellow-dark border-gyellow/40"
                  : "bg-surface text-ink border-line hover:bg-surface-container"
              }`}
            >
              <Play className="w-3 h-3" />
              {demoMode ? "Exit Demo" : "Demo Step-Through"}
            </button>
            <button
              type="button"
              onClick={() => onNavigate("mission")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-gblue-soft text-gblue-deep hover:bg-gblue-soft/80 transition-colors cursor-pointer"
            >
              Full Workspace
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 7 Connected Horizontal Nodes (scrollable container keeps page overflow-free on mobile) */}
        <div className="overflow-x-auto pb-2 -mx-1 px-1">
          <div className="min-w-[660px] relative pt-1">
            {/* Base connector line */}
            <div className="absolute top-[22px] left-7 right-7 h-[3px] rounded-full bg-surface-container overflow-hidden">
              <div
                className="h-full transition-all duration-500 ease-out rounded-full"
                style={{
                  width: `${connectorPct}%`,
                  background: "linear-gradient(90deg, #4285F4 0%, #34A853 35%, #FBBC04 70%, #EA4335 100%)",
                }}
              />
            </div>

            <div className="grid grid-cols-7 gap-2 relative z-10">
              {SEVEN_STAGES.map((stage, idx) => {
                const isCompleted = effectiveActiveIdx >= 0 && idx < effectiveActiveIdx;
                const isActive = effectiveActiveIdx === idx;
                const isSelected = inspectedIdx === idx;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => {
                      setSelectedStageIdx(idx);
                      if (demoMode) setDemoStageIdx(idx);
                    }}
                    className="flex flex-col items-center gap-2 text-center group cursor-pointer"
                  >
                    <span
                      className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold transition-all border-2 ${
                        isActive
                          ? "bg-gblue-btn text-white border-gblue-btn ring-4 ring-gblue-soft scale-105"
                          : isCompleted
                          ? "bg-ggreen-btn text-white border-ggreen-btn"
                          : isSelected
                          ? "bg-canvas text-gblue-dark border-gblue-dark"
                          : "bg-canvas text-muted border-line-strong group-hover:border-gblue-dark"
                      }`}
                    >
                      {isCompleted ? (
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <span className="tabular-nums">{idx + 1}</span>
                      )}
                    </span>
                    <span
                      className={`text-[11px] leading-tight font-semibold transition-colors ${
                        isActive || isSelected ? "text-gblue-dark" : isCompleted ? "text-ggreen-dark" : "text-muted"
                      }`}
                    >
                      {stage.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Selected Stage Inspector Detail Card */}
        <div className="rounded-xl bg-surface border border-line p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-charcoal">
                Stage {inspectedIdx + 1}: {inspectedStage.label}
              </p>
              <p className="text-xs text-muted mt-0.5">{inspectedStage.purpose}</p>
            </div>
            {demoMode && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={demoStageIdx === 0}
                  onClick={() => {
                    const prev = Math.max(0, demoStageIdx - 1);
                    setDemoStageIdx(prev);
                    setSelectedStageIdx(prev);
                  }}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-canvas border border-line text-ink disabled:opacity-40 cursor-pointer"
                >
                  Prev
                </button>
                <button
                  type="button"
                  disabled={demoStageIdx === SEVEN_STAGES.length - 1}
                  onClick={() => {
                    const next = Math.min(SEVEN_STAGES.length - 1, demoStageIdx + 1);
                    setDemoStageIdx(next);
                    setSelectedStageIdx(next);
                  }}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-gblue-dark text-white disabled:opacity-40 cursor-pointer"
                >
                  Next Stage
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
            <div className="rounded-lg bg-canvas border border-line p-3 space-y-0.5">
              <p className="text-[10.5px] font-semibold text-muted uppercase">Inputs</p>
              <p className="text-ink leading-snug">{inspectedStage.inputs}</p>
            </div>
            <div className="rounded-lg bg-canvas border border-line p-3 space-y-0.5">
              <p className="text-[10.5px] font-semibold text-muted uppercase">Actions</p>
              <p className="text-ink leading-snug">{inspectedStage.actions}</p>
            </div>
            <div className="rounded-lg bg-canvas border border-line p-3 space-y-0.5">
              <p className="text-[10.5px] font-semibold text-muted uppercase">Validation</p>
              <p className="text-ink leading-snug">{inspectedStage.validation}</p>
            </div>
            <div className="rounded-lg bg-canvas border border-line p-3 space-y-0.5">
              <p className="text-[10.5px] font-semibold text-muted uppercase">
                {demoMode ? "Sample Demo Output" : "Next Stage"}
              </p>
              <p className="text-charcoal font-medium leading-snug">
                {demoMode ? inspectedStage.demoFinding : `Advances to: ${inspectedStage.nextStage}`}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION D.2 & D.3 — Application Journey Vertical Timeline + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
        {/* Application Journey Vertical Timeline */}
        <section className="lg:col-span-7 rounded-2xl bg-canvas border border-line p-4 sm:p-6 flex flex-col gap-4 m3-elev-1 min-w-0">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-charcoal">Application Journey</h2>
              <p className="text-xs text-muted mt-0.5">
                {primaryJourney
                  ? `Tracking: ${primaryJourney.title}`
                  : "Confirmed milestones appear here — never falsely marked submitted."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("applications")}
              className="text-xs font-semibold text-gblue-dark hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Manage
            </button>
          </div>

          <div className="space-y-1">
            {journeyTimeline.map((stage, idx) => {
              const expanded = expandedJourneyKey === stage.key;
              const isLast = idx === journeyTimeline.length - 1;
              return (
                <div key={stage.key} className="flex gap-3">
                  {/* Connector rail */}
                  <div className="flex flex-col items-center shrink-0">
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold mt-1 border-2 ${
                        stage.status === "done"
                          ? "bg-ggreen-btn border-ggreen-btn text-white"
                          : stage.status === "active"
                          ? "bg-gblue-btn border-gblue-btn text-white ring-4 ring-gblue-soft"
                          : "bg-surface border-line-strong text-muted"
                      }`}
                    >
                      {stage.status === "done" ? (
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        idx + 1
                      )}
                    </span>
                    {!isLast && (
                      <div
                        className={`w-0.5 flex-1 my-1 rounded-full ${
                          stage.status === "done" ? "bg-ggreen" : "bg-line"
                        }`}
                      />
                    )}
                  </div>

                  {/* Stage content */}
                  <div className={`flex-1 min-w-0 ${isLast ? "" : "pb-3"}`}>
                    <button
                      type="button"
                      onClick={() => setExpandedJourneyKey(expanded ? "" : stage.key)}
                      className="w-full text-left rounded-xl px-3.5 py-2.5 bg-surface hover:bg-surface-container border border-line transition-colors flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-semibold text-charcoal">{stage.title}</p>
                        <p className="text-[11px] text-muted">{stage.dateLabel}</p>
                      </div>
                      {expanded ? (
                        <ChevronUp className="w-4 h-4 text-muted shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-muted shrink-0" />
                      )}
                    </button>

                    {expanded && (
                      <div className="mt-2 rounded-xl bg-canvas border border-line p-3.5 space-y-2 text-xs animate-fs-in">
                        <p className="text-ink leading-relaxed">{stage.detail}</p>
                        <ul className="space-y-1 text-muted">
                          {stage.tasks.map((t, i) => (
                            <li key={i} className="leading-snug">• {t}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Recent Activity Feed */}
        <section className="lg:col-span-5 rounded-2xl bg-canvas border border-line p-4 sm:p-6 flex flex-col gap-4 m3-elev-1 min-w-0">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Activity className="w-4 h-4 text-gblue-dark shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-bold text-charcoal">Recent Activity</h2>
                <p className="text-xs text-muted">Live events from this workspace session</p>
              </div>
            </div>
            {activityLog.length > 0 && (
              <span className="text-[11px] text-muted tabular-nums shrink-0">
                {activityLog.length} event{activityLog.length === 1 ? "" : "s"}
              </span>
            )}
          </div>

          {activityLog.length === 0 ? (
            <div className="flex-1 rounded-xl bg-surface border border-line p-6 flex flex-col items-center justify-center text-center space-y-2">
              <EmptyStateIllustration className="w-20 h-16" />
              <p className="text-xs font-semibold text-charcoal">No recent activity yet</p>
              <p className="text-[11.5px] text-muted max-w-[260px] leading-relaxed">
                Analyze a document, update a checklist, save a guide, or track an application to see real activity logged here.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-line flex-1 overflow-y-auto max-h-[380px]">
              {activityLog.slice(0, 8).map((item) => (
                <li key={item.id} className="py-3 flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center shrink-0 mt-0.5">
                    {activityIcon(item.kind)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-charcoal leading-snug">{item.title}</p>
                    <p className="text-[11px] text-muted leading-snug mt-0.5">{item.detail}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[10.5px] text-muted tabular-nums whitespace-nowrap shrink-0 mt-0.5">
                    <Clock className="w-3 h-3" aria-hidden="true" />
                    {new Date(item.timestamp).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
