import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Cloud,
  Download,
  Eye,
  Globe,
  HardDrive,
  History,
  KeyRound,
  Laptop,
  Lock,
  LogIn,
  LogOut,
  MailCheck,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCircle2,
} from "lucide-react";
import { useAuth } from "../lib/AuthContext";
import {
  buildAccountExportJson,
  changeUserPassword,
} from "../lib/authService";
import { verifyBackendSession } from "../lib/api";
import { triggerFileDownload } from "../lib/activityHistory";
import { formatAuthError, isFatalResetConfigError } from "../lib/firebase";
import { LANGUAGE_OPTIONS } from "../lib/i18n";
import type { ThemePreference } from "../lib/theme";
import type { ActivityRecord, ActivityStorageStats } from "../types/activity";
import type { SupportedLanguage } from "../types/form";
import { formatExactDateTime } from "./activityUi";
import { GuestMigrationModal } from "./GuestMigrationModal";
import { ThemeSwitcher } from "./ThemeSwitcher";

interface ProfileCentreViewProps {
  theme: ThemePreference;
  language: SupportedLanguage;
  accessibilityMode: boolean;
  localActivities: ActivityRecord[];
  activityStats: ActivityStorageStats;
  onChangeTheme: (next: ThemePreference) => void;
  onChangeLanguage: (next: SupportedLanguage) => void;
  onToggleAccessibility: () => void;
  onOpenAuth: (mode?: "signin" | "register") => void;
  onOpenHistory: () => void;
  onResumeActivity: (activity: ActivityRecord) => void;
  onNotify: (message: string) => void;
}

function getInitials(name?: string | null, email?: string | null): string {
  const src = (name || email || "U").trim();
  const parts = src.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return src.slice(0, 2).toUpperCase();
}

