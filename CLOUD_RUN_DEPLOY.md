# Deploying FormSaathi AI to Google Cloud Run

> **Status note:** No cloud deployment has been performed automatically. Use the commands below when deploying to your own Google Cloud project.

## Required Environment Variables & Secrets

| Variable | Storage | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | Secret Manager (required) | Server-side `@google/genai` Interactions API key (`gemini-helium`) |
| `PORT` | Automatic (`8080` on Cloud Run) | HTTP listen port |
| `NODE_ENV` | `production` | Enables static SPA serving from `/dist` |
| `ENABLE_STRUCTURED_LOGS` | Optional (`true`) | Enables single-line JSON structured logs outside Cloud Run |

## Quick Deployment Steps

1. **Authenticate and select your project**
   ```bash
   gcloud auth login
   gcloud config set project YOUR_GCP_PROJECT_ID
   ```

2. **Store `GEMINI_API_KEY` in Secret Manager**
   ```bash
   printf '%s' "YOUR_GEMINI_API_KEY" | gcloud secrets create GEMINI_API_KEY --data-file=-
   ```

3. **Build and deploy to Cloud Run**
   ```bash
   gcloud run deploy formsaathi-ai \
     --source . \
     --region asia-southeast1 \
     --allow-unauthenticated \
     --set-secrets="GEMINI_API_KEY=GEMINI_API_KEY:latest" \
     --set-env-vars="NODE_ENV=production"
   ```

4. **Verify Runtime Status & Structured Cloud Logging**
   - Hit `GET /api/verify/runtime-status` on the deployed URL. It should report `gcpConfigured: true`, `structuredLogging: true`, and `modelConfigured: true` (without exposing any secret value).
   - Structured operational JSON logs from `server/telemetry.ts` automatically appear in Google Cloud Logging with zero raw document text or PII.
