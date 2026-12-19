import { GoogleGenAI } from "@google/genai";

let cachedClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error(
      "GEMINI_API_KEY is not configured on the server. Add your Gemini API key in Settings > Secrets."
    ) as Error & { statusCode?: number; code?: string };
    err.statusCode = 503;
    err.code = "MISSING_API_KEY";
    throw err;
  }

  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
  }
  return cachedClient;
}

export const DEFAULT_GEMINI_MODEL = "gemini-helium";

function isTransientError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const candidate = err as { status?: number; statusCode?: number; message?: string };
  const status = candidate.status ?? candidate.statusCode;
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  const msg = (candidate.message || "").toLowerCase();
  return (
    msg.includes("rate limit") ||
    msg.includes("temporarily unavailable") ||
    msg.includes("timeout") ||
    msg.includes("overloaded") ||
    msg.includes("fetch failed")
  );
}

export async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt === maxAttempts || !isTransientError(err)) {
        throw err;
      }
      const delayMs = 600 * Math.pow(2, attempt - 1);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

export function extractJsonFromText<T>(raw: string | undefined): T {
  const text = (raw ?? "").trim();
  if (!text) {
    throw new Error("The AI model returned an empty response. Please try again.");
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    const fenced = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    if (fenced && fenced[1]) {
      return JSON.parse(fenced[1].trim()) as T;
    }
    const objStart = text.indexOf("{");
    const objEnd = text.lastIndexOf("}");
    if (objStart >= 0 && objEnd > objStart) {
      return JSON.parse(text.slice(objStart, objEnd + 1)) as T;
    }
    throw new Error("The AI response could not be parsed as structured JSON. Please retry.");
  }
}

export function formatGeminiApiError(err: unknown): {
  status: number;
  message: string;
  code: string;
} {
  const candidate = (err ?? {}) as {
    status?: number;
    statusCode?: number;
    code?: string;
    message?: string;
  };

  if (candidate.code === "MISSING_API_KEY") {
    return {
      status: 503,
      code: "MISSING_API_KEY",
      message:
        "Server AI service is not configured yet. Please check your GEMINI_API_KEY in Settings > Secrets.",
    };
  }

  const rawMsg = candidate.message || "Unexpected server error while contacting Gemini.";
  const lower = rawMsg.toLowerCase();

  if (
    candidate.status === 403 ||
    lower.includes("permission_denied") ||
    lower.includes("api_key_invalid") ||
    lower.includes("api key not valid")
  ) {
    return {
      status: 403,
      code: "AUTH_ERROR",
      message:
        "The configured Gemini API key was rejected. Please verify the key in Settings > Secrets.",
    };
  }

  if (candidate.status === 429 || lower.includes("resource_exhausted") || lower.includes("quota")) {
    return {
      status: 429,
      code: "RATE_LIMITED",
      message:
        "The AI service quota is temporarily reached. Please wait a moment and try again, or check your key tier in Settings > Secrets.",
    };
  }

  if (candidate.status === 404 || lower.includes("not_found")) {
    return {
      status: 502,
      code: "MODEL_NOT_FOUND",
      message:
        "The requested Gemini model is unavailable right now. Please try again shortly.",
    };
  }

  const status =
    typeof candidate.statusCode === "number"
      ? candidate.statusCode
      : typeof candidate.status === "number" && candidate.status >= 400 && candidate.status < 600
      ? candidate.status
      : 502;

  return {
    status,
    code: candidate.code || "GEMINI_ERROR",
    message: rawMsg.length > 260 ? rawMsg.slice(0, 260) + "…" : rawMsg,
  };
}
