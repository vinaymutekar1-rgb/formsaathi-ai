import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { ReactNode } from "react";
import { onAuthStateChanged } from "firebase/auth";
import type { User } from "firebase/auth";
import type { ActivityRecord } from "../types/activity";
import type { SupportedLanguage } from "../types/form";
import type { ThemePreference } from "./theme";
import {
  deleteAccountAndRemoteData,
  deleteSyncedActivityMeta,
  ensureUserProfile,
  listActiveSessions,
  listSyncedActivities,
  refreshEmailVerificationStatus,
  registerActiveSession,
  registerWithEmail,
  resendVerificationEmail,
  revokeSessionRecord,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogleAccount,
  signOutAccount,
  syncSelectedActivitiesMeta,
  updateCloudSyncConsent,
  updateProfileDisplayName,
  updateProfilePreferences,
} from "./authService";
import type {
  SessionMetaRecord,
  SyncedActivityMeta,
  UserProfileRecord,
} from "./authService";
import {
  auth,
  firebaseConfigSource,
  firebaseProjectId,
  getCurrentIdToken,
  isFirebaseConfigured,
  missingFirebaseEnvVars,
  testFirestoreConnection,
} from "./firebase";
import type { FirebaseConfigSource } from "./firebase";

const GUEST_CHOSEN_KEY = "formsaathi-guest-chosen";

export type AuthMode = "guest" | "authenticated";

