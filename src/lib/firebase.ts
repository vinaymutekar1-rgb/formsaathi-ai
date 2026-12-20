import { initializeApp, getApps, getApp } from "firebase/app";
import type { FirebaseApp, FirebaseOptions } from "firebase/app";
import { getAuth } from "firebase/auth";
import type { Auth } from "firebase/auth";
import {
  doc,
  getDocFromServer,
  getFirestore,
} from "firebase/firestore";
import type { Firestore } from "firebase/firestore";
import appletConfig from "../../firebase-applet-config.json";

export const EXPECTED_TARGET_PROJECT_ID = "gdp-event-uckbma";

export type FirebaseConfigSource = "env" | "applet-config" | "missing";

interface ResolvedFirebaseConfig {
  options: FirebaseOptions;
  firestoreDatabaseId: string;
  source: FirebaseConfigSource;
  isConfigured: boolean;
  missingEnvVars: string[];
}

function readEnv(key: string): string {
  try {
    const val = (import.meta.env as Record<string, unknown> | undefined)?.[key];
    return typeof val === "string" ? val.trim() : "";
  } catch {
    return "";
  }
}

function resolveFirebaseConfig(): ResolvedFirebaseConfig {
  const envVars = {
    VITE_FIREBASE_API_KEY: readEnv("VITE_FIREBASE_API_KEY"),
    VITE_FIREBASE_AUTH_DOMAIN: readEnv("VITE_FIREBASE_AUTH_DOMAIN"),
    VITE_FIREBASE_PROJECT_ID: readEnv("VITE_FIREBASE_PROJECT_ID"),
    VITE_FIREBASE_STORAGE_BUCKET: readEnv("VITE_FIREBASE_STORAGE_BUCKET"),
    VITE_FIREBASE_MESSAGING_SENDER_ID: readEnv("VITE_FIREBASE_MESSAGING_SENDER_ID"),
    VITE_FIREBASE_APP_ID: readEnv("VITE_FIREBASE_APP_ID"),
    VITE_FIREBASE_MEASUREMENT_ID: readEnv("VITE_FIREBASE_MEASUREMENT_ID"),
    VITE_FIREBASE_FIRESTORE_DATABASE_ID: readEnv("VITE_FIREBASE_FIRESTORE_DATABASE_ID"),
  };

  const requiredEnvKeys = [
    "VITE_FIREBASE_API_KEY",
    "VITE_FIREBASE_AUTH_DOMAIN",
    "VITE_FIREBASE_PROJECT_ID",
    "VITE_FIREBASE_APP_ID",
  ] as const;

  const hasAnyEnv = Object.values(envVars).some(Boolean);
  const missingEnvVars = requiredEnvKeys.filter((k) => !envVars[k]);

  if (missingEnvVars.length === 0) {
    return {
      options: {
        apiKey: envVars.VITE_FIREBASE_API_KEY,
        authDomain: envVars.VITE_FIREBASE_AUTH_DOMAIN,
        projectId: envVars.VITE_FIREBASE_PROJECT_ID,
        storageBucket: envVars.VITE_FIREBASE_STORAGE_BUCKET || undefined,
        messagingSenderId: envVars.VITE_FIREBASE_MESSAGING_SENDER_ID || undefined,
        appId: envVars.VITE_FIREBASE_APP_ID,
        measurementId: envVars.VITE_FIREBASE_MEASUREMENT_ID || undefined,
      },
      firestoreDatabaseId: envVars.VITE_FIREBASE_FIRESTORE_DATABASE_ID || "(default)",
      source: "env",
      isConfigured: envVars.VITE_FIREBASE_PROJECT_ID !== "remixed-project-id",
      missingEnvVars: [],
    };
  }

  // Fallback to provisioned firebase-applet-config.json when complete VITE_FIREBASE_* env overrides are not supplied.
  const hasAppletConfig = Boolean(
    appletConfig.apiKey &&
      appletConfig.authDomain &&
      appletConfig.projectId &&
      appletConfig.appId &&
      appletConfig.projectId !== "remixed-project-id"
  );

  if (hasAppletConfig && !hasAnyEnv) {
    return {
      options: {
        apiKey: appletConfig.apiKey,
        authDomain: appletConfig.authDomain,
        projectId: appletConfig.projectId,
        storageBucket: appletConfig.storageBucket || undefined,
        messagingSenderId: appletConfig.messagingSenderId || undefined,
        appId: appletConfig.appId,
      },
      firestoreDatabaseId: appletConfig.firestoreDatabaseId || "(default)",
      source: "applet-config",
      isConfigured: true,
      missingEnvVars: [],
    };
  }

  if (hasAppletConfig && hasAnyEnv) {
    // Partial env overrides present: keep applet config safely active while surfacing which env vars are incomplete.
    return {
      options: {
        apiKey: appletConfig.apiKey,
        authDomain: appletConfig.authDomain,
        projectId: appletConfig.projectId,
        storageBucket: appletConfig.storageBucket || undefined,
        messagingSenderId: appletConfig.messagingSenderId || undefined,
        appId: appletConfig.appId,
      },
      firestoreDatabaseId: appletConfig.firestoreDatabaseId || "(default)",
      source: "applet-config",
      isConfigured: true,
      missingEnvVars: [...missingEnvVars],
    };
  }

  return {
    options: {},
    firestoreDatabaseId: "",
    source: "missing",
    isConfigured: false,
    missingEnvVars: [...missingEnvVars],
  };
}

