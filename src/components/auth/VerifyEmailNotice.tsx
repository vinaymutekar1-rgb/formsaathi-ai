import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  LogOut,
  MailCheck,
  RefreshCw,
} from "lucide-react";
import { formatAuthError } from "../../lib/firebase";

const RESEND_COOLDOWN_SECONDS = 60;

interface VerifyEmailNoticeProps {
  email: string;
  onCheckVerification: () => Promise<boolean>;
  onResendVerification: () => Promise<void>;
  onContinue: () => void;
  onSignOut: () => Promise<void>;
}

export function VerifyEmailNotice({
  email,
  onCheckVerification,
  onResendVerification,
  onContinue,
  onSignOut,
}: VerifyEmailNoticeProps) {
  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECONDS);
  const [verified, setVerified] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const handleRefresh = async () => {
    setChecking(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const ok = await onCheckVerification();
      setVerified(ok);
      if (ok) {
        setStatusMsg("Email verified! Your account is ready to use.");
      } else {
        setStatusMsg(
          "Your email is not marked as verified yet. Open the link in your inbox (and spam folder), then check again."
        );
      }
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setChecking(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0) return;
    setResending(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await onResendVerification();
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setStatusMsg("A fresh verification email has been sent. Please check your inbox.");
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="space-y-4 animate-fs-in">
      <div className="flex items-start gap-3 rounded-2xl bg-gblue-soft border border-gblue/25 p-4">
        <span className="w-10 h-10 rounded-xl bg-canvas border border-line flex items-center justify-center shrink-0">
          {verified ? (
            <CheckCircle2 className="w-5 h-5 text-ggreen-dark" aria-hidden="true" />
          ) : (
            <MailCheck className="w-5 h-5 text-gblue-dark" aria-hidden="true" />
          )}
        </span>
        <div className="min-w-0 space-y-1">
          <h3 className="text-sm font-bold text-charcoal">
            {verified ? "Email verified" : "Verify your email address"}
          </h3>
          <p className="text-xs text-ink leading-relaxed">
            {verified ? (
              <>
                <strong>{email}</strong> has been confirmed by Firebase Authentication.
              </>
            ) : (
              <>
                We sent a verification link to <strong className="break-all">{email}</strong>. Click the link in that email, then refresh your status below.
              </>
            )}
          </p>
        </div>
      </div>

      {statusMsg && (
        <div
          role="status"
          className={`rounded-xl border p-3 text-xs flex items-start gap-2 ${
            verified
              ? "bg-ggreen-soft border-ggreen/30 text-ggreen-dark"
              : "bg-surface border-line text-ink"
          }`}
        >
          {verified ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <MailCheck className="w-4 h-4 shrink-0 mt-0.5 text-gblue-dark" aria-hidden="true" />
          )}
          <span className="leading-snug">{statusMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl bg-gred-soft border border-gred/30 p-3 text-xs text-gred-dark flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span className="leading-snug">{errorMsg}</span>
        </div>
      )}

      {!verified && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={checking}
            onClick={() => void handleRefresh()}
            className="w-full py-2.5 min-h-[42px] px-3 rounded-xl text-xs font-semibold fs-btn-gradient disabled:opacity-60 cursor-pointer inline-flex items-center justify-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checking ? "animate-spin" : ""}`} aria-hidden="true" />
            {checking ? "Checking…" : "I've verified — Check"}
          </button>

          <button
            type="button"
            disabled={resending || cooldown > 0}
            onClick={() => void handleResend()}
            className="w-full py-2.5 min-h-[42px] px-3 rounded-xl text-xs font-semibold bg-surface hover:bg-surface-container border border-line text-charcoal disabled:opacity-60 cursor-pointer inline-flex items-center justify-center gap-1.5"
          >
            {resending
              ? "Sending…"
              : cooldown > 0
              ? `Resend in ${cooldown}s`
              : "Resend email"}
          </button>
        </div>
      )}

      <div className="space-y-2 pt-1">
        <button
          type="button"
          onClick={onContinue}
          className={`w-full py-2.5 min-h-[42px] px-4 rounded-xl text-xs font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5 transition-colors ${
            verified
              ? "fs-btn-gradient"
              : "bg-surface hover:bg-surface-container border border-line text-charcoal"
          }`}
        >
          {verified ? "Continue to FormSaathi AI" : "Continue to workspace (email still unverified)"}
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => void onSignOut()}
          className="w-full py-2 text-xs font-semibold text-muted hover:text-gred-dark cursor-pointer inline-flex items-center justify-center gap-1.5"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          Sign out and use a different account
        </button>
      </div>
    </div>
  );
}