interface AuthContextValue {
  authReady: boolean;
  loading: boolean;
  isConfigured: boolean;
  configSource: FirebaseConfigSource;
  activeProjectId: string;
  missingEnvVars: string[];
  user: User | null;
  uid: string | null;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  emailVerified: boolean;
  profile: UserProfileRecord | null;
  authMode: AuthMode;
  guestChosen: boolean;
  currentSessionId: string | null;
  sessions: SessionMetaRecord[];
  syncedActivities: SyncedActivityMeta[];
  hasPasswordProvider: boolean;
  hasGoogleProvider: boolean;
  getIdToken: (forceRefresh?: boolean) => Promise<string | null>;
  markGuestChosen: () => void;
  signInEmail: (email: string, password: string, rememberDevice: boolean) => Promise<void>;
  createAccountEmail: (params: {
    displayName: string;
    email: string;
    password: string;
    rememberDevice: boolean;
    themePreference: ThemePreference;
    preferredLanguage: SupportedLanguage;
    accessibilityMode: boolean;
  }) => Promise<void>;
  signInGoogle: (rememberDevice: boolean) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  checkVerification: () => Promise<boolean>;
  saveDisplayName: (nextName: string) => Promise<void>;
  syncPreferences: (prefs: {
    themePreference: ThemePreference;
    preferredLanguage: SupportedLanguage;
    accessibilityMode: boolean;
  }) => Promise<void>;
  setCloudSyncOptIn: (enabled: boolean) => Promise<void>;
  migrateSelectedGuestActivities: (items: ActivityRecord[]) => Promise<number>;
  removeSyncedActivity: (activityId: string) => Promise<void>;
  revokeSession: (sessionId: string) => Promise<void>;
  refreshAccountData: () => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: (currentPassword?: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfileRecord | null>(null);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [sessions, setSessions] = useState<SessionMetaRecord[]>([]);
  const [syncedActivities, setSyncedActivities] = useState<SyncedActivityMeta[]>([]);
  const [guestChosen, setGuestChosen] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(GUEST_CHOSEN_KEY) === "1";
    } catch {
      return false;
    }
  });

  const markGuestChosen = useCallback(() => {
    setGuestChosen(true);
    try {
      window.localStorage.setItem(GUEST_CHOSEN_KEY, "1");
    } catch {
      // Non-fatal
    }
  }, []);

  const inFlightBundles = useMemo(() => new Map<string, Promise<void>>(), []);

  const buildFallbackProfile = useCallback(
    (fbUser: User): UserProfileRecord => ({
      uid: fbUser.uid,
      displayName:
        fbUser.displayName ||
        (fbUser.email ? fbUser.email.split("@")[0] : "FormSaathi User"),
      email: fbUser.email || "",
      emailVerified: Boolean(fbUser.emailVerified),
      themePreference: "system",
      preferredLanguage: "en",
      accessibilityMode: false,
      cloudSyncConsent: false,
      createdAtIso: fbUser.metadata.creationTime || null,
      updatedAtIso: null,
    }),
    []
  );

  const loadRemoteAccountBundle = useCallback(async (fbUser: User) => {
    const existing = inFlightBundles.get(fbUser.uid);
    if (existing) return existing;

    const promise = (async () => {
      try {
        const prof = await ensureUserProfile(fbUser);
        setProfile(prof);
      } catch (err) {
        console.warn("Firestore profile unavailable; using Firebase Auth profile:", err);
        setProfile((prev) => (prev && prev.uid === fbUser.uid ? prev : buildFallbackProfile(fbUser)));
        setSessions([]);
        setSyncedActivities([]);
        return;
      }
      try {
        const sessId = await registerActiveSession(fbUser.uid);
        setCurrentSessionId(sessId);
        const [sessList, syncList] = await Promise.all([
          listActiveSessions(fbUser.uid).catch(() => []),
          listSyncedActivities(fbUser.uid).catch(() => []),
        ]);
        setSessions(sessList);
        setSyncedActivities(syncList);
      } catch {
        setSessions([]);
        setSyncedActivities([]);
      }
    })().finally(() => {
      inFlightBundles.delete(fbUser.uid);
    });

    inFlightBundles.set(fbUser.uid, promise);
    return promise;
  }, [inFlightBundles, buildFallbackProfile]);

  useEffect(() => {
    let active = true;
    void testFirestoreConnection();

    if (!isFirebaseConfigured || !auth) {
      setAuthReady(true);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!active) return;
      if (fbUser) {
        setUser(fbUser);
        setGuestChosen(true);
        try {
          await loadRemoteAccountBundle(fbUser);
        } catch (err) {
          if (active) {
            console.warn("Could not hydrate user profile:", err);
          }
        }
      } else {
        setUser(null);
        setProfile(null);
        setCurrentSessionId(null);
        setSessions([]);
        setSyncedActivities([]);
      }
      if (active) {
        setAuthReady(true);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [loadRemoteAccountBundle]);

  const signInEmail = useCallback(
    async (email: string, password: string, rememberDevice: boolean) => {
      const fbUser = await signInWithEmail(email, password, rememberDevice);
      setUser(fbUser);
      await loadRemoteAccountBundle(fbUser);
    },
    [loadRemoteAccountBundle]
  );

  const createAccountEmail = useCallback(
    async (params: {
      displayName: string;
      email: string;
      password: string;
      rememberDevice: boolean;
      themePreference: ThemePreference;
      preferredLanguage: SupportedLanguage;
      accessibilityMode: boolean;
    }) => {
      const fbUser = await registerWithEmail(params);
      setUser(fbUser);
      setProfile({
        uid: fbUser.uid,
        displayName: params.displayName.trim() || fbUser.displayName || "FormSaathi User",
        email: fbUser.email || params.email.trim(),
        emailVerified: Boolean(fbUser.emailVerified),
        themePreference: params.themePreference,
        preferredLanguage: params.preferredLanguage,
        accessibilityMode: params.accessibilityMode,
        cloudSyncConsent: false,
        createdAtIso: fbUser.metadata.creationTime || new Date().toISOString(),
        updatedAtIso: new Date().toISOString(),
      });
      await loadRemoteAccountBundle(fbUser);
    },
    [loadRemoteAccountBundle]
  );

  const signInGoogle = useCallback(
    async (rememberDevice: boolean) => {
      const fbUser = await signInWithGoogleAccount(rememberDevice);
      setUser(fbUser);
      await loadRemoteAccountBundle(fbUser);
    },
    [loadRemoteAccountBundle]
  );

  const requestPasswordReset = useCallback(async (email: string) => {
    await sendPasswordReset(email);
  }, []);

  const resendVerification = useCallback(async () => {
    await resendVerificationEmail();
  }, []);

  const checkVerification = useCallback(async () => {
    const verified = await refreshEmailVerificationStatus();
    setProfile((prev) => (prev ? { ...prev, emailVerified: verified } : prev));
    return verified;
  }, []);

  const saveDisplayName = useCallback(
    async (nextName: string) => {
      if (!user) return;
      const clean = await updateProfileDisplayName(user.uid, nextName);
      setProfile((prev) => (prev ? { ...prev, displayName: clean } : prev));
    },
    [user]
  );

  const syncPreferences = useCallback(
    async (prefs: {
      themePreference: ThemePreference;
      preferredLanguage: SupportedLanguage;
      accessibilityMode: boolean;
    }) => {
      if (!user) return;
      await updateProfilePreferences(user.uid, prefs);
      setProfile((prev) => (prev ? { ...prev, ...prefs } : prev));
    },
    [user]
  );

  const setCloudSyncOptIn = useCallback(
    async (enabled: boolean) => {
      if (!user) return;
      await updateCloudSyncConsent(user.uid, enabled);
      setProfile((prev) => (prev ? { ...prev, cloudSyncConsent: enabled } : prev));
    },
    [user]
  );

  const migrateSelectedGuestActivities = useCallback(
    async (items: ActivityRecord[]) => {
      if (!user) return 0;
      const count = await syncSelectedActivitiesMeta(user.uid, items);
      const refreshed = await listSyncedActivities(user.uid).catch(() => []);
      setSyncedActivities(refreshed);
      return count;
    },
    [user]
  );

  const removeSyncedActivity = useCallback(
    async (activityId: string) => {
      if (!user) return;
      await deleteSyncedActivityMeta(user.uid, activityId);
      setSyncedActivities((prev) => prev.filter((a) => a.id !== activityId));
    },
    [user]
  );

  const revokeSession = useCallback(
    async (sessionId: string) => {
      if (!user) return;
      await revokeSessionRecord(user.uid, sessionId);
      setSessions((prev) =>
        prev.map((s) => (s.id === sessionId ? { ...s, revoked: true } : s))
      );
      if (sessionId === currentSessionId) {
        await signOutAccount(user.uid, sessionId);
      }
    },
    [user, currentSessionId]
  );

  const refreshAccountData = useCallback(async () => {
    if (!user) return;
    await loadRemoteAccountBundle(user);
  }, [user, loadRemoteAccountBundle]);

  const handleSignOut = useCallback(async () => {
    await signOutAccount(user?.uid, currentSessionId);
  }, [user, currentSessionId]);

  const handleDeleteAccount = useCallback(async (currentPassword?: string) => {
    await deleteAccountAndRemoteData(currentPassword);
  }, []);

  const hasPasswordProvider = useMemo(
    () => Boolean(user?.providerData?.some((p) => p.providerId === "password")),
    [user]
  );

  const hasGoogleProvider = useMemo(
    () => Boolean(user?.providerData?.some((p) => p.providerId === "google.com")),
    [user]
  );

  const value: AuthContextValue = useMemo(
    () => ({
      authReady,
      loading: !authReady,
      isConfigured: isFirebaseConfigured,
      configSource: firebaseConfigSource,
      activeProjectId: firebaseProjectId,
      missingEnvVars: missingFirebaseEnvVars,
      user,
      uid: user?.uid ?? null,
      displayName: profile?.displayName ?? user?.displayName ?? null,
      email: profile?.email ?? user?.email ?? null,
      photoURL: user?.photoURL ?? null,
      emailVerified: Boolean(user?.emailVerified ?? profile?.emailVerified),
      profile,
      authMode: user ? "authenticated" : "guest",
      guestChosen,
      currentSessionId,
      sessions,
      syncedActivities,
      hasPasswordProvider,
      hasGoogleProvider,
      getIdToken: getCurrentIdToken,
      markGuestChosen,
      signInEmail,
      createAccountEmail,
      signInGoogle,
      requestPasswordReset,
      resendVerification,
      checkVerification,
      saveDisplayName,
      syncPreferences,
      setCloudSyncOptIn,
      migrateSelectedGuestActivities,
      removeSyncedActivity,
      revokeSession,
      refreshAccountData,
      signOut: handleSignOut,
      deleteAccount: handleDeleteAccount,
    }),
    [
      authReady,
      user,
      profile,
      guestChosen,
      currentSessionId,
      sessions,
      syncedActivities,
      hasPasswordProvider,
      hasGoogleProvider,
      markGuestChosen,
      signInEmail,
      createAccountEmail,
      signInGoogle,
      requestPasswordReset,
      resendVerification,
      checkVerification,
      saveDisplayName,
      syncPreferences,
      setCloudSyncOptIn,
      migrateSelectedGuestActivities,
      removeSyncedActivity,
      revokeSession,
      refreshAccountData,
      handleSignOut,
      handleDeleteAccount,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>.");
  return ctx;
}
