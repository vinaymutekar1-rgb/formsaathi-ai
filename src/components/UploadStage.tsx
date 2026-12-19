import { useRef, useState } from "react";
import type { DragEvent, ChangeEvent } from "react";
import {
  AlertCircle,
  ArrowRight,
  FileCheck2,
  FileDown,
  FileScan,
  FileText,
  Languages,
  Loader2,
  Lock,
  ShieldCheck,
  UploadCloud,
} from "lucide-react";
import { UI_COPY } from "../lib/i18n";
import { SAMPLE_FORMS, generateSampleFormFile } from "../lib/sampleForms";
import { formatFileSize } from "../lib/validators";
import type { SupportedLanguage, UploadedDocumentMeta } from "../types/form";
import { DocumentPreview } from "./DocumentPreview";

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["application/pdf", "image/jpeg", "image/png"]);

const SAMPLE_ACCENTS = [
  { bg: "bg-gblue-soft", text: "text-gblue-dark" },
  { bg: "bg-ggreen-soft", text: "text-ggreen-dark" },
  { bg: "bg-gyellow-soft", text: "text-gyellow-dark" },
];

const FEATURE_CARDS = [
  {
    icon: FileScan,
    title: "Multimodal Form Parsing",
    body: "Reads PDF, JPG, and PNG forms into ordered sections, labels, required rules, and structured JSON.",
    tileBg: "bg-gblue-soft",
    iconText: "text-gblue-dark",
  },
  {
    icon: Languages,
    title: "English, Hindi & Marathi",
    body: "Translates every field into simple everyday language with format examples and zero invented data.",
    tileBg: "bg-ggreen-soft",
    iconText: "text-ggreen-dark",
  },
  {
    icon: ShieldCheck,
    title: "Smart Answer Validation",
    body: "Flags missing required entries, invalid formats, and unclear answers with practical corrections.",
    tileBg: "bg-gyellow-soft",
    iconText: "text-gyellow-dark",
  },
  {
    icon: FileDown,
    title: "Private Draft Export",
    body: "Download editable drafts as PDF, JSON, or text. Session-only processing with zero external submission.",
    tileBg: "bg-gred-soft",
    iconText: "text-gred-dark",
  },
];

interface UploadStageProps {
  language: SupportedLanguage;
  selectedFile: File | null;
  documentMeta: UploadedDocumentMeta | null;
  isExtracting: boolean;
  uploadProgress: number;
  extractionError: string | null;
  onSelectFile: (file: File, isSample?: boolean) => void;
  onRemoveFile: () => void;
  onAnalyze: (fileOverride?: File) => void;
  onOpenAssistant: () => void;
}

