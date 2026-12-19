/**
 * FormSaathi AI — Automated Multi-Agent Verification & Evaluation Test Suite
 * Run via: npx tsx scripts/verifyAgentSuite.ts
 */
import assert from "node:assert/strict";
import {
  EVALUATION_TEST_CASES,
  PRIMARY_DEMO_BUNDLE,
} from "../src/data/verifiableDemoBundles.ts";
import { orchestrateVerifiableAnalysis } from "../src/lib/agentOrchestrator.ts";
import {
  aggregateEvaluationReport,
  scoreEvaluationCase,
} from "../src/lib/verificationEngine.ts";
import { emitStructuredTelemetry, isGoogleCloudRuntime } from "../server/telemetry.ts";

async function main() {
  console.log("=== FormSaathi AI Automated Verification Suite ===");

  // 1. Primary controlled demo bundle through bounded parallel orchestrator
  const eventsSeen: string[] = [];
  const primary = await orchestrateVerifiableAnalysis(
    PRIMARY_DEMO_BUNDLE.id,
    PRIMARY_DEMO_BUNDLE.title,
    PRIMARY_DEMO_BUNDLE.documents,
    {
      maxConcurrency: 2,
      perTaskTimeoutMs: 5000,
      maxRetries: 2,
      onEvent: (ev) => eventsSeen.push(ev.eventType),
    }
  );

  assert.ok(primary.compiler.requirements.length >= 6, "Should compile primary requirements");
  assert.ok(primary.mapper.facts.length >= 8, "Should extract supporting evidence facts");
  assert.equal(
    primary.verifier.citationChecksValid,
    primary.verifier.citationChecksTotal,
    "Every extracted citation in controlled demo must verify verbatim in source"
  );
  assert.ok(
    primary.parallelStats.peakInFlight <= 2,
    `Bounded pool must respect maxConcurrency=2 (got ${primary.parallelStats.peakInFlight})`
  );
  assert.ok(eventsSeen.length >= 6, "Observability stream should emit lifecycle events");

  const findingKinds = new Set(primary.validation.findings.map((f) => f.kind));
  assert.ok(findingKinds.has("inconsistent_name"), "Must detect name inconsistency");
  assert.ok(findingKinds.has("conflicting_date"), "Must detect DOB mismatch");
  assert.ok(findingKinds.has("duplicate_document"), "Must detect duplicate upload");
  assert.ok(findingKinds.has("outdated_document"), "Must detect outdated income certificate");
  assert.ok(
    primary.compiler.promptInjectionSignals.length +
      primary.mapper.promptInjectionSignals.length >=
      1,
    "Must isolate prompt-injection signals"
  );

  // 2. Duplicate concurrent job protection (must coalesce into exact same taskId/promise)
  const [jobA, jobB] = await Promise.all([
    orchestrateVerifiableAnalysis(
      "dedupe-test",
      "Dedupe Test",
      PRIMARY_DEMO_BUNDLE.documents,
      { maxConcurrency: 3 }
    ),
    orchestrateVerifiableAnalysis(
      "dedupe-test",
      "Dedupe Test",
      PRIMARY_DEMO_BUNDLE.documents,
      { maxConcurrency: 3 }
    ),
  ]);
  assert.equal(
    jobA.taskId,
    jobB.taskId,
    "Concurrent identical jobs must coalesce to prevent duplicate execution"
  );

  // 3. Privacy check on observability events (no API keys / raw secrets / CoT fields)
  const serializedObs = JSON.stringify(primary.observabilityEvents);
  assert.ok(!/AIza[0-9A-Za-z_-]{20,}/.test(serializedObs), "Telemetry must never contain API keys");
  assert.ok(!/"chainOfThought"|"reasoning"|"password"/.test(serializedObs), "Telemetry must not expose CoT or secrets");

  // 4. Structured server telemetry check (honest GCP detection)
  const telRecord = emitStructuredTelemetry({
    severity: "INFO",
    eventType: "suite_probe",
    route: "/api/verify/semantic-audit",
    statusCode: 200,
    durationMs: 42,
    model: "gemini-helium",
    totalTokens: 120,
  });
  assert.equal(telRecord.gcpConfigured, isGoogleCloudRuntime(), "Must honestly report GCP runtime detection");

  // 5. Full 11-scenario Evaluation Laboratory run
  const caseResults = [];
  for (const tc of EVALUATION_TEST_CASES) {
    const run = await orchestrateVerifiableAnalysis(tc.id, tc.title, tc.documents, {
      maxConcurrency: 3,
    });
    const scored = scoreEvaluationCase(tc, run);
    caseResults.push(scored);
    if (!scored.passed) {
      console.error(`FAILED CASE: ${tc.id} (${tc.title})`, scored.notes);
    }
  }
  const report = aggregateEvaluationReport("deterministic_only", caseResults);

  console.log("PRIMARY DEMO:", {
    requirements: primary.compiler.requirements.length,
    facts: primary.mapper.facts.length,
    citations: `${primary.verifier.citationChecksValid}/${primary.verifier.citationChecksTotal}`,
    findings: Array.from(findingKinds),
    injections:
      primary.compiler.promptInjectionSignals.length +
      primary.mapper.promptInjectionSignals.length,
    peakInFlight: primary.parallelStats.peakInFlight,
    maxConcurrency: primary.parallelStats.maxConcurrency,
    readinessScore: primary.readinessSummary.scorePercent,
    eventsCount: primary.observabilityEvents.length,
  });

  console.log("EVALUATION SUITE:", {
    passed: `${report.casesPassed}/${report.casesTotal}`,
    errored: report.casesErrored,
    citationCorrectness: report.aggregate.evidenceCitationCorrectness,
    evidencePrecision: report.aggregate.evidencePrecision,
    evidenceCoverage: report.aggregate.evidenceCoverage,
    conflictRecall: report.aggregate.conflictDetectionRecall,
    unsupportedClaimRate: report.aggregate.unsupportedClaimRate,
    abstentionAccuracy: report.aggregate.abstentionAccuracy,
    avgLatencyMs: report.aggregate.avgLatencyMs,
  });

  assert.equal(
    report.casesPassed,
    EVALUATION_TEST_CASES.length,
    `Expected all ${EVALUATION_TEST_CASES.length} evaluation scenarios to pass`
  );
  console.log("ALL AUTOMATED CHECKS PASSED.");
}

main().catch((err) => {
  console.error("TEST SUITE FAILED:", err);
  process.exit(1);
});
