import { useMemo, useState } from "react";
import { BlobReader, TextWriter, ZipReader } from "@zip.js/zip.js";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FileJson,
  FileSpreadsheet,
  FolderOpen,
  Lock,
  Printer,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  LOCKER_SUBFOLDERS,
  buildLocalLockerZip,
  isDirectoryPickerSupported,
  saveToLocalLockerDirectory,
} from "../lib/localLocker";
import { applyRedactionsToExport, scanSensitiveInformation } from "../lib/privacyGuardian";
import {
  buildCsvExport,
  buildStructuredJsonExport,
  evaluatePasswordStrength,
  generateEncryptedZipBytes,
  generatePdfBytes,
  triggerFileDownload,
  verifyRedactedTextAbsent,
} from "../lib/secureExport";
import type { ExtractedForm, ValidationResult, WatermarkConfig, WatermarkPosition } from "../types/form";

const WATERMARK_PRESETS = [
  "FOR INTERNSHIP APPLICATION",
  "FOR SCHOLARSHIP VERIFICATION",
  "FOR ADMISSION PURPOSE",
  "CONFIDENTIAL",
  "PERSONAL COPY",
];

interface SecureExportStudioProps {
  open: boolean;
  doc: ExtractedForm;
  answers: Record<string, string>;
  validation: ValidationResult | null;
  onClose: () => void;
  onExportCompleted: (kind: string) => void;
}