export function UploadStage({
  language,
  selectedFile,
  documentMeta,
  isExtracting,
  uploadProgress,
  extractionError,
  onSelectFile,
  onRemoveFile,
  onAnalyze,
  onOpenAssistant,
}: UploadStageProps) {
  const copy = UI_COPY[language];
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [loadingSampleId, setLoadingSampleId] = useState<string | null>(null);

  const validateAndAccept = (file: File | undefined | null) => {
    if (!file) return;
    setLocalError(null);

    if (!ALLOWED_TYPES.has(file.type)) {
      setLocalError("Unsupported file type. Please choose a PDF, JPG, or PNG document.");
      return;
    }
    if (file.size === 0) {
      setLocalError("This file appears to be empty. Please select another document.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setLocalError(
        `This file is ${formatFileSize(file.size)}. Please upload a file under 10 MB.`
      );
      return;
    }

    onSelectFile(file, false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (isExtracting) return;
    validateAndAccept(e.dataTransfer.files?.[0]);
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    validateAndAccept(e.target.files?.[0]);
    e.target.value = "";
  };

  const handleTrySample = async (sampleId: string) => {
    setLocalError(null);
    setLoadingSampleId(sampleId);
    try {
      const sampleFile = await generateSampleFormFile(sampleId);
      onSelectFile(sampleFile, true);
      onAnalyze(sampleFile);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Could not generate sample form.");
    } finally {
      setLoadingSampleId(null);
    }
  };

  const displayError = localError || extractionError;

  return (
    <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 animate-fs-in space-y-10">
      {/* Dashboard Hero Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="max-w-3xl">
          <p className="text-xs font-medium text-gblue-dark mb-2">{copy.tagline}</p>
          <h1 className="text-[clamp(2rem,3.6vw,3rem)] font-bold tracking-tight text-charcoal leading-[1.12]">
            {copy.uploadHeading}
          </h1>
          <p className="text-[15px] text-ink leading-relaxed mt-3 max-w-2xl">
            {copy.uploadSubtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenAssistant}
          className="self-start md:self-auto px-4 py-2.5 text-xs font-medium text-gblue-deep bg-gblue-soft rounded-full hover:bg-gblue/20 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          Ask a quick question
        </button>
      </div>

      {/* Main Split Dashboard: Upload Zone + Blank Sample Forms */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        <div className="lg:col-span-7 space-y-5">
          {!documentMeta ? (
            <div
              onDragEnter={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setDragActive(false);
              }}
              onDrop={handleDrop}
              onClick={() => !isExtracting && fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if ((e.key === "Enter" || e.key === " ") && !isExtracting) {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              role="button"
              tabIndex={0}
              aria-label="Upload PDF, JPG, or PNG form document"
              className={`rounded-3xl p-10 sm:p-14 text-center cursor-pointer fs-upload-zone ${
                dragActive ? "fs-upload-zone-active scale-[1.01]" : "m3-elev-1"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                onChange={handleInputChange}
                className="sr-only"
                aria-hidden="true"
              />
              <div className="w-16 h-16 rounded-2xl fs-btn-gradient flex items-center justify-center mx-auto mb-5 m3-elev-2">
                <UploadCloud className="w-8 h-8 text-white" aria-hidden="true" />
              </div>
              <p className="text-lg font-bold text-charcoal">{copy.dropPrompt}</p>
              <p className="text-xs text-muted mt-1.5">{copy.supportedTypes}</p>
              <div className="mt-7">
                <span className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold rounded-full fs-btn-gradient whitespace-nowrap m3-elev-1">
                  Select File
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <DocumentPreview document={documentMeta} compact />

              <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                <button
                  type="button"
                  disabled={isExtracting}
                  onClick={onRemoveFile}
                  className="text-xs font-medium text-muted hover:text-gred-dark transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
                >
                  Choose a different file
                </button>

                <button
                  type="button"
                  disabled={isExtracting || !selectedFile}
                  onClick={() => onAnalyze()}
                  className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-medium text-white bg-gblue-dark rounded-full hover:bg-gblue-deep transition-colors cursor-pointer disabled:bg-gblue/70 disabled:cursor-wait whitespace-nowrap m3-elev-1"
                >
                  {isExtracting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      {uploadProgress < 100
                        ? `Uploading ${uploadProgress}%`
                        : "Analyzing fields…"}
                    </>
                  ) : (
                    <>
                      {copy.analyzeButton}
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* M3 Linear Progress Card */}
          {isExtracting && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-2xl bg-gblue-soft/60 p-5 space-y-2.5"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-charcoal">
                  {uploadProgress < 100
                    ? "Securely transferring document to session memory"
                    : "Reading sections, labels, and form instructions"}
                </span>
                <span className="font-mono tabular-nums text-gblue-deep font-medium">
                  {uploadProgress < 100 ? `${uploadProgress}%` : "Parsing…"}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-canvas overflow-hidden">
                <div
                  className={`h-full rounded-full bg-gblue-dark transition-all duration-200 ${
                    uploadProgress >= 100 ? "animate-pulse" : ""
                  }`}
                  style={{ width: `${Math.max(10, uploadProgress)}%` }}
                />
              </div>
              <p className="text-[11px] text-ink">
                Your document stays in temporary session memory and is wiped right after extraction.
              </p>
            </div>
          )}

          {/* Error Banner */}
          {displayError && (
            <div
              role="alert"
              className="bg-gred-soft rounded-2xl p-4 flex items-start gap-3"
            >
              <AlertCircle className="w-4 h-4 text-gred-dark shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-xs leading-relaxed">
                <p className="font-semibold text-gred-dark">Unable to process document</p>
                <p className="mt-0.5 text-ink">{displayError}</p>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Sample Blank Forms + Privacy Assurance */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-3xl bg-canvas border border-line overflow-hidden m3-elev-1">
            <div className="px-6 py-4 bg-surface border-b border-line">
              <h2 className="text-sm font-bold text-charcoal">{copy.sampleHeading}</h2>
              <p className="text-xs text-muted mt-0.5">{copy.sampleNote}</p>
            </div>
            <div className="divide-y divide-line">
              {SAMPLE_FORMS.map((sample, idx) => {
                const isThisLoading = loadingSampleId === sample.id && isExtracting;
                const accent = SAMPLE_ACCENTS[idx % SAMPLE_ACCENTS.length];
                return (
                  <button
                    key={sample.id}
                    type="button"
                    disabled={isExtracting}
                    onClick={() => handleTrySample(sample.id)}
                    className="w-full text-left px-6 py-4 hover:bg-surface transition-colors flex items-start justify-between gap-4 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl ${accent.bg} flex items-center justify-center shrink-0 mt-0.5`}
                      >
                        <FileText className={`w-4 h-4 ${accent.text}`} aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-charcoal truncate">
                          {sample.title}
                        </p>
                        <p className="text-xs text-muted mt-0.5">
                          {sample.category}
                          <span aria-hidden="true" className="mx-1.5">·</span>
                          <span className="tabular-nums">{sample.fieldCountHint}</span>
                          <span aria-hidden="true" className="mx-1.5">·</span>
                          Blank PNG
                        </p>
                        <p className="text-xs text-ink mt-1 leading-relaxed">
                          {sample.description}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 mt-2 text-gblue-dark">
                      {isThisLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <ArrowRight className="w-4 h-4" />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-3xl bg-surface p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-charcoal">
              <Lock className="w-4 h-4 text-ggreen-dark shrink-0" aria-hidden="true" />
              Session-only privacy
            </div>
            <ul className="space-y-2 text-xs text-ink leading-relaxed">
              <li className="flex items-start gap-2">
                <FileCheck2 className="w-3.5 h-3.5 text-ggreen-dark shrink-0 mt-0.5" aria-hidden="true" />
                <span>Files are verified in memory and never stored to disk or a database.</span>
              </li>
              <li className="flex items-start gap-2">
                <FileCheck2 className="w-3.5 h-3.5 text-ggreen-dark shrink-0 mt-0.5" aria-hidden="true" />
                <span>Clear Session wipes extracted fields, chat history, and draft answers instantly.</span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Restrained 4-color M3 Feature Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pt-2">
        {FEATURE_CARDS.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.title}
              className="rounded-3xl bg-surface p-6 transition-all duration-200 hover:bg-canvas hover:m3-elev-2 border border-transparent hover:border-line"
            >
              <div
                className={`w-10 h-10 rounded-2xl ${card.tileBg} flex items-center justify-center mb-4`}
              >
                <Icon className={`w-5 h-5 ${card.iconText}`} aria-hidden="true" />
              </div>
              <h3 className="text-sm font-bold text-charcoal">{card.title}</h3>
              <p className="text-xs text-ink leading-relaxed mt-1.5">{card.body}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
