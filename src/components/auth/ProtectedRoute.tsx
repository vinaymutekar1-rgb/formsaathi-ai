import type { ReactNode } from "react";
import { Lock, LogIn, ShieldAlert } from "lucide-react";
import { useAuth } from "../../lib/AuthContext";

interface ProtectedRouteProps {
  children: ReactNode;
  requireVerifiedEmail?: boolean;
  fallbackTitle?: string;
  fallbackDescription?: string;
  onRequestSignIn?: () => void;
  onContinueAsGuest?: () => void;
}

export function ProtectedRoute({
  children,
  requireVerifiedEmail = false,
  fallbackTitle = "Sign in required",
  fallbackDescription = "Please sign in with your FormSaathi AI account to access this section.",
  onRequestSignIn,
  onContinueAsGuest,
}: ProtectedRouteProps) {
  const { loading, user, emailVerified } = useAuth();

  if (loading) {
    return (
      <div className="min-h-[240px] flex items-center justify-center p-6">
        <div className="flex items-center gap-2.5 text-xs font-medium text-muted">
          <span className="w-4 h-4 rounded-full border-2 border-gblue/30 border-t-gblue-dark animate-spin" />
          Checking authentication status…
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto my-10 rounded-3xl bg-canvas border border-line m3-elev-2 p-6 text-center space-y-4">
        <span className="w-12 h-12 rounded-2xl bg-gblue-soft text-gblue-dark inline-flex items-center justify-center mx-auto">
          <Lock className="w-5 h-5" aria-hidden="true" />
        </span>
        <div className="space-y-1">
          <h2 className="text-base font-bold text-charcoal">{fallbackTitle}</h2>
          <p className="text-xs text-muted leading-relaxed">{fallbackDescription}</p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          {onRequestSignIn && (
            <button
              type="button"
              onClick={onRequestSignIn}
              className="px-4 py-2 rounded-xl text-xs font-semibold fs-btn-gradient inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              Sign In
            </button>
          )}
          {onContinueAsGuest && (
            <button
              type="button"
              onClick={onContinueAsGuest}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-surface border border-line text-charcoal hover:bg-surface-container cursor-pointer"
            >
              Continue as Guest
            </button>
          )}
        </div>
      </div>
    );
  }

  if (requireVerifiedEmail && !emailVerified) {
    return (
      <div className="max-w-md mx-auto my-10 rounded-3xl bg-canvas border border-gyellow/40 m3-elev-2 p-6 text-center space-y-3">
        <span className="w-12 h-12 rounded-2xl bg-gyellow-soft text-gyellow-dark inline-flex items-center justify-center mx-auto">
          <ShieldAlert className="w-5 h-5" aria-hidden="true" />
        </span>
        <h2 className="text-base font-bold text-charcoal">Email verification required</h2>
        <p className="text-xs text-muted leading-relaxed">
          Please verify <strong>{user.email}</strong> before accessing this verified-only feature.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