const resolved = resolveFirebaseConfig();

export const firebaseProjectId = resolved.options.projectId || "";
export const firestoreDatabaseId = resolved.firestoreDatabaseId;
export const firebaseConfigSource: FirebaseConfigSource = resolved.source;
export const missingFirebaseEnvVars: string[] = resolved.missingEnvVars;
export const isFirebaseConfigured = resolved.isConfigured;
export const isTargetProjectConnected =
  resolved.isConfigured && firebaseProjectId === EXPECTED_TARGET_PROJECT_ID;

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;

if (resolved.isConfigured) {
  try {
    appInstance = getApps().length > 0 ? getApp() : initializeApp(resolved.options);
    authInstance = getAuth(appInstance);
    // Explicitly pass the configured database ID when non-default.
    dbInstance =
      resolved.firestoreDatabaseId && resolved.firestoreDatabaseId !== "(default)"
        ? getFirestore(appInstance, resolved.firestoreDatabaseId)
        : getFirestore(appInstance);
  } catch (err) {
    console.warn("Firebase initialization skipped due to configuration error:", err);
    appInstance = null;
    authInstance = null;
    dbInstance = null;
  }
}

export const firebaseApp = appInstance;
export const auth = authInstance as Auth;
export const db = dbInstance as Firestore;

export async function getCurrentIdToken(forceRefresh = false): Promise<string | null> {
  if (!authInstance?.currentUser) return null;
  try {
    return await authInstance.currentUser.getIdToken(forceRefresh);
  } catch {
    return null;
  }
}

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: authInstance?.currentUser?.uid,
      email: authInstance?.currentUser?.email,
      emailVerified: authInstance?.currentUser?.emailVerified,
      isAnonymous: authInstance?.currentUser?.isAnonymous,
      tenantId: authInstance?.currentUser?.tenantId,
      providerInfo:
        authInstance?.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;

/**
 * Lightweight startup connectivity check per Firebase integration guidance.
 * Non-blocking: Guest Mode remains fully functional even offline.
 */
export async function testFirestoreConnection(): Promise<boolean> {
  if (connectionTested || !isFirebaseConfigured || !dbInstance) return isFirebaseConfigured;
  connectionTested = true;
  try {
    await getDocFromServer(doc(dbInstance, "test", "connection"));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes("offline")) {
      console.warn("Firestore appears offline; local Guest Mode remains available.");
      return false;
    }
    // Permission denied on /test/connection is expected under default-deny rules and still proves connectivity.
    return true;
  }
}

export function getFirebaseErrorCode(err: unknown): string {
  return err && typeof err === "object" && "code" in err
    ? String((err as { code?: unknown }).code)
    : "";
}

/**
 * Friendly, privacy-safe Firebase Auth error mapper (never reveals whether an account exists
 * for password reset or credential checks, and never leaks internal stack traces).
 */
export function formatAuthError(err: unknown): string {
  const code = getFirebaseErrorCode(err);

  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Email or password did not match. Please double-check and try again.";
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/email-already-in-use":
      return "An account with this email already exists. Try signing in instead.";
    case "auth/weak-password":
      return "Please choose a stronger password (at least 8 characters with letters and numbers).";
    case "auth/account-exists-with-different-credential":
      return "An account already exists with this email using a different sign-in method. Try signing in with your original method first.";
    case "auth/operation-not-allowed":
      return "This sign-in provider is not yet enabled in Firebase Console for this project. Enable it under Authentication → Sign-in method, or continue in Guest Mode.";
    case "auth/configuration-not-found":
    case "auth/invalid-api-key":
    case "auth/project-not-found":
      return "Firebase Authentication configuration is missing or invalid. Verify your VITE_FIREBASE_* environment variables and Firebase Console setup.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a few minutes before trying again.";
    case "auth/popup-closed-by-user":
      return "Sign-in window was closed before finishing.";
    case "auth/cancelled-popup-request":
      return "Sign-in was cancelled because another sign-in request started. Please try again.";
    case "auth/popup-blocked":
      return "Your browser blocked the sign-in window. Please allow popups for this site and try again.";
    case "auth/unauthorized-domain":
      return "This domain is not yet allowlisted in Firebase Console under Authentication → Settings → Authorized domains.";
    case "auth/requires-recent-login":
      return "For your security, please sign out and sign back in (or re-enter your current password) before making this change.";
    case "auth/network-request-failed":
      return "Network error while contacting authentication. You can keep using FormSaathi AI in Guest Mode.";
    case "auth/user-disabled":
      return "This account has been disabled. Contact support if this seems unexpected.";
    default:
      if (err instanceof Error && err.message && !err.message.includes("Firebase:")) {
        return err.message;
      }
      return "Unable to complete that authentication step right now. Please try again.";
  }
}

export function isProviderDisabledError(err: unknown): boolean {
  const code = getFirebaseErrorCode(err);
  return code === "auth/operation-not-allowed";
}

export function isFatalResetConfigError(err: unknown): boolean {
  const code = getFirebaseErrorCode(err);
  return (
    code === "auth/too-many-requests" ||
    code === "auth/operation-not-allowed" ||
    code === "auth/configuration-not-found" ||
    code === "auth/invalid-api-key" ||
    code === "auth/unauthorized-domain" ||
    code === "auth/network-request-failed"
  );
}
