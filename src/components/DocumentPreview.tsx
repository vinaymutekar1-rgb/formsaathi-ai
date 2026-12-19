import { useState } from "react";
import { FileText, Maximize2, Minimize2, RotateCcw } from "lucide-react";
import type { UploadedDocumentMeta } from "../types/form";
import { formatFileSize } from "../lib/validators";

interface DocumentPreviewProps {
  document: UploadedDocumentMeta;
  compact?: boolean;
}

export function DocumentPreview({ document: doc, compact = false }: DocumentPreviewProps) {
  const [zoom, setZoom] = useState(1);
  const [imgFailed, setImgFailed] = useState(false);
  const isPdf = doc.type === "application/pdf";

  const zoomIn = () => setZoom((z) => Math.min(2.2, Number((z + 0.25).toFixed(2))));
  const zoomOut = () => setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))));
  const resetZoom = () => setZoom(1);

  return (
    <div className="bg-surface-container border border-line rounded-3xl overflow-hidden flex flex-col m3-elev-1">
      <div className="px-4 py-3 bg-canvas border-b border-line flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gblue-soft flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4 text-gblue-dark" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-charcoal truncate">{doc.name}</p>
            <p className="text-[11px] text-muted tabular-nums">
              {isPdf ? "PDF Document" : doc.type.replace("image/", "").toUpperCase()}
              <span aria-hidden="true" className="mx-1.5">·</span>
              {formatFileSize(doc.size)}
              {doc.isSample ? (
                <>
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  Blank sample
                </>
              ) : null}
            </p>
          </div>
        </div>

        {!isPdf && (
          <div className="flex items-center gap-0.5 bg-surface-container rounded-full px-1.5 py-0.5 shrink-0">
            <button
              type="button"
              onClick={zoomOut}
              aria-label="Zoom out"
              className="p-1.5 rounded-full text-ink hover:bg-canvas hover:text-charcoal transition-colors cursor-pointer"
            >
              <Minimize2 className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono tabular-nums text-charcoal w-10 text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={zoomIn}
              aria-label="Zoom in"
              className="p-1.5 rounded-full text-ink hover:bg-canvas hover:text-charcoal transition-colors cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            {zoom !== 1 && (
              <button
                type="button"
                onClick={resetZoom}
                aria-label="Reset zoom"
                className="p-1.5 rounded-full text-ink hover:bg-canvas hover:text-charcoal transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      <div
        className={`overflow-auto bg-surface-container p-4 sm:p-5 flex items-start justify-center ${
          compact ? "max-h-[420px]" : "max-h-[680px] min-h-[340px]"
        }`}
      >
        {isPdf ? (
          <object
            data={doc.previewUrl}
            type="application/pdf"
            aria-label={`Preview of ${doc.name}`}
            className="w-full h-[540px] rounded-2xl border border-line bg-canvas m3-elev-1"
          >
            <div className="p-8 text-center text-sm text-ink bg-canvas border border-line rounded-2xl">
              <FileText className="w-8 h-8 text-muted mx-auto mb-3" />
              <p className="font-medium text-charcoal">PDF preview unavailable in this viewer.</p>
              <p className="text-xs text-muted mt-1">
                Your document is ready for analysis and stays in session memory only.
              </p>
            </div>
          </object>
        ) : imgFailed ? (
          <div className="p-8 text-center text-sm text-ink bg-canvas border border-line rounded-2xl w-full">
            <FileText className="w-8 h-8 text-muted mx-auto mb-2" />
            <p className="font-medium text-charcoal">Preview could not be rendered.</p>
            <p className="text-xs text-muted mt-1">You can still analyze the uploaded image file.</p>
          </div>
        ) : (
          <img
            src={doc.previewUrl}
            alt={`Preview of ${doc.name}`}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            style={{ width: `${zoom * 100}%`, maxWidth: zoom === 1 ? "100%" : "none" }}
            className="h-auto rounded-2xl border border-line bg-canvas m3-elev-1 transition-transform duration-150"
          />
        )}
      </div>
    </div>
  );
}
