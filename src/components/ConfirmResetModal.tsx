import { useEffect, useRef } from "react";
import { Trash2, X } from "lucide-react";

interface ConfirmResetModalProps {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmResetModal({ open, onCancel, onConfirm }: ConfirmResetModalProps) {
  const cancelBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    cancelBtnRef.current?.focus();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-modal-title"
    >
      <div className="bg-canvas rounded-3xl max-w-md w-full p-6 animate-fs-drawer m3-elev-3">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gred-soft flex items-center justify-center shrink-0">
              <Trash2 className="w-5 h-5 text-gred-dark" aria-hidden="true" />
            </div>
            <div>
              <h2 id="reset-modal-title" className="text-base font-bold text-charcoal">
                Clear current session?
              </h2>
              <p className="text-xs text-muted mt-0.5">
                This action cannot be undone.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close dialog"
            className="p-2 rounded-full text-muted hover:text-charcoal hover:bg-surface-container cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-ink leading-relaxed mt-4">
          FormSaathi AI will immediately remove your uploaded document preview, extracted fields, cached explanations, assistant messages, and all draft answers from browser memory.
        </p>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            ref={cancelBtnRef}
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-xs font-medium text-charcoal bg-surface-container rounded-full hover:bg-surface-high transition-colors cursor-pointer whitespace-nowrap"
          >
            Keep working
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-5 py-2 text-xs font-medium text-white bg-gred-dark rounded-full hover:bg-red-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            Delete session data
          </button>
        </div>
      </div>
    </div>
  );
}
