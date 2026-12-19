import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FileSearch,
  FileText,
  HelpCircle,
  MinusCircle,
  ShieldCheck,
  Sparkles,
  UserCheck,
  XCircle,
} from "lucide-react";
import type {
  BundleDocument,
  CompiledRequirement,
  ConsistencyFinding,
  EvidenceStatus,
  ExtractedEvidenceFact,
  VerificationRunResult,
} from "../types/verification";

interface EvidenceGraphProps {
  run: VerificationRunResult;
  onResolveFinding: (findingId: string, resolution: string) => void;
}

type GraphSelection =
  | { type: "req"; id: string }
  | { type: "doc"; id: string };

const STATUS_STYLE: Record<
  EvidenceStatus,
  {
    label: string;
    bg: string;
    border: string;
    text: string;
    stroke: string;
    icon: typeof CheckCircle2;
  }
> = {
  VERIFIED: {
    label: "VERIFIED",
    bg: "bg-ggreen-soft",
    border: "border-ggreen/45",
    text: "text-ggreen-dark",
    stroke: "#34A853",
    icon: CheckCircle2,
  },
  MISSING: {
    label: "MISSING",
    bg: "bg-gred-soft",
    border: "border-gred/45",
    text: "text-gred-dark",
    stroke: "#EA4335",
    icon: XCircle,
  },
  CONFLICT: {
    label: "CONFLICT",
    bg: "bg-gred-soft",
    border: "border-gred/60",
    text: "text-gred-dark",
    stroke: "#EA4335",
    icon: AlertTriangle,
  },
  NEEDS_REVIEW: {
    label: "NEEDS REVIEW",
    bg: "bg-gyellow-soft",
    border: "border-gyellow/50",
    text: "text-gyellow-dark",
    stroke: "#FBBC04",
    icon: HelpCircle,
  },
  NOT_APPLICABLE: {
    label: "NOT APPLICABLE",
    bg: "bg-surface-container",
    border: "border-line-strong",
    text: "text-muted",
    stroke: "#9AA0A6",
    icon: MinusCircle,
  },
};

