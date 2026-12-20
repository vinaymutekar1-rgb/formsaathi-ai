import {
  EmailAuthProvider,
  GoogleAuthProvider,
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  deleteUser,
  reauthenticateWithCredential,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
} from "firebase/auth";
import type { User } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import type { Timestamp } from "firebase/firestore";
import type { ActivityRecord } from "../types/activity";
import type { SupportedLanguage } from "../types/form";
import type { ThemePreference } from "./theme";
import {
  OperationType,
  auth,
  db,
  handleFirestoreError,
} from "./firebase";

export interface UserProfileRecord {
  uid: string;
  displayName: string;
  email: string;
  emailVerified: boolean;
  themePreference: ThemePreference;
  preferredLanguage: SupportedLanguage;
  accessibilityMode: boolean;
  cloudSyncConsent: boolean;
  createdAtIso: string | null;
  updatedAtIso: string | null;
}

export interface SyncedActivityMeta {
  id: string;
  ownerId: string;
  activityType: ActivityRecord["activityType"];
  title: string;
  currentStage: string;
  progressPercent: number;
  status: ActivityRecord["status"];
  documentTypeLabel?: string;
  preferredLanguage: SupportedLanguage;
  version: number;
  createdAtIso: string | null;
  updatedAtIso: string | null;
}

export interface SessionMetaRecord {
  id: string;
  ownerId: string;
  deviceLabel: string;
  browserLabel: string;
  revoked: boolean;
  createdAtIso: string | null;
  lastActiveAtIso: string | null;
}

const SESSION_ID_KEY = "formsaathi-active-session-id";

function timestampToIso(val: unknown): string | null {
  if (!val) return null;
  if (typeof val === "string") return val;
  if (typeof (val as Timestamp).toDate === "function") {
    try {
      return (val as Timestamp).toDate().toISOString();
    } catch {
      return null;
    }
  }
  return null;
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120);
  return cleaned || `id_${Date.now()}`;
}

