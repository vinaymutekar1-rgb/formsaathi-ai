import { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  FileCheck2,
  Upload,
} from "lucide-react";
import { checkLocalAttachmentFile, runCompatibilityScan } from "../lib/compatibilityScanner";
import type {
  CompatibilityCheck,
  ExtractedForm,
  MemoryVaultEntry,
} from "../types/form";

interface CompatibilityScannerPanelProps {
  doc: ExtractedForm;
  answers: Record<string, string>;
  checkedChecklistIds: string[];
  vaultEntries: MemoryVaultEntry[];
  onJumpToField?: (fieldId: string) => void;
  onToggleChecklist?: (id: string) => void;
}

export function CompatibilityScannerPanel({
  doc,
  answers,
  checkedChecklistIds,
  vaultEntries,
  onJumpToField,
  onToggleChecklist,
}: CompatibilityScannerPanelProps) {
  const [attachmentChecks, setAttachmentChecks] = useState<CompatibilityCheck[]>([]);
  const [testedFileName, setTestedFileName] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "issues" | "passed">("all");
  const fileRef = useRef<HTMLInputElement>(null);

  const report = useMemo(
    () =>
      runCompatibilityScan({
        doc,
        answers,
        checkedChecklistIds,
        vaultEntries,
      }),
    [doc, answers, checkedChecklistIds, vaultEntries]
  );

  const allChecks = [...report.checks, ...attachmentChecks];
  const visible = allChecks.filter((c) => {
    if (filter === "passed") return c.status === "passed";
    if (filter === "issues") return c.status !== "passed";
    return true;
  });

  const handleTestFile = async (file: File) => {
    const res = await checkLocalAttachmentFile(file, doc);
    setTestedFileName(file.name);
    setAttachmentChecks(res);
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-charcoal flex items-center gap-2">
            <FileCheck2 className="w-4 h-4 text-gblue-dark" aria-hidden="true" />
            Form Compatibility Scanner
          </h3>
          <p className="text-xs text-muted mt-0.5">
            Uses only actual instructions, hints, and Smart Checklist items extracted from this document — never invents restrictions.
          </p>
        </div>

        <div>
          <input
            ref={fileRef}
            type="file"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleTestFile(f);
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-surface-container text-charcoal hover:bg-gblue-soft hover:text-gblue-deep cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Pre-check Attachment Locally
          </button>
        </div>
      </div>

      {/* Summary metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
        <div className="rounded-2xl bg-ggreen-soft/60 p-3">
          <p className="text-muted text-[11px]">Passed</p>
          <p className="text-lg font-bold text-ggreen-dark tabular-nums">{report.passedCount}</p>
        </div>
        <div className="rounded-2xl bg-gred-soft/60 p-3">
          <p className="text-muted text-[11px]">Failed</p>
          <p className="text-lg font-bold text-gred-dark tabular-nums">{report.failedCount}</p>
        </div>
        <div className="rounded-2xl bg-gyellow-soft/70 p-3">
          <p className="text-muted text-[11px]">Warnings</p>
          <p className="text-lg font-bold text-gyellow-dark tabular-nums">{report.warningCount}</p>
        </div>
        <div className="rounded-2xl bg-surface p-3 border border-line">
          <p className="text-muted text-[11px]">Missing</p>
          <p className="text-lg font-bold text-charcoal tabular-nums">{report.missingCount}</p>
        </div>
      </div>

      {testedFileName && (
        <p className="text-[11px] text-gblue-deep bg-gblue-soft/50 rounded-xl px-3 py-2">
          Local attachment check ran on <strong>{testedFileName}</strong> (inspected in your browser only — never uploaded).
        </p>
      )}

      {/* Filter strip */}
      <div className="flex items-center gap-1.5">
        {(
          [
            { id: "all", label: `All (${allChecks.length})` },
            { id: "issues", label: `Needs Action (${allChecks.filter((c) => c.status !== "passed").length})` },
            { id: "passed", label: `Passed (${allChecks.filter((c) => c.status === "passed").length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer ${
              filter === tab.id
                ? "bg-gblue-soft text-gblue-deep font-semibold"
                : "bg-surface-container text-ink"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="text-xs text-muted py-4 text-center">No checks match this filter.</p>
      ) : (
        <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
          {visible.map((chk) => {
            const tone =
              chk.status === "passed"
                ? { bg: "bg-ggreen-soft/45", text: "text-ggreen-dark", icon: CheckCircle2 }
                : chk.status === "failed" || chk.status === "missing"
                ? { bg: "bg-gred-soft/55", text: "text-gred-dark", icon: AlertCircle }
                : { bg: "bg-gyellow-soft/60", text: "text-gyellow-dark", icon: AlertTriangle };
            const Icon = tone.icon;

            return (
              <div
                key={chk.id}
                className={`rounded-2xl p-3.5 flex flex-wrap items-start justify-between gap-3 text-xs ${tone.bg}`}
              >
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${tone.text}`} aria-hidden="true" />
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-semibold text-charcoal">{chk.title}</p>
                    <p className="text-ink">{chk.detail}</p>
                    {chk.status !== "passed" && (
                      <p className="text-[11px] text-charcoal">
                        <strong>Fix:</strong> {chk.recommendation}
                      </p>
                    )}
                    <p className="text-[10px] text-muted">Rule source: {chk.sourceRule}</p>
                  </div>
                </div>

                {chk.fieldId && onJumpToField && chk.status !== "passed" && (
                  <button
                    type="button"
                    onClick={() => onJumpToField(chk.fieldId!)}
                    className="px-3 py-1 rounded-full text-[11px] font-semibold bg-canvas text-gblue-dark hover:bg-gblue-soft cursor-pointer shrink-0"
                  >
                    Fix field
                  </button>
                )}

                {chk.checklistId && onToggleChecklist && chk.status !== "passed" && (
                  <button
                    type="button"
                    onClick={() => onToggleChecklist(chk.checklistId!)}
                    className="px-3 py-1 rounded-full text-[11px] font-semibold bg-canvas text-ggreen-dark hover:bg-ggreen-soft cursor-pointer shrink-0"
                  >
                    Mark ready
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
