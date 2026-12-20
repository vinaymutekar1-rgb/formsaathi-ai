import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityHistoryView } from "./components/ActivityHistoryView";
import { ActivityResumeModal } from "./components/ActivityResumeModal";
import { AgentWorkflowPanel } from "./components/AgentWorkflowPanel";
import { ApplicationJourneyModal } from "./components/ApplicationJourneyModal";
import { AppShell } from "./components/AppShell";
import type { AppRoute, GlobalSearchItem, ShellNotification } from "./components/AppShell";
import { AssistantDrawer } from "./components/AssistantDrawer";
import { AuthScreen } from "./components/AuthScreen";
import { ConfirmResetModal } from "./components/ConfirmResetModal";
import { DocumentCompareModal } from "./components/DocumentCompareModal";
import { ExtractionStage } from "./components/ExtractionStage";
import { FeatureTourModal } from "./components/FeatureTourModal";
import { SaathiMascotMini } from "./components/FormSaathiIllustrations";
import { FormQuestDrawer } from "./components/FormQuestDrawer";
import { GuidedCompletionStage } from "./components/GuidedCompletionStage";
import { IntelligenceToolsBar } from "./components/IntelligenceToolsBar";
import { KnowledgeCentreModal } from "./components/KnowledgeCentreModal";
import { LifeEventRadarModal } from "./components/LifeEventRadarModal";
import { MemoryVaultModal } from "./components/MemoryVaultModal";
import { MyDocumentsView } from "./components/MyDocumentsView";
import { OfferLetterView } from "./components/OfferLetterView";
import { OfflineStatusBanner } from "./components/OfflineStatusBanner";
import { OtherDocumentView } from "./components/OtherDocumentView";
import { OverviewDashboard } from "./components/OverviewDashboard";
import type { ActivityLogItem } from "./components/OverviewDashboard";
import { ProfileCentreView } from "./components/ProfileCentreView";
import { ReadinessDetailsModal } from "./components/ReadinessDetailsModal";
import { ReadinessScorePanel } from "./components/ReadinessScorePanel";
import { ReviewExportStage } from "./components/ReviewExportStage";
import { SecureExportStudio } from "./components/SecureExportStudio";
import { SecureLockerView } from "./components/SecureLockerView";
import { SettingsView } from "./components/SettingsView";
import { UploadStage } from "./components/UploadStage";
import { VerifiableAgentView } from "./components/VerifiableAgentView";
import { useAuth } from "./lib/AuthContext";
import { KNOWLEDGE_GUIDES } from "./data/knowledgeCentre";
import { UploadCloud } from "lucide-react";
import {
  clearAllActivityData,
  deleteActivitiesBulk,
  deleteActivity,
  describeStorageError,
  exportActivitiesToJson,
  getActivityStorageStats,
  loadActivityEvents,
  loadActivityPrivacySettings,
  loadAllActivities,
  removeRetainedDocument,
  renameActivity,
  restoreCheckpoint,
  retainDocumentForActivity,
  saveActivityCheckpoint,
  saveActivityPrivacySettings,
  subscribeActivitySync,
  triggerFileDownload,
} from "./lib/activityHistory";
import { CHECKPOINT_VERSION, MAX_RETAINED_DOC_BYTES } from "./types/activity";
import type {
  ActivityEventRecord,
  ActivityRecord,
  ActivityStorageStats,
  CheckpointRestoreResult,
} from "./types/activity";
import {
  applyThemePreference,
  loadThemePreference,
  persistThemePreference,
} from "./lib/theme";
import type { ThemePreference } from "./lib/theme";
import {
  fetchFieldExplanations,
  runAiValidation,
  runDocumentXRay,
  runMissionControl,
  sendAssistantMessage,
  translateDocumentAnalysis,
  uploadAndExtractForm,
} from "./lib/api";
import {
  clearEntireVault,
  deleteVaultEntry,
  loadMemoryVault,
  saveVaultEntry,
  saveVaultMeta,
} from "./lib/memoryVault";
import {
  clearLocalDraft,
  deleteJourney,
  enqueueOperation,
  loadJourneys,
  loadLocalDraft,
  loadRetryQueue,
  loadSavedGuideIds,
  removeQueuedOperation,
  saveJourney,
  saveLocalDraft,
  saveSavedGuideIds,
} from "./lib/offlineRecovery";
import { calculateReadinessScore } from "./lib/readinessScore";
import { mergeValidationIssues, runLocalValidation } from "./lib/validators";
import {
  buildDocumentSnapshot,
  isFormDocument,
  isOfferDocument,
} from "./types/form";
import type {
  AgentStage,
  ApplicationJourneyRecord,
  ChatMessage,
  ExtractedForm,
  LifeEventReminder,
  LocalizedExplanationBundle,
  MemoryVaultData,
  MemoryVaultEntry,
  OfflineDraftSnapshot,
  QuestProgress,
  QueuedOperation,
  SessionDocumentRecord,
  SpecialistAgentId,
  SpecialistAgentReport,
  SupportedLanguage,
  TranslatedAnalysisBundle,
  UploadedDocumentMeta,
  ValidationIssue,
  WorkflowStep,
  XRayResult,
} from "./types/form";

const MISSION_XP: Record<string, number> = {
  document_detective: 25,
  missing_piece_hunter: 25,
  evidence_explorer: 25,
  privacy_guardian: 25,
  final_mission: 50,
  // Backward-compatible legacy 2.0 IDs
  answer_architect: 25,
  mission_complete: 50,
};

const MISSION_TITLES: Record<string, string> = {
  document_detective: "Document Detective",
  missing_piece_hunter: "Missing Piece Hunter",
  evidence_explorer: "Evidence Explorer",
  privacy_guardian: "Privacy Guardian",
  final_mission: "Final Mission",
  answer_architect: "Answer Architect",
  mission_complete: "Mission Complete",
};

function computeUpdatedQuest(prev: QuestProgress, unlockId: string, quizSolved?: boolean): QuestProgress {
  const nextSet = new Set(prev.completedMissions);
  const wasNew = !nextSet.has(unlockId);
  nextSet.add(unlockId);
  const core = ["document_detective", "missing_piece_hunter", "evidence_explorer", "privacy_guardian"];
  const unlockedFinal = core.every((m) => nextSet.has(m)) && !nextSet.has("final_mission");
  if (core.every((m) => nextSet.has(m))) {
    nextSet.add("final_mission");
  }
  const completedMissions = Array.from(nextSet);
  const dailyBonus = prev.dailyCompleted ? 15 : 0;
  const xp = completedMissions.reduce((acc, id) => acc + (MISSION_XP[id] ?? 0), 0) + dailyBonus;
  const history = [...(prev.history ?? [])];
  if (wasNew) {
    history.unshift({
      missionId: unlockId,
      title: MISSION_TITLES[unlockId] ?? unlockId,
      unlockedAt: Date.now(),
    });
  }
  if (unlockedFinal) {
    history.unshift({
      missionId: "final_mission",
      title: "Final Mission",
      unlockedAt: Date.now(),
    });
  }
  return {
    ...prev,
    completedMissions,
    xp,
    quizSolved: quizSolved ?? prev.quizSolved,
    history: history.slice(0, 20),
  };
}

