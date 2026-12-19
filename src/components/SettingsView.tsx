import { Download, Eye, Globe, HardDrive, LogIn, ShieldAlert, Trash2, UserCircle2 } from "lucide-react";
import { LANGUAGE_OPTIONS } from "../lib/i18n";
import type { ThemePreference } from "../lib/theme";
import type { ActivityStorageStats } from "../types/activity";
import type { SupportedLanguage } from "../types/form";
import { formatBytes, formatExactDateTime } from "./activityUi";
import { ThemeSwitcher } from "./ThemeSwitcher";

interface SettingsViewProps {
  theme: ThemePreference;
  language: SupportedLanguage;
  accessibilityMode: boolean;
  hasSavedDraft: boolean;
  hasSessionData: boolean;
  vaultCount: number;
  activityStats: ActivityStorageStats;
  onChangeTheme: (next: ThemePreference) => void;
  onChangeLanguage: (next: SupportedLanguage) => void;
  onToggleAccessibility: () => void;
  onToggleActivityTracking: () => void;
  onExportActivityMetadata: () => void;
  onRequestClearActivityHistory: () => void;
  onOpenActivityHistory: () => void;
  onClearSavedDraft: () => void;
  onRequestResetSession: () => void;
  onOpenVault: () => void;
  accountEmail?: string | null;
  accountDisplayName?: string | null;
  accountVerified?: boolean;
  onOpenProfile: () => void;
  onOpenAuth: (mode?: "signin" | "register") => void;
}