export function detectBrowserAndDevice(): { deviceLabel: string; browserLabel: string } {
  if (typeof navigator === "undefined") {
    return { deviceLabel: "Web Browser", browserLabel: "Unknown Browser" };
  }
  const ua = navigator.userAgent;
  let deviceLabel = "Desktop Device";
  if (/iPhone|Android.*Mobile|Mobile/i.test(ua)) deviceLabel = "Mobile Device";
  else if (/iPad|Tablet/i.test(ua)) deviceLabel = "Tablet Device";
  else if (/Mac OS X/i.test(ua)) deviceLabel = "Mac Computer";
  else if (/Windows/i.test(ua)) deviceLabel = "Windows Computer";
  else if (/Linux/i.test(ua)) deviceLabel = "Linux Computer";

  let browserLabel = "Web Browser";
  if (/Edg\//i.test(ua)) browserLabel = "Microsoft Edge";
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browserLabel = "Chrome";
  else if (/Firefox\//i.test(ua)) browserLabel = "Firefox";
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browserLabel = "Safari";

  return { deviceLabel, browserLabel };
}

export function getOrCreateLocalSessionId(): string {
  if (typeof window === "undefined") return `sess_${Date.now()}`;
  try {
    const existing = window.sessionStorage.getItem(SESSION_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{4,120}$/.test(existing)) return existing;
    const generated = `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
    window.sessionStorage.setItem(SESSION_ID_KEY, generated);
    return generated;
  } catch {
    return `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
  }
}

export function clearLocalSessionId(): void {
  try {
    window.sessionStorage.removeItem(SESSION_ID_KEY);
  } catch {
    // Ignore storage issues
  }
}

function mapProfileSnap(data: Record<string, unknown>, uid: string): UserProfileRecord {
  return {
    uid,
    displayName: typeof data.displayName === "string" ? data.displayName : "FormSaathi User",
    email: typeof data.email === "string" ? data.email : "",
    emailVerified: Boolean(data.emailVerified),
    themePreference:
      data.themePreference === "light" || data.themePreference === "dark" || data.themePreference === "system"
        ? data.themePreference
        : "system",
    preferredLanguage:
      data.preferredLanguage === "hi" || data.preferredLanguage === "mr" ? data.preferredLanguage : "en",
    accessibilityMode: Boolean(data.accessibilityMode),
    cloudSyncConsent: Boolean(data.cloudSyncConsent),
    createdAtIso: timestampToIso(data.createdAt),
    updatedAtIso: timestampToIso(data.updatedAt),
  };
}

const inFlightProfiles = new Map<string, Promise<UserProfileRecord>>();

export function ensureUserProfile(
  user: User,
  defaults?: {
    displayName?: string;
    themePreference?: ThemePreference;
    preferredLanguage?: SupportedLanguage;
    accessibilityMode?: boolean;
  }
): Promise<UserProfileRecord> {
  const existingPromise = inFlightProfiles.get(user.uid);
  if (existingPromise) return existingPromise;

  const task = (async (): Promise<UserProfileRecord> => {
    const path = `users/${user.uid}`;
    const ref = doc(db, "users", user.uid);

    let snap;
    try {
      snap = await getDoc(ref);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, path);
    }

    if (snap.exists()) {
      const existing = mapProfileSnap(snap.data() as Record<string, unknown>, user.uid);
      if (existing.emailVerified !== Boolean(user.emailVerified)) {
        try {
          await updateDoc(ref, {
            emailVerified: Boolean(user.emailVerified),
            updatedAt: serverTimestamp(),
          });
          return { ...existing, emailVerified: Boolean(user.emailVerified) };
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      }
      return existing;
    }

    const displayName = (
      defaults?.displayName ||
      user.displayName ||
      (user.email ? user.email.split("@")[0] : "FormSaathi User")
    )
      .trim()
      .slice(0, 80);

    const payload = {
      uid: user.uid,
      displayName: displayName || "FormSaathi User",
      email: (user.email || "").slice(0, 200),
      emailVerified: Boolean(user.emailVerified),
      themePreference: defaults?.themePreference ?? "system",
      preferredLanguage: defaults?.preferredLanguage ?? "en",
      accessibilityMode: Boolean(defaults?.accessibilityMode),
      cloudSyncConsent: false, // Always explicit opt-in
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(ref, payload);
      return {
        uid: user.uid,
        displayName: payload.displayName,
        email: payload.email,
        emailVerified: payload.emailVerified,
        themePreference: payload.themePreference,
        preferredLanguage: payload.preferredLanguage,
        accessibilityMode: payload.accessibilityMode,
        cloudSyncConsent: false,
        createdAtIso: new Date().toISOString(),
        updatedAtIso: new Date().toISOString(),
      };
    } catch (err) {
      // If another tab or concurrent call created the document milliseconds earlier,
      // setDoc would evaluate as an update (where immutable createdAt rejects).
      // Re-reading resolves the race cleanly without throwing.
      try {
        const retrySnap = await getDoc(ref);
        if (retrySnap.exists()) {
          return mapProfileSnap(retrySnap.data() as Record<string, unknown>, user.uid);
        }
      } catch {
        // Fall through to report original CREATE error
      }
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  })().finally(() => {
    inFlightProfiles.delete(user.uid);
  });

  inFlightProfiles.set(user.uid, task);
  return task;
}

export async function signInWithEmail(
  email: string,
  password: string,
  rememberDevice: boolean
): Promise<User> {
  await setPersistence(
    auth,
    rememberDevice ? browserLocalPersistence : browserSessionPersistence
  );
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function registerWithEmail(params: {
  displayName: string;
  email: string;
  password: string;
  rememberDevice: boolean;
  themePreference: ThemePreference;
  preferredLanguage: SupportedLanguage;
  accessibilityMode: boolean;
}): Promise<User> {
  await setPersistence(
    auth,
    params.rememberDevice ? browserLocalPersistence : browserSessionPersistence
  );
  const cred = await createUserWithEmailAndPassword(auth, params.email.trim(), params.password);
  const cleanName = params.displayName.trim().slice(0, 80);
  if (cleanName) {
    await updateProfile(cred.user, { displayName: cleanName });
  }
  await sendEmailVerification(cred.user).catch(() => {
    // Non-blocking: user can resend from Profile & Account Centre
  });
  await ensureUserProfile(cred.user, {
    displayName: cleanName,
    themePreference: params.themePreference,
    preferredLanguage: params.preferredLanguage,
    accessibilityMode: params.accessibilityMode,
  }).catch((err) => {
    // Non-blocking: allows Firebase Auth registration & email verification to proceed even if Firestore isn't enabled yet.
    console.warn("Profile document sync deferred:", err);
  });
  return cred.user;
}

export async function signInWithGoogleAccount(rememberDevice: boolean): Promise<User> {
  await setPersistence(
    auth,
    rememberDevice ? browserLocalPersistence : browserSessionPersistence
  );
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function sendPasswordReset(email: string): Promise<void> {
  // Always resolves gently in UI without revealing whether email exists.
  await sendPasswordResetEmail(auth, email.trim());
}

export async function resendVerificationEmail(): Promise<void> {
  if (!auth.currentUser) throw new Error("Please sign in first.");
  await sendEmailVerification(auth.currentUser);
}

export async function refreshEmailVerificationStatus(): Promise<boolean> {
  if (!auth.currentUser) return false;
  await reload(auth.currentUser);
  const verified = Boolean(auth.currentUser.emailVerified);
  try {
    await updateDoc(doc(db, "users", auth.currentUser.uid), {
      emailVerified: verified,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking sync error
  }
  return verified;
}

export async function updateProfileDisplayName(uid: string, nextName: string): Promise<string> {
  const clean = nextName.trim().slice(0, 80);
  if (!clean) throw new Error("Display name cannot be empty.");
  if (auth.currentUser && auth.currentUser.uid === uid) {
    await updateProfile(auth.currentUser, { displayName: clean }).catch(() => {});
  }
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, "users", uid), {
      displayName: clean,
      updatedAt: serverTimestamp(),
    });
    return clean;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateProfilePreferences(
  uid: string,
  prefs: {
    themePreference: ThemePreference;
    preferredLanguage: SupportedLanguage;
    accessibilityMode: boolean;
  }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, "users", uid), {
      themePreference: prefs.themePreference,
      preferredLanguage: prefs.preferredLanguage,
      accessibilityMode: prefs.accessibilityMode,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateCloudSyncConsent(uid: string, consent: boolean): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, "users", uid), {
      cloudSyncConsent: consent,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function changeUserPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.email) throw new Error("No email/password account is signed in.");
  const credential = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, credential);
  await updatePassword(user, newPassword);
}

// === Session Metadata Management ===

export async function registerActiveSession(uid: string): Promise<string> {
  const sessionId = getOrCreateLocalSessionId();
  const { deviceLabel, browserLabel } = detectBrowserAndDevice();
  const path = `users/${uid}/sessions/${sessionId}`;
  const ref = doc(db, "users", uid, "sessions", sessionId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, { lastActiveAt: serverTimestamp() });
    } else {
      await setDoc(ref, {
        id: sessionId,
        ownerId: uid,
        deviceLabel,
        browserLabel,
        revoked: false,
        createdAt: serverTimestamp(),
        lastActiveAt: serverTimestamp(),
      });
    }
    return sessionId;
  } catch (err) {
    // Non-blocking session tracking log
    console.warn("Session tracking skipped:", path, err);
    return sessionId;
  }
}

export async function listActiveSessions(uid: string): Promise<SessionMetaRecord[]> {
  const path = `users/${uid}/sessions`;
  try {
    const q = query(
      collection(db, "users", uid, "sessions"),
      where("ownerId", "==", uid),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          ownerId: String(data.ownerId || uid),
          deviceLabel: String(data.deviceLabel || "Device"),
          browserLabel: String(data.browserLabel || "Browser"),
          revoked: Boolean(data.revoked),
          createdAtIso: timestampToIso(data.createdAt),
          lastActiveAtIso: timestampToIso(data.lastActiveAt),
        };
      })
      .sort((a, b) =>
        (b.lastActiveAtIso || "").localeCompare(a.lastActiveAtIso || "")
      );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function revokeSessionRecord(uid: string, sessionId: string): Promise<void> {
  const path = `users/${uid}/sessions/${sessionId}`;
  try {
    await updateDoc(doc(db, "users", uid, "sessions", sessionId), {
      revoked: true,
      lastActiveAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// === Optional Opt-In Cloud Activity Metadata Sync ===

export async function listSyncedActivities(uid: string): Promise<SyncedActivityMeta[]> {
  const path = `users/${uid}/activities`;
  try {
    const q = query(
      collection(db, "users", uid, "activities"),
      where("ownerId", "==", uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          ownerId: String(data.ownerId || uid),
          activityType: (data.activityType || "other_workflow") as ActivityRecord["activityType"],
          title: String(data.title || "Activity"),
          currentStage: String(data.currentStage || "In Progress"),
          progressPercent:
            typeof data.progressPercent === "number" ? data.progressPercent : 0,
          status: (data.status || "in_progress") as ActivityRecord["status"],
          documentTypeLabel:
            typeof data.documentTypeLabel === "string" ? data.documentTypeLabel : undefined,
          preferredLanguage: (data.preferredLanguage === "hi" || data.preferredLanguage === "mr"
            ? data.preferredLanguage
            : "en") as SupportedLanguage,
          version: typeof data.version === "number" ? data.version : 1,
          createdAtIso: timestampToIso(data.createdAt),
          updatedAtIso: timestampToIso(data.updatedAt),
        };
      })
      .sort((a, b) => (b.updatedAtIso || "").localeCompare(a.updatedAtIso || ""));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

/**
 * Copies ONLY user-selected safe metadata records into the authenticated user's account.
 * NEVER uploads raw files, images, extracted text, personal answers, or secrets.
 */
export async function syncSelectedActivitiesMeta(
  uid: string,
  activities: ActivityRecord[]
): Promise<number> {
  if (activities.length === 0) return 0;
  const path = `users/${uid}/activities`;
  try {
    const batch = writeBatch(db);
    for (const act of activities.slice(0, 30)) {
      const safeId = sanitizeId(act.id);
      const ref = doc(db, "users", uid, "activities", safeId);
      const payload: Record<string, unknown> = {
        id: safeId,
        ownerId: uid,
        activityType: act.activityType,
        title: act.title.slice(0, 140),
        currentStage: act.currentStage.slice(0, 80),
        progressPercent: Math.min(100, Math.max(0, Math.round(act.progressPercent))),
        status: act.status,
        preferredLanguage: act.preferredLanguage,
        version: Math.min(100, Math.max(1, Math.round(act.version))),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (act.documentTypeLabel) {
        payload.documentTypeLabel = act.documentTypeLabel.slice(0, 80);
      }
      batch.set(ref, payload);
    }
    await batch.commit();
    return Math.min(activities.length, 30);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteSyncedActivityMeta(uid: string, activityId: string): Promise<void> {
  const path = `users/${uid}/activities/${activityId}`;
  try {
    await deleteDoc(doc(db, "users", uid, "activities", activityId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function signOutAccount(uid?: string, sessionId?: string | null): Promise<void> {
  if (uid && sessionId) {
    await revokeSessionRecord(uid, sessionId).catch(() => {});
  }
  clearLocalSessionId();
  await signOut(auth);
}

/**
 * Deletes the authenticated user's remote Firestore metadata (activities, sessions, profile)
 * and then deletes their Firebase Auth account. Requires recent sign-in or password confirmation.
 */
export async function deleteAccountAndRemoteData(
  currentPassword?: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error("No account is currently signed in.");

  if (currentPassword && user.email) {
    const cred = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, cred);
  }

  const uid = user.uid;
  // Delete subcollections owned by the user
  const [actsSnap, sessSnap] = await Promise.all([
    getDocs(query(collection(db, "users", uid, "activities"), where("ownerId", "==", uid), limit(100))),
    getDocs(query(collection(db, "users", uid, "sessions"), where("ownerId", "==", uid), limit(100))),
  ]);
  const batch = writeBatch(db);
  actsSnap.docs.forEach((d) => batch.delete(d.ref));
  sessSnap.docs.forEach((d) => batch.delete(d.ref));
  batch.delete(doc(db, "users", uid));
  await batch.commit();

  clearLocalSessionId();
  await deleteUser(user);
}

export function buildAccountExportJson(
  profile: UserProfileRecord,
  syncedActivities: SyncedActivityMeta[],
  sessions: SessionMetaRecord[]
): string {
  return JSON.stringify(
    {
      exportedBy: "FormSaathi AI — Account Data Export",
      privacyNote:
        "Account metadata export only. Uploaded documents, extracted text, form answers, passwords, and API keys are never stored remotely.",
      exportedAt: new Date().toISOString(),
      profile: {
        uid: profile.uid,
        displayName: profile.displayName,
        email: profile.email,
        emailVerified: profile.emailVerified,
        themePreference: profile.themePreference,
        preferredLanguage: profile.preferredLanguage,
        accessibilityMode: profile.accessibilityMode,
        cloudSyncConsent: profile.cloudSyncConsent,
        createdAt: profile.createdAtIso,
        updatedAt: profile.updatedAtIso,
      },
      syncedActivities,
      sessions,
    },
    null,
    2
  );
}
