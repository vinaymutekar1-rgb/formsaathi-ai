import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  History,
  LogIn,
  LogOut,
  RotateCcw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  User,
  UserCircle2,
} from "lucide-react";
import { useAuth } from "../lib/AuthContext";
import type { AppRoute } from "./AppShell";

interface ProfileMenuProps {
  vaultCount: number;
  hasSessionData: boolean;
  onNavigate: (route: AppRoute) => void;
  onOpenAuth: (mode?: "signin" | "register") => void;
  onRequestReset: () => void;
}

function getInitials(name?: string | null, email?: string | null): string {
  const src = (name || email || "U").trim();
  const parts = src.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return src.slice(0, 2).toUpperCase();
}

export function ProfileMenu({
  vaultCount,
  hasSessionData,
  onNavigate,
  onOpenAuth,
  onRequestReset,
}: ProfileMenuProps) {
  const { user, profile, authMode, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const isSignedIn = authMode === "authenticated" && Boolean(user);
  const displayName = profile?.displayName || user?.displayName || "Account";
  const email = profile?.email || user?.email || "";
  const verified = Boolean(profile?.emailVerified ?? user?.emailVerified);
  const initials = getInitials(displayName, email);

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={isSignedIn ? `Account menu for ${displayName}` : "Profile and sign in menu"}
        aria-expanded={open}
        className={`inline-flex items-center gap-2 h-9 rounded-xl border transition-all cursor-pointer ${
          isSignedIn
            ? "pl-1 pr-2.5 bg-surface-container border-gblue/30 hover:border-gblue-dark"
            : "w-9 sm:w-auto sm:px-2.5 justify-center bg-surface border-line hover:border-line-strong text-charcoal"
        }`}
      >
        {isSignedIn ? (
          <>
            <span className="w-7 h-7 rounded-lg fs-btn-gradient text-[11px] font-bold flex items-center justify-center shrink-0">
              {initials}
            </span>
            <span className="hidden md:inline text-xs font-semibold text-charcoal max-w-[110px] truncate">
              {displayName}
            </span>
          </>
        ) : (
          <>
            <User className="w-4 h-4 text-ink shrink-0" aria-hidden="true" />
            <span className="hidden md:inline text-xs font-semibold text-charcoal whitespace-nowrap">
              Guest
            </span>
          </>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-68 max-w-[88vw] rounded-2xl bg-canvas border border-line m3-elev-3 overflow-hidden z-40 animate-fs-drawer">
          <div className="h-[3px] w-full fs-spectrum-bar" aria-hidden="true" />
          {isSignedIn ? (
            <div className="px-4 py-3.5 border-b border-line bg-surface/60 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl fs-btn-gradient text-sm font-bold flex items-center justify-center shrink-0">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-charcoal truncate">{displayName}</p>
                <p className="text-[11px] text-muted truncate">{email}</p>
                <span
                  className={`inline-flex items-center gap-1 mt-1 text-[10px] font-semibold ${
                    verified ? "text-ggreen-dark" : "text-gyellow-dark"
                  }`}
                >
                  {verified ? (
                    <>
                      <CheckCircle2 className="w-3 h-3" /> Email verified
                    </>
                  ) : (
                    <>
                      <ShieldAlert className="w-3 h-3" /> Verification pending
                    </>
                  )}
                </span>
              </div>
            </div>
          ) : (
            <div className="px-4 py-3.5 border-b border-line bg-surface/60 space-y-2.5">
              <div>
                <p className="text-xs font-bold text-charcoal">Guest Workspace</p>
                <p className="text-[11px] text-muted leading-snug">
                  All features work locally. Sign in optionally for a personal profile.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onOpenAuth("signin");
                  }}
                  className="flex-1 py-1.5 px-2.5 rounded-lg text-[11px] font-semibold fs-btn-gradient cursor-pointer inline-flex items-center justify-center gap-1"
                >
                  <LogIn className="w-3 h-3" />
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onOpenAuth("register");
                  }}
                  className="flex-1 py-1.5 px-2.5 rounded-lg text-[11px] font-semibold bg-canvas border border-line text-charcoal hover:bg-surface-container cursor-pointer"
                >
                  Create
                </button>
              </div>
            </div>
          )}

          <div className="p-1.5 space-y-0.5">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onNavigate("profile");
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-ink hover:bg-surface-container hover:text-charcoal flex items-center gap-2 cursor-pointer"
            >
              <UserCircle2 className="w-3.5 h-3.5 text-gblue-dark" />
              Profile & Account Centre
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onNavigate("history");
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-ink hover:bg-surface-container hover:text-charcoal flex items-center gap-2 cursor-pointer"
            >
              <History className="w-3.5 h-3.5 text-teal" />
              My Activity & History
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onNavigate("vault");
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-ink hover:bg-surface-container hover:text-charcoal flex items-center gap-2 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-ggreen-dark" />
              Memory Vault ({vaultCount})
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onNavigate("settings");
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-ink hover:bg-surface-container hover:text-charcoal flex items-center gap-2 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-muted" />
              Settings & Theme
            </button>

            {hasSessionData && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onRequestReset();
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-gred-dark hover:bg-gred-soft flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Session
              </button>
            )}

            {isSignedIn && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  void signOut();
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-gred-dark hover:bg-gred-soft border-t border-line mt-1 pt-2.5 flex items-center gap-2 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
