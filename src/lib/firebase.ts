import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import {
  doc,
  getDocFromServer,
  getFirestore,
} from "firebase/firestore";
import firebaseConfig from "../../firebase-applet-config.json";

export const firebaseProjectId = firebaseConfig.projectId;
export const firestoreDatabaseId = firebaseConfig.firestoreDatabaseId;
export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    firebaseConfig.appId &&
    firebaseConfig.firestoreDatabaseId &&
    firebaseConfig.projectId !== "remixed-project-id"
);

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);
// CRITICAL: Explicitly pass the provisioned database ID (never rely on "(default)").
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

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
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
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
  if (connectionTested || !isFirebaseConfigured) return isFirebaseConfigured;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, "test", "connection"));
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

/**
 * Friendly, privacy-safe Firebase Auth error mapper (never reveals whether an account exists
 * for password reset or credential checks).
 */
export function formatAuthError(err: unknown): string {
  const code =
    err && typeof err === "object" && "code" in err
      ? String((err as { code?: unknown }).code)
      : "";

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
    case "auth/operation-not-allowed":
      return "Email/Password sign-in is not yet enabled in Firebase Console for this project. Enable it under Authentication → Sign-in method, or use Continue with Google Account / Guest Mode.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a moment before trying again.";
    case "auth/popup-closed-by-user":
      return "Sign-in window was closed before finishing.";
    case "auth/popup-blocked":
      return "Your browser blocked the sign-in window. Please allow popups for this site and try again.";
    case "auth/unauthorized-domain":
      return "This preview domain is not yet allowlisted in Firebase Authentication → Settings → Authorized domains.";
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
  const code =
    err && typeof err === "object" && "code" in err
      ? String((err as { code?: unknown }).code)
      : "";
  return code === "auth/operation-not-allowed";
}
