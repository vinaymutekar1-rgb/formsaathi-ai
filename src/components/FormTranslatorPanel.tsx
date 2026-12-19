import { useState } from "react";
import { AlertCircle, Languages, Loader2, MessageSquareText } from "lucide-react";
import { translateFormTerms } from "../lib/api";
import type {
  ExtractedForm,
  FormTranslatorResult,
  SupportedLanguage,
} from "../types/form";

interface FormTranslatorPanelProps {
  doc: ExtractedForm;
  language: SupportedLanguage;
  onChangeLanguage: (lang: SupportedLanguage) => void;
  onAskCopilot?: (prompt: string) => void;
}

const LANG_LABEL: Record<SupportedLanguage, string> = {
  en: "English",
  hi: "हिन्दी (Hindi)",
  mr: "मराठी (Marathi)",
};

export function FormTranslatorPanel({
  doc,
  language,
  onChangeLanguage,
  onAskCopilot,
}: FormTranslatorPanelProps) {
  const [customTerm, setCustomTerm] = useState("");
  const [result, setResult] = useState<FormTranslatorResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runTranslate = async (targetLang: SupportedLanguage = language) => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await translateFormTerms({
        targetLanguage: targetLang,
        documentTitle: doc.formTitle,
        documentType: doc.documentType,
        instructionsText: `${doc.summary}\n${doc.warnings.join("\n")}`,
        fields: doc.fields.map((f) => ({
          id: f.id,
          label: f.label,
          originalInstruction: f.originalInstruction,
        })),
        customTerm: customTerm.trim(),
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not translate content.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-charcoal flex items-center gap-2">
            <Languages className="w-4 h-4 text-gblue-dark" aria-hidden="true" />
            FormSaathi Form Translator
          </h3>
          <p className="text-xs text-muted mt-0.5">
            Translates instructions & difficult terminology while keeping original field labels intact.
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-surface-container rounded-full p-0.5">
          {(["en", "hi", "mr"] as const).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => {
                onChangeLanguage(code);
                if (result) void runTranslate(code);
              }}
              className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer ${
                language === code
                  ? "bg-canvas text-gblue-dark m3-elev-1"
                  : "text-ink"
              }`}
            >
              {code.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Custom term or instruction explainer */}
      <div className="rounded-2xl bg-surface p-4 flex flex-col sm:flex-row gap-2.5">
        <input
          type="text"
          value={customTerm}
          onChange={(e) => setCustomTerm(e.target.value)}
          placeholder='Paste a confusing phrase (e.g., "Permanent Residential Address" or "Clawback clause")'
          className="flex-1 rounded-xl border border-line-strong px-3.5 py-2 text-xs bg-canvas text-charcoal"
        />
        <button
          type="button"
          disabled={isLoading}
          onClick={() => void runTranslate(language)}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-gblue-dark text-white hover:bg-gblue-deep cursor-pointer disabled:opacity-50 whitespace-nowrap"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Translating…
            </>
          ) : (
            <>
              <Languages className="w-3.5 h-3.5" />
              Translate to {LANG_LABEL[language]}
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="rounded-2xl bg-gred-soft px-4 py-3 text-xs text-gred-dark flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!result && !isLoading && (
        <p className="text-xs text-muted">
          Click <strong>Translate</strong> to view side-by-side original and simplified explanations in {LANG_LABEL[language]}. Original labels are never altered.
        </p>
      )}

      {result && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-gblue-soft/45 p-4 space-y-1.5 text-xs">
            <p className="font-bold text-charcoal">Translated Instructions & Summary</p>
            <p className="text-ink leading-relaxed">{result.instructionsTranslation}</p>
            <p className="text-gblue-deep pt-1">
              <strong>In simple words:</strong> {result.instructionsSimpleExplanation}
            </p>
          </div>

          {result.terminology.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-charcoal">Key Terminology Explained</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {result.terminology.map((t, i) => (
                  <div key={i} className="rounded-2xl border border-line bg-canvas p-3.5 text-xs space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-mono text-muted">Original: {t.originalTerm}</p>
                        <p className="font-bold text-charcoal">{t.translatedTerm}</p>
                      </div>
                      {onAskCopilot && (
                        <button
                          type="button"
                          onClick={() =>
                            onAskCopilot(`Explain the form term "${t.originalTerm}" simply in ${LANG_LABEL[language]} with an example.`)
                          }
                          title="Ask Copilot"
                          className="p-1.5 rounded-full text-gblue-dark hover:bg-gblue-soft cursor-pointer shrink-0"
                        >
                          <MessageSquareText className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="text-ink leading-relaxed">{t.simpleMeaning}</p>
                    {t.exampleContext && (
                      <p className="text-[11px] text-muted">Example: {t.exampleContext}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {result.fieldTranslations.length > 0 && (
            <div className="rounded-2xl border border-line overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-surface border-b border-line text-muted font-semibold">
                      <th className="px-3.5 py-2">Original Label (Preserved)</th>
                      <th className="px-3.5 py-2">Translation ({LANG_LABEL[language]})</th>
                      <th className="px-3.5 py-2">Simple Explanation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {result.fieldTranslations.map((f) => (
                      <tr key={f.fieldId}>
                        <td className="px-3.5 py-2 font-mono text-muted">{f.originalLabel}</td>
                        <td className="px-3.5 py-2 font-semibold text-charcoal">{f.translatedLabel}</td>
                        <td className="px-3.5 py-2 text-ink">{f.simpleExplanation}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <p className="text-[11px] text-muted border-t border-line pt-2">
            {result.disclaimer ||
              "AI translation assistance only — not an official certified translation. Original field labels are preserved for official submission."}
          </p>
        </div>
      )}
    </div>
  );
}
