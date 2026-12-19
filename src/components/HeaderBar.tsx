import { LANGUAGE_OPTIONS, UI_COPY } from "../lib/i18n";
import { isFormDocument } from "../types/form";
import type { DocumentType, SupportedLanguage, WorkflowStep } from "../types/form";
import { Award, BookMarked, Briefcase, Eye, GitCompareArrows, Globe, ShieldCheck } from "lucide-react";
import { BrandMark } from "./BrandMark";

interface HeaderBarProps {
  activeStep: WorkflowStep;
  hasExtractedForm: boolean;
  documentType: DocumentType | null;
  hasSessionData: boolean;
  language: SupportedLanguage;
  accessibilityMode: boolean;
  vaultCount: number;
  sessionDocsCount: number;
  journeysCount: number;
  savedGuidesCount: number;
  questDoneCount: number;
  onSelectStep: (step: WorkflowStep) => void;
  onChangeLanguage: (lang: SupportedLanguage) => void;
  onRequestReset: () => void;
  onOpenVault: () => void;
  onOpenCompare: () => void;
  onOpenJourneys: () => void;
  onOpenKnowledge: () => void;
  onOpenQuest: () => void;
  onToggleAccessibility: () => void;
}

const FORM_STEPS: WorkflowStep[] = ["upload", "extract", "complete", "review"];
const DOC_STEPS: WorkflowStep[] = ["upload", "extract"];

