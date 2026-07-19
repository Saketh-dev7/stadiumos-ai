/**
 * Fan Assistant service (Milestone 1, Part B)
 * ==============================================
 *
 * The one place `POST /api/fan` (see `route.ts`) turns a validated
 * `FanRequestBody` into a shaped `FanApiResult`. Owns the full pipeline
 * documented in the milestone spec:
 *
 *   question/scenarioId/seed/simulationTime
 *     -> generateStadiumSnapshot   (Phase 1, deterministic)
 *     -> buildOperationalIntelligenceReport (Phase 2, deterministic)
 *     -> buildAIContextPayload     (Phase 2->3 boundary, sanitized)
 *     -> AIOrchestrator.generate() (Phase 3, AI explains only)
 *     -> FanApiResult              (this module)
 *
 * The AI layer never influences which findings/recommendations exist -
 * it only explains a payload that deterministic code already produced.
 * This module adds no new AI calls of its own and performs no
 * unsanitized string interpolation into a prompt: the only free-text
 * value that reaches the model is `question`, and it flows through
 * `AIOrchestrator.generate({ question })` -> `buildFanPrompt`, which
 * sanitizes and bounds it (see `src/ai/prompts/fanPrompt.ts`).
 */

import { AIOrchestrator } from "../../../ai/orchestrator";
import { resolvePrimaryProviderName } from "../../../ai/providerSelection";
import type { AIAuditMetadata } from "../../../ai/types";
import { buildAIContextPayload } from "../../../intelligence/aiContext";
import { buildOperationalIntelligenceReport } from "../../../intelligence/report";
import type { AIContextFinding, OperationalRiskCategory } from "../../../intelligence/types";
import { generateStadiumSnapshot } from "../../../simulation/generators/snapshot";
import { DEFAULT_SCENARIO, type ScenarioConfiguration } from "../../../simulation/config/scenario";
import { MERIDIAN_PARK_STADIUM } from "../../../simulation/config/venue";
import { createEpochMillis, type EpochMillis } from "../../../domain/stadium/time";
import { ApiError } from "../_lib/errors";
import { computeFanConfidence, type FanConfidence } from "./confidence";
import type { FanRequestBody } from "./schema";

/** Only scenario currently implemented (see `src/simulation/config/scenario.ts`
 * doc comment - the full Scenario Simulator is a later milestone). Kept
 * as a lookup table rather than an if/else so adding a scenario later is
 * additive. */
const KNOWN_SCENARIOS: Readonly<Record<string, ScenarioConfiguration>> = {
  [DEFAULT_SCENARIO.id]: DEFAULT_SCENARIO,
};

const DEFAULT_SEED = "stadiumos-fan-default";

export interface FanEvidenceItem {
  readonly id: string;
  readonly category: OperationalRiskCategory;
  readonly severity: AIContextFinding["severity"];
  readonly riskScore: number;
  readonly title: string;
  readonly summary: string;
}

export interface FanSnapshotMeta {
  readonly snapshotId: string;
  readonly venueId: string;
  readonly scenarioId: string;
  readonly seed: string;
  readonly simulationTime: number;
  readonly generatedAt: number;
}

export interface FanApiResult {
  readonly answer: string;
  readonly summary: string;
  readonly recommendations: readonly string[];
  readonly cautions: readonly string[];
  readonly confidence: FanConfidence;
  readonly evidence: readonly FanEvidenceItem[];
  readonly audit: AIAuditMetadata & { readonly deterministicFallback: boolean };
  readonly snapshot: FanSnapshotMeta;
}

export interface FanServiceDependencies {
  readonly orchestrator?: AIOrchestrator;
  /** Injectable clock for deterministic tests; defaults to `Date.now`. */
  readonly now?: () => number;
}

function resolveScenario(scenarioId: string | undefined): ScenarioConfiguration {
  if (!scenarioId) {
    return DEFAULT_SCENARIO;
  }
  const found = KNOWN_SCENARIOS[scenarioId];
  if (!found) {
    throw new ApiError(
      "unknown_scenario",
      `Unknown scenarioId "${scenarioId}". Supported scenarios: ${Object.keys(KNOWN_SCENARIOS).join(", ")}.`,
    );
  }
  return found;
}

function toEpochMillis(value: number | undefined, fallback: number): EpochMillis {
  try {
    return createEpochMillis(value ?? fallback);
  } catch {
    // `simulationTime` is already Zod-validated as a non-negative
    // integer before this runs; this only guards the `fallback` path
    // (a clock returning something unexpected) and reports it the same
    // safe way as any other bad input rather than throwing a raw error.
    throw new ApiError("validation_error", "simulationTime could not be interpreted as a valid timestamp.");
  }
}

/**
 * Run the full Fan Assistant pipeline for one validated request. Pure
 * with respect to global state except for the injectable `now` clock -
 * given the same `input`, `now`, and orchestrator behavior, the
 * deterministic portions (snapshot, report, context) are always
 * identical.
 */
export async function runFanAssistant(
  input: FanRequestBody,
  deps: FanServiceDependencies = {},
): Promise<FanApiResult> {
  const scenario = resolveScenario(input.scenarioId);
  const seed = input.seed ?? DEFAULT_SEED;
  const now = deps.now ?? Date.now;
  const nowMillis = now();

  const generatedAt = toEpochMillis(undefined, nowMillis);
  const simulationTime = toEpochMillis(input.simulationTime, nowMillis);

  const snapshot = generateStadiumSnapshot({
    venue: MERIDIAN_PARK_STADIUM,
    seed,
    simulationTime,
    generatedAt,
    scenario,
  });

  const report = buildOperationalIntelligenceReport(snapshot);
  const context = buildAIContextPayload(report);

  const orchestrator = deps.orchestrator ?? new AIOrchestrator();
  const primaryProvider = resolvePrimaryProviderName();

  const result = await orchestrator.generate({
    context,
    audience: "fan",
    primaryProvider,
    question: input.question,
  });

  const confidence = computeFanConfidence(result.audit, context);

  const cautions =
    result.audit.provider === "deterministic"
      ? [
          ...result.response.cautions,
          "This is a general operational summary - the assistant could not process your specific question right now.",
        ]
      : result.response.cautions;

  return {
    answer: result.response.narrative,
    summary: result.response.headline,
    recommendations: result.response.keyPoints,
    cautions,
    confidence,
    evidence: context.findings.map((finding) => ({
      id: finding.id,
      category: finding.category,
      severity: finding.severity,
      riskScore: finding.riskScore,
      title: finding.title,
      summary: finding.summary,
    })),
    audit: {
      provider: result.audit.provider,
      retryCount: result.audit.retryCount,
      fallbackUsed: result.audit.fallbackUsed,
      durationMs: result.audit.durationMs,
      schemaVersion: result.audit.schemaVersion,
      deterministicFallback: result.deterministicFallback,
    },
    snapshot: {
      snapshotId: snapshot.id,
      venueId: snapshot.venue.id,
      scenarioId: scenario.id,
      seed: snapshot.seed,
      simulationTime: snapshot.simulationTime,
      generatedAt: snapshot.generatedAt,
    },
  };
}
