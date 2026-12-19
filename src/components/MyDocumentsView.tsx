import { useMemo, useState } from "react";
import {
  ArrowRight,
  FileText,
  GitCompareArrows,
  LayoutGrid,
  List,
  Search,
  UploadCloud,
} from "lucide-react";
import type { ExtractedForm, SessionDocumentRecord } from "../types/form";

interface MyDocumentsViewProps {
  activeDoc: ExtractedForm | null;
  sessionDocs: SessionDocumentRecord[];
  onStartUpload: () => void;
  onOpenActiveWorkspace: () => void;
  onOpenCompare: () => void;
}

export function MyDocumentsView({
  activeDoc,
  sessionDocs,
  onStartUpload,
  onOpenActiveWorkspace,
  onOpenCompare,
}: MyDocumentsViewProps) {
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [layout, setLayout] = useState<"list" | "grid">("list");

  const docTypes = useMemo(() => {
    const map = new Map<string, string>();
    for (const d of sessionDocs) map.set(d.documentType, d.documentTypeLabel);
    return Array.from(map.entries());
  }, [sessionDocs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sessionDocs.filter((d) => {
      if (typeFilter !== "all" && d.documentType !== typeFilter) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.issuer.toLowerCase().includes(q) ||
        d.documentTypeLabel.toLowerCase().includes(q)
      );
    });
  }, [sessionDocs, query, typeFilter]);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 space-y-6 animate-fs-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-charcoal tracking-tight">My Documents</h1>
          <p className="text-sm text-muted mt-1">
            Session-only documents analyzed in this browser tab. Raw files are never stored permanently.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenCompare}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-surface border border-line text-ink hover:bg-surface-container transition-colors cursor-pointer whitespace-nowrap"
          >
            <GitCompareArrows className="w-3.5 h-3.5 text-gblue-dark" aria-hidden="true" />
            Compare Documents
          </button>
          <button
            type="button"
            onClick={onStartUpload}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-gblue-dark hover:bg-gblue-deep transition-colors cursor-pointer whitespace-nowrap m3-elev-1"
          >
            <UploadCloud className="w-3.5 h-3.5" aria-hidden="true" />
            Upload New Document
          </button>
        </div>
      </div>

      {/* Active Workspace Shortcut Banner */}
      {activeDoc && (
        <div className="rounded-xl bg-gblue-soft border border-gblue/25 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-gblue-deep">Currently open in workspace</p>
            <h2 className="text-base font-bold text-charcoal mt-0.5 truncate">
              {activeDoc.formTitle}
            </h2>
            <p className="text-xs text-ink mt-0.5">
              {activeDoc.documentTypeLabel}
              {activeDoc.issuer ? ` · ${activeDoc.issuer}` : ""}
              {activeDoc.fields.length > 0 ? ` · ${activeDoc.fields.length} extracted fields` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenActiveWorkspace}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-gblue-dark hover:bg-gblue-deep transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Resume Workspace <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Search, Filter & View Controls */}
      <div className="rounded-xl bg-canvas border border-line p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by title, issuer, or document type…"
            aria-label="Search session documents"
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-surface border border-line text-charcoal placeholder:text-muted focus:border-gblue-dark focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {docTypes.length > 0 && (
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              aria-label="Filter by document type"
              className="px-3 py-2 text-xs font-medium rounded-lg bg-surface border border-line text-charcoal focus:border-gblue-dark focus:outline-none cursor-pointer"
            >
              <option value="all">All types ({sessionDocs.length})</option>
              {docTypes.map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          )}

          <div
            role="group"
            aria-label="Document layout"
            className="inline-flex items-center p-0.5 rounded-lg bg-surface-container border border-line"
          >
            <button
              type="button"
              onClick={() => setLayout("list")}
              aria-pressed={layout === "list"}
              aria-label="List view"
              className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                layout === "list" ? "bg-canvas text-gblue-dark m3-elev-1" : "text-muted hover:text-charcoal"
              }`}
            >
              <List className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setLayout("grid")}
              aria-pressed={layout === "grid"}
              aria-label="Grid view"
              className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                layout === "grid" ? "bg-canvas text-gblue-dark m3-elev-1" : "text-muted hover:text-charcoal"
              }`}
            >
              <LayoutGrid className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Document List / Grid / Empty State */}
      {sessionDocs.length === 0 ? (
        <div className="rounded-xl bg-canvas border border-line p-12 text-center">
          <div className="w-12 h-12 rounded-xl bg-surface-container flex items-center justify-center mx-auto mb-3">
            <FileText className="w-6 h-6 text-muted" aria-hidden="true" />
          </div>
          <h2 className="text-base font-semibold text-charcoal">No documents in this session yet</h2>
          <p className="text-xs text-muted mt-1 max-w-md mx-auto">
            Upload a PDF, JPG, or PNG form, offer letter, or notice. You can also try a built-in blank sample form.
          </p>
          <button
            type="button"
            onClick={onStartUpload}
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-gblue-dark hover:bg-gblue-deep transition-colors cursor-pointer"
          >
            <UploadCloud className="w-4 h-4" aria-hidden="true" />
            Upload Your First Document
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl bg-canvas border border-line p-10 text-center">
          <p className="text-sm font-medium text-charcoal">No matching documents</p>
          <p className="text-xs text-muted mt-1">Try clearing your search or selecting another type.</p>
        </div>
      ) : layout === "list" ? (
        <div className="rounded-xl bg-canvas border border-line overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[620px]">
            <thead className="bg-surface border-b border-line text-xs font-medium text-muted">
              <tr>
                <th className="px-5 py-3">Document</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Issuer</th>
                <th className="px-4 py-3 text-right">Analyzed</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((doc) => {
                const isActive = activeDoc?.formTitle === doc.title;
                return (
                  <tr key={doc.id} className="hover:bg-surface/70 transition-colors">
                    <td className="px-5 py-3.5 font-medium text-charcoal max-w-[320px] truncate">
                      {doc.title}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-ink whitespace-nowrap">
                      {doc.documentTypeLabel}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-muted truncate max-w-[180px]">
                      {doc.issuer || "—"}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-muted text-right tabular-nums whitespace-nowrap">
                      {new Date(doc.extractedAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      {isActive ? (
                        <button
                          type="button"
                          onClick={onOpenActiveWorkspace}
                          className="text-xs font-semibold text-gblue-dark hover:underline cursor-pointer"
                        >
                          Open
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={onOpenCompare}
                          className="text-xs font-medium text-muted hover:text-charcoal cursor-pointer"
                        >
                          Compare
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((doc) => {
            const isActive = activeDoc?.formTitle === doc.title;
            return (
              <div
                key={doc.id}
                className="rounded-xl bg-canvas border border-line p-5 flex flex-col justify-between gap-4 hover:border-line-strong transition-colors"
              >
                <div>
                  <p className="text-xs text-muted">
                    {doc.documentTypeLabel}
                    {doc.issuer ? ` · ${doc.issuer}` : ""}
                  </p>
                  <h3 className="text-sm font-semibold text-charcoal mt-1 line-clamp-2">
                    {doc.title}
                  </h3>
                  <p className="text-xs text-ink mt-2 line-clamp-3 leading-relaxed">
                    {doc.summary}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-line text-xs">
                  <span className="text-muted tabular-nums">
                    {new Date(doc.extractedAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                  <button
                    type="button"
                    onClick={isActive ? onOpenActiveWorkspace : onOpenCompare}
                    className="font-semibold text-gblue-dark hover:underline cursor-pointer"
                  >
                    {isActive ? "Open workspace" : "Compare"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
