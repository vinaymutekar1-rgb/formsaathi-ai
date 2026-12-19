import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Loader2,
  MessageSquareText,
  RotateCcw,
  Send,
  X,
} from "lucide-react";
import type {
  ChatMessage,
  CopilotGroundingSource,
  ExtractedForm,
  FormField,
  SupportedLanguage,
} from "../types/form";
import { isOfferDocument } from "../types/form";

interface AssistantDrawerProps {
  open: boolean;
  language: SupportedLanguage;
  form: ExtractedForm | null;
  activeField: FormField | null;
  messages: ChatMessage[];
  isSending: boolean;
  error: string | null;
  onToggleOpen: () => void;
  onSendMessage: (text: string) => void;
  onClearChat: () => void;
}

const SOURCE_BADGES: Record<
  CopilotGroundingSource["sourceType"],
  { label: string; className: string }
> = {
  document_verified: { label: "Doc Verified", className: "bg-ggreen-soft text-ggreen-dark" },
  user_supplied: { label: "User Input", className: "bg-gblue-soft text-gblue-deep" },
  memory_vault: { label: "Memory Vault", className: "bg-surface-high text-charcoal" },
  ai_suggestion: { label: "AI Suggestion", className: "bg-gyellow-soft text-gyellow-dark" },
  missing_uncertain: { label: "Uncertain / Missing", className: "bg-gred-soft text-gred-dark" },
};

const QUICK_PROMPTS: Record<SupportedLanguage, string[]> = {
  en: [
    "Explain this field in simple words",
    "What documents should I keep ready?",
    "Give me a checklist of remaining work",
  ],
  hi: [
    "इस फ़ील्ड को सरल शब्दों में समझाएँ",
    "मुझे कौन से दस्तावेज़ तैयार रखने चाहिए?",
    "बाकी बचे कामों की चेकलिस्ट दें",
  ],
  mr: [
    "हा रकाना सोप्या शब्दांत समजावून सांगा",
    "मी कोणती कागदपत्रे तयार ठेवावीत?",
    "उर्वरित कामांची चेकलिस्ट द्या",
  ],
};

const DRAWER_COPY: Record<
  SupportedLanguage,
  {
    fabLabel: string;
    title: string;
    subtitle: string;
    emptyTitle: string;
    emptyBody: string;
    placeholder: string;
    clearChat: string;
    disclaimer: string;
  }
> = {
  en: {
    fabLabel: "Copilot",
    title: "FormSaathi Copilot",
    subtitle: "Evidence-grounded help in English",
    emptyTitle: "Ask anything grounded in your document",
    emptyBody:
      "Copilot clearly labels verified document facts, user inputs, Memory Vault matches, AI suggestions, and missing details. It never silently fills fields.",
    placeholder: "Ask about a field, detail, or checklist…",
    clearChat: "Clear chat",
    disclaimer: "FormSaathi AI · Session-only · Never submits externally",
  },
  hi: {
    fabLabel: "कोपायलट",
    title: "FormSaathi कोपायलट",
    subtitle: "साक्ष्य-आधारित हिन्दी मार्गदर्शन",
    emptyTitle: "अपने दस्तावेज़ के बारे में कुछ भी पूछें",
    emptyBody:
      "कोपायलट सत्यापित दस्तावेज़ तथ्यों, आपके उत्तरों, Memory Vault और AI सुझावों को अलग-अलग लेबल करता है।",
    placeholder: "किसी फ़ील्ड, तारीख़ या चेकलिस्ट के बारे में पूछें…",
    clearChat: "चैट साफ़ करें",
    disclaimer: "FormSaathi AI · केवल इस सत्र के लिए",
  },
  mr: {
    fabLabel: "कोपायलट",
    title: "FormSaathi कोपायलट",
    subtitle: "पुराव्यावर आधारित मराठी मार्गदर्शन",
    emptyTitle: "तुमच्या दस्तऐवजाबद्दल काहीही विचारा",
    emptyBody:
      "कोपायलट दस्तऐवजातील पुरावे, तुमची माहिती, Memory Vault आणि AI सूचना स्पष्टपणे वेगळे दाखवतो.",
    placeholder: "रकाना, तारीख किंवा चेकलिस्टबद्दल विचारा…",
    clearChat: "चॅट साफ करा",
    disclaimer: "FormSaathi AI · फक्त या सत्रापुरती चॅट",
  },
};