export function SettingsView({
  theme,
  language,
  accessibilityMode,
  hasSavedDraft,
  hasSessionData,
  vaultCount,
  activityStats,
  onChangeTheme,
  onChangeLanguage,
  onToggleAccessibility,
  onToggleActivityTracking,
  onExportActivityMetadata,
  onRequestClearActivityHistory,
  onOpenActivityHistory,
  onClearSavedDraft,
  onRequestResetSession,
  onOpenVault,
  accountEmail,
  accountDisplayName,
  accountVerified,
  onOpenProfile,
  onOpenAuth,
}: SettingsViewProps) {
  return (
    <div className="max-w-[960px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 space-y-6 animate-fs-in">
      <div>
        <h1 className="text-2xl font-bold text-charcoal tracking-tight">Settings</h1>
        <p className="text-sm text-muted mt-1">
          Manage appearance, language, accessibility, account, and local privacy preferences.
        </p>
      </div>

      {/* Account & Optional Sign-In */}
      <section className="rounded-2xl fs-tile-violet p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <UserCircle2 className="w-6 h-6 text-gblue-dark shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold text-charcoal">
              {accountEmail ? accountDisplayName || "Signed-In Account" : "Guest Mode Active"}
            </h2>
            <p className="text-xs text-muted mt-0.5 leading-relaxed">
              {accountEmail
                ? `${accountEmail} · ${accountVerified ? "Verified email" : "Email verification pending"}`
                : "No account required. Sign in optionally to manage a profile and preferences."}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {accountEmail ? (
            <button
              type="button"
              onClick={onOpenProfile}
              className="px-4 py-2 rounded-xl text-xs font-semibold fs-btn-gradient cursor-pointer whitespace-nowrap"
            >
              Open Profile Centre
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onOpenAuth("signin")}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold fs-btn-gradient cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" /> Sign In
              </button>
              <button
                type="button"
                onClick={onOpenProfile}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-canvas border border-line text-charcoal hover:bg-surface cursor-pointer whitespace-nowrap"
              >
                Profile Info
              </button>
            </>
          )}
        </div>
      </section>

      {/* Appearance & Theme */}
      <section className="rounded-xl bg-canvas border border-line p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-charcoal">Appearance & Theme</h2>
          <p className="text-xs text-muted mt-0.5">
            Your selection applies immediately across every screen and persists across reloads.
          </p>
        </div>
        <ThemeSwitcher value={theme} onChange={onChangeTheme} variant="segmented" />
      </section>

      {/* Language Preferences */}
      <section className="rounded-xl bg-canvas border border-line p-5 sm:p-6 space-y-4">
        <div className="flex items-start gap-3">
          <Globe className="w-5 h-5 text-gblue-dark shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold text-charcoal">Explanation Language</h2>
            <p className="text-xs text-muted mt-0.5">
              Choose the default language for AI explanations, summaries, and guided form completion.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {LANGUAGE_OPTIONS.map((opt) => {
            const active = language === opt.code;
            return (
              <button
                key={opt.code}
                type="button"
                onClick={() => onChangeLanguage(opt.code)}
                className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  active
                    ? "bg-gblue-soft border-gblue/50 text-gblue-deep"
                    : "bg-surface border-line text-ink hover:bg-surface-container"
                }`}
              >
                <p className="text-sm font-semibold text-charcoal">{opt.nativeLabel}</p>
                <p className="text-xs text-muted mt-0.5">{opt.label}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Accessibility */}
      <section className="rounded-xl bg-canvas border border-line p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Eye className="w-5 h-5 text-teal shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold text-charcoal">Accessibility Mode</h2>
            <p className="text-xs text-muted mt-0.5 max-w-lg">
              Increases base text size slightly, strengthens surface borders, and enhances keyboard focus indicators.
            </p>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={accessibilityMode}
          onClick={onToggleAccessibility}
          className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            accessibilityMode
              ? "bg-gblue-soft border-gblue/50 text-gblue-deep"
              : "bg-surface border-line text-ink hover:bg-surface-container"
          }`}
        >
          {accessibilityMode ? "Enabled" : "Disabled"}
        </button>
      </section>

      {/* Privacy & Local Data Management */}
      <section className="rounded-xl bg-canvas border border-line p-5 sm:p-6 space-y-4">
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-gyellow-dark shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold text-charcoal">Privacy & Local Storage</h2>
            <p className="text-xs text-muted mt-0.5 leading-relaxed">
              Memory Vault items, Application Journeys, and offline drafts are stored locally in unencrypted browser IndexedDB on this device. Uploaded raw PDFs, API keys, and export passwords are never saved locally.
            </p>
          </div>
        </div>

        <div className="divide-y divide-line border-t border-line">
          <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-charcoal">Memory Vault</p>
              <p className="text-xs text-muted tabular-nums">
                {vaultCount} approved reusable profile item{vaultCount === 1 ? "" : "s"}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenVault}
              className="px-3.5 py-2 rounded-lg text-xs font-medium bg-surface border border-line text-charcoal hover:bg-surface-container transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Manage Vault
            </button>
          </div>

          <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-charcoal">Saved Offline Draft</p>
              <p className="text-xs text-muted">
                {hasSavedDraft
                  ? "A recoverable JSON draft is stored locally in IndexedDB."
                  : "No offline draft currently saved."}
              </p>
            </div>
            <button
              type="button"
              disabled={!hasSavedDraft}
              onClick={onClearSavedDraft}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-surface border border-line text-charcoal hover:bg-gred-soft hover:text-gred-dark transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Clear Local Draft
            </button>
          </div>

          <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-charcoal">Current Session Data</p>
              <p className="text-xs text-muted">
                Clears analyzed documents, form answers, and Copilot chat from memory.
              </p>
            </div>
            <button
              type="button"
              disabled={!hasSessionData}
              onClick={onRequestResetSession}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-gred-soft text-gred-dark hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed"
            >
              Reset Session
            </button>
          </div>
        </div>
      </section>

      {/* Activity History & Checkpoint Storage Privacy Centre */}
      <section className="rounded-xl bg-canvas border border-line p-5 sm:p-6 space-y-4">
        <div className="flex items-start gap-3">
          <HardDrive className="w-5 h-5 text-gblue-dark shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold text-charcoal">
              Activity History & Checkpoint Storage
            </h2>
            <p className="text-xs text-muted mt-0.5 leading-relaxed">
              Guest Mode keeps checkpoints strictly on this browser profile. Deleting local history removes saved checkpoints and any retained files here—it does not affect Memory Vault items or Application Journeys stored separately. Cloud synchronization is not enabled.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl bg-surface border border-line p-3">
            <p className="text-[11px] text-muted">Saved Activities</p>
            <p className="text-lg font-bold text-charcoal tabular-nums mt-0.5">
              {activityStats.activityCount}
            </p>
          </div>
          <div className="rounded-xl bg-surface border border-line p-3">
            <p className="text-[11px] text-muted">Retained Files</p>
            <p className="text-lg font-bold text-charcoal tabular-nums mt-0.5">
              {activityStats.retainedDocCount}
            </p>
            <p className="text-[10.5px] text-muted tabular-nums">
              {formatBytes(activityStats.retainedDocBytes)}
            </p>
          </div>
          <div className="rounded-xl bg-surface border border-line p-3">
            <p className="text-[11px] text-muted">Browser Storage</p>
            <p className="text-sm font-bold text-charcoal tabular-nums mt-1">
              {activityStats.quotaUsageBytes !== null
                ? formatBytes(activityStats.quotaUsageBytes)
                : activityStats.storageAvailable
                ? "Available"
                : "Unavailable"}
            </p>
          </div>
          <div className="rounded-xl bg-surface border border-line p-3">
            <p className="text-[11px] text-muted">Last Cleanup</p>
            <p className="text-[11.5px] font-semibold text-charcoal mt-1 leading-snug">
              {activityStats.lastCleanupAt
                ? formatExactDateTime(activityStats.lastCleanupAt)
                : "Never"}
            </p>
          </div>
        </div>

        <div className="divide-y divide-line border-t border-line">
          <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-charcoal">Automatic Activity Tracking</p>
              <p className="text-xs text-muted">
                Save local checkpoints so unfinished work appears in Continue Where You Left Off.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={activityStats.trackingEnabled}
              onClick={onToggleActivityTracking}
              className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activityStats.trackingEnabled
                  ? "bg-ggreen-soft border-ggreen/40 text-ggreen-dark"
                  : "bg-surface border-line text-ink hover:bg-surface-container"
              }`}
            >
              {activityStats.trackingEnabled ? "Enabled" : "Paused"}
            </button>
          </div>

          <div className="py-3.5 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={onOpenActivityHistory}
              className="px-3.5 py-2 rounded-lg text-xs font-medium bg-surface border border-line text-charcoal hover:bg-surface-container cursor-pointer"
            >
              Open My Activity & History
            </button>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={activityStats.activityCount === 0}
                onClick={onExportActivityMetadata}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-surface border border-line text-charcoal hover:bg-surface-container disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export Metadata
              </button>
              <button
                type="button"
                disabled={activityStats.activityCount === 0}
                onClick={onRequestClearActivityHistory}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-gred-soft text-gred-dark hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear Activity History
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
