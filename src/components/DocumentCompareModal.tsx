import { useRef, useState } from "react";
import {
  AlertCircle,
  GitCompareArrows,
  Loader2,
  Upload,
  X,
} from "lucide-react";
import { compareDocuments, uploadAndExtractForm } from "../lib/api";
import { buildDocumentSnapshot } from "../types/form";
import type {
  DocumentCompareResult,
  SessionDocumentRecord,
  SupportedLanguage,
} from "../types/form";

interface DocumentCompareModalProps {
  open: boolean;
  language: SupportedLanguage;
  sessionDocs: SessionDocumentRecord[];
  onAddSessionDoc: (record: SessionDocumentRecord) => void;
  onClose: () => void;
}

export function DocumentCompareModal({
  open,
  language,
  sessionDocs,
  onAddSessionDoc,
  onClose,
}: DocumentCompareModalProps) {
  const [docAId, setDocAId] = useState<string>(sessionDocs[0]?.id ?? "");
  const [docBId, setDocBId] = useState<string>(sessionDocs[1]?.id ?? "");
  const [result, setResult] = useState<DocumentCompareResult | null>(null);
  const [isComparing, setIsComparing] = useState(false);
  const [isUploadingSecond, setIsUploadingSecond] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const resolvedAId = docAId && sessionDocs.some((d) => d.id === docAId) ? docAId : sessionDocs[0]?.id ?? "";
  const resolvedBId =
    docBId && sessionDocs.some((d) => d.id === docBId)
      ? docBId
      : sessionDocs.find((d) => d.id !== resolvedAId)?.id ?? "";

  const docA = sessionDocs.find((d) => d.id === resolvedAId);
  const docB = sessionDocs.find((d) => d.id === resolvedBId);

  const handleUploadSecond = async (file: File) => {
    setError(null);
    setIsUploadingSecond(true);
    try {
      const extracted = await uploadAndExtractForm(file, () => {});
      const record: SessionDocumentRecord = {
        id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: extracted.formTitle || file.name,
        documentType: extracted.documentType,
        documentTypeLabel: extracted.documentTypeLabel,
        issuer: extracted.issuer,
        summary: extracted.summary,
        snapshot: buildDocumentSnapshot(extracted),
        extractedAt: Date.now(),
      };
      onAddSessionDoc(record);
      if (!resolvedAId) {
        setDocAId(record.id);
      } else {
        setDocBId(record.id);
      }
      setResult(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not analyze the second document.");
    } finally {
      setIsUploadingSecond(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleCompare = async () => {
    if (!docA || !docB) return;
    if (docA.id === docB.id) {
      setError("Please select two different documents to compare.");
      return;
    }
    setError(null);
    setIsComparing(true);
    try {
      const res = await compareDocuments({
        targetLanguage: language,
        docA: {
          title: docA.title,
          documentType: docA.documentTypeLabel,
          issuer: docA.issuer,
          summary: docA.summary,
          snapshot: docA.snapshot,
        },
        docB: {
          title: docB.title,
          documentType: docB.documentTypeLabel,
          issuer: docB.issuer,
          summary: docB.summary,
          snapshot: docB.snapshot,
        },
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Comparison failed. Please try again.");
    } finally {
      setIsComparing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-modal-title"
    >
      <div className="bg-canvas rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-7 m3-elev-3 animate-fs-drawer space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gblue-soft flex items-center justify-center shrink-0">
              <GitCompareArrows className="w-5 h-5 text-gblue-dark" aria-hidden="true" />
            </div>
            <div>
              <h2 id="compare-modal-title" className="text-lg font-bold text-charcoal">
                Document Compare
              </h2>
              <p className="text-xs text-muted">
                Compare two session-only documents side by side (e.g., two offer letters or forms).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close document compare"
            className="p-2 rounded-full text-muted hover:text-charcoal hover:bg-surface-container cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Upload additional doc directly */}
        <div className="rounded-2xl bg-surface p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-ink">
            <p className="font-semibold text-charcoal">
              {sessionDocs.length} document{sessionDocs.length === 1 ? "" : "s"} in this session
            </p>
            <p className="text-muted mt-0.5">
              Analyzed documents stay in memory only and clear on session reset.
            </p>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleUploadSecond(file);
            }}
          />
          <button
            type="button"
            disabled={isUploadingSecond}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-canvas border border-line text-charcoal hover:bg-surface-container cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            {isUploadingSecond ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Analyzing…
              </>
            ) : (
              <>
                <Upload className="w-3.5 h-3.5 text-gblue-dark" />
                Add Document to Compare
              </>
            )}
          </button>
        </div>

        {/* Selectors */}
        {sessionDocs.length >= 2 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-charcoal">Document A</span>
              <select
                value={resolvedAId}
                onChange={(e) => {
                  setDocAId(e.target.value);
                  setResult(null);
                }}
                className="w-full rounded-xl border border-line-strong px-3 py-2 text-xs sm:text-sm bg-canvas text-charcoal"
              >
                {sessionDocs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title} ({d.documentTypeLabel})
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-semibold text-charcoal">Document B</span>
              <select
                value={resolvedBId}
                onChange={(e) => {
                  setDocBId(e.target.value);
                  setResult(null);
                }}
                className="w-full rounded-xl border border-line-strong px-3 py-2 text-xs sm:text-sm bg-canvas text-charcoal"
              >
                {sessionDocs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title} ({d.documentTypeLabel})
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        {sessionDocs.length >= 2 && (
          <div className="flex justify-end">
            <button
              type="button"
              disabled={isComparing || !docA || !docB || docA.id === docB.id}
              onClick={() => void handleCompare()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold text-white bg-gblue-dark hover:bg-gblue-deep cursor-pointer disabled:opacity-50"
            >
              {isComparing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Comparing…
                </>
              ) : (
                <>
                  <GitCompareArrows className="w-3.5 h-3.5" />
                  Compare Side by Side
                </>
              )}
            </button>
          </div>
        )}

        {error && (
          <div className="rounded-2xl bg-gred-soft px-4 py-3 text-xs text-gred-dark flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {result && docA && docB && (
          <div className="space-y-4 border-t border-line pt-4">
            <div className="rounded-2xl bg-gblue-soft/50 p-4 text-xs sm:text-sm text-charcoal leading-relaxed">
              {result.overview}
            </div>

            {result.differences.length > 0 && (
              <div className="rounded-2xl border border-line overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-surface border-b border-line text-muted font-semibold">
                        <th className="px-4 py-2.5">Aspect & Type</th>
                        <th className="px-4 py-2.5">{docA.title}</th>
                        <th className="px-4 py-2.5">{docB.title}</th>
                        <th className="px-4 py-2.5">Factual Difference vs AI Interpretation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {result.differences.map((row, i) => (
                        <tr key={i} className="align-top">
                          <td className="px-4 py-2.5 font-semibold text-charcoal space-y-1">
                            <p>{row.aspect}</p>
                            {row.category && (
                              <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-medium bg-surface-container text-ink">
                                {row.category.replace("_", " ")}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-ink">{row.docAValue}</td>
                          <td className="px-4 py-2.5 text-ink">{row.docBValue}</td>
                          <td className="px-4 py-2.5 space-y-1">
                            {row.factualNote ? (
                              <p className="text-charcoal">
                                <span className="font-semibold">Fact:</span> {row.factualNote}
                              </p>
                            ) : (
                              <p className="text-muted">{row.note}</p>
                            )}
                            {row.aiInterpretation && (
                              <p className="text-gblue-deep text-[11px]">
                                <span className="font-semibold">AI context:</span> {row.aiInterpretation}
                              </p>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {((result.conflictingDates && result.conflictingDates.length > 0) ||
              (result.missingInfo && result.missingInfo.length > 0)) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {result.conflictingDates && result.conflictingDates.length > 0 && (
                  <div className="rounded-2xl bg-gred-soft/55 p-4 space-y-1">
                    <p className="font-semibold text-gred-dark">Conflicting Dates</p>
                    <ul className="list-disc pl-4 space-y-0.5 text-ink">
                      {result.conflictingDates.map((d, i) => (
                        <li key={i}>{d}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {result.missingInfo && result.missingInfo.length > 0 && (
                  <div className="rounded-2xl bg-surface p-4 border border-line space-y-1">
                    <p className="font-semibold text-charcoal">Missing Information</p>
                    <ul className="list-disc pl-4 space-y-0.5 text-ink">
                      {result.missingInfo.map((m, i) => (
                        <li key={i}>{m}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {result.similarities.length > 0 && (
              <div className="rounded-2xl bg-ggreen-soft/50 p-4 space-y-1.5 text-xs">
                <p className="font-semibold text-ggreen-dark">Key Similarities</p>
                <ul className="list-disc pl-4 space-y-0.5 text-ink">
                  {result.similarities.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
            )}

            {result.questionsToAsk.length > 0 && (
              <div className="rounded-2xl bg-gyellow-soft/60 p-4 space-y-1.5 text-xs">
                <p className="font-semibold text-gyellow-dark">Questions to Clarify</p>
                <ul className="list-disc pl-4 space-y-0.5 text-ink">
                  {result.questionsToAsk.map((q, i) => (
                    <li key={i}>{q}</li>
                  ))}
                </ul>
              </div>
            )}

            <p className="text-[11px] text-muted">{result.disclaimer}</p>
          </div>
        )}
      </div>
    </div>
  );
}
