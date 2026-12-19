import { FolderLock, FolderOpen, Lock, ShieldCheck, UploadCloud } from "lucide-react";
import { LOCKER_SUBFOLDERS, isDirectoryPickerSupported } from "../lib/localLocker";
import type { ExtractedForm } from "../types/form";

interface SecureLockerViewProps {
  activeDoc: ExtractedForm | null;
  onOpenExportStudio: () => void;
  onNavigateToUpload: () => void;
}

export function SecureLockerView({
  activeDoc,
  onOpenExportStudio,
  onNavigateToUpload,
}: SecureLockerViewProps) {
  const dirSupported = isDirectoryPickerSupported();

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 space-y-6 animate-fs-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-charcoal tracking-tight">
            Secure Locker & Export Studio
          </h1>
          <p className="text-sm text-muted mt-1">
            Organize local folders, redact sensitive PII, watermark PDFs, and encrypt exports completely on your device.
          </p>
        </div>

        <button
          type="button"
          onClick={activeDoc ? onOpenExportStudio : onNavigateToUpload}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold text-white bg-gblue-dark hover:bg-gblue-deep transition-colors cursor-pointer whitespace-nowrap shrink-0 m3-elev-1"
        >
          {activeDoc ? (
            <>
              <Lock className="w-4 h-4" aria-hidden="true" />
              Open Secure Export Studio
            </>
          ) : (
            <>
              <UploadCloud className="w-4 h-4" aria-hidden="true" />
              Analyze a Document First
            </>
          )}
        </button>
      </div>

      {/* Security & Encryption Guarantees */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl bg-canvas border border-line p-5">
          <div className="w-9 h-9 rounded-lg bg-ggreen-soft flex items-center justify-center mb-3">
            <ShieldCheck className="w-5 h-5 text-ggreen-dark" aria-hidden="true" />
          </div>
          <h2 className="text-sm font-semibold text-charcoal">Client-Side Only</h2>
          <p className="text-xs text-muted mt-1 leading-relaxed">
            PDF encryption, AES-256 ZIP bundling, watermarking, and Privacy Guardian redaction run strictly inside your browser.
          </p>
        </div>

        <div className="rounded-xl bg-canvas border border-line p-5">
          <div className="w-9 h-9 rounded-lg bg-gblue-soft flex items-center justify-center mb-3">
            <Lock className="w-5 h-5 text-gblue-dark" aria-hidden="true" />
          </div>
          <h2 className="text-sm font-semibold text-charcoal">Zero Password Storage</h2>
          <p className="text-xs text-muted mt-1 leading-relaxed">
            Export passwords are never logged, sent to any server, or cached locally. Forgotten passwords cannot be recovered.
          </p>
        </div>

        <div className="rounded-xl bg-canvas border border-line p-5">
          <div className="w-9 h-9 rounded-lg bg-teal-soft flex items-center justify-center mb-3">
            <FolderOpen className="w-5 h-5 text-teal" aria-hidden="true" />
          </div>
          <h2 className="text-sm font-semibold text-charcoal">Browser Compatibility</h2>
          <p className="text-xs text-muted mt-1 leading-relaxed">
            {dirSupported
              ? "Direct folder creation via the File System Access API is supported in this browser."
              : "Direct folder creation is unavailable in this browser context; FormSaathi automatically provides a structured ZIP download instead."}
          </p>
        </div>
      </div>

      {/* Organized Folder Structure */}
      <section className="rounded-xl bg-canvas border border-line overflow-hidden">
        <div className="px-5 py-4 border-b border-line flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-charcoal">
              FormSaathi AI Local Folder Layout
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Created only after your explicit folder selection and browser permission.
            </p>
          </div>
        </div>
        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {LOCKER_SUBFOLDERS.map((folder) => (
            <div
              key={folder}
              className="rounded-lg bg-surface border border-line px-3.5 py-3 flex items-center gap-2.5"
            >
              <FolderLock className="w-4 h-4 text-gblue-dark shrink-0" aria-hidden="true" />
              <span className="text-xs font-medium text-charcoal truncate">{folder}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Active Document Export Status */}
      {activeDoc && (
        <section className="rounded-xl bg-surface border border-line p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs text-muted">Ready to redact, watermark, or encrypt</p>
            <p className="text-sm font-semibold text-charcoal mt-0.5 truncate">
              {activeDoc.formTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenExportStudio}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-inverse text-on-inverse hover:bg-inverse-hover transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Launch Export Studio
          </button>
        </section>
      )}
    </div>
  );
}
