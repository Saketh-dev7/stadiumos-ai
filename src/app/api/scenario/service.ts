/**
 * Scenario Simulator service (Milestone 4)
 * =========================================
 *
 * Implements the same deterministic snapshot -> intelligence -> AI
 * context pipeline used by the other operational endpoints. The simulator
 * surface exposes scenario metadata and reuses the existing confidence
 * rule for trust signals.
 */

import { AIOrchestrator } from "../../../ai/orchestrator";
import { resolvePrimaryProviderName } from "../../../ai/providerSelection";
import { buildAIContextPayload } from "../../../intelligence/aiContext";
import { buildOperationalIntelligenceReport } from "../../../intelligence/report";
import { buildDeterministicExplanation } from "../../../ai/deterministicExplanation";
import { generateStadiumSnapshot } from "../../../simulation/generators/snapshot";
import {
  DEFAULT_SCENARIO,
  KNOWN_SCENARIOS,
  type ScenarioConfiguration,
} from "../../../simulation/config/scenario";
import { MERIDIAN_PARK_STADIUM } from "../../../simulation/config/venue";
import { createEpochMillis, type EpochMillis } from "../../../domain/stadium/time";
import { ApiError } from "../_lib/errors";
import { computeScenarioConfidence, type ScenarioConfidence } from "./confidence";
import type { ScenarioRequestBody } from "./schema";
import type { AIAuditMetadata } from "../../../ai/types";

const DEFAULT_SEED = "stadiumos-scenario-default";

export interface ScenarioEvidenceItem {
  readonly id: string;
  readonly category: string;
  readonly severity: string;
  readonly riskScore: number;
  readonly title: string;
  readonly summary: string;
}

export interface ScenarioSnapshotMeta {
  readonly snapshotId: string;
  readonly venueId: string;
  readonly scenarioId: string;
  readonly seed: string;
  readonly simulationTime: number;
  readonly generatedAt: number;
}

export interface ScenarioScenarioMeta {
  readonly id: string;
  readonly name: string;
  readonly description: string;
}

export interface ScenarioApiResult {
  readonly summary: string;
  readonly operationalImpact: string;
  readonly recommendedActions: readonly string[];
  readonly aiExplanation: string;
  readonly confidence: ScenarioConfidence;
  readonly evidence: readonly ScenarioEvidenceItem[];
  readonly audit: AIAuditMetadata & { readonly deterministicFallback: boolean };
  readonly snapshot: ScenarioSnapshotMeta;
  readonly scenario: ScenarioScenarioMeta;
}

export interface ScenarioServiceDependencies {
  readonly orchestrator?: AIOrchestrator;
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
    throw new ApiError("validation_error", "simulationTime could not be interpreted as a valid timestamp.");
  }
}

export async function runScenarioSimulation(
  input: ScenarioRequestBody,
  deps: ScenarioServiceDependencies = {},
): Promise<ScenarioApiResult> {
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
    audience: "staff",
    primaryProvider,
  });

  const confidence = computeScenarioConfidence(result.audit, context);

  const deterministicExplanation = buildDeterministicExplanation(context, "staff");
  const operationalImpact = deterministicExplanation.headline;

  const explanation =
    result.audit.provider === "deterministic"
      ? "The AI explanation is unavailable because the deterministic fallback was used. This is a direct restatement of the venue intelligence."
      : `AI explanation: ${result.response.narrative}`;

  return {
    summary: result.response.headline,
    operationalImpact,
    recommendedActions: result.response.keyPoints,
    aiExplanation: explanation,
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
    scenario: {
      id: scenario.id,
      name: scenario.name,
      description: scenario.description,
    },
  };
}
