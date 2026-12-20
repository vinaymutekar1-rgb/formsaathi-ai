import fs from "node:fs";
import path from "node:path";
import type { Request, Response, NextFunction } from "express";
import { getApp, getApps, initializeApp } from "firebase-admin/app";
import type { App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

export const EXPECTED_TARGET_PROJECT_ID = "gdp-event-uckbma";

export interface VerifiedAuthUser {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  name: string | null;
  signInProvider: string | null;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      authUser?: VerifiedAuthUser | null;
    }
  }
}

interface ResolvedServerAuthConfig {
  projectId: string | null;
  source: "env" | "applet-config" | "missing";
}

function resolveProjectId(): ResolvedServerAuthConfig {
  const envProjectId =
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.VITE_FIREBASE_PROJECT_ID?.trim() ||
    "";

  if (envProjectId && envProjectId !== "remixed-project-id") {
    return { projectId: envProjectId, source: "env" };
  }

  try {
    const configPath = path.resolve(process.cwd(), "firebase-applet-config.json");
    if (fs.existsSync(configPath)) {
      const raw = JSON.parse(fs.readFileSync(configPath, "utf-8")) as { projectId?: unknown };
      if (
        typeof raw.projectId === "string" &&
        raw.projectId.trim() &&
        raw.projectId.trim() !== "remixed-project-id"
      ) {
        return { projectId: raw.projectId.trim(), source: "applet-config" };
      }
    }
  } catch {
    // Non-fatal: fall through to missing
  }

  return { projectId: null, source: "missing" };
}

let cachedAdminApp: App | null = null;
let cachedConfig: ResolvedServerAuthConfig | null = null;

function getAdminConfig(): ResolvedServerAuthConfig {
  if (!cachedConfig) {
    cachedConfig = resolveProjectId();
  }
  return cachedConfig;
}

/**
 * Initializes Firebase Admin SDK once using ONLY projectId (Application Default Credentials on Cloud Run).
 * Never loads or commits service-account JSON private keys.
 * Verification uses verifyIdToken(token) (checkRevoked=false), which validates RS256 signatures
 * against Google's public certs and requires zero IAM roles.
 */
function getAdminApp(): App | null {
  if (cachedAdminApp) return cachedAdminApp;
  const config = getAdminConfig();
  if (!config.projectId) return null;

  try {
    cachedAdminApp =
      getApps().length > 0
        ? getApp()
        : initializeApp({
            projectId: config.projectId,
          });
    return cachedAdminApp;
  } catch {
    return null;
  }
}

function extractBearerToken(req: Request): { present: boolean; token: string | null } {
  const header = req.headers.authorization;
  if (!header) {
    return { present: false, token: null };
  }
  if (typeof header !== "string") {
    return { present: true, token: null };
  }
  const match = header.match(/^Bearer\s+(\S+)$/i);
  if (!match || !match[1] || match[1].length > 8192) {
    return { present: true, token: null };
  }
  return { present: true, token: match[1] };
}

async function verifyBearerToken(token: string): Promise<VerifiedAuthUser> {
  const adminApp = getAdminApp();
  if (!adminApp) {
    const err = new Error("Firebase Admin token verification is not configured.") as Error & {
      statusCode?: number;
      code?: string;
    };
    err.statusCode = 503;
    err.code = "AUTH_NOT_CONFIGURED";
    throw err;
  }

  const decoded = await getAuth(adminApp).verifyIdToken(token);
  const firebaseClaim = decoded.firebase as { sign_in_provider?: string } | undefined;

  return {
    uid: decoded.uid,
    email: typeof decoded.email === "string" ? decoded.email : null,
    emailVerified: Boolean(decoded.email_verified),
    name: typeof decoded.name === "string" ? decoded.name : null,
    signInProvider:
      typeof firebaseClaim?.sign_in_provider === "string"
        ? firebaseClaim.sign_in_provider
        : null,
  };
}

function sendAuthError(res: Response, status: number, code: string, message: string): void {
  res.status(status).json({ error: message, code });
}

export function getBackendAuthStatus() {
  const config = getAdminConfig();
  return {
    configured: Boolean(config.projectId),
    projectId: config.projectId,
    source: config.source,
    expectedTargetProjectId: EXPECTED_TARGET_PROJECT_ID,
    projectMatchesTarget: config.projectId === EXPECTED_TARGET_PROJECT_ID,
  };
}

/**
 * Strict middleware for protected backend routes.
 * Requires a valid Firebase ID token in Authorization: Bearer <token>.
 * Derives identity strictly from the verified token — never from request body or URL params.
 */
export async function requireFirebaseAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const { present, token } = extractBearerToken(req);

  if (!present) {
    sendAuthError(res, 401, "AUTH_REQUIRED", "Authentication required. Please sign in and retry.");
    return;
  }

  if (!token) {
    sendAuthError(res, 401, "INVALID_AUTH_HEADER", "Invalid Authorization header format.");
    return;
  }

  const adminApp = getAdminApp();
  if (!adminApp) {
    sendAuthError(
      res,
      503,
      "AUTH_NOT_CONFIGURED",
      "Backend Firebase token verification is not configured."
    );
    return;
  }

  try {
    req.authUser = await verifyBearerToken(token);
    next();
  } catch (err) {
    const code =
      err && typeof err === "object" && "code" in err
        ? String((err as { code?: unknown }).code)
        : "";
    if (code === "auth/id-token-expired") {
      sendAuthError(res, 401, "TOKEN_EXPIRED", "Your session token expired. Please sign in again.");
      return;
    }
    sendAuthError(res, 401, "INVALID_TOKEN", "Invalid or expired authentication token.");
  }
}

/**
 * Dual-mode middleware for routes accessible to both Guest Mode and signed-in users.
 * - No Authorization header: continues as Guest (req.authUser = null).
 * - Authorization header supplied: verifies strictly and rejects invalid/expired tokens with HTTP 401.
 */
export async function optionalFirebaseAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const { present, token } = extractBearerToken(req);

  if (!present) {
    req.authUser = null;
    next();
    return;
  }

  if (!token) {
    sendAuthError(res, 401, "INVALID_AUTH_HEADER", "Invalid Authorization header format.");
    return;
  }

  const adminApp = getAdminApp();
  if (!adminApp) {
    // Do not accept an unverified token silently if server config is missing.
    sendAuthError(
      res,
      503,
      "AUTH_NOT_CONFIGURED",
      "Backend Firebase token verification is not configured."
    );
    return;
  }

  try {
    req.authUser = await verifyBearerToken(token);
    next();
  } catch (err) {
    const code =
      err && typeof err === "object" && "code" in err
        ? String((err as { code?: unknown }).code)
        : "";
    if (code === "auth/id-token-expired") {
      sendAuthError(res, 401, "TOKEN_EXPIRED", "Your session token expired. Please sign in again.");
      return;
    }
    sendAuthError(res, 401, "INVALID_TOKEN", "Invalid or expired authentication token.");
  }
}
