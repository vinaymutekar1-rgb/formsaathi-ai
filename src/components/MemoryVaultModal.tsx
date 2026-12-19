import { useRef, useState } from "react";
import {
  AlertTriangle,
  Download,
  Eye,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { exportVaultToJson } from "../lib/memoryVault";
import { triggerFileDownload } from "../lib/secureExport";
import type { MemoryVaultData, MemoryVaultEntry } from "../types/form";

interface MemoryVaultModalProps {
  open: boolean;
  inline?: boolean;
  vault: MemoryVaultData;
  onClose: () => void;
  onSaveEntry: (entry: Omit<MemoryVaultEntry, "updatedAt">) => Promise<void>;
  onImportEntries: (entries: Array<Omit<MemoryVaultEntry, "updatedAt">>) => Promise<number>;
  onDeleteEntry: (id: string) => Promise<void>;
  onToggleAccessibility: (next: boolean) => Promise<void>;
  onClearAll: () => Promise<void>;
}

const CATEGORIES: Array<{ id: MemoryVaultEntry["category"]; label: string; hint: string }> = [
  { id: "education", label: "Education", hint: "Degree, university, graduation year" },
  { id: "skills", label: "Skills", hint: "Technical or language skills" },
  { id: "experience", label: "Experience", hint: "Role, organization, duration" },
  { id: "projects", label: "Projects", hint: "Key project summary" },
  { id: "approved_answer", label: "Saved Answers", hint: "Reusable field label & approved answer" },
];

export function MemoryVaultModal({
  open,
  inline = false,
  vault,
  onClose,
  onSaveEntry,
  onImportEntries,
  onDeleteEntry,
  onToggleAccessibility,
  onClearAll,
}: MemoryVaultModalProps) {
  const [activeCategory, setActiveCategory] = useState<MemoryVaultEntry["category"]>("education");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  if (!inline && !open) return null;

  const filledCategories = CATEGORIES.filter((c) =>
    vault.entries.some((e) => e.category === c.id)
  ).length;
  const completenessPct = Math.round((filledCategories / CATEGORIES.length) * 100);
  const filtered = vault.entries.filter((e) => e.category === activeCategory);
  const activeMeta = CATEGORIES.find((c) => c.id === activeCategory) ?? CATEGORIES[0];

  const resetForm = () => {
    setEditingId(null);
    setLabel("");
    setValue("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanLabel = label.trim();
    const cleanValue = value.trim();
    if (!cleanLabel || !cleanValue) return;
    setBusy(true);
    setFeedback(null);
    try {
      await onSaveEntry({
        id: editingId ?? `mv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        category: activeCategory,
        label: cleanLabel,
        value: cleanValue,
      });
      resetForm();
      setFeedback("Saved locally in your browser's IndexedDB vault.");
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Could not save entry.");
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (entry: MemoryVaultEntry) => {
    setActiveCategory(entry.category);
    setEditingId(entry.id);
    setLabel(entry.label);
    setValue(entry.value);
    setFeedback(null);
  };

  const handleExport = () => {
    const json = exportVaultToJson(vault);
    triggerFileDownload(json, "formsaathi-memory-vault.json", "application/json;charset=utf-8");
    setFeedback("Exported your local Memory Vault profile as JSON.");
  };

  const handleImportFile = async (file: File) => {
    setBusy(true);
    setFeedback(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { entries?: unknown };
      if (!Array.isArray(parsed.entries)) {
        throw new Error("Invalid Vault JSON file (expected an 'entries' array).");
      }
      const allowedCats = new Set(["education", "skills", "experience", "projects", "approved_answer"]);
      const cleanEntries: Array<Omit<MemoryVaultEntry, "updatedAt">> = [];
      for (const item of parsed.entries.slice(0, 100)) {
        if (!item || typeof item !== "object") continue;
        const rec = item as Record<string, unknown>;
        const cat = String(rec.category || "");
        const lbl = String(rec.label || "").trim().slice(0, 200);
        const val = String(rec.value || "").trim().slice(0, 1500);
        if (!allowedCats.has(cat) || !lbl || !val) continue;
        cleanEntries.push({
          id: typeof rec.id === "string" && rec.id.trim() ? rec.id.trim().slice(0, 80) : `mv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          category: cat as MemoryVaultEntry["category"],
          label: lbl,
          value: val,
        });
      }
      if (cleanEntries.length === 0) {
        throw new Error("No valid entries were found in the imported JSON file.");
      }
      const count = await onImportEntries(cleanEntries);
      setFeedback(`Imported ${count} validated profile item(s) into your local Memory Vault.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Could not import Vault JSON file.");
    } finally {
      setBusy(false);
      if (importRef.current) importRef.current.value = "";
    }
  };

  const handleConfirmClearAll = async () => {
    setBusy(true);
    try {
      await onClearAll();
      setConfirmClear(false);
      resetForm();
      setFeedback("All local Memory Vault data has been deleted.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={
        inline
          ? "max-w-[1040px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 animate-fs-in"
          : "fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim backdrop-blur-[2px]"
      }
      role={inline ? undefined : "dialog"}
      aria-modal={inline ? undefined : "true"}
      aria-labelledby="memory-vault-title"
    >
      <div
        className={
          inline
            ? "bg-canvas rounded-2xl border border-line w-full p-5 sm:p-7 space-y-5"
            : "bg-canvas rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-7 m3-elev-3 animate-fs-drawer space-y-5"
        }
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-ggreen-soft flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-ggreen-dark" aria-hidden="true" />
            </div>
            <div>
              <h2 id="memory-vault-title" className={`${inline ? "text-xl" : "text-lg"} font-bold text-charcoal`}>
                FormSaathi Memory Vault
              </h2>
              <p className="text-xs text-muted">
                Opt-in local IndexedDB profile. Uploaded documents are never stored here.
              </p>
            </div>
          </div>
          {!inline && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Memory Vault"
              className="p-2 rounded-full text-muted hover:text-charcoal hover:bg-surface-container cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Profile completeness & local storage transparency notice */}
        <div className="rounded-2xl bg-surface p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between font-semibold text-charcoal">
            <span>Profile Completeness ({filledCategories}/{CATEGORIES.length} categories)</span>
            <span className="font-mono tabular-nums text-gblue-dark">{completenessPct}%</span>
          </div>
          <div className="h-2 rounded-full bg-surface-container overflow-hidden">
            <div
              className="h-full rounded-full bg-ggreen-dark transition-all duration-300"
              style={{ width: `${completenessPct}%` }}
            />
          </div>
          <p className="text-[11px] text-gyellow-dark bg-gyellow-soft/70 rounded-xl px-3 py-2 flex items-start gap-2">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>
              Browser IndexedDB storage is <strong>not automatically encrypted at rest</strong>. Only store details you are comfortable keeping on this device/profile, and avoid storing passwords or bank PINs.
            </span>
          </p>
        </div>

        {/* Accessibility Mode preference */}
        <label className="rounded-2xl bg-surface px-4 py-3 flex items-center justify-between gap-3 cursor-pointer">
          <div className="flex items-center gap-2.5">
            <Eye className="w-4 h-4 text-gblue-dark shrink-0" aria-hidden="true" />
            <div className="text-xs">
              <p className="font-semibold text-charcoal">Accessibility Mode</p>
              <p className="text-muted">Larger text scale and stronger focus/border contrast.</p>
            </div>
          </div>
          <input
            type="checkbox"
            checked={vault.accessibilityMode}
            onChange={(e) => void onToggleAccessibility(e.target.checked)}
            className="accent-gblue-dark w-4 h-4 shrink-0"
          />
        </label>

        {/* Category tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {CATEGORIES.map((cat) => {
            const active = activeCategory === cat.id;
            const count = vault.entries.filter((e) => e.category === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setActiveCategory(cat.id);
                  resetForm();
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                  active
                    ? "bg-gblue-soft text-gblue-deep font-semibold"
                    : "bg-surface-container text-ink hover:text-charcoal"
                }`}
              >
                {cat.label}
                {count > 0 && <span className="ml-1 tabular-nums opacity-75">({count})</span>}
              </button>
            );
          })}
        </div>

        {/* Add / Edit Entry Form */}
        <form onSubmit={(e) => void handleSubmit(e)} className="rounded-2xl border border-line p-4 space-y-3">
          <p className="text-xs font-semibold text-charcoal">
            {editingId ? `Edit ${activeMeta.label} entry` : `Add ${activeMeta.label} entry`}
            <span className="font-normal text-muted ml-2">({activeMeta.hint})</span>
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={
                activeCategory === "approved_answer"
                  ? "Field label (e.g., Full Name)"
                  : "Title / Label"
              }
              className="w-full rounded-xl border border-line-strong px-3.5 py-2 text-xs sm:text-sm text-charcoal bg-canvas"
              required
            />
            <input
              type="text"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="Value to save locally"
              className="w-full rounded-xl border border-line-strong px-3.5 py-2 text-xs sm:text-sm text-charcoal bg-canvas"
              required
            />
          </div>
          <div className="flex items-center justify-end gap-2">
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-3.5 py-1.5 rounded-full text-xs font-medium text-muted hover:text-charcoal cursor-pointer"
              >
                Cancel edit
              </button>
            )}
            <button
              type="submit"
              disabled={busy || !label.trim() || !value.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold text-white bg-gblue-dark hover:bg-gblue-deep cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              {editingId ? "Update Entry" : "Save Locally"}
            </button>
          </div>
        </form>

        {/* Saved Entries List */}
        <div className="rounded-2xl border border-line overflow-hidden">
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-xs text-muted">
              No saved items in <strong>{activeMeta.label}</strong> yet. Nothing is saved unless you explicitly add or approve it.
            </div>
          ) : (
            <div className="divide-y divide-line">
              {filtered.map((entry) => (
                <div key={entry.id} className="px-4 py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0 text-xs">
                    <p className="font-semibold text-charcoal">{entry.label}</p>
                    <p className="text-ink mt-0.5 break-words">{entry.value}</p>
                    <p className="text-[10px] text-muted mt-0.5">
                      Updated {new Date(entry.updatedAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(entry)}
                      aria-label={`Edit ${entry.label}`}
                      className="p-1.5 rounded-full text-muted hover:text-gblue-dark hover:bg-gblue-soft cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteEntry(entry.id)}
                      aria-label={`Delete ${entry.label}`}
                      className="p-1.5 rounded-full text-muted hover:text-gred-dark hover:bg-gred-soft cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {feedback && (
          <p role="status" className="rounded-2xl bg-ggreen-soft text-ggreen-dark px-4 py-2.5 text-xs">
            {feedback}
          </p>
        )}

        {/* Footer actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-line">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium bg-surface-container text-charcoal hover:bg-surface-high cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-gblue-dark" aria-hidden="true" />
              Export Vault JSON
            </button>
            <input
              ref={importRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImportFile(f);
              }}
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => importRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium bg-surface-container text-charcoal hover:bg-surface-high cursor-pointer disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5 text-ggreen-dark" aria-hidden="true" />
              Import Vault JSON
            </button>
          </div>

          {confirmClear ? (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-gred-dark font-medium">Delete all vault items?</span>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-3 py-1.5 rounded-full bg-surface-container text-charcoal cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleConfirmClearAll()}
                className="px-3 py-1.5 rounded-full bg-gred-dark text-white font-semibold cursor-pointer disabled:opacity-50"
              >
                Confirm Delete
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={vault.entries.length === 0}
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium text-gred-dark bg-gred-soft hover:bg-gred/20 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Delete All Vault Data
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
