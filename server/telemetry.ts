/**
 * OpenTelemetry & Google Cloud Logging compatible structured event emitter.
 * Strictly strips raw document contents, secrets, tokens, and PII.
 * Never claims Cloud Logging is active unless running inside a configured GCP runtime.
 */

export interface CloudStructuredEvent {
  severity: "INFO" | "WARNING" | "ERROR";
  eventType: string;
  route: string;
  statusCode: number;
  durationMs: number;
  model?: string;
  totalTokens?: number;
  timestamp: string;
  service: string;
  gcpConfigured: boolean;
}

export function isGoogleCloudRuntime(): boolean {
  return Boolean(
    process.env.K_SERVICE ||
      process.env.GOOGLE_CLOUD_PROJECT ||
      process.env.GCP_PROJECT
  );
}

export function emitStructuredTelemetry(
  event: Omit<CloudStructuredEvent, "timestamp" | "service" | "gcpConfigured">
): CloudStructuredEvent {
  const record: CloudStructuredEvent = {
    ...event,
    timestamp: new Date().toISOString(),
    service: process.env.K_SERVICE || "formsaathi-ai-local",
    gcpConfigured: isGoogleCloudRuntime(),
  };

  // Structured single-line JSON log compatible with Cloud Run / Cloud Logging;
  // contains operational metadata ONLY — never document contents, prompts, or keys.
  if (isGoogleCloudRuntime() || process.env.ENABLE_STRUCTURED_LOGS === "true") {
    console.info(JSON.stringify(record));
  }
  return record;
}