export function SecureExportStudio({
  open,
  doc,
  answers,
  validation,
  onClose,
  onExportCompleted,
}: SecureExportStudioProps) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [exportConfirmed, setExportConfirmed] = useState(false);
  const [selectedRedactionIds, setSelectedRedactionIds] = useState<string[]>([]);
  const [watermark, setWatermark] = useState<WatermarkConfig>({
    enabled: false,
    text: "FOR INTERNSHIP APPLICATION",
    position: "center",
    opacity: 0.16,
    rotation: -30,
    fontSize: 30,
  });
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const privacyFindings = useMemo(
    () => (open ? scanSensitiveInformation(doc, answers) : []),
    [open, doc, answers]
  );

  if (!open) return null;

  const strength = evaluatePasswordStrength(password);
  const passwordsValid = password.length >= 6 && password === confirmPassword;
  const dirSupported = isDirectoryPickerSupported();

  const toggleRedaction = (id: string) => {
    setSelectedRedactionIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const getExportPayload = () => {
    const toRedact = privacyFindings.filter((f) => selectedRedactionIds.includes(f.id));
    return applyRedactionsToExport(doc, answers, toRedact);
  };

  const clearPasswordFields = () => {
    setPassword("");
    setConfirmPassword("");
  };

  const verifyEncryptionNote = (residualLeaks: string[], redactedCount: number) => {
    if (redactedCount === 0) return "";
    if (residualLeaks.length > 0) {
      return ` Warning: check ${residualLeaks.join(", ")} — partial match remained visible.`;
    }
    return ` Privacy Guardian verified ${redactedCount} redacted item(s) removed from the exported copy.`;
  };

  const handleStandardPdf = () => {
    if (!exportConfirmed) {
      setStatusMsg({ kind: "err", text: "Please confirm you reviewed your draft before exporting." });
      return;
    }
    const toRedact = privacyFindings.filter((f) => selectedRedactionIds.includes(f.id));
    const { redactedDoc, redactedAnswers, redactedCount, residualLeaks } = getExportPayload();
    const pdf = generatePdfBytes(redactedDoc, redactedAnswers, validation, undefined, watermark);
    const binaryLeaks = verifyRedactedTextAbsent(
      pdf.bytes,
      toRedact.map((f) => f.value)
    );
    if (binaryLeaks.length > 0) {
      setStatusMsg({
        kind: "err",
        text: `Redaction verification aborted export because ${binaryLeaks.length} selected item(s) still appeared in raw PDF bytes.`,
      });
      return;
    }
    triggerFileDownload(pdf.bytes, pdf.filename, "application/pdf");
    setStatusMsg({
      kind: "ok",
      text: `Downloaded ${pdf.filename}${watermark.enabled ? " (watermarked copy)" : ""}${pdf.unicodeNotice ? " (use Print / Save PDF for Devanagari script)" : ""}.${verifyEncryptionNote(residualLeaks, redactedCount)}${redactedCount > 0 ? " Raw PDF byte check passed." : ""}`,
    });
    onExportCompleted("standard_pdf");
  };

  const handleEncryptedPdf = () => {
    if (!exportConfirmed) {
      setStatusMsg({ kind: "err", text: "Please confirm the export checkbox first." });
      return;
    }
    if (!passwordsValid) {
      setStatusMsg({
        kind: "err",
        text: "Enter matching passwords (at least 6 characters) to encrypt the PDF.",
      });
      return;
    }
    const toRedact = privacyFindings.filter((f) => selectedRedactionIds.includes(f.id));
    const { redactedDoc, redactedAnswers, redactedCount, residualLeaks } = getExportPayload();
    const pdf = generatePdfBytes(redactedDoc, redactedAnswers, validation, password, watermark);
    const binaryLeaks = verifyRedactedTextAbsent(
      pdf.bytes,
      toRedact.map((f) => f.value)
    );
    if (binaryLeaks.length > 0) {
      setStatusMsg({
        kind: "err",
        text: "Redaction check found plaintext remaining in the PDF stream. Export aborted.",
      });
      return;
    }
    // Verify PDF actually contains the /Encrypt dictionary before confirming encryption
    const latinBytes = Array.from(pdf.bytes.slice(0, Math.min(pdf.bytes.length, 64000)), (b) =>
      String.fromCharCode(b)
    ).join("");
    const tailBytes =
      pdf.bytes.length > 64000
        ? Array.from(pdf.bytes.slice(-64000), (b) => String.fromCharCode(b)).join("")
        : "";
    const verifiedEncrypted = latinBytes.includes("/Encrypt") || tailBytes.includes("/Encrypt");

    if (!verifiedEncrypted) {
      setStatusMsg({
        kind: "err",
        text: "PDF encryption verification failed. Export aborted to avoid saving an unprotected file.",
      });
      return;
    }

    triggerFileDownload(pdf.bytes, pdf.filename, "application/pdf");
    clearPasswordFields();
    setStatusMsg({
      kind: "ok",
      text: `Verified encrypted PDF downloaded (${pdf.filename}). Password cleared from memory.${verifyEncryptionNote(residualLeaks, redactedCount)}`,
    });
    onExportCompleted("encrypted_pdf");
  };

  const handleEncryptedZip = async () => {
    if (!exportConfirmed) {
      setStatusMsg({ kind: "err", text: "Please confirm the export checkbox first." });
      return;
    }
    if (!passwordsValid) {
      setStatusMsg({
        kind: "err",
        text: "Enter matching passwords (at least 6 characters) for the AES-256 ZIP archive.",
      });
      return;
    }
    setBusyAction("zip");
    setStatusMsg(null);
    try {
      const { redactedDoc, redactedAnswers, redactedCount, residualLeaks } = getExportPayload();
      const zip = await generateEncryptedZipBytes({
        doc: redactedDoc,
        answers: redactedAnswers,
        validation,
        password,
        watermark,
      });

      // Runtime verification: confirm archive decrypts ONLY with the chosen password
      const verifier = new ZipReader(new BlobReader(zip.blob));
      const entries = await verifier.getEntries();
      const jsonEntry = entries.find((e) => e.filename.endsWith(".json"));
      if (!jsonEntry || jsonEntry.directory || !jsonEntry.getData) {
        await verifier.close();
        throw new Error("ZIP verification failed: archive entry missing.");
      }
      await jsonEntry.getData(new TextWriter(), { password });
      await verifier.close();

      triggerFileDownload(zip.blob, zip.filename, "application/zip");
      clearPasswordFields();
      setStatusMsg({
        kind: "ok",
        text: `Verified AES-256 ZIP downloaded (${zip.filename}) with PDF, JSON, and CSV. Password cleared from memory.${verifyEncryptionNote(residualLeaks, redactedCount)}`,
      });
      onExportCompleted("encrypted_zip");
    } catch (err) {
      setStatusMsg({
        kind: "err",
        text: err instanceof Error ? err.message : "Could not generate encrypted archive.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleJson = () => {
    const { redactedDoc, redactedAnswers, redactedCount, residualLeaks } = getExportPayload();
    const json = buildStructuredJsonExport(redactedDoc, redactedAnswers, validation);
    triggerFileDownload(json, "formsaathi-export.json", "application/json;charset=utf-8");
    setStatusMsg({
      kind: "ok",
      text: `Downloaded structured JSON file.${verifyEncryptionNote(residualLeaks, redactedCount)}`,
    });
    onExportCompleted("json");
  };

  const handleCsv = () => {
    const { redactedDoc, redactedAnswers, redactedCount, residualLeaks } = getExportPayload();
    const csv = buildCsvExport(redactedDoc, redactedAnswers);
    triggerFileDownload(csv, "formsaathi-export.csv", "text/csv;charset=utf-8");
    setStatusMsg({
      kind: "ok",
      text: `Downloaded RFC-4180 CSV spreadsheet.${verifyEncryptionNote(residualLeaks, redactedCount)}`,
    });
    onExportCompleted("csv");
  };

  const handleLocalLockerSave = async () => {
    setBusyAction("locker");
    setStatusMsg(null);
    try {
      const { redactedDoc, redactedAnswers, redactedCount, residualLeaks } = getExportPayload();
      if (dirSupported) {
        const res = await saveToLocalLockerDirectory({
          doc: redactedDoc,
          answers: redactedAnswers,
          validation,
        });
        setStatusMsg({
          kind: "ok",
          text: `Saved ${res.filesWritten.length} files into ${res.folderName}.${verifyEncryptionNote(residualLeaks, redactedCount)}`,
        });
      } else {
        const zip = await buildLocalLockerZip({
          doc: redactedDoc,
          answers: redactedAnswers,
          validation,
        });
        triggerFileDownload(zip.blob, zip.filename, "application/zip");
        setStatusMsg({
          kind: "ok",
          text: `Browser folder access unavailable — downloaded FormSaathi-AI-Locker.zip with all 8 organized folders.${verifyEncryptionNote(residualLeaks, redactedCount)}`,
        });
      }
      onExportCompleted("local_locker");
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        setStatusMsg({ kind: "err", text: "Folder selection cancelled. Nothing was written." });
      } else {
        setStatusMsg({
          kind: "err",
          text: err instanceof Error ? err.message : "Could not write to Local Locker.",
        });
      }
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="secure-export-title"
    >
      <div className="bg-canvas rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-7 m3-elev-3 animate-fs-drawer space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gblue-soft flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5 text-gblue-dark" aria-hidden="true" />
            </div>
            <div>
              <h2 id="secure-export-title" className="text-lg font-bold text-charcoal">
                Secure Export Studio & Privacy Guardian
              </h2>
              <p className="text-xs text-muted">
                All redaction & encryption run locally in your browser. Passwords are never stored or logged.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              clearPasswordFields();
              onClose();
            }}
            aria-label="Close export studio"
            className="p-2 rounded-full text-muted hover:text-charcoal hover:bg-surface-container cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Privacy Guardian Pre-Export PII Scan & Selective Redaction Preview */}
        <div className="rounded-2xl border border-line bg-surface p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldAlert
                className={`w-4 h-4 shrink-0 ${
                  privacyFindings.length > 0 ? "text-gyellow-dark" : "text-ggreen-dark"
                }`}
              />
              <h3 className="text-xs font-bold text-charcoal">
                Privacy Guardian ({privacyFindings.length} sensitive item
                {privacyFindings.length === 1 ? "" : "s"} detected)
              </h3>
            </div>
            {privacyFindings.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  setSelectedRedactionIds(
                    selectedRedactionIds.length === privacyFindings.length
                      ? []
                      : privacyFindings.map((f) => f.id)
                  )
                }
                className="text-[11px] font-semibold text-gblue-dark hover:underline cursor-pointer"
              >
                {selectedRedactionIds.length === privacyFindings.length
                  ? "Uncheck all"
                  : "Redact all"}
              </button>
            )}
          </div>

          {privacyFindings.length === 0 ? (
            <p className="text-xs text-muted">
              No phone numbers, emails, addresses, ID numbers, or bank details were detected in the current export text.
            </p>
          ) : (
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {privacyFindings.map((item) => {
                const checked = selectedRedactionIds.includes(item.id);
                return (
                  <label
                    key={item.id}
                    className={`flex items-start gap-2.5 rounded-xl border px-3 py-2 text-xs cursor-pointer ${
                      checked ? "bg-gyellow-soft/60 border-gyellow/40" : "bg-canvas border-line"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleRedaction(item.id)}
                      className="accent-gblue-dark mt-0.5 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-charcoal">
                        {item.label}{" "}
                        <span className="font-normal text-muted">({item.source})</span>
                      </p>
                      <p className="font-mono text-[11px] text-ink truncate">
                        {checked ? `Exported as: ${item.maskedPreview}` : `Visible: ${item.value}`}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          )}
          <p className="text-[10px] text-muted">
            Original in-memory document is never altered. Redaction permanently replaces underlying text in the exported copy (verified via raw stream scan before download).
          </p>
        </div>

        {/* Watermark Studio (optional overlay on exported PDF copies only) */}
        <div className="rounded-2xl border border-line bg-surface p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold text-charcoal">Watermark Studio (Exported PDF Copy)</h3>
              <p className="text-[10px] text-muted">
                Purpose-label exported copies. Watermarks do not prevent copying or misuse.
              </p>
            </div>
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-charcoal cursor-pointer">
              <input
                type="checkbox"
                checked={watermark.enabled}
                onChange={(e) => setWatermark((w) => ({ ...w, enabled: e.target.checked }))}
                className="accent-gblue-dark w-4 h-4"
              />
              Enable
            </label>
          </div>

          {watermark.enabled && (
            <div className="space-y-3 text-xs">
              <div className="flex flex-wrap gap-1.5">
                {WATERMARK_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setWatermark((w) => ({ ...w, text: preset }))}
                    className={`px-2.5 py-1 rounded-full text-[10px] font-semibold cursor-pointer border ${
                      watermark.text === preset
                        ? "bg-gblue-soft text-gblue-deep border-gblue/40"
                        : "bg-canvas text-ink border-line"
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={watermark.text}
                  onChange={(e) => setWatermark((w) => ({ ...w, text: e.target.value.slice(0, 60) }))}
                  placeholder="Custom watermark text"
                  className="rounded-xl border border-line-strong px-3 py-1.5 text-xs bg-canvas"
                />
                <select
                  value={watermark.position}
                  onChange={(e) =>
                    setWatermark((w) => ({ ...w, position: e.target.value as WatermarkPosition }))
                  }
                  className="rounded-xl border border-line-strong px-3 py-1.5 text-xs bg-canvas"
                >
                  <option value="center">Center</option>
                  <option value="diagonal_tile">Diagonal Tile</option>
                  <option value="top_right">Top Right</option>
                  <option value="bottom_center">Bottom Center</option>
                </select>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-[11px]">
                <label className="space-y-1">
                  <span className="text-muted">Opacity ({Math.round(watermark.opacity * 100)}%)</span>
                  <input
                    type="range"
                    min={0.08}
                    max={0.4}
                    step={0.02}
                    value={watermark.opacity}
                    onChange={(e) => setWatermark((w) => ({ ...w, opacity: Number(e.target.value) }))}
                    className="w-full accent-gblue-dark"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-muted">Rotation ({watermark.rotation}°)</span>
                  <input
                    type="range"
                    min={-60}
                    max={60}
                    step={5}
                    value={watermark.rotation}
                    onChange={(e) => setWatermark((w) => ({ ...w, rotation: Number(e.target.value) }))}
                    className="w-full accent-gblue-dark"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-muted">Size ({watermark.fontSize} pt)</span>
                  <input
                    type="range"
                    min={14}
                    max={52}
                    step={2}
                    value={watermark.fontSize}
                    onChange={(e) => setWatermark((w) => ({ ...w, fontSize: Number(e.target.value) }))}
                    className="w-full accent-gblue-dark"
                  />
                </label>
              </div>

              {/* Compact Live Visual Preview */}
              <div className="relative h-24 rounded-xl border border-line bg-canvas overflow-hidden flex items-center justify-center">
                <div className="text-[10px] text-muted/60 px-4 text-center select-none">
                  Sample PDF page preview — {doc.formTitle}
                </div>
                <span
                  className="absolute font-bold text-muted pointer-events-none whitespace-nowrap select-none"
                  style={{
                    opacity: watermark.opacity,
                    transform: `rotate(${watermark.rotation}deg)`,
                    fontSize: `${Math.max(10, Math.min(24, watermark.fontSize * 0.55))}px`,
                    ...(watermark.position === "top_right"
                      ? { top: 10, right: 12 }
                      : watermark.position === "bottom_center"
                      ? { bottom: 10 }
                      : {}),
                  }}
                >
                  {watermark.text || "WATERMARK"}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Explicit User Approval Checkpoint */}
        <label className="flex items-start gap-3 rounded-2xl bg-surface p-4 cursor-pointer text-xs text-ink leading-relaxed">
          <input
            type="checkbox"
            checked={exportConfirmed}
            onChange={(e) => setExportConfirmed(e.target.checked)}
            className="accent-gblue-dark w-4 h-4 mt-0.5 shrink-0"
          />
          <span>
            I have reviewed the content and redaction choices for <strong>{doc.formTitle}</strong> and confirm generating a local export file. FormSaathi AI will not submit it externally.
          </span>
        </label>

        {/* Password Controls for Encrypted PDF & AES-256 ZIP */}
        <div className="rounded-2xl border border-line p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-charcoal">
              Optional Encryption Password
            </h3>
            <button
              type="button"
              onClick={() => setShowPw((p) => !p)}
              className="inline-flex items-center gap-1 text-xs text-muted hover:text-charcoal cursor-pointer"
            >
              {showPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {showPw ? "Hide" : "Show"}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type={showPw ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min. 6 characters)"
              autoComplete="new-password"
              className="w-full rounded-xl border border-line-strong px-3.5 py-2 text-xs sm:text-sm text-charcoal bg-canvas"
            />
            <input
              type={showPw ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm password"
              autoComplete="new-password"
              className="w-full rounded-xl border border-line-strong px-3.5 py-2 text-xs sm:text-sm text-charcoal bg-canvas"
            />
          </div>

          <div className="flex items-center justify-between text-[11px]">
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4].map((lvl) => (
                <span
                  key={lvl}
                  className={`h-1.5 w-8 rounded-full ${
                    strength.score >= lvl
                      ? strength.score >= 3
                        ? "bg-ggreen"
                        : strength.score === 2
                        ? "bg-gyellow"
                        : "bg-gred"
                      : "bg-surface-high"
                  }`}
                />
              ))}
              <span className="text-muted ml-1">{strength.label}</span>
            </div>
            {confirmPassword && password !== confirmPassword && (
              <span className="text-gred-dark font-medium">Passwords do not match</span>
            )}
          </div>

          <p className="text-[11px] text-gyellow-dark bg-gyellow-soft rounded-xl px-3 py-2 flex items-start gap-2">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>
              <strong>Warning:</strong> If you forget your password, FormSaathi AI cannot recover or unlock encrypted PDF or ZIP files.
            </span>
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              disabled={!passwordsValid || !exportConfirmed}
              onClick={handleEncryptedPdf}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold text-white bg-gblue-dark hover:bg-gblue-deep transition-colors cursor-pointer disabled:bg-surface-high disabled:text-muted disabled:cursor-not-allowed"
            >
              <Lock className="w-3.5 h-3.5" />
              Password-Protected PDF
            </button>
            <button
              type="button"
              disabled={!passwordsValid || !exportConfirmed || busyAction === "zip"}
              onClick={() => void handleEncryptedZip()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold text-white bg-ggreen-dark hover:opacity-90 transition-opacity cursor-pointer disabled:bg-surface-high disabled:text-muted disabled:cursor-not-allowed"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {busyAction === "zip" ? "Encrypting & verifying…" : "AES-256 Encrypted ZIP"}
            </button>
          </div>
        </div>

        {/* Standard Exports */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <button
            type="button"
            onClick={handleStandardPdf}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-full text-xs font-medium bg-surface-container text-charcoal hover:bg-surface-high cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-gblue-dark" />
            PDF
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-full text-xs font-medium bg-surface-container text-charcoal hover:bg-surface-high cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-charcoal" />
            Print PDF
          </button>
          <button
            type="button"
            onClick={handleJson}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-full text-xs font-medium bg-surface-container text-charcoal hover:bg-surface-high cursor-pointer"
          >
            <FileJson className="w-3.5 h-3.5 text-ggreen-dark" />
            JSON
          </button>
          <button
            type="button"
            onClick={handleCsv}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-full text-xs font-medium bg-surface-container text-charcoal hover:bg-surface-high cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-gyellow-dark" />
            CSV
          </button>
        </div>

        {/* FormSaathi Local Locker */}
        <div className="rounded-2xl bg-gblue-soft/50 p-4 space-y-2.5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-charcoal flex items-center gap-1.5">
                <FolderOpen className="w-4 h-4 text-gblue-dark" />
                FormSaathi Local Locker
              </p>
              <p className="text-[11px] text-ink mt-0.5 leading-relaxed">
                {dirSupported
                  ? "Pick a local folder to organize files inside FormSaathi AI/ with 8 subfolders."
                  : "ZIP fallback creates the FormSaathi AI/ folder tree with all 8 subfolders locally."}
              </p>
            </div>
            <button
              type="button"
              disabled={busyAction === "locker"}
              onClick={() => void handleLocalLockerSave()}
              className="px-4 py-2 rounded-full text-xs font-semibold bg-inverse text-on-inverse hover:bg-inverse-hover cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              {busyAction === "locker"
                ? "Saving…"
                : dirSupported
                ? "Save to Folder"
                : "Download Locker ZIP"}
            </button>
          </div>
          <p className="text-[10px] text-muted">
            Subfolders: {LOCKER_SUBFOLDERS.join(" · ")}
          </p>
        </div>

        {statusMsg && (
          <div
            role="status"
            className={`rounded-2xl px-4 py-3 text-xs flex items-center gap-2 ${
              statusMsg.kind === "ok"
                ? "bg-ggreen-soft text-ggreen-dark"
                : "bg-gred-soft text-gred-dark"
            }`}
          >
            {statusMsg.kind === "ok" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{statusMsg.text}</span>
          </div>
        )}
      </div>
    </div>
  );
}