export default function App() {
  const [activeRoute, setActiveRoute] = useState<AppRoute>("overview");
  const [theme, setTheme] = useState<ThemePreference>(() => loadThemePreference());
  const [activeStep, setActiveStep] = useState<WorkflowStep>("upload");
  const [language, setLanguage] = useState<SupportedLanguage>("en");

  // Opt-in local-first Memory Vault (IndexedDB — stores user-approved profile items & prefs ONLY)
  const [vault, setVault] = useState<MemoryVaultData>({
    entries: [],
    preferredLanguage: "en",
    accessibilityMode: false,
    quest: { completedMissions: [], xp: 0, quizSolved: false },
  });

  // Session-only in-memory state (NEVER persisted to localStorage, IndexedDB, or server)
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [documentMeta, setDocumentMeta] = useState<UploadedDocumentMeta | null>(null);
  const [extractedForm, setExtractedForm] = useState<ExtractedForm | null>(null);
  const [sessionDocs, setSessionDocs] = useState<SessionDocumentRecord[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [activeFieldId, setActiveFieldId] = useState<string>("");
  const [checkedChecklistIds, setCheckedChecklistIds] = useState<string[]>([]);
  const [planApproved, setPlanApproved] = useState(false);

  // Localized explanations for Application / Scholarship Forms
  const [explanationsByLang, setExplanationsByLang] = useState<
    Partial<Record<SupportedLanguage, LocalizedExplanationBundle>>
  >({});
  const [isLoadingExplanations, setIsLoadingExplanations] = useState(false);
  const [explanationError, setExplanationError] = useState<string | null>(null);

  // Localized summary translations for Offer Letters, Certificates, Admission Docs & Other Docs
  const [translatedAnalysisByLang, setTranslatedAnalysisByLang] = useState<
    Partial<Record<SupportedLanguage, TranslatedAnalysisBundle>>
  >({});
  const [isTranslatingAnalysis, setIsTranslatingAnalysis] = useState(false);

  const [isExtracting, setIsExtracting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [extractionError, setExtractionError] = useState<string | null>(null);

  const [aiValidationIssues, setAiValidationIssues] = useState<ValidationIssue[]>([]);
  const [aiValidationSummary, setAiValidationSummary] = useState<string | null>(null);
  const [aiValidationError, setAiValidationError] = useState<string | null>(null);
  const [isValidating, setIsValidating] = useState(false);
  const [hasRunAiValidation, setHasRunAiValidation] = useState(false);

  // Conversational AI Assistant state (session-only memory)
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  // 2.0 / 3.0 / 3.1 Modals, Drawers & Extended Workspace State
  const [vaultOpen, setVaultOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [questOpen, setQuestOpen] = useState(false);
  const [exportStudioOpen, setExportStudioOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [radarOpen, setRadarOpen] = useState(false);
  const [journeysOpen, setJourneysOpen] = useState(false);
  const [knowledgeOpen, setKnowledgeOpen] = useState(false);
  const [featureTourOpen, setFeatureTourOpen] = useState(false);
  const [readinessModalOpen, setReadinessModalOpen] = useState(false);
  const [activityLog, setActivityLog] = useState<ActivityLogItem[]>([]);

  const logActivity = useCallback(
    (kind: ActivityLogItem["kind"], title: string, detail: string) => {
      setActivityLog((prev) =>
        [
          {
            id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            kind,
            title,
            detail,
            timestamp: Date.now(),
          },
          ...prev,
        ].slice(0, 20)
      );
    },
    []
  );

  // 3.0 Mission Control, Document X-Ray & Life Event Radar state (session-only)
  const [agentReports, setAgentReports] = useState<
    Partial<Record<SpecialistAgentId, SpecialistAgentReport>>
  >({});
  const [agentErrors, setAgentErrors] = useState<Partial<Record<SpecialistAgentId, string>>>({});
  const [runningAgents, setRunningAgents] = useState<SpecialistAgentId[]>([]);
  const [xRayResult, setXRayResult] = useState<XRayResult | null>(null);
  const [isLoadingXRay, setIsLoadingXRay] = useState(false);
  const [xRayError, setXRayError] = useState<string | null>(null);
  const [acknowledgedReminderIds, setAcknowledgedReminderIds] = useState<string[]>([]);
  const [customReminders, setCustomReminders] = useState<LifeEventReminder[]>([]);

  // 3.1 Offline recovery, Retry Queue, Application Journeys & Saved Knowledge Guides
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [pendingDraft, setPendingDraft] = useState<OfflineDraftSnapshot | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [queuedOps, setQueuedOps] = useState<QueuedOperation[]>([]);
  const [isRetryingQueue, setIsRetryingQueue] = useState(false);
  const [journeys, setJourneys] = useState<ApplicationJourneyRecord[]>([]);
  const [savedGuideIds, setSavedGuideIds] = useState<string[]>([]);

  // Continue Where You Left Off — Persistent Local-First Activity & Checkpoint System
  const [persistedActivities, setPersistedActivities] = useState<ActivityRecord[]>([]);
  const [activityEvents, setActivityEvents] = useState<ActivityEventRecord[]>([]);
  const [activityStats, setActivityStats] = useState<ActivityStorageStats>({
    activityCount: 0,
    retainedDocCount: 0,
    retainedDocBytes: 0,
    quotaUsageBytes: null,
    quotaLimitBytes: null,
    storageAvailable: true,
    lastCleanupAt: null,
    trackingEnabled: true,
  });
  const [activeDocActivityId, setActiveDocActivityId] = useState<string | null>(null);
  const [activeDocRetained, setActiveDocRetained] = useState(false);
  const [resumeModalMode, setResumeModalMode] = useState<
    "closed" | "restoring" | "needs_document" | "details" | "confirm_delete" | "confirm_clear_all"
  >("closed");
  const [resumeModalActivity, setResumeModalActivity] = useState<ActivityRecord | null>(null);
  const [lastRestoreResult, setLastRestoreResult] = useState<CheckpointRestoreResult | null>(null);
  const [welcomeBackBanner, setWelcomeBackBanner] = useState<{
    title: string;
    currentStage: string;
    completedStages: string[];
    nextAction: string;
    note?: string;
  } | null>(null);
  const [storageNotice, setStorageNotice] = useState<string | null>(null);
  const { authReady, authMode, user, profile, guestChosen, markGuestChosen } = useAuth();
  const [authModalMode, setAuthModalMode] = useState<"closed" | "signin" | "register">("closed");
  const openAuthScreen = useCallback((mode: "signin" | "register" = "signin") => {
    setAuthModalMode(mode);
  }, []);

  const previewUrlRef = useRef<string | null>(null);
  const explanationReqIdRef = useRef(0);
  const translationReqIdRef = useRef(0);
  const lastCheckpointRef = useRef<ActivityRecord | null>(null);

  const refreshActivityStore = useCallback(async () => {
    const [acts, evts, stats] = await Promise.all([
      loadAllActivities(),
      loadActivityEvents(60),
      getActivityStorageStats(),
    ]);
    setPersistedActivities(acts);
    setActivityEvents(evts);
    setActivityStats(stats);
  }, []);

  // Load persisted activities & listen for multi-tab BroadcastChannel sync
  useEffect(() => {
    void refreshActivityStore();
    return subscribeActivitySync(() => {
      void refreshActivityStore();
    });
  }, [refreshActivityStore]);

  // Load opt-in Memory Vault, saved journeys, guides, retry queue & recoverable draft on mount
  useEffect(() => {
    let active = true;
    void Promise.all([
      loadMemoryVault(),
      loadJourneys(),
      loadSavedGuideIds(),
      loadRetryQueue(),
      loadLocalDraft(),
    ]).then(([loadedVault, loadedJourneys, loadedGuides, loadedQueue, loadedDraft]) => {
      if (!active) return;
      setVault(loadedVault);
      setLanguage(loadedVault.preferredLanguage);
      setJourneys(loadedJourneys);
      setSavedGuideIds(loadedGuides);
      setQueuedOps(loadedQueue);
      if (loadedDraft) {
        setPendingDraft(loadedDraft);
        setLastSavedAt(loadedDraft.savedAt);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Track browser connectivity changes
  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  // Auto-save supported local draft (structured JSON + answers only — NEVER raw PDF bytes, passwords, or API keys)
  useEffect(() => {
    if (!extractedForm) return;
    const timer = setTimeout(() => {
      const snapshot: OfflineDraftSnapshot = {
        id: "active_draft",
        savedAt: Date.now(),
        doc: extractedForm,
        answers,
        checkedChecklistIds,
        planApproved,
        activeFieldId,
        language,
      };
      void saveLocalDraft(snapshot).then(() => {
        setLastSavedAt(snapshot.savedAt);
      });
    }, 900);
    return () => clearTimeout(timer);
  }, [extractedForm, answers, checkedChecklistIds, planApproved, activeFieldId, language]);

  // Sync Accessibility Mode class on root HTML element
  useEffect(() => {
    document.documentElement.classList.toggle("a11y-mode", vault.accessibilityMode);
  }, [vault.accessibilityMode]);

  // Apply and watch Light / Dark / System Default theme preference
  useEffect(() => {
    applyThemePreference(theme);
    if (theme !== "system" || typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handleOsChange = () => {
      applyThemePreference("system");
    };
    mq.addEventListener("change", handleOsChange);
    return () => mq.removeEventListener("change", handleOsChange);
  }, [theme]);

  const handleChangeTheme = useCallback((next: ThemePreference) => {
    setTheme(next);
    persistThemePreference(next);
    applyThemePreference(next);
  }, []);

  const unlockQuestMission = useCallback(
    (missionId: string, quizSolved?: boolean) => {
      setVault((prev) => {
        const alreadyDone = prev.quest.completedMissions.includes(missionId);
        if (alreadyDone && (!quizSolved || prev.quest.quizSolved)) return prev;
        const nextQuest = computeUpdatedQuest(prev.quest, missionId, quizSolved);
        void saveVaultMeta("quest", nextQuest);
        return { ...prev, quest: nextQuest };
      });
    },
    []
  );

  const revokePreviewUrl = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      revokePreviewUrl();
    };
  }, [revokePreviewUrl]);

  const currentDocIsForm = isFormDocument(extractedForm?.documentType);
  const currentDocIsOffer = isOfferDocument(extractedForm?.documentType);

  const localIssues = useMemo(() => {
    if (!extractedForm || !currentDocIsForm) return [];
    return runLocalValidation(extractedForm.fields, answers, language);
  }, [extractedForm, currentDocIsForm, answers, language]);

  const combinedIssues = useMemo(
    () => mergeValidationIssues(localIssues, aiValidationIssues),
    [localIssues, aiValidationIssues]
  );

  const activeFieldObj = useMemo(() => {
    if (!extractedForm || !currentDocIsForm) return null;
    return (
      extractedForm.fields.find((f) => f.id === activeFieldId) ??
      extractedForm.fields[0] ??
      null
    );
  }, [extractedForm, currentDocIsForm, activeFieldId]);

  const currentAgentStage: AgentStage = useMemo(() => {
    if (exportStudioOpen) return "EXPORT";
    if (!extractedForm) return "UNDERSTAND";
    if (runningAgents.length > 0 || isLoadingXRay) return "EXECUTE";
    if (activeStep === "review") return hasRunAiValidation ? "REVIEW" : "VALIDATE";
    if (activeStep === "complete") return "REQUEST_INPUT";
    if (activeStep === "extract") return planApproved ? "PLAN" : "ANALYZE";
    return "UNDERSTAND";
  }, [
    exportStudioOpen,
    extractedForm,
    runningAgents.length,
    isLoadingXRay,
    activeStep,
    hasRunAiValidation,
    planApproved,
  ]);

  const readinessAssessment = useMemo(() => {
    if (!extractedForm) return null;
    return calculateReadinessScore({
      doc: extractedForm,
      answers,
      validationIssues: combinedIssues,
      checkedChecklistIds,
      planApproved,
      hasRunAiValidation,
      hasRunXRay: Boolean(xRayResult),
      acknowledgedReminderIds,
    });
  }, [
    extractedForm,
    answers,
    combinedIssues,
    checkedChecklistIds,
    planApproved,
    hasRunAiValidation,
    xRayResult,
    acknowledgedReminderIds,
  ]);

  const loadExplanations = useCallback(
    async (form: ExtractedForm, targetLang: SupportedLanguage, force = false) => {
      if (!isFormDocument(form.documentType) || form.fields.length === 0) return;
      if (!force && explanationsByLang[targetLang]) return;

      const reqId = ++explanationReqIdRef.current;
      setIsLoadingExplanations(true);
      setExplanationError(null);

      try {
        const bundle = await fetchFieldExplanations({
          formTitle: form.formTitle,
          formType: form.formType,
          targetLanguage: targetLang,
          sections: form.sections,
          fields: form.fields,
        });
        if (explanationReqIdRef.current !== reqId) return;
        setExplanationsByLang((prev) => ({
          ...prev,
          [targetLang]: bundle,
        }));
      } catch (err) {
        if (explanationReqIdRef.current !== reqId) return;
        const msg = err instanceof Error ? err.message : "Could not load localized explanations.";
        setExplanationError(msg);
        if (!navigator.onLine) {
          void enqueueOperation({
            dedupeKey: `explain:${form.formTitle}:${targetLang}`,
            kind: "explain",
            label: `Load ${targetLang.toUpperCase()} field explanations`,
          }).then(setQueuedOps);
        }
      } finally {
        if (explanationReqIdRef.current === reqId) {
          setIsLoadingExplanations(false);
        }
      }
    },
    [explanationsByLang]
  );

  const loadAnalysisTranslation = useCallback(
    async (doc: ExtractedForm, targetLang: SupportedLanguage) => {
      if (isFormDocument(doc.documentType) || targetLang === "en") return;
      if (translatedAnalysisByLang[targetLang]) return;

      const reqId = ++translationReqIdRef.current;
      setIsTranslatingAnalysis(true);

      try {
        const isOffer = isOfferDocument(doc.documentType);
        const sections = isOffer
          ? doc.offerLetterAnalysis?.sectionBreakdown ?? []
          : doc.generalDocumentAnalysis?.sectionBreakdown ?? [];
        const clarifications = isOffer
          ? doc.offerLetterAnalysis?.clarificationsNeeded ?? []
          : [];
        const actionItems = !isOffer
          ? doc.generalDocumentAnalysis?.actionItems ?? []
          : [];

        const bundle = await translateDocumentAnalysis({
          targetLanguage: targetLang,
          documentType: doc.documentType,
          title: doc.formTitle,
          summary: doc.summary,
          sections,
          clarifications,
          actionItems,
        });
        if (translationReqIdRef.current !== reqId) return;
        setTranslatedAnalysisByLang((prev) => ({
          ...prev,
          [targetLang]: bundle,
        }));
      } catch {
        // Keep original English extraction visible if translation fails
      } finally {
        if (translationReqIdRef.current === reqId) {
          setIsTranslatingAnalysis(false);
        }
      }
    },
    [translatedAnalysisByLang]
  );

  const pushSessionDocRecord = useCallback((doc: ExtractedForm) => {
    const rec: SessionDocumentRecord = {
      id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: doc.formTitle,
      documentType: doc.documentType,
      documentTypeLabel: doc.documentTypeLabel,
      issuer: doc.issuer,
      summary: doc.summary,
      snapshot: buildDocumentSnapshot(doc),
      extractedAt: Date.now(),
    };
    setSessionDocs((prev) => [rec, ...prev].slice(0, 5));
  }, []);

  const handleSelectFile = useCallback(
    (file: File, isSample = false) => {
      revokePreviewUrl();
      const previewUrl = URL.createObjectURL(file);
      previewUrlRef.current = previewUrl;
      setSelectedFile(file);
      setDocumentMeta({
        name: file.name,
        size: file.size,
        type: file.type as "application/pdf" | "image/jpeg" | "image/png",
        previewUrl,
        isSample,
      });
      setExtractionError(null);
      setUploadProgress(0);
    },
    [revokePreviewUrl]
  );

  const handleRemoveFile = useCallback(() => {
    revokePreviewUrl();
    setSelectedFile(null);
    setDocumentMeta(null);
    setExtractionError(null);
    setUploadProgress(0);
  }, [revokePreviewUrl]);

  const handleAnalyze = useCallback(
    async (fileOverride?: File) => {
      const targetFile = fileOverride ?? selectedFile;
      if (!targetFile) return;

      setIsExtracting(true);
      setExtractionError(null);
      setUploadProgress(0);

      try {
        const doc = await uploadAndExtractForm(targetFile, (pct) => {
          setUploadProgress(pct);
        });
        setExtractedForm(doc);
        pushSessionDocRecord(doc);
        setAnswers({});
        setCheckedChecklistIds([]);
        setPlanApproved(false);
        setExplanationsByLang({});
        setTranslatedAnalysisByLang({});
        setAiValidationIssues([]);
        setAiValidationSummary(null);
        setAiValidationError(null);
        setHasRunAiValidation(false);
        setAgentReports({});
        setAgentErrors({});
        setXRayResult(null);
        setXRayError(null);
        setAcknowledgedReminderIds([]);
        setCustomReminders([]);
        setPendingDraft(null);
        setActiveFieldId(doc.fields[0]?.id ?? "");
        setActiveRoute("documents");
        setActiveStep("extract");
        unlockQuestMission("document_detective");
        logActivity("document", "Document analyzed", `${doc.documentTypeLabel}: ${doc.formTitle}`);

        if (isFormDocument(doc.documentType) && doc.fields.length > 0) {
          void loadExplanations(doc, language, true);
        } else if (language !== "en") {
          void loadAnalysisTranslation(doc, language);
        }
      } catch (err) {
        setExtractionError(
          err instanceof Error ? err.message : "Failed to analyze the uploaded document."
        );
      } finally {
        setIsExtracting(false);
      }
    },
    [selectedFile, language, loadExplanations, loadAnalysisTranslation, pushSessionDocRecord, unlockQuestMission, logActivity]
  );

  const handleChangeLanguage = useCallback(
    (nextLang: SupportedLanguage) => {
      setLanguage(nextLang);
      setVault((prev) => ({ ...prev, preferredLanguage: nextLang }));
      void saveVaultMeta("preferredLanguage", nextLang);
      if (!extractedForm) return;
      if (isFormDocument(extractedForm.documentType)) {
        if (!explanationsByLang[nextLang]) {
          void loadExplanations(extractedForm, nextLang);
        }
      } else if (nextLang !== "en" && !translatedAnalysisByLang[nextLang]) {
        void loadAnalysisTranslation(extractedForm, nextLang);
      }
    },
    [extractedForm, explanationsByLang, translatedAnalysisByLang, loadExplanations, loadAnalysisTranslation]
  );

  const handleChangeAnswer = useCallback(
    (fieldId: string, value: string) => {
      setAnswers((prev) => ({
        ...prev,
        [fieldId]: value,
      }));
      setAiValidationIssues((prev) => prev.filter((issue) => issue.fieldId !== fieldId));
      if (value.trim()) {
        unlockQuestMission("answer_architect");
      }
    },
    [unlockQuestMission]
  );

  const handleJumpToField = useCallback(
    (fieldId: string) => {
      setActiveFieldId(fieldId);
      setActiveRoute("documents");
      setActiveStep("complete");
      if (extractedForm && !explanationsByLang[language]) {
        void loadExplanations(extractedForm, language);
      }
    },
    [extractedForm, explanationsByLang, language, loadExplanations]
  );

  const handleStartGuided = useCallback(() => {
    if (!extractedForm || !isFormDocument(extractedForm.documentType)) return;
    if (!activeFieldId && extractedForm.fields[0]) {
      setActiveFieldId(extractedForm.fields[0].id);
    }
    setActiveStep("complete");
    if (!explanationsByLang[language]) {
      void loadExplanations(extractedForm, language);
    }
  }, [extractedForm, activeFieldId, explanationsByLang, language, loadExplanations]);

  const handleRunValidation = useCallback(async () => {
    if (!extractedForm || !isFormDocument(extractedForm.documentType)) return;
    setIsValidating(true);
    setAiValidationError(null);

    try {
      const result = await runAiValidation({
        formTitle: extractedForm.formTitle,
        targetLanguage: language,
        fields: extractedForm.fields,
        answers,
      });
      setAiValidationSummary(result.overallSummary);
      setAiValidationIssues(result.issues);
      setHasRunAiValidation(true);
      unlockQuestMission("missing_piece_hunter");
      logActivity(
        "validation",
        "Validation completed",
        `${result.issues.length} item${result.issues.length === 1 ? "" : "s"} noted on ${extractedForm.formTitle}`
      );
    } catch (err) {
      setAiValidationError(
        err instanceof Error ? err.message : "Validation service unavailable."
      );
      if (!navigator.onLine) {
        void enqueueOperation({
          dedupeKey: `validate:${extractedForm.formTitle}:${language}`,
          kind: "validate",
          label: "Run AI form validation",
        }).then(setQueuedOps);
      }
      setHasRunAiValidation(true);
    } finally {
      setIsValidating(false);
    }
  }, [extractedForm, language, answers, unlockQuestMission, logActivity]);

  // 3.0 / 3.1 Mission Control orchestrator (passes saved Knowledge Centre references to Eligibility Agent)
  const handleRunMissionControl = useCallback(
    async (target: "all" | SpecialistAgentId) => {
      if (!extractedForm) return;
      const targets: SpecialistAgentId[] =
        target === "all"
          ? ["analyst", "eligibility", "deadline", "validation", "reviewer"]
          : [target];

      setRunningAgents(targets);
      setAgentErrors((prev) => {
        const next = { ...prev };
        for (const t of targets) delete next[t];
        return next;
      });

      const knowledgeReferences = KNOWLEDGE_GUIDES.filter((g) => savedGuideIds.includes(g.id)).map(
        (g) => ({
          title: g.title,
          portalName: g.officialPortalName,
          url: g.officialUrl,
          verifiedDate: g.lastVerified,
        })
      );

      try {
        const res = await runMissionControl({
          targetLanguage: language,
          documentType: extractedForm.documentType,
          title: extractedForm.formTitle,
          summary: extractedForm.summary,
          evidenceSnapshot: buildDocumentSnapshot(extractedForm),
          fields: extractedForm.fields.map((f) => ({
            id: f.id,
            label: f.label,
            required: f.required,
            answer: (answers[f.id] ?? "").trim(),
          })),
          vaultFacts: vault.entries.map((e) => ({
            category: e.category,
            label: e.label,
            value: e.value,
          })),
          timelineDates: extractedForm.timelineEvents.map((t) => ({
            date: t.date,
            title: t.title,
            category: t.category,
            sourceQuote: t.sourceQuote,
          })),
          requestedAgent: target,
          knowledgeReferences,
        });

        setAgentReports((prev) => {
          const next = { ...prev };
          for (const rep of res.reports) {
            next[rep.agentId] = rep;
          }
          return next;
        });

        if (res.errors.length > 0) {
          setAgentErrors((prev) => {
            const next = { ...prev };
            for (const errItem of res.errors) {
              next[errItem.agentId as SpecialistAgentId] = errItem.message;
            }
            return next;
          });
        }

        if (res.reports.length > 0) {
          unlockQuestMission("evidence_explorer");
          logActivity(
            "validation",
            "Mission Control updated",
            `${res.reports.length} specialist report${res.reports.length === 1 ? "" : "s"} ready`
          );
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Mission Control failed.";
        setAgentErrors((prev) => {
          const next = { ...prev };
          for (const t of targets) next[t] = msg;
          return next;
        });
      } finally {
        setRunningAgents([]);
      }
    },
    [extractedForm, language, answers, vault.entries, savedGuideIds, unlockQuestMission, logActivity]
  );

  // 3.0 Document X-Ray handler
  const handleRunXRay = useCallback(async () => {
    if (!extractedForm) return;
    setIsLoadingXRay(true);
    setXRayError(null);
    try {
      const res = await runDocumentXRay({
        targetLanguage: language,
        documentType: extractedForm.documentType,
        title: extractedForm.formTitle,
        summary: extractedForm.summary,
        evidenceSnapshot: buildDocumentSnapshot(extractedForm),
      });
      setXRayResult(res);
      unlockQuestMission("evidence_explorer");
    } catch (err) {
      setXRayError(err instanceof Error ? err.message : "Could not run Document X-Ray.");
      if (!navigator.onLine) {
        void enqueueOperation({
          dedupeKey: `xray:${extractedForm.formTitle}:${language}`,
          kind: "xray",
          label: "Run Document X-Ray analysis",
        }).then(setQueuedOps);
      }
    } finally {
      setIsLoadingXRay(false);
    }
  }, [extractedForm, language, unlockQuestMission]);

  // 3.1 Retry queued non-sensitive operations when back online
  const handleRetryQueue = useCallback(async () => {
    if (!extractedForm || queuedOps.length === 0 || !isOnline) return;
    setIsRetryingQueue(true);
    try {
      for (const op of queuedOps) {
        if (op.kind === "explain") {
          await loadExplanations(extractedForm, language, true);
        } else if (op.kind === "validate") {
          await handleRunValidation();
        } else if (op.kind === "xray") {
          await handleRunXRay();
        }
        await removeQueuedOperation(op.id);
      }
      setQueuedOps(await loadRetryQueue());
    } finally {
      setIsRetryingQueue(false);
    }
  }, [extractedForm, queuedOps, isOnline, language, loadExplanations, handleRunValidation, handleRunXRay]);

  const handleSendChat = useCallback(
    async (text: string) => {
      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: "user",
        text,
        timestamp: Date.now(),
      };
      const nextHistory = [...chatMessages, userMsg];
      setChatMessages(nextHistory);
      setChatError(null);
      setIsSendingChat(true);

      const offerHighlights =
        isOfferDocument(extractedForm?.documentType) && extractedForm?.offerLetterAnalysis
          ? [
              { label: "Employer", value: extractedForm.offerLetterAnalysis.employerName },
              { label: "Job Title", value: extractedForm.offerLetterAnalysis.jobTitle },
              { label: "Compensation", value: extractedForm.offerLetterAnalysis.compensationDetails },
              { label: "Joining Date", value: extractedForm.offerLetterAnalysis.joiningDate },
              { label: "Probation", value: extractedForm.offerLetterAnalysis.probationPeriod },
              { label: "Notice Period", value: extractedForm.offerLetterAnalysis.noticePeriod },
              { label: "Location", value: extractedForm.offerLetterAnalysis.workLocation },
              ...extractedForm.offerLetterAnalysis.clarificationsNeeded
                .slice(0, 5)
                .map((c) => ({ label: `Clarify: ${c.topic}`, value: c.detail })),
            ]
          : [];

      try {
        const remainingChecklist = extractedForm
          ? extractedForm.smartChecklist
              .filter((c) => !checkedChecklistIds.includes(c.id))
              .map((c) => c.item)
          : [];

        const result = await sendAssistantMessage({
          targetLanguage: language,
          documentType: extractedForm?.documentType ?? "",
          formTitle: extractedForm?.formTitle ?? "",
          formType: extractedForm?.formType ?? "",
          documentSummary: extractedForm?.summary ?? "",
          evidenceSnapshot: extractedForm ? buildDocumentSnapshot(extractedForm) : "",
          activeField:
            activeStep === "complete" && activeFieldObj
              ? {
                  label: activeFieldObj.label,
                  inputType: activeFieldObj.inputType,
                  required: activeFieldObj.required,
                  originalInstruction: activeFieldObj.originalInstruction,
                  formatHint: activeFieldObj.formatHint,
                }
              : null,
          fieldSummary:
            isFormDocument(extractedForm?.documentType) && extractedForm
              ? extractedForm.fields.map((f) => ({
                  label: f.label,
                  required: f.required,
                  filled: Boolean((answers[f.id] ?? "").trim()),
                }))
              : [],
          offerHighlights,
          vaultLabels: vault.entries.map((e) => ({
            category: e.category,
            label: e.label,
          })),
          remainingChecklist,
          history: chatMessages.slice(-8).map((m) => ({
            role: m.role,
            text: m.text,
          })),
          message: text,
        });

        setChatMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: "assistant",
            text: result.reply,
            groundingSources: result.groundingSources,
            timestamp: Date.now(),
          },
        ]);
      } catch (err) {
        setChatError(err instanceof Error ? err.message : "Unable to reach Copilot.");
      } finally {
        setIsSendingChat(false);
      }
    },
    [chatMessages, language, extractedForm, activeStep, activeFieldObj, answers, checkedChecklistIds, vault.entries]
  );

  // Memory Vault CRUD handlers (explicit user action only)
  const handleSaveVaultEntry = useCallback(
    async (entry: Omit<MemoryVaultEntry, "updatedAt">) => {
      const saved = await saveVaultEntry(entry);
      setVault((prev) => ({
        ...prev,
        entries: [saved, ...prev.entries.filter((e) => e.id !== saved.id)],
      }));
      unlockQuestMission("answer_architect");
      logActivity("vault", "Memory Vault updated", `Saved “${saved.label}” locally`);
    },
    [unlockQuestMission, logActivity]
  );

  const handleSaveAnswerToVault = useCallback(
    async (label: string, value: string) => {
      const existing = vault.entries.find(
        (e) => e.category === "approved_answer" && e.label.toLowerCase() === label.toLowerCase()
      );
      await handleSaveVaultEntry({
        id: existing?.id ?? `mv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        category: "approved_answer",
        label,
        value,
      });
    },
    [vault.entries, handleSaveVaultEntry]
  );

  const handleDeleteVaultEntry = useCallback(async (id: string) => {
    await deleteVaultEntry(id);
    setVault((prev) => ({
      ...prev,
      entries: prev.entries.filter((e) => e.id !== id),
    }));
  }, []);

  const handleToggleAccessibility = useCallback(async (next?: boolean) => {
    setVault((prev) => {
      const val = typeof next === "boolean" ? next : !prev.accessibilityMode;
      void saveVaultMeta("accessibilityMode", val);
      return { ...prev, accessibilityMode: val };
    });
  }, []);

  const handleClearVault = useCallback(async () => {
    await clearEntireVault();
    setVault({
      entries: [],
      preferredLanguage: language,
      accessibilityMode: false,
      quest: { completedMissions: [], xp: 0, quizSolved: false },
    });
  }, [language]);

  const handleImportVaultEntries = useCallback(
    async (incoming: Array<Omit<MemoryVaultEntry, "updatedAt">>) => {
      const savedList: MemoryVaultEntry[] = [];
      for (const item of incoming) {
        savedList.push(await saveVaultEntry(item));
      }
      setVault((prev) => {
        const map = new Map(prev.entries.map((e) => [e.id, e]));
        for (const s of savedList) map.set(s.id, s);
        return {
          ...prev,
          entries: Array.from(map.values()).sort((a, b) => b.updatedAt - a.updatedAt),
        };
      });
      return savedList.length;
    },
    []
  );

  const handleCompleteDailyChallenge = useCallback(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    setVault((prev) => {
      if (prev.quest.dailyDate === todayStr && prev.quest.dailyCompleted) return prev;
      const nextQuest: QuestProgress = {
        ...prev.quest,
        dailyDate: todayStr,
        dailyCompleted: true,
        xp: prev.quest.xp + 15,
        history: [
          { missionId: "daily_check", title: "Daily Challenge", unlockedAt: Date.now() },
          ...(prev.quest.history ?? []),
        ].slice(0, 20),
      };
      void saveVaultMeta("quest", nextQuest);
      return { ...prev, quest: nextQuest };
    });
  }, []);

  const handleSaveJourneyRecord = useCallback(async (record: ApplicationJourneyRecord) => {
    await saveJourney(record);
    setJourneys((prev) => [record, ...prev.filter((j) => j.id !== record.id)].sort((a, b) => b.updatedAt - a.updatedAt));
    logActivity("application", "Application updated", `${record.title} (${record.stage.replace(/_/g, " ")})`);
  }, [logActivity]);

  const handleDeleteJourneyRecord = useCallback(async (id: string) => {
    await deleteJourney(id);
    setJourneys((prev) => prev.filter((j) => j.id !== id));
    logActivity("application", "Application removed", "Removed from local journey tracker");
  }, [logActivity]);

  const handleToggleSaveGuide = useCallback((id: string) => {
    const guide = KNOWLEDGE_GUIDES.find((g) => g.id === id);
    setSavedGuideIds((prev) => {
      const removing = prev.includes(id);
      const next = removing ? prev.filter((x) => x !== id) : [...prev, id];
      void saveSavedGuideIds(next);
      if (guide) {
        logActivity(
          "knowledge",
          removing ? "Guide removed" : "Guide bookmarked",
          guide.title
        );
      }
      return next;
    });
  }, [logActivity]);

  const handleRestoreDraft = useCallback(() => {
    if (!pendingDraft) return;
    setExtractedForm(pendingDraft.doc);
    setAnswers(pendingDraft.answers);
    setCheckedChecklistIds(pendingDraft.checkedChecklistIds);
    setPlanApproved(pendingDraft.planApproved);
    setActiveFieldId(pendingDraft.activeFieldId);
    setLanguage(pendingDraft.language);
    setPendingDraft(null);
    setActiveRoute("documents");
    setActiveStep("extract");
  }, [pendingDraft]);

  const handleClearSavedDraft = useCallback(() => {
    void clearLocalDraft();
    setPendingDraft(null);
    setLastSavedAt(null);
  }, []);

  const handleConfirmReset = useCallback(() => {
    revokePreviewUrl();
    explanationReqIdRef.current += 1;
    translationReqIdRef.current += 1;
    setSelectedFile(null);
    setDocumentMeta(null);
    setExtractedForm(null);
    setSessionDocs([]);
    setAnswers({});
    setCheckedChecklistIds([]);
    setPlanApproved(false);
    setActiveFieldId("");
    setExplanationsByLang({});
    setTranslatedAnalysisByLang({});
    setExplanationError(null);
    setIsLoadingExplanations(false);
    setIsTranslatingAnalysis(false);
    setExtractionError(null);
    setUploadProgress(0);
    setAiValidationIssues([]);
    setAiValidationSummary(null);
    setAiValidationError(null);
    setHasRunAiValidation(false);
    setAgentReports({});
    setAgentErrors({});
    setRunningAgents([]);
    setXRayResult(null);
    setXRayError(null);
    setAcknowledgedReminderIds([]);
    setCustomReminders([]);
    setChatMessages([]);
    setChatError(null);
    setAssistantOpen(false);
    setExportStudioOpen(false);
    setCompareOpen(false);
    setRadarOpen(false);
    setResetModalOpen(false);
    void clearLocalDraft();
    setPendingDraft(null);
    setLastSavedAt(null);
    setActiveDocActivityId(null);
    setActiveDocRetained(false);
    setWelcomeBackBanner(null);
    setActivityLog([]);
    setActiveStep("upload");
    setActiveRoute("overview");
  }, [revokePreviewUrl]);

  const hasSessionData = Boolean(
    documentMeta ||
      extractedForm ||
      sessionDocs.length > 0 ||
      Object.keys(answers).length > 0 ||
      chatMessages.length > 0
  );

  const activeValidationPayload = hasRunAiValidation
    ? {
        overallSummary: aiValidationSummary ?? "",
        issues: combinedIssues,
        checkedAt: Date.now(),
      }
    : null;

  const sidebarCounts: Partial<Record<AppRoute, number>> = {
    documents: sessionDocs.length,
    applications: journeys.filter((j) => !j.archived).length,
    radar: (extractedForm?.timelineEvents.length ?? 0) + customReminders.length,
    vault: vault.entries.length,
    knowledge: savedGuideIds.length,
    quest: vault.quest.completedMissions.length,
  };

  const docWorkflowSteps: WorkflowStep[] = currentDocIsForm
    ? ["upload", "extract", "complete", "review"]
    : ["upload", "extract"];

  const stepLabel = (s: WorkflowStep) => {
    if (s === "upload") return "Upload";
    if (s === "extract") return currentDocIsForm ? "Extracted Fields" : "Analysis";
    if (s === "complete") return "Guided Fill";
    return "Review & Export";
  };

  const globalSearchItems: GlobalSearchItem[] = [
    ...sessionDocs.map((d) => ({
      id: `doc-${d.id}`,
      title: d.title,
      subtitle: d.documentTypeLabel,
      group: "Documents" as const,
      route: "documents" as const,
    })),
    ...journeys.map((j) => ({
      id: `app-${j.id}`,
      title: j.title,
      subtitle: j.organization || j.category.replace(/_/g, " "),
      group: "Applications" as const,
      route: "applications" as const,
    })),
    ...KNOWLEDGE_GUIDES.map((g) => ({
      id: `guide-${g.id}`,
      title: g.title,
      subtitle: g.officialPortalName,
      group: "Guides" as const,
      route: "knowledge" as const,
    })),
  ];

  const shellNotifications: ShellNotification[] = [];
  if (pendingDraft) {
    shellNotifications.push({
      id: "notif-draft",
      title: "Recoverable local draft available",
      detail: pendingDraft.doc.formTitle,
      tone: "info",
      route: "documents",
    });
  }
  if (extractedForm) {
    for (const ev of extractedForm.timelineEvents.slice(0, 3)) {
      shellNotifications.push({
        id: `notif-ev-${ev.title}-${ev.date}`,
        title: ev.title,
        detail: `Date: ${ev.date}`,
        tone: ev.urgency === "high" ? "urgent" : "warning",
        route: "radar",
      });
    }
    if (readinessAssessment && readinessAssessment.missingItems.length > 0) {
      shellNotifications.push({
        id: "notif-missing",
        title: `${readinessAssessment.missingItems.length} requirement(s) still missing`,
        detail: `Check readiness on ${extractedForm.formTitle}`,
        tone: "warning",
        route: "mission",
      });
    }
  }

  // Build minimal privacy-safe checkpoint for the active document workflow
  const buildActiveDocCheckpoint = useCallback(
    (doc: ExtractedForm, forcedStatus?: ActivityRecord["status"]): ActivityRecord => {
      const nowIso = new Date().toISOString();
      const id =
        activeDocActivityId ??
        `doc-act-${doc.formTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 32)}-${doc.documentType}`;

      const completedStages: string[] = ["Understand"];
      if (planApproved) completedStages.push("Plan");
      if (Object.values(answers).some((v) => v.trim())) completedStages.push("Request Input");
      if (hasRunAiValidation) completedStages.push("Validate");
      if (Object.keys(agentReports).length > 0) completedStages.push("Mission Control");

      const allStages = isFormDocument(doc.documentType)
        ? ["Understand", "Plan", "Request Input", "Validate", "Review"]
        : ["Understand", "Plan", "Mission Control", "Review"];
      const pendingStages = allStages.filter((s) => !completedStages.includes(s));

      const progressPct = readinessAssessment
        ? Math.min(100, Math.max(10, readinessAssessment.score))
        : Math.min(90, Math.round((completedStages.length / allStages.length) * 100));

      const derivedStatus: ActivityRecord["status"] =
        forcedStatus ??
        (activeStep === "review"
          ? "ready_to_review"
          : activeStep === "complete"
          ? "waiting_for_input"
          : "in_progress");

      const stageLabel =
        activeStep === "review"
          ? "Review & Export"
          : activeStep === "complete"
          ? "Guided Completion"
          : activeRoute === "mission"
          ? "Mission Control"
          : "Analysis & Plan";

      return {
        id,
        ownerScope: "local_guest",
        activityType:
          activeRoute === "mission"
            ? "mission_control"
            : isFormDocument(doc.documentType) && activeStep === "complete"
            ? "form_completion"
            : "document_analysis",
        title: doc.formTitle,
        workflowId: isFormDocument(doc.documentType) ? "form_workflow" : "doc_analysis_workflow",
        route: activeRoute === "mission" ? "mission" : "documents",
        documentTypeLabel: doc.documentTypeLabel,
        sourceFileName: documentMeta?.name,
        currentStage: stageLabel,
        completedStages,
        pendingStages,
        progressPercent: progressPct,
        status: derivedStatus,
        saveStatus: "saved",
        storageLocation: "local_indexeddb",
        requiresDocumentToResume: true,
        hasRetainedDocument: activeDocRetained,
        preferredLanguage: language,
        safeMeta: {
          fieldCount: doc.fields.length,
          filledCount: Object.values(answers).filter((v) => v.trim()).length,
          checklistTotal: doc.smartChecklist.length,
          checklistChecked: checkedChecklistIds.length,
          agentReportsCount: Object.keys(agentReports).length,
          readinessScore: readinessAssessment?.score,
          docStep: activeStep,
          hasValidationRun: hasRunAiValidation,
          planApproved,
        },
        createdAt: nowIso,
        updatedAt: nowIso,
        lastAccessedAt: nowIso,
        version: CHECKPOINT_VERSION,
      };
    },
    [
      activeDocActivityId,
      planApproved,
      answers,
      hasRunAiValidation,
      agentReports,
      readinessAssessment,
      activeStep,
      activeRoute,
      documentMeta?.name,
      activeDocRetained,
      language,
      checkedChecklistIds.length,
    ]
  );

  // Debounced automatic checkpoint saving on meaningful active document progress
  useEffect(() => {
    if (!extractedForm || !activityStats.trackingEnabled) return;
    const record = buildActiveDocCheckpoint(extractedForm);
    lastCheckpointRef.current = record;
    if (!activeDocActivityId) {
      setActiveDocActivityId(record.id);
    }
    const timer = setTimeout(() => {
      void saveActivityCheckpoint(record, {
        eventName: "checkpointSaved",
        eventNote: `Auto-saved at ${record.currentStage}`,
      })
        .then((res) => {
          if (res.conflict) {
            setStorageNotice("A newer checkpoint was saved in another tab. Keeping the latest progress.");
          } else if (res.saved) {
            void refreshActivityStore();
          }
        })
        .catch((err) => {
          setStorageNotice(describeStorageError(err));
        });
    }, 1200);
    return () => clearTimeout(timer);
  }, [
    extractedForm,
    activityStats.trackingEnabled,
    buildActiveDocCheckpoint,
    activeDocActivityId,
    refreshActivityStore,
  ]);

  // Best-effort checkpoint flush on tab hide / page unload
  useEffect(() => {
    const flush = () => {
      const latest = lastCheckpointRef.current;
      if (!latest || !activityStats.trackingEnabled) return;
      void saveActivityCheckpoint(
        {
          ...latest,
          status: latest.status === "completed" ? "completed" : "interrupted",
          updatedAt: new Date().toISOString(),
        },
        { eventName: "activityInterrupted", eventNote: "Session paused or tab closed" }
      ).catch(() => {});
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [activityStats.trackingEnabled]);

  // Save checkpoint for Application Journey updates (no sensitive personal notes stored in activity metadata)
  useEffect(() => {
    if (journeys.length === 0 || !activityStats.trackingEnabled) return;
    const latest = journeys[0];
    const nowIso = new Date().toISOString();
    const done = latest.stage === "COMPLETED";
    const stageMap: Record<string, number> = {
      DRAFT: 15,
      DOCUMENT_PREPARATION: 35,
      READY_FOR_REVIEW: 55,
      USER_CONFIRMED_SUBMISSION: 75,
      UNDER_REVIEW: 85,
      INTERVIEW_NEXT_STAGE: 92,
      COMPLETED: 100,
    };
    const rec: ActivityRecord = {
      id: `journey-act-${latest.id}`,
      ownerScope: "local_guest",
      activityType: "application_preparation",
      title: latest.title,
      workflowId: "application_journey",
      route: "applications",
      currentStage: latest.stage.replace(/_/g, " "),
      completedStages: latest.milestones.filter((m) => m.done).map((m) => m.title),
      pendingStages: latest.milestones.filter((m) => !m.done).map((m) => m.title),
      progressPercent: stageMap[latest.stage] ?? 25,
      status: done ? "completed" : "draft_saved",
      saveStatus: "saved",
      storageLocation: "local_indexeddb",
      requiresDocumentToResume: false,
      hasRetainedDocument: false,
      preferredLanguage: language,
      safeMeta: { journeyId: latest.id, journeyStage: latest.stage },
      createdAt: new Date(latest.createdAt).toISOString(),
      updatedAt: new Date(latest.updatedAt).toISOString(),
      lastAccessedAt: nowIso,
      version: CHECKPOINT_VERSION,
    };
    void saveActivityCheckpoint(rec, {
      eventName: done ? "activityCompleted" : "checkpointSaved",
      eventNote: `Journey stage: ${rec.currentStage}`,
    })
      .then((res) => {
        if (res.saved) void refreshActivityStore();
      })
      .catch(() => {});
  }, [journeys, activityStats.trackingEnabled, language, refreshActivityStore]);

  // Handlers for Continue Where You Left Off / Activity History
  const handleResumeActivity = useCallback(
    async (activity: ActivityRecord) => {
      setResumeModalActivity(activity);
      setResumeModalMode("restoring");

      // Check if this activity's document is currently live in session memory
      const hasInMemoryDoc =
        Boolean(extractedForm) &&
        (activeDocActivityId === activity.id ||
          extractedForm?.formTitle === activity.title);

      await new Promise((r) => setTimeout(r, 320));
      const result = await restoreCheckpoint(activity.id, hasInMemoryDoc);
      setLastRestoreResult(result);

      if (result.status === "needs_document") {
        setResumeModalActivity(result.activity ?? activity);
        setResumeModalMode("needs_document");
        return;
      }

      if (result.status === "not_found" || result.status === "invalid") {
        setResumeModalMode("closed");
        setStorageNotice(result.message);
        void refreshActivityStore();
        return;
      }

      const target = result.activity ?? activity;
      setResumeModalMode("closed");
      setActiveRoute(target.route);
      if (target.route === "documents" && target.safeMeta.docStep) {
        setActiveStep(target.safeMeta.docStep);
      }
      if (result.retainedFile && !hasInMemoryDoc) {
        handleSelectFile(result.retainedFile, false);
        setActiveDocRetained(true);
        setActiveDocActivityId(target.id);
      }
      setWelcomeBackBanner({
        title: target.title,
        currentStage: target.currentStage,
        completedStages: target.completedStages,
        nextAction: target.pendingStages[0] ?? "Review your details and continue",
        note:
          result.status === "migrated"
            ? "Older checkpoint migrated safely."
            : result.retainedFile && !hasInMemoryDoc
            ? "Retained local file attached. Click Analyze to refresh extracted view."
            : undefined,
      });
      void refreshActivityStore();
    },
    [extractedForm, activeDocActivityId, handleSelectFile, refreshActivityStore]
  );

  const handleResumeWithFile = useCallback(
    async (activity: ActivityRecord, file: File, retainLocally: boolean) => {
      setResumeModalMode("restoring");
      handleSelectFile(file, false);
      setActiveDocActivityId(activity.id);

      if (retainLocally) {
        try {
          await retainDocumentForActivity(activity.id, file);
          setActiveDocRetained(true);
        } catch (err) {
          setStorageNotice(describeStorageError(err));
        }
      }

      setResumeModalMode("closed");
      setActiveRoute("documents");
      setActiveStep("upload");
      setWelcomeBackBanner({
        title: activity.title,
        currentStage: activity.currentStage,
        completedStages: activity.completedStages,
        nextAction: "Click Analyze Document to re-open the document safely in this session",
        note: retainLocally
          ? "Document retained locally on this device (max 5 MB, unencrypted)."
          : "Document loaded in session memory only.",
      });
      void refreshActivityStore();
    },
    [handleSelectFile, refreshActivityStore]
  );

  const handleToggleRetainCurrentDoc = useCallback(async () => {
    if (!selectedFile || !extractedForm) return;
    const actId = activeDocActivityId ?? buildActiveDocCheckpoint(extractedForm).id;
    try {
      if (activeDocRetained) {
        await removeRetainedDocument(actId);
        setActiveDocRetained(false);
        setStorageNotice("Removed retained document from this device. It remains in session memory only.");
      } else {
        await saveActivityCheckpoint(buildActiveDocCheckpoint(extractedForm), {
          allowWhenTrackingOff: true,
        });
        await retainDocumentForActivity(actId, selectedFile);
        setActiveDocActivityId(actId);
        setActiveDocRetained(true);
        setStorageNotice("Kept a local copy on this device (unencrypted IndexedDB) for resuming later.");
      }
      void refreshActivityStore();
    } catch (err) {
      setStorageNotice(describeStorageError(err));
    }
  }, [
    selectedFile,
    extractedForm,
    activeDocActivityId,
    activeDocRetained,
    buildActiveDocCheckpoint,
    refreshActivityStore,
  ]);

  const handleRenameActivity = useCallback(
    async (activity: ActivityRecord, nextTitle: string) => {
      try {
        await renameActivity(activity.id, nextTitle);
        void refreshActivityStore();
      } catch (err) {
        setStorageNotice(describeStorageError(err));
      }
    },
    [refreshActivityStore]
  );

  const handleConfirmDeleteActivity = useCallback(
    async (activity: ActivityRecord) => {
      try {
        await deleteActivity(activity.id);
        if (activeDocActivityId === activity.id) {
          setActiveDocRetained(false);
        }
        setResumeModalMode("closed");
        setResumeModalActivity(null);
        void refreshActivityStore();
      } catch (err) {
        setStorageNotice(describeStorageError(err));
      }
    },
    [activeDocActivityId, refreshActivityStore]
  );

  const handleBulkDeleteActivities = useCallback(
    async (ids: string[]) => {
      try {
        await deleteActivitiesBulk(ids);
        void refreshActivityStore();
      } catch (err) {
        setStorageNotice(describeStorageError(err));
      }
    },
    [refreshActivityStore]
  );

  const handleConfirmClearAllHistory = useCallback(async () => {
    try {
      await clearAllActivityData();
      setActiveDocRetained(false);
      setResumeModalMode("closed");
      setStorageNotice("Local activity history and retained documents cleared.");
      void refreshActivityStore();
    } catch (err) {
      setStorageNotice(describeStorageError(err));
    }
  }, [refreshActivityStore]);

  const handleToggleActivityTracking = useCallback(async () => {
    const current = await loadActivityPrivacySettings();
    await saveActivityPrivacySettings({
      ...current,
      trackingEnabled: !current.trackingEnabled,
    });
    void refreshActivityStore();
  }, [refreshActivityStore]);

  if (!authReady && authModalMode === "closed") {
    return (
      <div className="min-h-screen bg-app-bg flex items-center justify-center p-6">
        <div className="flex items-center gap-3 rounded-2xl bg-canvas border border-line m3-elev-1 px-5 py-3.5 text-sm font-medium text-ink">
          <span className="w-4 h-4 rounded-full border-2 border-gblue/30 border-t-gblue-dark animate-spin" aria-hidden="true" />
          Initializing FormSaathi AI…
        </div>
      </div>
    );
  }

  const showWelcomeAuth =
    authModalMode !== "closed" || (authReady && authMode === "guest" && !guestChosen);

  if (showWelcomeAuth) {
    return (
      <AuthScreen
        theme={theme}
        language={language}
        accessibilityMode={vault.accessibilityMode}
        initialMode={authModalMode === "closed" ? "signin" : authModalMode}
        allowClose={authModalMode !== "closed"}
        onChangeTheme={handleChangeTheme}
        onContinueAsGuest={() => {
          markGuestChosen();
          setAuthModalMode("closed");
          setActiveRoute("overview");
        }}
        onAuthenticated={() => {
          setAuthModalMode("closed");
          setActiveRoute("overview");
        }}
        onClose={() => setAuthModalMode("closed")}
      />
    );
  }

  return (
    <AppShell
      activeRoute={activeRoute}
      activeDocTitle={extractedForm?.formTitle ?? null}
      language={language}
      theme={theme}
      hasSessionData={hasSessionData}
      worldBusy={
        isExtracting ||
        isValidating ||
        isLoadingExplanations ||
        isLoadingXRay ||
        runningAgents.length > 0
      }
      counts={{
        ...sidebarCounts,
        history: persistedActivities.filter((a) => a.status !== "completed").length,
      }}
      searchItems={globalSearchItems}
      notifications={shellNotifications}
      onNavigate={(route) => {
        setActiveRoute(route);
        if (route === "documents" && !extractedForm) {
          setActiveStep("upload");
        }
      }}
      onChangeLanguage={handleChangeLanguage}
      onChangeTheme={handleChangeTheme}
      onOpenAssistant={() => setAssistantOpen(true)}
      onOpenFeatureTour={() => setFeatureTourOpen(true)}
      onOpenAuth={openAuthScreen}
      onRequestReset={() => setResetModalOpen(true)}
    >
      <OfflineStatusBanner
        isOnline={isOnline}
        lastSavedAt={lastSavedAt}
        pendingDraft={pendingDraft}
        queuedOps={queuedOps}
        isRetryingQueue={isRetryingQueue}
        onRestoreDraft={handleRestoreDraft}
        onDiscardDraft={handleClearSavedDraft}
        onClearSavedDraft={handleClearSavedDraft}
        onRetryQueue={() => void handleRetryQueue()}
      />

      {/* Welcome Back Resume Context Banner */}
      {welcomeBackBanner && (
        <div className="no-print max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-3">
          <div className="rounded-2xl fs-tile-blue px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs animate-fs-in">
            <div className="space-y-0.5 min-w-0">
              <p className="font-bold text-charcoal">
                Welcome back. You were last working on “{welcomeBackBanner.title}”.
              </p>
              <p className="text-ink leading-snug">
                Current stage: <strong>{welcomeBackBanner.currentStage}</strong>
                {welcomeBackBanner.completedStages.length > 0
                  ? ` · Completed: ${welcomeBackBanner.completedStages.join(", ")}`
                  : ""}
                {` · Next: ${welcomeBackBanner.nextAction}`}
              </p>
              {welcomeBackBanner.note && (
                <p className="text-[11px] text-gblue-deep font-medium">{welcomeBackBanner.note}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setWelcomeBackBanner(null)}
              className="text-xs font-semibold text-gblue-dark hover:underline shrink-0 self-start sm:self-center cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Storage / Privacy Notice Toast */}
      {storageNotice && (
        <div className="no-print max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-2.5">
          <div className="rounded-xl bg-surface border border-line px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-ink">
            <span>{storageNotice}</span>
            <button
              type="button"
              onClick={() => setStorageNotice(null)}
              className="text-gblue-dark font-semibold hover:underline shrink-0 cursor-pointer"
            >
              OK
            </button>
          </div>
        </div>
      )}

      {/* OVERVIEW DASHBOARD */}
      {activeRoute === "overview" && (
        <OverviewDashboard
          language={language}
          activeDoc={extractedForm}
          currentAgentStage={currentAgentStage}
          planApproved={planApproved}
          hasRunAiValidation={hasRunAiValidation}
          readiness={readinessAssessment}
          agentReports={agentReports}
          journeys={journeys}
          activityLog={activityLog}
          savedGuidesCount={savedGuideIds.length}
          questCompletedCount={vault.quest.completedMissions.length}
          questXp={vault.quest.xp}
          checkedChecklistCount={checkedChecklistIds.length}
          persistedActivities={persistedActivities}
          trackingEnabled={activityStats.trackingEnabled}
          onResumeActivity={(act) => void handleResumeActivity(act)}
          onViewActivityDetails={(act) => {
            setResumeModalActivity(act);
            setResumeModalMode("details");
          }}
          onRenameActivity={(act, title) => void handleRenameActivity(act, title)}
          onDeleteActivity={(act) => {
            setResumeModalActivity(act);
            setResumeModalMode("confirm_delete");
          }}
          onNavigate={(route) => {
            setActiveRoute(route);
            if (route === "documents" && !extractedForm) setActiveStep("upload");
          }}
          onOpenDocWorkspace={() => {
            setActiveRoute("documents");
            setActiveStep("extract");
          }}
          onOpenFeatureTour={() => setFeatureTourOpen(true)}
          onOpenReadinessDetails={() => setReadinessModalOpen(true)}
        />
      )}

      {/* MY ACTIVITY & HISTORY (FULL-PAGE) */}
      {activeRoute === "history" && (
        <ActivityHistoryView
          activities={persistedActivities}
          events={activityEvents}
          trackingEnabled={activityStats.trackingEnabled}
          onResume={(act) => void handleResumeActivity(act)}
          onViewDetails={(act) => {
            setResumeModalActivity(act);
            setResumeModalMode("details");
          }}
          onRename={(act, title) => void handleRenameActivity(act, title)}
          onDelete={(act) => {
            setResumeModalActivity(act);
            setResumeModalMode("confirm_delete");
          }}
          onBulkDelete={(ids) => void handleBulkDeleteActivities(ids)}
          onRequestClearAll={() => setResumeModalMode("confirm_clear_all")}
          onStartUpload={() => {
            setActiveRoute("documents");
            setActiveStep("upload");
          }}
        />
      )}

      {/* MY DOCUMENTS & ACTIVE DOCUMENT WORKSPACE */}
      {activeRoute === "documents" && (
        <div className="pb-12">
          {/* Compact Document Workspace Toolbar */}
          <div className="no-print border-b border-line bg-canvas/80">
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-4 overflow-x-auto">
              <div className="flex items-center gap-1.5 shrink-0">
                {docWorkflowSteps.map((step, i) => {
                  const disabled = step !== "upload" && !extractedForm;
                  const active = activeStep === step;
                  return (
                    <button
                      key={step}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        setActiveStep(step);
                        if (step === "review" && currentDocIsForm && !hasRunAiValidation) {
                          void handleRunValidation();
                        }
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        active
                          ? "bg-gblue-soft text-gblue-deep font-semibold"
                          : "text-muted hover:text-charcoal hover:bg-surface-container"
                      }`}
                    >
                      <span className="tabular-nums mr-1">{i + 1}.</span>
                      {stepLabel(step)}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {extractedForm && selectedFile && selectedFile.size <= MAX_RETAINED_DOC_BYTES && (
                  <button
                    type="button"
                    onClick={() => void handleToggleRetainCurrentDoc()}
                    title="Optional: Keep a local unencrypted copy in browser storage to resume later"
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                      activeDocRetained
                        ? "bg-ggreen-soft border-ggreen/40 text-ggreen-dark"
                        : "bg-surface border-line text-ink hover:bg-surface-container"
                    }`}
                  >
                    {activeDocRetained ? "Retained on device" : "Keep on device"}
                  </button>
                )}
                {extractedForm && (
                  <button
                    type="button"
                    onClick={() => setActiveRoute("mission")}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium text-ink hover:bg-surface-container transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Mission Control
                  </button>
                )}
                {sessionDocs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCompareOpen(true)}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium text-ink hover:bg-surface-container transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Compare ({sessionDocs.length})
                  </button>
                )}
              </div>
            </div>
          </div>

          {activeStep === "upload" && (
            <>
              <UploadStage
                language={language}
                selectedFile={selectedFile}
                documentMeta={documentMeta}
                isExtracting={isExtracting}
                uploadProgress={uploadProgress}
                extractionError={extractionError}
                onSelectFile={handleSelectFile}
                onRemoveFile={handleRemoveFile}
                onAnalyze={handleAnalyze}
                onOpenAssistant={() => setAssistantOpen(true)}
              />
              {sessionDocs.length > 0 && (
                <div className="border-t border-line pt-2">
                  <MyDocumentsView
                    activeDoc={extractedForm}
                    sessionDocs={sessionDocs}
                    onStartUpload={() => setActiveStep("upload")}
                    onOpenActiveWorkspace={() => setActiveStep("extract")}
                    onOpenCompare={() => setCompareOpen(true)}
                  />
                </div>
              )}
            </>
          )}

          {activeStep === "extract" && extractedForm && currentDocIsForm && (
            <ExtractionStage
              form={extractedForm}
              documentMeta={documentMeta}
              language={language}
              explanations={explanationsByLang[language]}
              isLoadingExplanations={isLoadingExplanations}
              onStartGuided={handleStartGuided}
              onJumpToField={handleJumpToField}
            />
          )}

          {activeStep === "extract" && extractedForm && currentDocIsOffer && (
            <OfferLetterView
              doc={extractedForm}
              documentMeta={documentMeta}
              language={language}
              translation={language === "en" ? undefined : translatedAnalysisByLang[language]}
              isTranslating={isTranslatingAnalysis}
              onOpenAssistant={() => setAssistantOpen(true)}
              onUploadAnother={() => setActiveStep("upload")}
              onOpenExportStudio={() => setExportStudioOpen(true)}
            />
          )}

          {activeStep === "extract" &&
            extractedForm &&
            !currentDocIsForm &&
            !currentDocIsOffer && (
              <OtherDocumentView
                doc={extractedForm}
                documentMeta={documentMeta}
                language={language}
                translation={language === "en" ? undefined : translatedAnalysisByLang[language]}
                isTranslating={isTranslatingAnalysis}
                onOpenAssistant={() => setAssistantOpen(true)}
                onUploadAnother={() => setActiveStep("upload")}
                onOpenExportStudio={() => setExportStudioOpen(true)}
              />
            )}

          {activeStep === "complete" && extractedForm && currentDocIsForm && (
            <GuidedCompletionStage
              form={extractedForm}
              language={language}
              explanations={explanationsByLang[language]}
              isLoadingExplanations={isLoadingExplanations}
              explanationError={explanationError}
              answers={answers}
              activeFieldId={activeFieldId || extractedForm.fields[0]?.id || ""}
              localIssues={combinedIssues}
              onRetryExplanations={() => void loadExplanations(extractedForm, language, true)}
              onSelectField={setActiveFieldId}
              onChangeAnswer={handleChangeAnswer}
              onGoToReview={() => {
                setActiveStep("review");
                void handleRunValidation();
              }}
              onOpenAssistant={() => setAssistantOpen(true)}
              vaultEntries={vault.entries}
              sessionDocs={sessionDocs}
              isOnline={isOnline}
              onSaveAnswerToVault={handleSaveAnswerToVault}
            />
          )}

          {activeStep === "review" && extractedForm && currentDocIsForm && (
            <ReviewExportStage
              form={extractedForm}
              language={language}
              explanations={explanationsByLang[language]}
              answers={answers}
              validationIssues={combinedIssues}
              aiValidationSummary={aiValidationSummary}
              aiValidationError={aiValidationError}
              isValidating={isValidating}
              hasRunAiValidation={hasRunAiValidation}
              onRunAiValidation={() => void handleRunValidation()}
              onChangeAnswer={handleChangeAnswer}
              onJumpToField={handleJumpToField}
              onRequestReset={() => setResetModalOpen(true)}
              onOpenExportStudio={() => setExportStudioOpen(true)}
            />
          )}
        </div>
      )}

      {/* MISSION CONTROL (5-AGENT WORKFLOW, READINESS & INTELLIGENCE TOOLS) */}
      {activeRoute === "mission" && (
        <div className="pb-12">
          {!extractedForm ? (
            <div className="max-w-[760px] mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center animate-fs-in">
              <div className="rounded-2xl bg-canvas border border-line p-8 sm:p-10 space-y-4">
                <SaathiMascotMini className="w-16 h-16 mx-auto" />
                <h1 className="text-xl font-bold text-charcoal">Mission Control</h1>
                <p className="text-sm text-muted max-w-md mx-auto">
                  Upload or analyze a document first to coordinate the 5 specialist agents, Readiness Score, Document X-Ray, Compatibility Scanner, and Form Translator.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setActiveRoute("documents");
                    setActiveStep("upload");
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-gblue-dark hover:bg-gblue-deep transition-colors cursor-pointer"
                >
                  <UploadCloud className="w-4 h-4" aria-hidden="true" />
                  Upload Document
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-2">
                <div className="rounded-2xl fs-tile-blue px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                  <div>
                    <p className="font-bold text-charcoal">
                      Want multi-document Evidence Graph & Evaluation Laboratory?
                    </p>
                    <p className="text-ink">
                      Run our Requirement Compiler, cross-document consistency audit, bounded Verification Agent, and repeatable 9-scenario benchmark suite.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveRoute("verify")}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold fs-btn-gradient shrink-0 cursor-pointer"
                  >
                    Open Evidence Lab
                  </button>
                </div>
              </div>
              <AgentWorkflowPanel
                currentStage={currentAgentStage}
                plan={extractedForm.agentPlan}
                planApproved={planApproved}
                promptInjectionSignals={extractedForm.promptInjectionSignals}
                agentReports={agentReports}
                agentErrors={agentErrors}
                runningAgents={runningAgents}
                onApprovePlan={() => {
                  setPlanApproved(true);
                  unlockQuestMission("missing_piece_hunter");
                }}
                onRunAgents={(target) => void handleRunMissionControl(target)}
              />
              {readinessAssessment && (
                <ReadinessScorePanel assessment={readinessAssessment} />
              )}
              <IntelligenceToolsBar
                doc={extractedForm}
                answers={answers}
                language={language}
                checkedIds={checkedChecklistIds}
                vaultEntries={vault.entries}
                xRayResult={xRayResult}
                isLoadingXRay={isLoadingXRay}
                xRayError={xRayError}
                onRunXRay={() => void handleRunXRay()}
                onOpenRadarModal={() => setActiveRoute("radar")}
                onToggleCheck={(id) => {
                  const item = extractedForm.smartChecklist.find((c) => c.id === id);
                  setCheckedChecklistIds((prev) => {
                    const removing = prev.includes(id);
                    const next = removing ? prev.filter((x) => x !== id) : [...prev, id];
                    if (item) {
                      logActivity(
                        "checklist",
                        removing ? "Checklist item unchecked" : "Checklist item completed",
                        item.item
                      );
                    }
                    return next;
                  });
                }}
                onJumpToField={handleJumpToField}
                onChangeLanguage={handleChangeLanguage}
                onAskCopilot={(prompt) => {
                  setAssistantOpen(true);
                  void handleSendChat(prompt);
                }}
                onUsedIntelligence={() => unlockQuestMission("privacy_guardian")}
              />
            </div>
          )}
        </div>
      )}

      {/* VERIFIABLE APPLICATION AGENT & EVALUATION LABORATORY */}
      {activeRoute === "verify" && <VerifiableAgentView />}

      {/* APPLICATION JOURNEY (FULL-PAGE) */}
      {activeRoute === "applications" && (
        <ApplicationJourneyModal
          open
          inline
          journeys={journeys}
          activeDoc={extractedForm}
          onSaveJourney={handleSaveJourneyRecord}
          onDeleteJourney={handleDeleteJourneyRecord}
          onClose={() => setActiveRoute("overview")}
        />
      )}

      {/* LIFE EVENT RADAR (FULL-PAGE) */}
      {activeRoute === "radar" && (
        <LifeEventRadarModal
          open
          inline
          docTitle={extractedForm?.formTitle ?? "No active document"}
          timelineEvents={extractedForm?.timelineEvents ?? []}
          acknowledgedIds={acknowledgedReminderIds}
          customReminders={customReminders}
          onToggleAcknowledge={(id) =>
            setAcknowledgedReminderIds((prev) =>
              prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
            )
          }
          onAddReminder={(rem) =>
            setCustomReminders((prev) => [
              ...prev,
              {
                ...rem,
                id: `rem-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                acknowledged: false,
              },
            ])
          }
          onDeleteReminder={(id) =>
            setCustomReminders((prev) => prev.filter((r) => r.id !== id))
          }
          onClose={() => setActiveRoute("overview")}
        />
      )}

      {/* MEMORY VAULT (FULL-PAGE) */}
      {activeRoute === "vault" && (
        <MemoryVaultModal
          open
          inline
          vault={vault}
          onClose={() => setActiveRoute("overview")}
          onSaveEntry={handleSaveVaultEntry}
          onImportEntries={handleImportVaultEntries}
          onDeleteEntry={handleDeleteVaultEntry}
          onToggleAccessibility={handleToggleAccessibility}
          onClearAll={handleClearVault}
        />
      )}

      {/* KNOWLEDGE CENTRE (FULL-PAGE) */}
      {activeRoute === "knowledge" && (
        <KnowledgeCentreModal
          open
          inline
          language={language}
          savedGuideIds={savedGuideIds}
          isOnline={isOnline}
          onToggleSaveGuide={handleToggleSaveGuide}
          onClose={() => setActiveRoute("overview")}
        />
      )}

      {/* SECURE LOCKER & EXPORT STUDIO HUB */}
      {activeRoute === "locker" && (
        <SecureLockerView
          activeDoc={extractedForm}
          onOpenExportStudio={() => setExportStudioOpen(true)}
          onNavigateToUpload={() => {
            setActiveRoute("documents");
            setActiveStep("upload");
          }}
        />
      )}

      {/* FORM QUEST (FULL-PAGE) */}
      {activeRoute === "quest" && (
        <FormQuestDrawer
          open
          inline
          progress={vault.quest}
          onSolveQuiz={() => unlockQuestMission("privacy_guardian", true)}
          onCompleteDaily={handleCompleteDailyChallenge}
          onClose={() => setActiveRoute("overview")}
        />
      )}

      {/* PROFILE & ACCOUNT CENTRE */}
      {activeRoute === "profile" && (
        <ProfileCentreView
          theme={theme}
          language={language}
          accessibilityMode={vault.accessibilityMode}
          localActivities={persistedActivities}
          activityStats={activityStats}
          onChangeTheme={handleChangeTheme}
          onChangeLanguage={handleChangeLanguage}
          onToggleAccessibility={() => void handleToggleAccessibility()}
          onOpenAuth={openAuthScreen}
          onOpenHistory={() => setActiveRoute("history")}
          onResumeActivity={(act) => void handleResumeActivity(act)}
          onNotify={(msg) => setStorageNotice(msg)}
        />
      )}

      {/* SETTINGS (FULL-PAGE) */}
      {activeRoute === "settings" && (
        <SettingsView
          theme={theme}
          language={language}
          accessibilityMode={vault.accessibilityMode}
          hasSavedDraft={Boolean(pendingDraft || lastSavedAt)}
          hasSessionData={hasSessionData}
          vaultCount={vault.entries.length}
          activityStats={activityStats}
          onChangeTheme={handleChangeTheme}
          onChangeLanguage={handleChangeLanguage}
          onToggleAccessibility={() => void handleToggleAccessibility()}
          onToggleActivityTracking={() => void handleToggleActivityTracking()}
          onExportActivityMetadata={() =>
            triggerFileDownload(
              exportActivitiesToJson(persistedActivities),
              `formsaathi-activity-${new Date().toISOString().slice(0, 10)}.json`,
              "application/json"
            )
          }
          onRequestClearActivityHistory={() => setResumeModalMode("confirm_clear_all")}
          onOpenActivityHistory={() => setActiveRoute("history")}
          onClearSavedDraft={handleClearSavedDraft}
          onRequestResetSession={() => setResetModalOpen(true)}
          onOpenVault={() => setActiveRoute("vault")}
          accountEmail={user?.email ?? null}
          accountDisplayName={profile?.displayName ?? user?.displayName ?? null}
          accountVerified={Boolean(profile?.emailVerified ?? user?.emailVerified)}
          onOpenProfile={() => setActiveRoute("profile")}
          onOpenAuth={openAuthScreen}
        />
      )}

      <ActivityResumeModal
        mode={resumeModalMode}
        activity={resumeModalActivity}
        restoreResult={lastRestoreResult}
        clearCount={persistedActivities.length}
        onClose={() => setResumeModalMode("closed")}
        onResumeWithFile={(act, file, retain) => void handleResumeWithFile(act, file, retain)}
        onRemoveRetainedDoc={(id) => {
          void removeRetainedDocument(id).then(() => {
            if (activeDocActivityId === id) setActiveDocRetained(false);
            setResumeModalMode("closed");
            setStorageNotice("Removed retained local document copy.");
            void refreshActivityStore();
          });
        }}
        onConfirmDelete={(act) => void handleConfirmDeleteActivity(act)}
        onConfirmClearAll={() => void handleConfirmClearAllHistory()}
      />

      <AssistantDrawer
        open={assistantOpen}
        language={language}
        form={extractedForm}
        activeField={activeStep === "complete" ? activeFieldObj : null}
        messages={chatMessages}
        isSending={isSendingChat}
        error={chatError}
        onToggleOpen={() => setAssistantOpen((prev) => !prev)}
        onSendMessage={handleSendChat}
        onClearChat={() => {
          setChatMessages([]);
          setChatError(null);
        }}
      />

      {extractedForm && (
        <SecureExportStudio
          open={exportStudioOpen}
          doc={extractedForm}
          answers={answers}
          validation={activeValidationPayload}
          onClose={() => setExportStudioOpen(false)}
          onExportCompleted={(kind) => {
            if (kind === "encrypted_pdf" || kind === "encrypted_zip") {
              unlockQuestMission("privacy_guardian");
            }
          }}
        />
      )}

      <MemoryVaultModal
        open={vaultOpen}
        vault={vault}
        onClose={() => setVaultOpen(false)}
        onSaveEntry={handleSaveVaultEntry}
        onImportEntries={handleImportVaultEntries}
        onDeleteEntry={handleDeleteVaultEntry}
        onToggleAccessibility={handleToggleAccessibility}
        onClearAll={handleClearVault}
      />

      <DocumentCompareModal
        open={compareOpen}
        language={language}
        sessionDocs={sessionDocs}
        onAddSessionDoc={(rec) => setSessionDocs((prev) => [rec, ...prev].slice(0, 5))}
        onClose={() => setCompareOpen(false)}
      />

      {extractedForm && (
        <LifeEventRadarModal
          open={radarOpen}
          docTitle={extractedForm.formTitle}
          timelineEvents={extractedForm.timelineEvents}
          acknowledgedIds={acknowledgedReminderIds}
          customReminders={customReminders}
          onToggleAcknowledge={(id) =>
            setAcknowledgedReminderIds((prev) =>
              prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
            )
          }
          onAddReminder={(rem) =>
            setCustomReminders((prev) => [
              ...prev,
              {
                ...rem,
                id: `rem-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                acknowledged: false,
              },
            ])
          }
          onDeleteReminder={(id) =>
            setCustomReminders((prev) => prev.filter((r) => r.id !== id))
          }
          onClose={() => setRadarOpen(false)}
        />
      )}

      <ApplicationJourneyModal
        open={journeysOpen}
        journeys={journeys}
        activeDoc={extractedForm}
        onSaveJourney={handleSaveJourneyRecord}
        onDeleteJourney={handleDeleteJourneyRecord}
        onClose={() => setJourneysOpen(false)}
      />

      <KnowledgeCentreModal
        open={knowledgeOpen}
        language={language}
        savedGuideIds={savedGuideIds}
        isOnline={isOnline}
        onToggleSaveGuide={handleToggleSaveGuide}
        onClose={() => setKnowledgeOpen(false)}
      />

      <FormQuestDrawer
        open={questOpen}
        progress={vault.quest}
        onSolveQuiz={() => unlockQuestMission("privacy_guardian", true)}
        onCompleteDaily={handleCompleteDailyChallenge}
        onClose={() => setQuestOpen(false)}
      />

      <FeatureTourModal
        open={featureTourOpen}
        onClose={() => setFeatureTourOpen(false)}
        onStartUpload={() => {
          setActiveRoute("documents");
          setActiveStep("upload");
        }}
      />

      <ReadinessDetailsModal
        open={readinessModalOpen}
        readiness={readinessAssessment}
        activeDocTitle={extractedForm?.formTitle ?? null}
        onClose={() => setReadinessModalOpen(false)}
        onUploadDocument={() => {
          setActiveRoute("documents");
          setActiveStep("upload");
        }}
        onOpenMissionControl={() => setActiveRoute("mission")}
      />

      <ConfirmResetModal
        open={resetModalOpen}
        onCancel={() => setResetModalOpen(false)}
        onConfirm={handleConfirmReset}
      />
    </AppShell>
  );
}