export function AssistantDrawer({
  open,
  language,
  form,
  activeField,
  messages,
  isSending,
  error,
  onToggleOpen,
  onSendMessage,
  onClearChat,
}: AssistantDrawerProps) {
  const copy = DRAWER_COPY[language];
  const [draft, setDraft] = useState("");
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
      inputRef.current?.focus();
    }
  }, [open, messages.length, isSending]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onToggleOpen();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onToggleOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || isSending) return;
    setDraft("");
    onSendMessage(trimmed);
  };

  const offerPrompts =
    language === "hi"
      ? [
          "इस ऑफ़र लेटर में क्या मुख्य शर्तें हैं?",
          "मुझे HR से कौन से प्रश्न पूछने चाहिए?",
          "वेतन विवरण कहाँ लिखा है?",
        ]
      : language === "mr"
      ? [
          "या ऑफर लेटरमधील मुख्य अटी कोणत्या आहेत?",
          "मी HR ला कोणते प्रश्न विचारावेत?",
          "पगाराचा तपशील कोठे दिला आहे?",
        ]
      : [
          "Where are the key terms and deadlines?",
          "What questions should I ask HR?",
          "Give me a simpler summary of obligations",
        ];

  // Copilot is always accessible via the sticky header button (and mobile bottom nav / inline page actions)
  // so no floating FAB ever obscures cards, form fields, buttons, dialogs, or mobile bottom navigation.
  if (!open) return null;

  return (
    <div className="no-print">
      {/* Subtle click-outside backdrop on mobile/tablet so the active Copilot drawer stays focused */}
      <div
        className="fixed inset-0 z-40 bg-scrim backdrop-blur-[1px] sm:bg-transparent sm:backdrop-blur-none sm:pointer-events-none"
        onClick={onToggleOpen}
        aria-hidden="true"
      />

      <section
        role="dialog"
        aria-label={copy.title}
        aria-modal="false"
        className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] sm:inset-x-auto sm:right-5 sm:bottom-5 z-50 w-auto sm:w-[400px] lg:w-[420px] h-[min(560px,calc(100dvh-5rem-env(safe-area-inset-bottom)))] sm:h-[min(580px,calc(100dvh-5.5rem))] bg-canvas border border-line rounded-3xl m3-elev-3 flex flex-col overflow-hidden animate-fs-drawer"
      >
        {/* Header */}
        <div className="px-5 py-4 bg-surface border-b border-line flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-gblue-soft flex items-center justify-center shrink-0">
              <MessageSquareText className="w-4 h-4 text-gblue-dark" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-charcoal truncate">{copy.title}</h2>
              <p className="text-[11px] text-muted truncate">
                {activeField ? `Focused: ${activeField.label}` : copy.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={onClearChat}
                title={copy.clearChat}
                aria-label={copy.clearChat}
                className="p-2 rounded-full text-muted hover:text-charcoal hover:bg-surface-container transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onToggleOpen}
              aria-label="Close Copilot"
              className="p-2 rounded-full text-muted hover:text-charcoal hover:bg-surface-container transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Messages Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-canvas">
          {messages.length === 0 ? (
            <div className="space-y-4 py-2">
              <div className="rounded-2xl bg-surface p-4 space-y-1.5">
                <p className="text-sm font-semibold text-charcoal">{copy.emptyTitle}</p>
                <p className="text-xs text-ink leading-relaxed">{copy.emptyBody}</p>
                {form && (
                  <p className="text-[11px] text-gblue-dark font-medium pt-1">
                    Context: {form.formTitle} ({form.documentTypeLabel})
                  </p>
                )}
              </div>

              <div className="space-y-2">
                {(isOfferDocument(form?.documentType) ? offerPrompts : QUICK_PROMPTS[language]).map(
                  (prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={isSending}
                      onClick={() => onSendMessage(prompt)}
                      className="w-full text-left px-3.5 py-2.5 text-xs font-medium text-ink bg-canvas border border-line rounded-2xl hover:bg-gblue-soft/60 hover:border-gblue/40 hover:text-gblue-deep transition-colors cursor-pointer"
                    >
                      {prompt}
                    </button>
                  )
                )}
              </div>
            </div>
          ) : (
            <>
              {messages.map((msg) => {
                const isUser = msg.role === "user";
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? "items-end" : "items-start"} gap-1.5`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap ${
                        isUser
                          ? "bg-gblue-dark text-white rounded-br-md"
                          : "bg-surface-container text-charcoal rounded-bl-md"
                      }`}
                    >
                      {msg.text}
                    </div>

                    {!isUser && msg.groundingSources && msg.groundingSources.length > 0 && (
                      <div className="max-w-[88%] space-y-1">
                        <div className="flex flex-wrap gap-1">
                          {msg.groundingSources.map((src, i) => {
                            const badge = SOURCE_BADGES[src.sourceType] ?? SOURCE_BADGES.ai_suggestion;
                            return (
                              <span
                                key={i}
                                title={src.excerpt || src.label}
                                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${badge.className}`}
                              >
                                {badge.label}: {src.label}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {isSending && (
                <div className="flex justify-start">
                  <div className="bg-surface-container text-muted rounded-2xl rounded-bl-md px-3.5 py-2.5 inline-flex items-center gap-2 text-xs">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-gblue-dark" />
                    Grounding response…
                  </div>
                </div>
              )}
            </>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-2xl bg-gred-soft border border-gred/25 px-3.5 py-2.5 flex items-start gap-2 text-xs text-gred-dark"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div ref={scrollEndRef} />
        </div>

        {/* Input Footer */}
        <div className="px-3.5 py-3 bg-surface border-t border-line space-y-2">
          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={copy.placeholder}
              maxLength={1200}
              className="flex-1 min-w-0 rounded-full bg-canvas border border-line-strong px-4 py-2 text-xs sm:text-sm text-charcoal placeholder:text-muted focus:border-gblue-dark"
            />
            <button
              type="submit"
              disabled={!draft.trim() || isSending}
              aria-label="Send message to Copilot"
              className="w-9 h-9 rounded-full bg-gblue-dark text-white hover:bg-gblue-deep transition-colors flex items-center justify-center shrink-0 cursor-pointer disabled:bg-surface-high disabled:text-muted disabled:cursor-not-allowed"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
          <p className="text-[10px] text-muted text-center">{copy.disclaimer}</p>
        </div>
      </section>
    </div>
  );
}