export function ProfileCentreView({
  theme,
  language,
  accessibilityMode,
  localActivities,
  activityStats,
  onChangeTheme,
  onChangeLanguage,
  onToggleAccessibility,
  onOpenAuth,
  onOpenHistory,
  onResumeActivity,
  onNotify,
}: ProfileCentreViewProps) {
  const {
    user,
    profile,
    authMode,
    currentSessionId,
    sessions,
    syncedActivities,
    hasPasswordProvider,
    hasGoogleProvider,
    activeProjectId,
    configSource,
    requestPasswordReset,
    resendVerification,
    checkVerification,
    saveDisplayName,
    syncPreferences,
    setCloudSyncOptIn,
    migrateSelectedGuestActivities,
    removeSyncedActivity,
    revokeSession,
    signOut,
    deleteAccount,
  } = useAuth();

  const isSignedIn = authMode === "authenticated" && Boolean(user && profile);

  const [nameDraft, setNameDraft] = useState(profile?.displayName ?? "");
  const [savingName, setSavingName] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [backendCheckBusy, setBackendCheckBusy] = useState(false);
  const [backendCheckResult, setBackendCheckResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [resetEmailBusy, setResetEmailBusy] = useState(false);

  useEffect(() => {
    setNameDraft(profile?.displayName ?? "");
  }, [profile?.displayName]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  // Password change state
  const [currentPwd, setCurrentPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [confirmNewPwd, setConfirmNewPwd] = useState("");
  const [pwdBusy, setPwdBusy] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdSuccess, setPwdSuccess] = useState<string | null>(null);

  // Migration modal
  const [migrationOpen, setMigrationOpen] = useState(false);

  // Delete account modal
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [actionError, setActionError] = useState<string | null>(null);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = nameDraft.trim() || profile?.displayName || "";
    if (!target) return;
    setActionError(null);
    setSavingName(true);
    try {
      await saveDisplayName(target);
      onNotify("Display name updated.");
    } catch (err) {
      setActionError(formatAuthError(err));
    } finally {
      setSavingName(false);
    }
  };

  const handlePrefTheme = (next: ThemePreference) => {
    onChangeTheme(next);
    if (isSignedIn) {
      void syncPreferences({
        themePreference: next,
        preferredLanguage: language,
        accessibilityMode,
      }).catch(() => {});
    }
  };

  const handlePrefLanguage = (next: SupportedLanguage) => {
    onChangeLanguage(next);
    if (isSignedIn) {
      void syncPreferences({
        themePreference: theme,
        preferredLanguage: next,
        accessibilityMode,
      }).catch(() => {});
    }
  };

  const handlePrefA11y = () => {
    const next = !accessibilityMode;
    onToggleAccessibility();
    if (isSignedIn) {
      void syncPreferences({
        themePreference: theme,
        preferredLanguage: language,
        accessibilityMode: next,
      }).catch(() => {});
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(null);
    setPwdSuccess(null);
    if (newPwd.length < 8 || !/[A-Za-z]/.test(newPwd) || !/\d/.test(newPwd)) {
      setPwdError("New password must be at least 8 characters with letters and numbers.");
      return;
    }
    if (newPwd !== confirmNewPwd) {
      setPwdError("New passwords do not match.");
      return;
    }
    setPwdBusy(true);
    try {
      await changeUserPassword(currentPwd, newPwd);
      setCurrentPwd("");
      setNewPwd("");
      setConfirmNewPwd("");
      setPwdSuccess("Your password has been updated securely.");
    } catch (err) {
      setPwdError(formatAuthError(err));
    } finally {
      setPwdBusy(false);
    }
  };

  const handleExportAccountData = () => {
    if (!profile) return;
    const json = buildAccountExportJson(profile, syncedActivities, sessions);
    triggerFileDownload(
      json,
      `formsaathi-account-metadata-${new Date().toISOString().slice(0, 10)}.json`,
      "application/json"
    );
    onNotify("Account metadata exported (JSON).");
  };

  const handleDeleteAccount = async () => {
    setDeleteError(null);
    if (deleteConfirmText.trim().toUpperCase() !== "DELETE") {
      setDeleteError('Please type "DELETE" to confirm account removal.');
      return;
    }
    setDeleteBusy(true);
    try {
      await deleteAccount(hasPasswordProvider ? deletePassword : undefined);
      setDeleteOpen(false);
      onNotify("Your account and remote metadata have been deleted.");
    } catch (err) {
      setDeleteError(formatAuthError(err));
    } finally {
      setDeleteBusy(false);
    }
  };

  const recentUnfinished = localActivities.filter((a) => a.status !== "completed").slice(0, 3);

  return (
    <div className="max-w-[1040px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 space-y-6 animate-fs-in">
      {/* Header Banner */}
      <div className="rounded-3xl fs-hero-surface text-white p-6 sm:p-8 relative overflow-hidden">
        <div className="absolute top-0 inset-x-0 h-[3px] fs-spectrum-bar pointer-events-none z-20" aria-hidden="true" />
        <div className="absolute inset-0 fs-grid-overlay opacity-50 pointer-events-none" aria-hidden="true" />
        <div
          className="absolute -top-20 -right-16 w-56 h-56 rounded-full opacity-30 blur-3xl pointer-events-none animate-fs-aurora"
          style={{ background: "#FBBC04" }}
          aria-hidden="true"
        />
        <div
          className="absolute -bottom-24 left-10 w-52 h-52 rounded-full opacity-25 blur-3xl pointer-events-none animate-fs-aurora"
          style={{ background: "#34A853", animationDelay: "-4s" }}
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            {isSignedIn && profile ? (
              user?.photoURL && /^https:\/\//i.test(user.photoURL) ? (
                <img
                  src={user.photoURL}
                  alt={profile.displayName}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-2xl object-cover border border-white/30 shrink-0"
                />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-white/15 border border-white/25 text-xl font-bold flex items-center justify-center shrink-0">
                  {getInitials(profile.displayName, profile.email)}
                </div>
              )
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                <UserCircle2 className="w-9 h-9 text-[#AECBFA]" />
              </div>
            )}
            <div className="min-w-0 space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FDD663]">
                {isSignedIn ? "Authenticated Account" : "Guest Workspace"}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white truncate">
                {isSignedIn && profile ? profile.displayName : "Profile & Account Centre"}
              </h1>
              <p className="text-xs sm:text-sm text-white/80 truncate">
                {isSignedIn && profile
                  ? profile.email
                  : "Using FormSaathi AI locally in Guest Mode — no account required."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isSignedIn ? (
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-white/15 hover:bg-white/25 border border-white/25 text-white transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onOpenAuth("signin")}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-white text-[#174EA6] hover:bg-[#E8F0FE] transition-colors cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth("register")}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-white/15 hover:bg-white/25 border border-white/25 text-white transition-colors cursor-pointer"
                >
                  Create Account
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {actionError && (
        <div className="rounded-xl bg-gred-soft border border-gred/30 p-3 text-xs text-gred-dark flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* 1. Personal Profile */}
      <section className="rounded-2xl bg-canvas border border-line p-5 sm:p-6 space-y-4 m3-elev-1">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-charcoal">Personal Profile</h2>
            <p className="text-xs text-muted mt-0.5">
              {isSignedIn
                ? "Verified information directly from your authenticated account."
                : "Sign in optionally to keep a personal profile and preferences across sessions."}
            </p>
          </div>
          {isSignedIn && profile && (
            <span
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 ${
                profile.emailVerified
                  ? "bg-ggreen-soft text-ggreen-dark"
                  : "bg-gyellow-soft text-gyellow-dark"
              }`}
            >
              {profile.emailVerified ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                </>
              ) : (
                <>
                  <ShieldAlert className="w-3.5 h-3.5" /> Unverified
                </>
              )}
            </span>
          )}
        </div>

        {isSignedIn && user && profile ? (
          <div className="space-y-4">
            <form onSubmit={handleSaveName} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <label className="sm:col-span-8 space-y-1.5">
                <span className="text-xs font-semibold text-charcoal">Display Name</span>
                <input
                  type="text"
                  maxLength={80}
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-line text-sm text-charcoal focus:border-gblue-dark outline-none"
                />
              </label>
              <button
                type="submit"
                disabled={savingName}
                className="sm:col-span-4 py-2.5 px-4 rounded-xl text-xs font-semibold fs-btn-gradient cursor-pointer disabled:opacity-60"
              >
                {savingName ? "Saving…" : "Update Name"}
              </button>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl bg-surface border border-line p-3.5 space-y-0.5">
                <p className="text-[11px] text-muted">Email Address</p>
                <p className="font-semibold text-charcoal truncate">{profile.email}</p>
              </div>
              <div className="rounded-xl bg-surface border border-line p-3.5 space-y-0.5">
                <p className="text-[11px] text-muted">Account Created</p>
                <p className="font-semibold text-charcoal">
                  {user.metadata.creationTime
                    ? formatExactDateTime(user.metadata.creationTime)
                    : profile.createdAtIso
                    ? formatExactDateTime(profile.createdAtIso)
                    : "Unavailable"}
                </p>
              </div>
              <div className="rounded-xl bg-surface border border-line p-3.5 space-y-0.5">
                <p className="text-[11px] text-muted">Sign-In Method</p>
                <p className="font-semibold text-charcoal">
                  {hasGoogleProvider && hasPasswordProvider
                    ? "Email & Google Account"
                    : hasGoogleProvider
                    ? "Google Account"
                    : "Email & Password"}
                </p>
              </div>
            </div>

            {!profile.emailVerified && (
              <div className="rounded-xl bg-gyellow-soft border border-gyellow/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 text-xs text-gyellow-dark">
                  <MailCheck className="w-4 h-4 shrink-0 mt-0.5" />
                  <p className="leading-snug">
                    Please verify your email address using the link sent to <strong>{profile.email}</strong>.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={verifyBusy || resendCooldown > 0}
                    onClick={async () => {
                      if (resendCooldown > 0) return;
                      setVerifyBusy(true);
                      setActionError(null);
                      try {
                        await resendVerification();
                        setResendCooldown(60);
                        onNotify("Verification email sent.");
                      } catch (err) {
                        setActionError(formatAuthError(err));
                      } finally {
                        setVerifyBusy(false);
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-canvas border border-line text-charcoal cursor-pointer disabled:opacity-60"
                  >
                    {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend"}
                  </button>
                  <button
                    type="button"
                    disabled={verifyBusy}
                    onClick={async () => {
                      setVerifyBusy(true);
                      try {
                        const ok = await checkVerification();
                        onNotify(ok ? "Email verified!" : "Not verified yet — check your inbox.");
                      } finally {
                        setVerifyBusy(false);
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-gyellow-dark text-white cursor-pointer inline-flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" /> Check
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-xl bg-surface border border-line p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-ink leading-relaxed max-w-xl">
              You are browsing as a <strong>Guest</strong>. No profile details are fabricated or uploaded. Create an optional account anytime to save preferences and opt into metadata-only activity sync.
            </p>
            <button
              type="button"
              onClick={() => onOpenAuth("signin")}
              className="px-4 py-2 rounded-xl text-xs font-semibold fs-btn-gradient whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In / Create Account
            </button>
          </div>
        )}
      </section>

      {/* 2. Preferences */}
      <section className="rounded-2xl bg-canvas border border-line p-5 sm:p-6 space-y-5 m3-elev-1">
        <div>
          <h2 className="text-base font-bold text-charcoal">Preferences</h2>
          <p className="text-xs text-muted mt-0.5">
            {isSignedIn
              ? "Changes apply immediately and sync to your account preferences."
              : "Saved locally in this browser."}
          </p>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-charcoal">Theme Appearance</p>
          <ThemeSwitcher value={theme} onChange={handlePrefTheme} variant="segmented" />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-charcoal inline-flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-gblue-dark" /> Explanation Language
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {LANGUAGE_OPTIONS.map((opt) => (
              <button
                key={opt.code}
                type="button"
                onClick={() => handlePrefLanguage(opt.code)}
                className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  language === opt.code
                    ? "bg-gblue-soft border-gblue/50 text-gblue-deep"
                    : "bg-surface border-line text-ink hover:bg-surface-container"
                }`}
              >
                <p className="text-sm font-semibold text-charcoal">{opt.nativeLabel}</p>
                <p className="text-[11px] text-muted">{opt.label}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-line">
          <div className="flex items-start gap-2.5">
            <Eye className="w-4 h-4 text-teal shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-charcoal">Accessibility Mode</p>
              <p className="text-[11px] text-muted">
                Larger base text, stronger borders, and bold keyboard focus rings.
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={accessibilityMode}
            onClick={handlePrefA11y}
            className={`px-4 py-2 rounded-xl text-xs font-semibold border cursor-pointer shrink-0 ${
              accessibilityMode
                ? "bg-gblue-soft border-gblue/50 text-gblue-deep"
                : "bg-surface border-line text-ink"
            }`}
          >
            {accessibilityMode ? "Enabled" : "Disabled"}
          </button>
        </div>
      </section>

      {/* 3. My Activity & Continue Where You Left Off */}
      <section className="rounded-2xl bg-canvas border border-line p-5 sm:p-6 space-y-4 m3-elev-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-teal" />
            <div>
              <h2 className="text-base font-bold text-charcoal">My Activity & Checkpoints</h2>
              <p className="text-xs text-muted">
                {activityStats.activityCount} local checkpoint{activityStats.activityCount === 1 ? "" : "s"}
                {isSignedIn ? ` · ${syncedActivities.length} account-synced metadata item${syncedActivities.length === 1 ? "" : "s"}` : ""}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenHistory}
            className="inline-flex items-center gap-1 text-xs font-semibold text-gblue-dark hover:underline cursor-pointer"
          >
            Open Full History <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {recentUnfinished.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {recentUnfinished.map((act) => (
              <div key={act.id} className="rounded-xl bg-surface border border-line p-3.5 flex flex-col justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-bold text-charcoal line-clamp-1">{act.title}</p>
                  <p className="text-[11px] text-muted truncate">
                    {act.currentStage} · <span className="tabular-nums">{act.progressPercent}%</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onResumeActivity(act)}
                  className="py-1.5 px-3 rounded-lg text-[11px] font-semibold bg-gblue-soft text-gblue-deep hover:bg-gblue/20 cursor-pointer"
                >
                  Resume
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted">No unfinished local checkpoints yet.</p>
        )}

        {isSignedIn && localActivities.length > 0 && (
          <div className="rounded-xl fs-tile-violet p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs space-y-0.5">
              <p className="font-bold text-charcoal">Optional Guest History Transfer</p>
              <p className="text-muted">
                Nothing is moved automatically. Review and approve which safe metadata checkpoints to copy into your account.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMigrationOpen(true)}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold fs-btn-gradient whitespace-nowrap shrink-0 cursor-pointer"
            >
              Review & Import
            </button>
          </div>
        )}

        {isSignedIn && syncedActivities.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-line">
            <p className="text-xs font-semibold text-charcoal">Account-Synced Metadata</p>
            <div className="divide-y divide-line border border-line rounded-xl overflow-hidden">
              {syncedActivities.slice(0, 6).map((item) => (
                <div key={item.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-surface/50 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-charcoal truncate">{item.title}</p>
                    <p className="text-[11px] text-muted">
                      {item.currentStage} · <span className="tabular-nums">{item.progressPercent}%</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void removeSyncedActivity(item.id)}
                    className="text-[11px] font-medium text-gred-dark hover:underline shrink-0 cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 4. Security */}
      {isSignedIn && (
        <section className="rounded-2xl bg-canvas border border-line p-5 sm:p-6 space-y-5 m3-elev-1">
          <div className="flex items-start gap-2.5">
            <KeyRound className="w-5 h-5 text-gblue-dark shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-charcoal">Security & Active Sessions</h2>
              <p className="text-xs text-muted">Manage password credentials and active browser sessions.</p>
            </div>
          </div>

          {hasPasswordProvider && (
            <form onSubmit={handleChangePassword} className="rounded-xl bg-surface border border-line p-4 space-y-3">
              <p className="text-xs font-bold text-charcoal">Change Password</p>
              {pwdError && <p className="text-xs text-gred-dark">{pwdError}</p>}
              {pwdSuccess && <p className="text-xs text-ggreen-dark">{pwdSuccess}</p>}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="password"
                  autoComplete="current-password"
                  placeholder="Current password"
                  value={currentPwd}
                  onChange={(e) => setCurrentPwd(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-canvas border border-line text-xs text-charcoal outline-none focus:border-gblue-dark"
                />
                <input
                  type="password"
                  autoComplete="new-password"
                  placeholder="New password (8+ chars)"
                  value={newPwd}
                  onChange={(e) => setNewPwd(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-canvas border border-line text-xs text-charcoal outline-none focus:border-gblue-dark"
                />
                <input
                  type="password"
                  autoComplete="new-password"
                  placeholder="Confirm new password"
                  value={confirmNewPwd}
                  onChange={(e) => setConfirmNewPwd(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-canvas border border-line text-xs text-charcoal outline-none focus:border-gblue-dark"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  disabled={pwdBusy}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-gblue-dark text-white hover:bg-gblue-deep cursor-pointer disabled:opacity-60"
                >
                  {pwdBusy ? "Updating…" : "Update Password"}
                </button>
                <button
                  type="button"
                  disabled={resetEmailBusy || !profile?.email}
                  onClick={async () => {
                    if (!profile?.email) return;
                    setResetEmailBusy(true);
                    setPwdError(null);
                    setPwdSuccess(null);
                    try {
                      await requestPasswordReset(profile.email);
                      setPwdSuccess(
                        "If eligible, a password reset link has been sent to your email address."
                      );
                    } catch (err) {
                      if (isFatalResetConfigError(err)) {
                        setPwdError(formatAuthError(err));
                      } else {
                        setPwdSuccess(
                          "If eligible, a password reset link has been sent to your email address."
                        );
                      }
                    } finally {
                      setResetEmailBusy(false);
                    }
                  }}
                  className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-canvas border border-line text-charcoal hover:bg-surface-container cursor-pointer disabled:opacity-60"
                >
                  {resetEmailBusy ? "Sending…" : "Send Reset Link by Email"}
                </button>
              </div>
            </form>
          )}

          {/* Backend Token Verification Status */}
          <div className="rounded-xl bg-surface border border-line p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5 text-xs min-w-0">
              <p className="font-bold text-charcoal">Server-Side ID Token Verification</p>
              <p className="text-[11px] text-muted truncate">
                Project: <code className="font-mono">{activeProjectId || "unconfigured"}</code>{" "}
                ({configSource})
                {user?.uid ? (
                  <>
                    {" "}
                    · UID: <code className="font-mono">{user.uid.slice(0, 12)}…</code>
                  </>
                ) : null}
              </p>
              {backendCheckResult && (
                <p
                  className={`text-[11px] font-medium pt-0.5 ${
                    backendCheckResult.ok ? "text-ggreen-dark" : "text-gred-dark"
                  }`}
                >
                  {backendCheckResult.message}
                </p>
              )}
            </div>
            <button
              type="button"
              disabled={backendCheckBusy}
              onClick={async () => {
                setBackendCheckBusy(true);
                setBackendCheckResult(null);
                try {
                  const res = await verifyBackendSession();
                  setBackendCheckResult({
                    ok: true,
                    message: `Verified on backend for UID ${res.user.uid.slice(0, 10)}… (project: ${res.projectId || "default"}).`,
                  });
                } catch (err) {
                  setBackendCheckResult({
                    ok: false,
                    message: err instanceof Error ? err.message : "Backend verification failed.",
                  });
                } finally {
                  setBackendCheckBusy(false);
                }
              }}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-canvas border border-line text-charcoal hover:bg-surface-container cursor-pointer shrink-0 disabled:opacity-60"
            >
              {backendCheckBusy ? "Verifying…" : "Verify Server Session"}
            </button>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-bold text-charcoal">Tracked Browser Sessions</p>
            {sessions.length === 0 ? (
              <p className="text-xs text-muted">No session records available yet.</p>
            ) : (
              <div className="divide-y divide-line border border-line rounded-xl overflow-hidden">
                {sessions.map((s) => {
                  const isCurrent = s.id === currentSessionId;
                  return (
                    <div key={s.id} className="px-4 py-3 flex items-center justify-between gap-3 bg-surface/40 text-xs">
                      <div className="flex items-center gap-3 min-w-0">
                        <Laptop className="w-4 h-4 text-gblue-dark shrink-0" />
                        <div className="min-w-0">
                          <p className="font-semibold text-charcoal truncate">
                            {s.deviceLabel} · {s.browserLabel}
                            {isCurrent && (
                              <span className="ml-2 px-1.5 py-0.5 rounded bg-ggreen-soft text-ggreen-dark text-[10px]">
                                This device
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-muted">
                            {s.revoked
                              ? "Signed out / revoked"
                              : s.lastActiveAtIso
                              ? `Last active: ${formatExactDateTime(s.lastActiveAtIso)}`
                              : "Active"}
                          </p>
                        </div>
                      </div>
                      {!s.revoked && (
                        <button
                          type="button"
                          onClick={() => void revokeSession(s.id)}
                          className="text-[11px] font-semibold text-gred-dark hover:underline shrink-0 cursor-pointer"
                        >
                          {isCurrent ? "Sign Out" : "Revoke"}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 5. Privacy & Data Boundaries */}
      <section className="rounded-2xl bg-canvas border border-line p-5 sm:p-6 space-y-4 m3-elev-1">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="w-5 h-5 text-ggreen-dark shrink-0 mt-0.5" />
          <div>
            <h2 className="text-base font-bold text-charcoal">Privacy & Data Boundaries</h2>
            <p className="text-xs text-muted">Clear separation between what stays local and what belongs to an account.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl fs-tile-cyan p-4 space-y-1.5">
            <p className="font-bold text-charcoal inline-flex items-center gap-1.5">
              <HardDrive className="w-4 h-4 text-teal" /> Stored Locally on This Device
            </p>
            <ul className="space-y-1 text-ink leading-snug">
              <li>• Uploaded PDFs and images (session memory only)</li>
              <li>• Memory Vault & Secure Locker contents</li>
              <li>• Local activity checkpoints & optional retained files</li>
              <li>• Export passwords and redaction settings</li>
            </ul>
          </div>
          <div className="rounded-xl fs-tile-violet p-4 space-y-1.5">
            <p className="font-bold text-charcoal inline-flex items-center gap-1.5">
              <Cloud className="w-4 h-4 text-gblue-dark" /> Stored in Account (Only if Signed In)
            </p>
            <ul className="space-y-1 text-ink leading-snug">
              <li>• Display name, email & verification status</li>
              <li>• Theme, language & accessibility preferences</li>
              <li>• Lightweight browser session metadata</li>
              <li>• Opt-in activity titles & progress % (never document contents)</li>
            </ul>
          </div>
        </div>

        {isSignedIn && profile && (
          <div className="divide-y divide-line border-t border-line pt-1">
            <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-charcoal">Optional Cloud Metadata Sync</p>
                <p className="text-[11px] text-muted">
                  Defaults to OFF. Documents and personal form answers are never synced even when enabled.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={profile.cloudSyncConsent}
                onClick={async () => {
                  try {
                    await setCloudSyncOptIn(!profile.cloudSyncConsent);
                    onNotify(
                      !profile.cloudSyncConsent
                        ? "Opt-in metadata sync enabled."
                        : "Cloud metadata sync turned off."
                    );
                  } catch (err) {
                    setActionError(formatAuthError(err));
                  }
                }}
                className={`px-4 py-2 rounded-xl text-xs font-semibold border cursor-pointer shrink-0 ${
                  profile.cloudSyncConsent
                    ? "bg-ggreen-soft border-ggreen/40 text-ggreen-dark"
                    : "bg-surface border-line text-ink"
                }`}
              >
                {profile.cloudSyncConsent ? "Opted In" : "Off (Local Only)"}
              </button>
            </div>

            <div className="py-3.5 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleExportAccountData}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-surface border border-line text-charcoal hover:bg-surface-container cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export Account Data (JSON)
              </button>

              <button
                type="button"
                onClick={() => {
                  setDeleteError(null);
                  setDeleteConfirmText("");
                  setDeletePassword("");
                  setDeleteOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-gred-soft text-gred-dark hover:opacity-90 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Account
              </button>
            </div>
          </div>
        )}
      </section>

      <GuestMigrationModal
        open={migrationOpen}
        guestActivities={localActivities}
        onClose={() => setMigrationOpen(false)}
        onApproveMigration={async (selected) => {
          const count = await migrateSelectedGuestActivities(selected);
          onNotify(`Copied ${count} metadata item${count === 1 ? "" : "s"} to your account.`);
        }}
      />

      {/* Delete Account Confirmation Modal */}
      {deleteOpen && (
        <div
          className="fixed inset-0 z-50 bg-scrim backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm account deletion"
          onClick={() => setDeleteOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-canvas border border-line m3-elev-3 p-6 space-y-4 animate-fs-drawer"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1">
              <h2 className="text-base font-bold text-charcoal">Delete Account Permanently</h2>
              <p className="text-xs text-muted leading-relaxed">
                This removes your remote profile, synced metadata, and active session records permanently. Local Guest data on this browser is unaffected.
              </p>
            </div>

            {deleteError && (
              <div className="rounded-xl bg-gred-soft p-3 text-xs text-gred-dark flex items-start gap-2">
                <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{deleteError}</span>
              </div>
            )}

            {hasPasswordProvider && (
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-charcoal">Current password</span>
                <input
                  type="password"
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  placeholder="Confirm your password"
                  className="w-full px-3 py-2 rounded-xl bg-surface border border-line text-xs text-charcoal outline-none focus:border-gred-dark"
                />
              </label>
            )}

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-charcoal">
                Type <strong>DELETE</strong> to confirm
              </span>
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="DELETE"
                className="w-full px-3 py-2 rounded-xl bg-surface border border-line text-xs text-charcoal outline-none focus:border-gred-dark"
              />
            </label>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-surface border border-line text-charcoal cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteBusy}
                onClick={handleDeleteAccount}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-gred-dark text-white cursor-pointer disabled:opacity-50"
              >
                {deleteBusy ? "Deleting…" : "Delete Permanently"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