function SourcePageHighlight({
  doc,
  pageNumber,
  excerpt,
}: {
  doc?: BundleDocument;
  pageNumber: number;
  excerpt: string;
}) {
  if (!doc) {
    return (
      <p className="text-xs text-muted italic">
        Source document (p.{pageNumber}) not found in current bundle.
      </p>
    );
  }
  const page = doc.pages.find((p) => p.pageNumber === pageNumber) ?? doc.pages[0];
  if (!page || !page.text.trim()) {
    return (
      <div className="rounded-xl bg-gred-soft border border-gred/30 p-3 text-xs text-gred-dark">
        Source page {pageNumber} is blank or unreadable. Unable to verify — additional evidence or confirmation required.
      </div>
    );
  }

  const lines = page.text.split(/\r?\n/);
  const normExcerpt = excerpt.toLowerCase().replace(/\s+/g, " ").trim();

  return (
    <div className="rounded-xl bg-surface border border-line overflow-hidden">
      <div className="px-3 py-1.5 bg-surface-container border-b border-line flex items-center justify-between text-[11px] font-mono text-muted">
        <span className="truncate">{doc.name}</span>
        <span>Page {page.pageNumber}</span>
      </div>
      <div className="p-3 space-y-1 max-h-48 overflow-y-auto font-mono text-[11px] leading-relaxed">
        {lines.map((line, i) => {
          const normLine = line.toLowerCase().replace(/\s+/g, " ").trim();
          const isMatch =
            normExcerpt.length > 3 &&
            (normLine.includes(normExcerpt) || normExcerpt.includes(normLine)) &&
            normLine.length > 3;
          return (
            <div
              key={i}
              className={`px-2 py-0.5 rounded transition-colors ${
                isMatch
                  ? "bg-gyellow-soft border-l-2 border-gyellow text-charcoal font-semibold"
                  : "text-ink/85"
              }`}
            >
              <span className="text-muted/60 mr-2 select-none tabular-nums">
                {String(i + 1).padStart(2, "0")}
              </span>
              {line || "\u00A0"}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Bidirectional Interactive Evidence Graph — select ANY Requirement, Fact, OR
 * Source Document node to trace the complete evidence chain.
 * Strictly separates Extracted Facts (verbatim), AI/Rule Interpretations,
 * and User-Confirmed Decisions.
 */
export function EvidenceGraph({ run, onResolveFinding }: EvidenceGraphProps) {
  const [selection, setSelection] = useState<GraphSelection>({
    type: "req",
    id: run.compiler.requirements[0]?.id ?? "",
  });
  const [statusFilter, setStatusFilter] = useState<"ALL" | EvidenceStatus>("ALL");
  const [customNote, setCustomNote] = useState("");

  const requirements = run.compiler.requirements;
  const statusMap = useMemo(
    () => new Map(run.validation.requirementStatuses.map((r) => [r.requirementId, r])),
    [run.validation.requirementStatuses]
  );

  const counts = useMemo(() => {
    const c: Record<EvidenceStatus, number> = {
      VERIFIED: 0,
      MISSING: 0,
      CONFLICT: 0,
      NEEDS_REVIEW: 0,
      NOT_APPLICABLE: 0,
    };
    for (const r of run.validation.requirementStatuses) c[r.status] += 1;
    return c;
  }, [run.validation.requirementStatuses]);

  const filteredRequirements = useMemo(() => {
    if (statusFilter === "ALL") return requirements;
    return requirements.filter((req) => statusMap.get(req.id)?.status === statusFilter);
  }, [requirements, statusFilter, statusMap]);

  // Resolved selection context (bidirectional!)
  const selectedReq: CompiledRequirement | undefined =
    selection.type === "req"
      ? requirements.find((r) => r.id === selection.id) ?? requirements[0]
      : undefined;

  const selectedDoc: BundleDocument | undefined =
    selection.type === "doc"
      ? run.documents.find((d) => d.id === selection.id)
      : undefined;

  const selectedDocSummary = selectedDoc
    ? run.mapper.documentSummaries.find((s) => s.documentId === selectedDoc.id)
    : undefined;

  const selectedStatus = selectedReq ? statusMap.get(selectedReq.id) : undefined;
  const selectedFacts: ExtractedEvidenceFact[] = useMemo(() => {
    if (selectedReq && selectedStatus) {
      const ids = new Set(selectedStatus.supportingFactIds);
      return run.mapper.facts.filter((f) => ids.has(f.id));
    }
    if (selectedDoc) {
      return run.mapper.facts.filter((f) => f.source.documentId === selectedDoc.id);
    }
    return [];
  }, [selectedReq, selectedStatus, selectedDoc, run.mapper.facts]);

  const selectedFindings: ConsistencyFinding[] = useMemo(() => {
    if (selectedReq) {
      return run.validation.findings.filter((fd) => fd.requirementId === selectedReq.id);
    }
    if (selectedDoc) {
      return run.validation.findings.filter((fd) => fd.documentIds.includes(selectedDoc.id));
    }
    return [];
  }, [selectedReq, selectedDoc, run.validation.findings]);

  const docLinkedRequirements = useMemo(() => {
    if (!selectedDoc) return [];
    const reqIds = new Set<string>([
      ...requirements.filter((r) => r.source.documentId === selectedDoc.id).map((r) => r.id),
      ...selectedFacts.map((f) => f.requirementId).filter((id): id is string => Boolean(id)),
    ]);
    return requirements.filter((r) => reqIds.has(r.id));
  }, [selectedDoc, requirements, selectedFacts]);

  // SVG curved connectors positions across desktop 3-column graph
  const graphMetrics = useMemo(() => {
    const reqs = filteredRequirements.slice(0, 10);
    const docs = run.documents.slice(0, 8);
    const reqH = Math.max(reqs.length, 1);
    const docH = Math.max(docs.length, 1);
    const svgHeight = Math.max(320, Math.max(reqH, docH) * 62 + 32);

    const reqNodes = reqs.map((req, idx) => {
      const st = statusMap.get(req.id)?.status ?? "NEEDS_REVIEW";
      return {
        req,
        status: st,
        x: 20,
        y: 26 + idx * ((svgHeight - 76) / Math.max(reqH - 1, 1)),
      };
    });

    const activeFacts = run.mapper.facts.slice(0, 10);
    const factH = Math.max(activeFacts.length, 1);
    const factNodes = activeFacts.map((fact, idx) => ({
      fact,
      x: 340,
      y: 26 + idx * ((svgHeight - 76) / Math.max(factH - 1, 1)),
    }));

    const docNodes = docs.map((doc, idx) => ({
      doc,
      x: 660,
      y: 26 + idx * ((svgHeight - 76) / Math.max(docH - 1, 1)),
    }));

    if (reqs.length === 1 && reqNodes[0]) reqNodes[0].y = svgHeight / 2 - 22;
    if (activeFacts.length === 1 && factNodes[0]) factNodes[0].y = svgHeight / 2 - 22;
    if (docs.length === 1 && docNodes[0]) docNodes[0].y = svgHeight / 2 - 22;

    return { svgHeight, reqNodes, factNodes, docNodes };
  }, [filteredRequirements, run.documents, run.mapper.facts, statusMap]);

  const highlightedReqIds = useMemo(() => {
    if (selectedReq) return new Set([selectedReq.id]);
    if (selectedDoc) return new Set(docLinkedRequirements.map((r) => r.id));
    return new Set<string>();
  }, [selectedReq, selectedDoc, docLinkedRequirements]);

  const highlightedFactIds = useMemo(
    () => new Set(selectedFacts.map((f) => f.id)),
    [selectedFacts]
  );

  const highlightedDocIds = useMemo(() => {
    if (selectedDoc) return new Set([selectedDoc.id]);
    return new Set<string>([
      ...(selectedReq ? [selectedReq.source.documentId] : []),
      ...selectedFacts.map((f) => f.source.documentId),
      ...selectedFindings.flatMap((fd) => fd.documentIds),
    ]);
  }, [selectedDoc, selectedReq, selectedFacts, selectedFindings]);

  const userConfirmedFindings = selectedFindings.filter((f) => f.resolvedByUser);
  const openFindings = selectedFindings.filter((f) => !f.resolvedByUser);

  return (
    <div className="space-y-4">
      {/* Status Filter Strip (exact measured counts — never fabricated percentages) */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setStatusFilter("ALL")}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
            statusFilter === "ALL"
              ? "bg-gblue-dark text-white border-gblue-dark"
              : "bg-canvas border-line text-ink hover:bg-surface-container"
          }`}
        >
          All Requirements ({requirements.length})
        </button>
        {(Object.keys(STATUS_STYLE) as EvidenceStatus[]).map((st) => {
          const cfg = STATUS_STYLE[st];
          const Icon = cfg.icon;
          const active = statusFilter === st;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                active
                  ? `${cfg.bg} ${cfg.border} ${cfg.text} ring-2 ring-current/20`
                  : "bg-canvas border-line text-ink hover:bg-surface-container"
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{cfg.label}</span>
              <span className="tabular-nums opacity-80">({counts[st]})</span>
            </button>
          );
        })}
      </div>

      {/* Main Split: Bidirectional Evidence Graph + Traceable Source Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Interactive Evidence Graph Canvas */}
        <div className="xl:col-span-7 rounded-2xl bg-canvas border border-line m3-elev-1 overflow-hidden">
          <div className="px-4 py-3 border-b border-line flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-charcoal">
                Bidirectional Evidence Graph
              </h3>
              <p className="text-[11px] text-muted">
                Click any requirement, fact, or source document node to trace the complete chain.
              </p>
            </div>
            <span className="text-[10.5px] font-mono text-muted shrink-0">
              {run.verifier.citationChecksValid}/{run.verifier.citationChecksTotal} citations verified
            </span>
          </div>

          {/* Desktop / Wide Animated SVG Relationship Map */}
          <div className="hidden md:block overflow-x-auto p-3">
            <svg
              viewBox={`0 0 900 ${graphMetrics.svgHeight}`}
              className="w-full h-auto min-w-[680px]"
              role="img"
              aria-label="Bidirectional evidence graph connecting requirements, extracted facts, and source documents"
            >
              <text x="130" y="14" textAnchor="middle" className="fill-current text-muted text-[10px] font-bold tracking-wider uppercase">
                Requirements
              </text>
              <text x="450" y="14" textAnchor="middle" className="fill-current text-muted text-[10px] font-bold tracking-wider uppercase">
                Extracted Facts
              </text>
              <text x="770" y="14" textAnchor="middle" className="fill-current text-muted text-[10px] font-bold tracking-wider uppercase">
                Source Documents
              </text>

              {/* Edges: Requirements -> Facts */}
              {graphMetrics.reqNodes.map(({ req, status, x, y }) => {
                const rec = statusMap.get(req.id);
                const linkedFactNodes = graphMetrics.factNodes.filter((fn) =>
                  rec?.supportingFactIds.includes(fn.fact.id)
                );
                const isActive =
                  highlightedReqIds.has(req.id) &&
                  (selection.type === "req" ||
                    linkedFactNodes.some((fn) => highlightedFactIds.has(fn.fact.id)));
                const stroke = STATUS_STYLE[status].stroke;

                if (linkedFactNodes.length === 0) {
                  const docNode = graphMetrics.docNodes.find(
                    (dn) => dn.doc.id === req.source.documentId
                  );
                  if (!docNode) return null;
                  const x1 = x + 220;
                  const y1 = y + 22;
                  const x2 = docNode.x;
                  const y2 = docNode.y + 22;
                  const edgeActive =
                    (selection.type === "req" && selectedReq?.id === req.id) ||
                    (selection.type === "doc" && selectedDoc?.id === docNode.doc.id);
                  return (
                    <path
                      key={`edge-miss-${req.id}`}
                      d={`M ${x1} ${y1} C ${x1 + 140} ${y1}, ${x2 - 140} ${y2}, ${x2} ${y2}`}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={edgeActive ? 2.4 : 1.2}
                      strokeDasharray="5 5"
                      opacity={edgeActive ? 0.9 : 0.22}
                      className={edgeActive ? "fs-path-flow" : ""}
                    />
                  );
                }

                return linkedFactNodes.map((fn) => {
                  const x1 = x + 220;
                  const y1 = y + 22;
                  const x2 = fn.x;
                  const y2 = fn.y + 22;
                  const edgeActive =
                    isActive &&
                    (selection.type === "req" || highlightedFactIds.has(fn.fact.id));
                  return (
                    <path
                      key={`edge-rf-${req.id}-${fn.fact.id}`}
                      d={`M ${x1} ${y1} C ${x1 + 52} ${y1}, ${x2 - 52} ${y2}, ${x2} ${y2}`}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={edgeActive ? 2.8 : 1.3}
                      strokeDasharray={edgeActive ? "8 4" : undefined}
                      opacity={edgeActive ? 0.95 : 0.25}
                      className={edgeActive ? "fs-path-flow" : ""}
                    />
                  );
                });
              })}

              {/* Edges: Facts -> Source Documents */}
              {graphMetrics.factNodes.map(({ fact, x, y }) => {
                const docNode = graphMetrics.docNodes.find(
                  (dn) => dn.doc.id === fact.source.documentId
                );
                if (!docNode) return null;
                const active = highlightedFactIds.has(fact.id);
                const stroke = STATUS_STYLE[fact.status].stroke;
                const x1 = x + 220;
                const y1 = y + 22;
                const x2 = docNode.x;
                const y2 = docNode.y + 22;
                return (
                  <path
                    key={`edge-fd-${fact.id}-${docNode.doc.id}`}
                    d={`M ${x1} ${y1} C ${x1 + 52} ${y1}, ${x2 - 52} ${y2}, ${x2} ${y2}`}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={active ? 2.6 : 1.2}
                    strokeDasharray={active ? "8 4" : undefined}
                    opacity={active ? 0.92 : 0.22}
                    className={active ? "fs-path-flow" : ""}
                  />
                );
              })}

              {/* Requirement Nodes */}
              {graphMetrics.reqNodes.map(({ req, status, x, y }) => {
                const active = highlightedReqIds.has(req.id);
                const stroke = STATUS_STYLE[status].stroke;
                return (
                  <g
                    key={req.id}
                    transform={`translate(${x}, ${y})`}
                    onClick={() => setSelection({ type: "req", id: req.id })}
                    className="cursor-pointer"
                  >
                    <rect
                      width="220"
                      height="44"
                      rx="11"
                      fill={active ? "var(--fs-gblue-soft)" : "var(--fs-card)"}
                      stroke={active ? "var(--fs-gblue-dark)" : stroke}
                      strokeWidth={active ? 2.4 : 1.5}
                      opacity={highlightedReqIds.size > 0 && !active ? 0.55 : 1}
                    />
                    <circle cx="14" cy="22" r="5" fill={stroke} />
                    <text x="27" y="19" className="fill-current text-charcoal text-[11px] font-semibold">
                      {req.title.length > 24 ? `${req.title.slice(0, 23)}…` : req.title}
                    </text>
                    <text x="27" y="33" className="fill-current text-muted text-[9.5px]">
                      {req.priority.toUpperCase()} · {STATUS_STYLE[status].label}
                    </text>
                  </g>
                );
              })}

              {/* Fact Nodes */}
              {graphMetrics.factNodes.map(({ fact, x, y }) => {
                const active = highlightedFactIds.has(fact.id);
                const stroke = STATUS_STYLE[fact.status].stroke;
                return (
                  <g
                    key={fact.id}
                    transform={`translate(${x}, ${y})`}
                    onClick={() => {
                      if (fact.requirementId) {
                        setSelection({ type: "req", id: fact.requirementId });
                      } else {
                        setSelection({ type: "doc", id: fact.source.documentId });
                      }
                    }}
                    className="cursor-pointer"
                  >
                    <rect
                      width="220"
                      height="44"
                      rx="11"
                      fill={active ? "var(--fs-surface)" : "var(--fs-card)"}
                      stroke={active ? stroke : "var(--fs-line-strong)"}
                      strokeWidth={active ? 2.2 : 1.2}
                      opacity={highlightedFactIds.size > 0 && !active ? 0.52 : 1}
                    />
                    <text x="12" y="18" className="fill-current text-muted text-[9.5px] font-semibold">
                      {fact.label} {fact.citationVerifiedInSource ? "✓" : "⚠"}
                    </text>
                    <text x="12" y="33" className="fill-current text-charcoal text-[11px] font-medium">
                      {fact.normalizedValue.length > 27
                        ? `${fact.normalizedValue.slice(0, 26)}…`
                        : fact.normalizedValue}
                    </text>
                  </g>
                );
              })}

              {/* Document Nodes (Clickable for Bidirectional Tracing!) */}
              {graphMetrics.docNodes.map(({ doc, x, y }) => {
                const active = highlightedDocIds.has(doc.id);
                const isSelectedDoc = selection.type === "doc" && selection.id === doc.id;
                const summary = run.mapper.documentSummaries.find(
                  (s) => s.documentId === doc.id
                );
                const hasIssue = Boolean(
                  summary?.duplicateOfDocId ||
                    summary?.outdatedNote ||
                    summary?.readableStatus === "unreadable"
                );
                return (
                  <g
                    key={doc.id}
                    transform={`translate(${x}, ${y})`}
                    onClick={() => setSelection({ type: "doc", id: doc.id })}
                    className="cursor-pointer"
                  >
                    <rect
                      width="220"
                      height="44"
                      rx="11"
                      fill={isSelectedDoc ? "var(--fs-gblue-soft)" : active ? "var(--fs-surface)" : "var(--fs-card)"}
                      stroke={
                        isSelectedDoc
                          ? "var(--fs-gblue-dark)"
                          : hasIssue
                          ? "#EA4335"
                          : active
                          ? "#4285F4"
                          : "var(--fs-line-strong)"
                      }
                      strokeWidth={isSelectedDoc ? 2.5 : active ? 2.1 : 1.2}
                      opacity={highlightedDocIds.size > 0 && !active ? 0.52 : 1}
                    />
                    <text x="12" y="19" className="fill-current text-charcoal text-[10.5px] font-semibold">
                      {doc.name.length > 26 ? `${doc.name.slice(0, 25)}…` : doc.name}
                    </text>
                    <text x="12" y="33" className="fill-current text-muted text-[9.5px]">
                      {summary?.duplicateOfDocId
                        ? "DUPLICATE UPLOAD"
                        : summary?.outdatedNote
                        ? "OUTDATED CERT"
                        : summary?.readableStatus === "unreadable"
                        ? "UNREADABLE"
                        : doc.role === "official_instruction"
                        ? "OFFICIAL GUIDELINE"
                        : `SUPPORTING · ${doc.pages.length}p`}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Mobile Compact Interactive List (Requirements + Documents) */}
          <div className="md:hidden p-3 space-y-2">
            {filteredRequirements.map((req) => {
              const st = statusMap.get(req.id)?.status ?? "NEEDS_REVIEW";
              const cfg = STATUS_STYLE[st];
              const Icon = cfg.icon;
              const active = selection.type === "req" && selectedReq?.id === req.id;
              return (
                <button
                  key={req.id}
                  type="button"
                  onClick={() => setSelection({ type: "req", id: req.id })}
                  className={`w-full text-left rounded-xl p-3 border transition-all cursor-pointer ${
                    active ? `${cfg.bg} ${cfg.border} ring-2 ring-gblue/25` : "bg-surface border-line"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold text-charcoal leading-snug">
                      {req.title}
                    </span>
                    <span className={`inline-flex items-center gap-1 text-[10px] font-bold shrink-0 ${cfg.text}`}>
                      <Icon className="w-3 h-3" />
                      {cfg.label}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted mt-1 line-clamp-2">
                    {statusMap.get(req.id)?.rationale}
                  </p>
                </button>
              );
            })}

            <div className="pt-2 border-t border-line">
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-muted mb-1.5">
                Inspect Source Documents
              </p>
              <div className="flex flex-wrap gap-1.5">
                {run.documents.map((doc) => {
                  const active = selection.type === "doc" && selectedDoc?.id === doc.id;
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => setSelection({ type: "doc", id: doc.id })}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                        active
                          ? "bg-gblue-soft border-gblue-dark text-gblue-deep"
                          : "bg-surface border-line text-ink"
                      }`}
                    >
                      {doc.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Traceable Source Evidence Inspector (separates Facts / Interpretations / User-Confirmed) */}
        <div className="xl:col-span-5 rounded-2xl bg-canvas border border-line m3-elev-1 p-4 sm:p-5 space-y-4">
          {selectedDoc ? (
            <>
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <p className="text-[10.5px] font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
                    <FileSearch className="w-3.5 h-3.5 text-gblue-dark" aria-hidden="true" />
                    Document View · {selectedDoc.role === "official_instruction" ? "Official Guideline" : "Supporting Document"}
                  </p>
                  <h4 className="text-base font-bold text-charcoal leading-snug break-all">
                    {selectedDoc.name}
                  </h4>
                </div>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border shrink-0 ${
                    selectedDocSummary?.readableStatus === "unreadable" ||
                    selectedDocSummary?.duplicateOfDocId ||
                    selectedDocSummary?.outdatedNote
                      ? "bg-gred-soft border-gred/40 text-gred-dark"
                      : "bg-ggreen-soft border-ggreen/40 text-ggreen-dark"
                  }`}
                >
                  {selectedDocSummary?.readableStatus?.toUpperCase() ?? "READABLE"}
                </span>
              </div>

              {/* Document Health Flags */}
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-xl bg-surface border border-line px-3 py-2">
                  <span className="text-muted block">Language / Kind</span>
                  <span className="font-semibold text-charcoal">
                    {selectedDocSummary?.language ?? "en"} · {selectedDocSummary?.detectedKind ?? "document"}
                  </span>
                </div>
                <div className="rounded-xl bg-surface border border-line px-3 py-2">
                  <span className="text-muted block">Pages / Health</span>
                  <span className="font-semibold text-charcoal">
                    {selectedDoc.pages.length}p ·{" "}
                    {selectedDocSummary?.duplicateOfDocId
                      ? "Duplicate upload"
                      : selectedDocSummary?.outdatedNote
                      ? "Outdated"
                      : selectedDoc.qualityHint ?? "clean"}
                  </span>
                </div>
              </div>

              {selectedDocSummary?.outdatedNote && (
                <div className="rounded-xl bg-gyellow-soft border border-gyellow/40 px-3 py-2 text-xs text-gyellow-dark font-medium">
                  {selectedDocSummary.outdatedNote}
                </div>
              )}

              {/* Reverse-Linked Requirements */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-charcoal">
                  Linked Requirements ({docLinkedRequirements.length})
                </p>
                {docLinkedRequirements.length === 0 ? (
                  <p className="text-xs text-muted bg-surface rounded-xl p-3 border border-line">
                    No requirements linked to this document. Unable to verify — additional evidence or confirmation required.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {docLinkedRequirements.map((req) => {
                      const st = statusMap.get(req.id)?.status ?? "NEEDS_REVIEW";
                      return (
                        <button
                          key={req.id}
                          type="button"
                          onClick={() => setSelection({ type: "req", id: req.id })}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-surface border border-line hover:border-gblue-dark text-charcoal cursor-pointer"
                        >
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: STATUS_STYLE[st].stroke }}
                          />
                          {req.title}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Full Source Text Viewer */}
              <div className="space-y-2">
                <p className="text-[11px] font-bold text-charcoal flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-gblue-dark" aria-hidden="true" />
                  Extracted Source Pages (Verbatim)
                </p>
                <SourcePageHighlight
                  doc={selectedDoc}
                  pageNumber={selectedDoc.pages[0]?.pageNumber ?? 1}
                  excerpt={selectedFacts[0]?.source.excerpt ?? ""}
                />
              </div>
            </>
          ) : !selectedReq ? (
            <div className="py-10 text-center text-xs text-muted">
              Select a requirement, fact, or document node from the Evidence Graph to inspect its source citations.
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <p className="text-[10.5px] font-bold uppercase tracking-wider text-muted">
                    {selectedReq.category} · {selectedReq.priority}
                  </p>
                  <h4 className="text-base font-bold text-charcoal leading-snug">
                    {selectedReq.title}
                  </h4>
                </div>
                {selectedStatus && (
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold border shrink-0 ${
                      STATUS_STYLE[selectedStatus.status].bg
                    } ${STATUS_STYLE[selectedStatus.status].border} ${
                      STATUS_STYLE[selectedStatus.status].text
                    }`}
                  >
                    {STATUS_STYLE[selectedStatus.status].label}
                  </span>
                )}
              </div>

              {/* Explicit abstention statement for missing/uncertain items */}
              {selectedStatus &&
                (selectedStatus.status === "MISSING" ||
                  selectedStatus.status === "NEEDS_REVIEW") && (
                  <div className="rounded-xl bg-gyellow-soft border border-gyellow/45 px-3 py-2.5 text-xs font-semibold text-gyellow-dark flex items-start gap-2">
                    <HelpCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Unable to verify — additional evidence or confirmation required.
                    </span>
                  </div>
                )}

              {/* SUBSECTION 1: AI / Rule Interpretation (strictly labeled) */}
              {selectedStatus && (
                <div className="rounded-xl bg-surface border border-line p-3 space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-gblue-dark flex items-center gap-1">
                    <Sparkles className="w-3 h-3" aria-hidden="true" />
                    AI / Rule Interpretation
                  </p>
                  <p className="text-xs text-ink leading-relaxed">
                    {selectedStatus.rationale}
                  </p>
                </div>
              )}

              {/* Requirement Official Citation */}
              <div className="space-y-2">
                <p className="text-[11px] font-bold text-charcoal flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-gblue-dark" aria-hidden="true" />
                  Official Requirement Source ({selectedReq.source.documentName}, p.
                  {selectedReq.source.pageNumber})
                </p>
                <SourcePageHighlight
                  doc={run.documents.find((d) => d.id === selectedReq.source.documentId)}
                  pageNumber={selectedReq.source.pageNumber}
                  excerpt={selectedReq.source.excerpt}
                />
              </div>

              {/* SUBSECTION 2: Extracted Facts (Verbatim Source Evidence) */}
              <div className="space-y-2">
                <p className="text-[11px] font-bold text-charcoal flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5 text-ggreen-dark" aria-hidden="true" />
                  Extracted Facts — Verbatim Source ({selectedFacts.length})
                </p>
                {selectedFacts.length === 0 ? (
                  <div className="rounded-xl bg-surface border border-line p-3 text-xs text-muted">
                    No supporting evidence excerpts linked. FormSaathi AI never invents values for missing requirements.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {selectedFacts.map((fact) => (
                      <div
                        key={fact.id}
                        className="rounded-xl bg-surface border border-line p-3 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <span className="font-bold text-charcoal">{fact.normalizedValue}</span>
                            <span className="text-muted">
                              {" "}
                              · {fact.confidence.replace("_", " ")}
                            </span>
                          </div>
                          <span
                            className={`inline-flex items-center gap-1 text-[10px] font-semibold shrink-0 ${
                              fact.citationVerifiedInSource ? "text-ggreen-dark" : "text-gred-dark"
                            }`}
                          >
                            <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                            {fact.citationVerifiedInSource ? "Exact match" : "Unverified"}
                          </span>
                        </div>
                        <SourcePageHighlight
                          doc={run.documents.find((d) => d.id === fact.source.documentId)}
                          pageNumber={fact.source.pageNumber}
                          excerpt={fact.source.excerpt}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* SUBSECTION 3: User-Confirmed Decisions */}
              {userConfirmedFindings.length > 0 && (
                <div className="space-y-2 pt-1 border-t border-line">
                  <p className="text-[11px] font-bold text-ggreen-dark flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    User-Confirmed Decisions ({userConfirmedFindings.length})
                  </p>
                  {userConfirmedFindings.map((fd) => (
                    <div
                      key={fd.id}
                      className="rounded-xl border p-3 space-y-1 text-xs bg-ggreen-soft border-ggreen/35"
                    >
                      <p className="font-bold text-charcoal">{fd.title}</p>
                      <p className="text-[11px] font-semibold text-ggreen-dark">
                        Confirmed: {fd.userResolution}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* Open Human Review Items */}
              {openFindings.length > 0 && (
                <div className="space-y-2 pt-1 border-t border-line">
                  <p className="text-[11px] font-bold text-gred-dark">
                    Human Review Required ({openFindings.length})
                  </p>
                  {openFindings.map((fd) => (
                    <div
                      key={fd.id}
                      className="rounded-xl border p-3 space-y-2 text-xs bg-gred-soft border-gred/30"
                    >
                      <p className="font-bold text-charcoal">{fd.title}</p>
                      <p className="text-ink leading-snug">{fd.description}</p>
                      <div className="space-y-2 pt-1">
                        <p className="text-[11px] font-medium text-charcoal">
                          {fd.clarificationPrompt}
                        </p>
                        {fd.options && fd.options.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {fd.options.map((opt) => (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => onResolveFinding(fd.id, opt)}
                                className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-canvas border border-line hover:border-gblue-dark text-charcoal cursor-pointer transition-colors"
                              >
                                {opt}
                              </button>
                            ))}
                          </div>
                        )}
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={customNote}
                            onChange={(e) => setCustomNote(e.target.value)}
                            placeholder="Or record your own clarification note…"
                            className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-canvas border border-line text-[11px] text-charcoal outline-none focus:border-gblue-dark"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const note =
                                customNote.trim() ||
                                "Acknowledged for manual correction before submission";
                              onResolveFinding(fd.id, note);
                              setCustomNote("");
                            }}
                            className="px-3 py-1.5 rounded-lg text-[11px] font-semibold text-white bg-gblue-dark hover:bg-gblue-deep cursor-pointer shrink-0"
                          >
                            Record
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