export function HeaderBar({
  activeStep,
  hasExtractedForm,
  documentType,
  hasSessionData,
  language,
  accessibilityMode,
  vaultCount,
  sessionDocsCount,
  journeysCount,
  savedGuidesCount,
  questDoneCount,
  onSelectStep,
  onChangeLanguage,
  onRequestReset,
  onOpenVault,
  onOpenCompare,
  onOpenJourneys,
  onOpenKnowledge,
  onOpenQuest,
  onToggleAccessibility,
}: HeaderBarProps) {
  const copy = UI_COPY[language];
  const isNonFormDoc = Boolean(documentType && !isFormDocument(documentType));
  const visibleSteps = isNonFormDoc ? DOC_STEPS : FORM_STEPS;
  const getStepLabel = (step: WorkflowStep) => {
    if (step === "extract" && isNonFormDoc) {
      return language === "hi"
        ? "विश्लेषण"
        : language === "mr"
        ? "विश्लेषण"
        : "Analysis";
    }
    return copy.steps[step];
  };

  return (
    <div className="no-print sticky top-0 z-30 bg-canvas/95 backdrop-blur-md border-b border-line">
      {/* Clean 3-zone Material 3 Top App Bar */}
      <header className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Original FormSaathi AI wordmark */}
        <button
          type="button"
          onClick={() => onSelectStep(hasExtractedForm ? "extract" : "upload")}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer group"
        >
          <BrandMark className="w-7 h-7 transition-transform duration-200 group-hover:scale-105" />
          <span className="font-display text-[19px] font-bold tracking-tight text-charcoal">
            FormSaathi <span className="text-gblue-dark font-semibold">AI</span>
          </span>
        </button>

        {/* Zone 2: Concise single-line workflow links */}
        <nav
          aria-label="Workflow steps"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {visibleSteps.map((step, index) => {
            const disabled = step !== "upload" && !hasExtractedForm;
            const active = activeStep === step;
            return (
              <button
                key={step}
                type="button"
                disabled={disabled}
                onClick={() => onSelectStep(step)}
                className={`relative py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                  active ? "text-gblue-dark font-semibold" : "text-muted hover:text-charcoal"
                }`}
              >
                <span className="tabular-nums mr-1.5 text-xs">{index + 1}.</span>
                {getStepLabel(step)}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[17px] h-[3px] rounded-t-full bg-gblue-dark"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary session action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            disabled={!hasSessionData}
            onClick={onRequestReset}
            className="px-4 py-2 text-xs font-medium rounded-full bg-surface-container text-charcoal hover:bg-gred-soft hover:text-gred-dark transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:hover:bg-surface-container disabled:hover:text-charcoal disabled:cursor-not-allowed"
          >
            {copy.resetSession}
          </button>
        </div>
      </header>

      {/* Secondary M3 surface bar: utility tools + segmented language switcher + mobile nav */}
      <div className="border-t border-line bg-surface">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap min-w-0">
            <button
              type="button"
              onClick={onOpenVault}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-canvas border border-line text-ink hover:bg-ggreen-soft hover:text-ggreen-dark hover:border-ggreen/30 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-ggreen-dark shrink-0" aria-hidden="true" />
              <span>Vault</span>
              {vaultCount > 0 && <span className="tabular-nums opacity-75">({vaultCount})</span>}
            </button>

            <button
              type="button"
              onClick={onOpenCompare}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-canvas border border-line text-ink hover:bg-gblue-soft hover:text-gblue-deep hover:border-gblue/30 transition-colors cursor-pointer whitespace-nowrap"
            >
              <GitCompareArrows className="w-3.5 h-3.5 text-gblue-dark shrink-0" aria-hidden="true" />
              <span>Compare</span>
              {sessionDocsCount > 0 && (
                <span className="tabular-nums opacity-75">({sessionDocsCount})</span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenJourneys}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-canvas border border-line text-ink hover:bg-gblue-soft hover:text-gblue-deep hover:border-gblue/30 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Briefcase className="w-3.5 h-3.5 text-gblue-dark shrink-0" aria-hidden="true" />
              <span>Journeys</span>
              {journeysCount > 0 && (
                <span className="tabular-nums opacity-75">({journeysCount})</span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenKnowledge}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-canvas border border-line text-ink hover:bg-ggreen-soft hover:text-ggreen-dark hover:border-ggreen/30 transition-colors cursor-pointer whitespace-nowrap"
            >
              <BookMarked className="w-3.5 h-3.5 text-ggreen-dark shrink-0" aria-hidden="true" />
              <span>Knowledge</span>
              {savedGuidesCount > 0 && (
                <span className="tabular-nums opacity-75">({savedGuidesCount})</span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenQuest}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-canvas border border-line text-ink hover:bg-gyellow-soft hover:text-gyellow-dark hover:border-gyellow/40 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Award className="w-3.5 h-3.5 text-gyellow-dark shrink-0" aria-hidden="true" />
              <span>Detective</span>
              <span className="tabular-nums opacity-75">{questDoneCount}/5</span>
            </button>

            <button
              type="button"
              aria-pressed={accessibilityMode}
              onClick={onToggleAccessibility}
              title="Toggle Accessibility Mode (larger text & stronger contrast)"
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                accessibilityMode
                  ? "bg-gblue-soft text-gblue-deep border-gblue/40 font-semibold"
                  : "bg-canvas border-line text-ink hover:bg-surface-container"
              }`}
            >
              <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">A11y</span>
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Globe className="w-3.5 h-3.5 text-muted hidden sm:block" aria-hidden="true" />
            <div
              role="group"
              aria-label="Explanation language"
              className="flex items-center p-0.5 bg-surface-container rounded-full shrink-0"
            >
              {LANGUAGE_OPTIONS.map((opt) => {
                const selected = language === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => onChangeLanguage(opt.code)}
                    className={`px-3.5 py-1 text-xs font-medium rounded-full transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                      selected
                        ? "bg-canvas text-gblue-dark m3-elev-1"
                        : "text-ink hover:text-charcoal"
                    }`}
                  >
                    {opt.nativeLabel}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Mobile compact workflow strip */}
        <nav
          aria-label="Mobile workflow steps"
          className="md:hidden border-t border-line px-3 py-1.5 flex items-center gap-1 overflow-x-auto bg-canvas"
        >
          {visibleSteps.map((step, index) => {
            const disabled = step !== "upload" && !hasExtractedForm;
            const active = activeStep === step;
            return (
              <button
                key={step}
                type="button"
                disabled={disabled}
                onClick={() => onSelectStep(step)}
                className={`px-3 py-1.5 text-xs font-medium rounded-full whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 ${
                  active ? "bg-gblue-soft text-gblue-deep font-semibold" : "text-muted"
                }`}
              >
                <span className="tabular-nums mr-1">{index + 1}.</span>
                {getStepLabel(step)}
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
