import { useState } from "react";
import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  BookMarked,
  ExternalLink,
  Loader2,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { KNOWLEDGE_CATEGORIES, KNOWLEDGE_GUIDES } from "../data/knowledgeCentre";
import { searchKnowledgeCentre } from "../lib/api";
import type {
  KnowledgeCategory,
  KnowledgeSearchResponse,
  SupportedLanguage,
} from "../types/form";

interface KnowledgeCentreModalProps {
  open: boolean;
  inline?: boolean;
  language: SupportedLanguage;
  savedGuideIds: string[];
  isOnline: boolean;
  onToggleSaveGuide: (id: string) => void;
  onClose: () => void;
}

function safeHref(url: string): string | null {
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

export function KnowledgeCentreModal({
  open,
  inline = false,
  language,
  savedGuideIds,
  isOnline,
  onToggleSaveGuide,
  onClose,
}: KnowledgeCentreModalProps) {
  const [activeCategory, setActiveCategory] = useState<"all" | KnowledgeCategory>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [liveResult, setLiveResult] = useState<KnowledgeSearchResponse | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  if (!inline && !open) return null;

  const filtered = KNOWLEDGE_GUIDES.filter((g) => {
    const catOk = activeCategory === "all" || g.category === activeCategory;
    if (!catOk) return false;
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      g.title.toLowerCase().includes(q) ||
      g.summary.toLowerCase().includes(q) ||
      g.officialPortalName.toLowerCase().includes(q) ||
      g.requiredDocuments.some((d) => d.toLowerCase().includes(q))
    );
  });

  const handleLiveVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (searchTerm.trim().length < 2) return;
    if (!isOnline) {
      setSearchError("Live official source lookup requires an internet connection. Curated guides remain available offline.");
      return;
    }
    setIsSearching(true);
    setSearchError(null);
    try {
      const res = await searchKnowledgeCentre({
        query: searchTerm.trim(),
        category: activeCategory,
        targetLanguage: language,
      });
      setLiveResult(res);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : "Could not run live source lookup.");
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <div
      className={
        inline
          ? "max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 animate-fs-in"
          : "fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim backdrop-blur-[2px]"
      }
      role={inline ? undefined : "dialog"}
      aria-modal={inline ? undefined : "true"}
      aria-labelledby="knowledge-centre-title"
    >
      <div
        className={
          inline
            ? "bg-canvas rounded-2xl border border-line w-full p-5 sm:p-7 space-y-5"
            : "bg-canvas rounded-3xl max-w-4xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-7 m3-elev-3 animate-fs-drawer space-y-5"
        }
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-ggreen-soft flex items-center justify-center shrink-0">
              <BookMarked className="w-5 h-5 text-ggreen-dark" aria-hidden="true" />
            </div>
            <div>
              <h2 id="knowledge-centre-title" className={`${inline ? "text-xl" : "text-lg"} font-bold text-charcoal`}>
                Saathi Knowledge Centre
              </h2>
              <p className="text-xs text-muted">
                Official portal guides with zero fabricated deadlines or amounts. Saved guides also inform the Eligibility Intelligence Agent.
              </p>
            </div>
          </div>
          {!inline && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Knowledge Centre"
              className="p-2 rounded-full text-muted hover:text-charcoal hover:bg-surface-container cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Search + Live Official Portal Grounded Lookup */}
        <form onSubmit={(e) => void handleLiveVerify(e)} className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-muted absolute left-3.5 top-2.5" aria-hidden="true" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search guides or verify an official portal, scholarship, or scheme…"
              className="w-full rounded-full border border-line-strong pl-9 pr-4 py-2 text-xs sm:text-sm bg-canvas text-charcoal"
            />
          </div>
          <button
            type="submit"
            disabled={isSearching || searchTerm.trim().length < 2}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-gblue-dark text-white hover:bg-gblue-deep cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            {isSearching ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Searching official sources…
              </>
            ) : (
              "Verify Live with Search"
            )}
          </button>
        </form>

        {searchError && (
          <p className="rounded-2xl bg-gyellow-soft px-4 py-2.5 text-xs text-gyellow-dark flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{searchError}</span>
          </p>
        )}

        {liveResult && (
          <div className="rounded-2xl border border-gblue/30 bg-gblue-soft/35 p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <p className="font-bold text-charcoal">Live Grounded Lookup: “{liveResult.query}”</p>
              <span className="text-[11px] text-muted">Checked {liveResult.verifiedAt}</span>
            </div>
            <p className="text-ink leading-relaxed whitespace-pre-wrap">{liveResult.answer}</p>
            {liveResult.sources.length > 0 && (
              <div className="space-y-1 pt-1">
                <p className="font-semibold text-charcoal text-[11px]">Retrieved Sources:</p>
                <div className="flex flex-wrap gap-2">
                  {liveResult.sources.map((src) => {
                    const href = safeHref(src.url);
                    if (!href) return null;
                    return (
                      <a
                        key={href}
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-canvas border border-line text-[11px] text-gblue-dark hover:underline"
                      >
                        <ExternalLink className="w-3 h-3 shrink-0" />
                        <span className="max-w-[200px] truncate">{src.title}</span>
                      </a>
                    );
                  })}
                </div>
              </div>
            )}
            <p className="text-[10px] text-muted">{liveResult.disclaimer}</p>
          </div>
        )}

        {/* Categories */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {KNOWLEDGE_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                activeCategory === cat.id
                  ? "bg-gblue-soft text-gblue-deep font-semibold"
                  : "bg-surface-container text-ink"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Curated official portal cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filtered.map((guide) => {
            const saved = savedGuideIds.includes(guide.id);
            const href = safeHref(guide.officialUrl);
            return (
              <div
                key={guide.id}
                className="rounded-2xl border border-line bg-surface p-4 flex flex-col justify-between gap-3 text-xs"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold text-charcoal leading-snug">{guide.title}</h3>
                    <button
                      type="button"
                      onClick={() => onToggleSaveGuide(guide.id)}
                      aria-label={saved ? "Remove saved guide" : "Save guide"}
                      className="p-1.5 rounded-full hover:bg-canvas cursor-pointer shrink-0"
                    >
                      {saved ? (
                        <BookmarkCheck className="w-4 h-4 text-ggreen-dark" />
                      ) : (
                        <Bookmark className="w-4 h-4 text-muted" />
                      )}
                    </button>
                  </div>

                  <p className="text-ink leading-relaxed">{guide.summary}</p>

                  <div className="flex flex-wrap items-center gap-2 text-[10px]">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold ${
                        guide.verificationStatus === "portal_verified"
                          ? "bg-ggreen-soft text-ggreen-dark"
                          : "bg-gyellow-soft text-gyellow-dark"
                      }`}
                    >
                      <ShieldCheck className="w-3 h-3" />
                      {guide.verificationStatus === "portal_verified"
                        ? "Official Portal Verified"
                        : "Verify Live Rules"}
                    </span>
                    <span className="text-muted">Checked: {guide.lastVerified}</span>
                  </div>

                  <div className="space-y-1">
                    <p className="font-semibold text-charcoal text-[11px]">Typical Steps:</p>
                    <ol className="list-decimal pl-4 space-y-0.5 text-ink">
                      {guide.steps.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ol>
                  </div>

                  <div className="space-y-1">
                    <p className="font-semibold text-charcoal text-[11px]">Commonly Requested Documents:</p>
                    <ul className="list-disc pl-4 space-y-0.5 text-ink">
                      {guide.requiredDocuments.map((d, i) => (
                        <li key={i}>{d}</li>
                      ))}
                    </ul>
                  </div>

                  <p className="text-[11px] text-gyellow-dark bg-gyellow-soft/60 rounded-xl px-2.5 py-1.5">
                    {guide.dynamicNotice}
                  </p>
                </div>

                {href && (
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full bg-canvas border border-line text-gblue-dark font-semibold hover:bg-gblue-soft/60 transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open {guide.officialPortalName}
                  </a>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
