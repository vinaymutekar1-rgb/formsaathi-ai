import { useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  User,
  UserCheck,
  X,
} from "lucide-react";
import { useAuth } from "../lib/AuthContext";
import {
  formatAuthError,
  isFatalResetConfigError,
  isProviderDisabledError,
} from "../lib/firebase";
import type { ThemePreference } from "../lib/theme";
import type { SupportedLanguage } from "../types/form";
import { VerifyEmailNotice } from "./auth/VerifyEmailNotice";
import { BrandMark } from "./BrandMark";
import { AuthHeroIllustration } from "./FormSaathiIllustrations";
import { ThemeSwitcher } from "./ThemeSwitcher";
import { AmbientParticles } from "./world/AmbientParticles";
import { AnimatedBackground } from "./world/AnimatedBackground";

type AuthPanelMode = "signin" | "register" | "forgot" | "verify";

interface AuthScreenProps {
  theme: ThemePreference;
  language: SupportedLanguage;
  accessibilityMode: boolean;
  initialMode?: AuthPanelMode;
  allowClose?: boolean;
  onChangeTheme: (next: ThemePreference) => void;
  onContinueAsGuest: () => void;
  onAuthenticated: () => void;
  onClose?: () => void;
}

export function AuthScreen({
  theme,
  language,
  accessibilityMode,
  initialMode = "signin",
  allowClose = false,
  onChangeTheme,
  onContinueAsGuest,
  onAuthenticated,
  onClose,
}: AuthScreenProps) {
  const {
    isConfigured,
    missingEnvVars,
    signInEmail,
    createAccountEmail,
    signInGoogle,
    requestPasswordReset,
    resendVerification,
    checkVerification,
    signOut,
  } = useAuth();

  const [mode, setMode] = useState<AuthPanelMode>(initialMode);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [rememberDevice, setRememberDevice] = useState(true);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [providerHint, setProviderHint] = useState<"password" | "google" | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [pendingVerifyEmail, setPendingVerifyEmail] = useState("");

  const switchMode = (next: AuthPanelMode) => {
    setMode(next);
    setErrorMsg(null);
    setInfoMsg(null);
    setProviderHint(null);
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setProviderHint(null);

    if (!isConfigured) {
      setErrorMsg("Authentication provider is not configured yet. You can continue as a guest right now.");
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }
    if (!password) {
      setErrorMsg("Please enter your password.");
      return;
    }

    setSubmitting(true);
    try {
      await signInEmail(email, password, rememberDevice);
      onAuthenticated();
    } catch (err) {
      setProviderHint(isProviderDisabledError(err) ? "password" : null);
      setErrorMsg(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setProviderHint(null);

    if (!isConfigured) {
      setErrorMsg("Authentication provider is not configured yet. You can continue as a guest right now.");
      return;
    }
    if (!displayName.trim() || displayName.trim().length < 2) {
      setErrorMsg("Please enter your display name (at least 2 characters).");
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setErrorMsg("Use at least 8 characters with both letters and numbers.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }
    if (!acceptedTerms) {
      setErrorMsg("Please confirm you agree to the privacy and terms notice.");
      return;
    }

    setSubmitting(true);
    try {
      await createAccountEmail({
        displayName,
        email,
        password,
        rememberDevice,
        themePreference: theme,
        preferredLanguage: language,
        accessibilityMode,
      });
      setPendingVerifyEmail(email.trim());
      setMode("verify");
    } catch (err) {
      setProviderHint(isProviderDisabledError(err) ? "password" : null);
      setErrorMsg(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!isConfigured) {
      setErrorMsg("Authentication provider is not configured yet.");
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }

    setSubmitting(true);
    try {
      await requestPasswordReset(email);
      setInfoMsg(
        "If an account exists for that email address, a password recovery link has been sent. Please check your inbox and spam folder."
      );
    } catch (err) {
      if (isFatalResetConfigError(err)) {
        setProviderHint(isProviderDisabledError(err) ? "password" : null);
        setErrorMsg(formatAuthError(err));
      } else {
        // Intentionally swallow enumeration clues so we never confirm whether an email exists.
        setInfoMsg(
          "If an account exists for that email address, a password recovery link has been sent. Please check your inbox and spam folder."
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setProviderHint(null);
    if (!isConfigured) {
      setErrorMsg("Authentication provider is not configured yet.");
      return;
    }
    setSubmitting(true);
    try {
      await signInGoogle(rememberDevice);
      onAuthenticated();
    } catch (err) {
      setProviderHint(isProviderDisabledError(err) ? "google" : null);
      setErrorMsg(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-app-bg flex flex-col lg:flex-row overflow-x-clip">
      {/* Left Branded Editorial Stage */}
      <section className="relative lg:w-[50%] xl:w-[52%] fs-auth-stage text-white px-6 py-8 sm:px-10 sm:py-12 lg:px-12 lg:py-14 flex flex-col justify-between overflow-hidden">
        <div className="absolute top-0 inset-x-0 h-[3px] fs-spectrum-bar pointer-events-none z-20" aria-hidden="true" />
        <div className="absolute inset-0 fs-grid-overlay opacity-70 pointer-events-none" aria-hidden="true" />
        <div
          className="absolute -top-24 -right-24 w-80 h-80 rounded-full opacity-35 blur-3xl pointer-events-none animate-fs-aurora"
          style={{ background: "#FBBC04" }}
          aria-hidden="true"
        />
        <div
          className="absolute -bottom-28 -left-20 w-80 h-80 rounded-full opacity-35 blur-3xl pointer-events-none animate-fs-aurora"
          style={{ background: "#EA4335", animationDelay: "-5s" }}
          aria-hidden="true"
        />
        <div
          className="absolute top-[38%] -right-12 w-56 h-56 rounded-full opacity-25 blur-3xl pointer-events-none fs-orb-drift-b"
          style={{ background: "#34A853" }}
          aria-hidden="true"
        />
        <AmbientParticles
          colors={["#FDD663", "#81C995", "#AECBFA", "#F28B82"]}
          count={26}
          links
          speed={0.22}
          isDark
          className="absolute inset-0 w-full h-full pointer-events-none"
        />

        {/* Brand Header — Preserves exact FormSaathi AI BrandMark unchanged */}
        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandMark className="w-9 h-9 shrink-0" />
            <div>
              <span className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
                FormSaathi <span className="text-[#FDD663]">AI</span>
              </span>
              <p className="text-[11px] text-white/75 leading-tight">
                Your Personal Document Intelligence Agent
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {allowClose && onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close sign in screen"
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Center Narrative + Custom Abstract Illustration */}
        <div className="relative z-10 my-8 lg:my-6 space-y-6">
          <div className="space-y-3 max-w-lg">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#FDD663]">
              Intelligent assistance made approachable
            </p>
            <h1 className="font-display text-[clamp(1.75rem,3.1vw,2.75rem)] font-bold leading-[1.12] tracking-tight text-white">
              Understand complex forms and letters without the stress.
            </h1>
            <p className="text-sm sm:text-[15px] text-white/80 leading-relaxed">
              Analyze PDFs and scanned pages, review key clauses, plan your application checklist, and prepare private exports in English, Hindi, or Marathi.
            </p>
          </div>

          <div className="flex justify-center lg:justify-start">
            <AuthHeroIllustration className="w-[260px] sm:w-[320px] lg:w-[350px] h-auto" />
          </div>
        </div>

        {/* Privacy-first Guarantees */}
        <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-white/15 text-xs">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#81C995] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-white">Guest-First Access</p>
              <p className="text-white/70 text-[11px] leading-snug">No login required for core tools.</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-[#AECBFA] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-white">Documents Stay Local</p>
              <p className="text-white/70 text-[11px] leading-snug">Never auto-uploaded to accounts.</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <UserCheck className="w-4 h-4 text-[#FDD663] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-white">Optional Sync</p>
              <p className="text-white/70 text-[11px] leading-snug">Opt-in metadata only when signed in.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Right Authentication & Guest Panel */}
      <section className="relative flex-1 flex flex-col justify-between px-4 py-6 sm:px-8 sm:py-10 lg:px-12 lg:py-10 overflow-hidden">
        <AnimatedBackground scene="auth" intensity="rich" mode="absolute" />
        <div className="relative z-10 flex items-center justify-end gap-2 mb-4">
          <ThemeSwitcher value={theme} onChange={onChangeTheme} variant="compact" />
        </div>

        <div className="relative z-10 w-full max-w-[440px] mx-auto my-auto space-y-5 animate-fs-in">
          {/* Card Header + Mode Tabs */}
          <div className="relative overflow-hidden rounded-3xl bg-canvas border border-line m3-elev-2 p-5 sm:p-7 space-y-5">
            <div className="absolute top-0 inset-x-0 h-[3px] fs-spectrum-bar pointer-events-none" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-xl sm:text-2xl font-bold text-charcoal tracking-tight">
                {mode === "signin"
                  ? "Welcome back"
                  : mode === "register"
                  ? "Create your optional account"
                  : mode === "verify"
                  ? "Check your inbox"
                  : "Reset your password"}
              </h2>
              <p className="text-xs sm:text-sm text-muted leading-relaxed">
                {mode === "signin"
                  ? "Sign in to access your profile, preferences, and optional synced history."
                  : mode === "register"
                  ? "Minimal details only — no phone number, address, or date of birth required."
                  : mode === "verify"
                  ? "Confirm your email address so your account is marked verified."
                  : "Enter your email address and we’ll send recovery instructions if an account matches."}
              </p>
            </div>

            {/* Smooth Segmented Mode Switcher */}
            {mode !== "forgot" && mode !== "verify" && (
              <div
                role="tablist"
                aria-label="Authentication mode"
                className="grid grid-cols-2 p-1 rounded-2xl bg-surface border border-line"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "signin"}
                  onClick={() => switchMode("signin")}
                  className={`py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    mode === "signin"
                      ? "bg-canvas text-gblue-deep m3-elev-1"
                      : "text-muted hover:text-charcoal"
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "register"}
                  onClick={() => switchMode("register")}
                  className={`py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    mode === "register"
                      ? "bg-canvas text-gblue-deep m3-elev-1"
                      : "text-muted hover:text-charcoal"
                  }`}
                >
                  Create Account
                </button>
              </div>
            )}

            {/* Status Banners */}
            {!isConfigured && (
              <div className="rounded-xl bg-gyellow-soft border border-gyellow/30 p-3 text-xs text-gyellow-dark flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold">Firebase Authentication setup required</p>
                  <p className="leading-snug">
                    Configure{" "}
                    <code className="font-mono text-[11px]">
                      {missingEnvVars.length > 0
                        ? missingEnvVars.join(", ")
                        : "VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_APP_ID"}
                    </code>{" "}
                    or connect Firebase in your project settings. You can continue in Guest Mode below.
                  </p>
                </div>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl bg-gred-soft border border-gred/30 p-3 text-xs text-gred-dark flex items-start gap-2 animate-fs-in"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="leading-snug">{errorMsg}</p>
                  {providerHint && (
                    <p className="text-[11px] opacity-90 leading-snug">
                      Setup note: In Firebase Console, open{" "}
                      <strong>Authentication → Sign-in method</strong> and enable{" "}
                      <strong>
                        {providerHint === "google" ? "Google" : "Email/Password"}
                      </strong>{" "}
                      to activate this sign-in option.
                    </p>
                  )}
                </div>
              </div>
            )}

            {infoMsg && (
              <div
                role="status"
                className="rounded-xl bg-ggreen-soft border border-ggreen/30 p-3 text-xs text-ggreen-dark flex items-start gap-2 animate-fs-in"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <p className="leading-snug">{infoMsg}</p>
              </div>
            )}

            {/* SIGN IN FORM */}
            {mode === "signin" && (
              <form onSubmit={handleSignIn} className="space-y-3.5" noValidate>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-charcoal">Email address</span>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-surface border border-line text-sm text-charcoal placeholder:text-muted focus:border-gblue-dark focus:bg-canvas outline-none transition-colors"
                    />
                  </div>
                </label>

                <label className="block space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-charcoal">Password</span>
                    <button
                      type="button"
                      onClick={() => switchMode("forgot")}
                      className="text-[11px] font-semibold text-gblue-dark hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-surface border border-line text-sm text-charcoal placeholder:text-muted focus:border-gblue-dark focus:bg-canvas outline-none transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-muted hover:text-charcoal absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </label>

                <label className="flex items-center gap-2 text-xs text-ink cursor-pointer select-none pt-0.5">
                  <input
                    type="checkbox"
                    checked={rememberDevice}
                    onChange={(e) => setRememberDevice(e.target.checked)}
                    className="w-4 h-4 rounded accent-[var(--fs-gblue-btn)]"
                  />
                  Remember this device securely
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 min-h-[44px] rounded-xl text-sm font-semibold fs-btn-gradient disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
                >
                  {submitting ? "Signing in…" : "Sign In"}
                  {!submitting && <ArrowRight className="w-4 h-4" />}
                </button>
              </form>
            )}

            {/* CREATE ACCOUNT FORM */}
            {mode === "register" && (
              <form onSubmit={handleRegister} className="space-y-3.5" noValidate>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-charcoal">Display name</span>
                  <div className="relative">
                    <User className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      autoComplete="name"
                      maxLength={80}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Your name"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-surface border border-line text-sm text-charcoal placeholder:text-muted focus:border-gblue-dark focus:bg-canvas outline-none transition-colors"
                    />
                  </div>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-charcoal">Email address</span>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-surface border border-line text-sm text-charcoal placeholder:text-muted focus:border-gblue-dark focus:bg-canvas outline-none transition-colors"
                    />
                  </div>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-charcoal">Password</span>
                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Min 8 chars"
                        className="w-full pl-3.5 pr-9 py-2.5 rounded-xl bg-surface border border-line text-sm text-charcoal placeholder:text-muted focus:border-gblue-dark focus:bg-canvas outline-none transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="w-7 h-7 flex items-center justify-center text-muted hover:text-charcoal absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-charcoal">Confirm password</span>
                    <div className="relative">
                      <input
                        type={showConfirm ? "text" : "password"}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter"
                        className="w-full pl-3.5 pr-9 py-2.5 rounded-xl bg-surface border border-line text-sm text-charcoal placeholder:text-muted focus:border-gblue-dark focus:bg-canvas outline-none transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirm((v) => !v)}
                        aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
                        className="w-7 h-7 flex items-center justify-center text-muted hover:text-charcoal absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
                      >
                        {showConfirm ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </label>
                </div>

                <label className="flex items-start gap-2 text-[11.5px] text-ink cursor-pointer select-none leading-snug pt-0.5">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    className="w-4 h-4 mt-0.5 rounded accent-[var(--fs-gblue-btn)] shrink-0"
                  />
                  <span>
                    I understand documents stay local by default and agree to the FormSaathi AI local-first privacy & terms notice.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 min-h-[44px] rounded-xl text-sm font-semibold fs-btn-gradient disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
                >
                  {submitting ? "Creating account…" : "Create Account"}
                  {!submitting && <ArrowRight className="w-4 h-4" />}
                </button>
              </form>
            )}

            {/* FORGOT PASSWORD FORM */}
            {mode === "forgot" && (
              <form onSubmit={handleForgotPassword} className="space-y-4" noValidate>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-charcoal">Email address</span>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-surface border border-line text-sm text-charcoal placeholder:text-muted focus:border-gblue-dark focus:bg-canvas outline-none transition-colors"
                    />
                  </div>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 min-h-[44px] rounded-xl text-sm font-semibold fs-btn-gradient disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? "Sending link…" : "Send Password Reset Link"}
                </button>

                <button
                  type="button"
                  onClick={() => switchMode("signin")}
                  className="w-full py-2 text-xs font-semibold text-gblue-dark hover:underline cursor-pointer"
                >
                  Back to Sign In
                </button>
              </form>
            )}

            {/* VERIFICATION PENDING VIEW */}
            {mode === "verify" && (
              <VerifyEmailNotice
                email={pendingVerifyEmail || email.trim()}
                onCheckVerification={checkVerification}
                onResendVerification={resendVerification}
                onContinue={onAuthenticated}
                onSignOut={async () => {
                  await signOut();
                  setPendingVerifyEmail("");
                  switchMode("signin");
                }}
              />
            )}

            {/* Optional Provider Sign-In (Neutral icon — no Google logo per brand rules) */}
            {mode !== "forgot" && mode !== "verify" && isConfigured && (
              <div className="space-y-3 pt-1">
                <div className="flex items-center gap-3 text-[11px] text-muted">
                  <div className="flex-1 h-px bg-line" />
                  <span>or</span>
                  <div className="flex-1 h-px bg-line" />
                </div>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleGoogleSignIn}
                  className="w-full py-2.5 min-h-[44px] px-4 rounded-xl bg-surface hover:bg-surface-container border border-line text-sm font-semibold text-charcoal transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <KeyRound className="w-4 h-4 text-gblue-dark shrink-0" aria-hidden="true" />
                  Continue with Google Account
                </button>
              </div>
            )}
          </div>

          {/* Equally Prominent Continue as Guest Card */}
          <button
            type="button"
            onClick={onContinueAsGuest}
            className="w-full rounded-2xl bg-canvas hover:bg-surface border-2 border-line hover:border-gblue-dark p-4 flex items-center justify-between gap-3 transition-all cursor-pointer m3-elev-1 text-left group"
          >
            <div className="min-w-0">
              <p className="text-sm font-bold text-charcoal group-hover:text-gblue-deep transition-colors">
                Continue as Guest
              </p>
              <p className="text-xs text-muted leading-snug">
                Full local access — analyze documents, use Mission Control, and save history on this device.
              </p>
            </div>
            <span className="w-9 h-9 rounded-xl bg-gblue-soft text-gblue-dark flex items-center justify-center shrink-0 group-hover:translate-x-0.5 transition-transform">
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </span>
          </button>
        </div>

        <p className="relative z-10 text-center text-[11px] text-muted mt-6">
          Independent platform · Local-first by default · Never submits forms externally
        </p>
      </section>
    </div>
  );
}
