/**
 * Command Center service (Milestone 3)
 * ======================================
 *
 * Reuses the existing deterministic snapshot + report + AI context
 * pipeline from Fan Assistant and Staff Copilot. The Command Center
 * employs the same AI orchestrator and provider-selection model so it
 * remains additive to the current architecture.
 */

import { AIOrchestrator } from "../../../ai/orchestrator";
import { resolvePrimaryProviderName } from "../../../ai/providerSelection";
import { buildAIContextPayload } from "../../../intelligence/aiContext";
import { buildOperationalIntelligenceReport } from "../../../intelligence/report";
import { generateStadiumSnapshot } from "../../../simulation/generators/snapshot";
import { DEFAULT_SCENARIO, type ScenarioConfiguration } from "../../../simulation/config/scenario";
import { MERIDIAN_PARK_STADIUM } from "../../../simulation/config/venue";
import { createEpochMillis, type EpochMillis } from "../../../domain/stadium/time";
import { ApiError } from "../_lib/errors";
import { computeCommandConfidence, type CommandConfidence } from "./confidence";
import type { CommandRequestBody } from "./schema";
import type { AIAuditMetadata } from "../../../ai/types";

const KNOWN_SCENARIOS: Readonly<Record<string, ScenarioConfiguration>> = {
  [DEFAULT_SCENARIO.id]: DEFAULT_SCENARIO,
};

const DEFAULT_SEED = "stadiumos-command-default";

export interface CommandEvidenceItem {
  readonly id: string;
  readonly category: string;
  readonly severity: string;
  readonly riskScore: number;
  readonly title: string;
  readonly summary: string;
}

export interface CommandSnapshotMeta {
  readonly snapshotId: string;
  readonly venueId: string;
  readonly scenarioId: string;
  readonly seed: string;
  readonly simulationTime: number;
  readonly generatedAt: number;
}

export interface CommandApiResult {
  readonly headline: string;
  readonly operationalOverview: string;
  readonly commandPriorities: readonly string[];
  readonly risks: readonly string[];
  readonly confidence: CommandConfidence;
  readonly evidence: readonly CommandEvidenceItem[];
  readonly audit: AIAuditMetadata & { readonly deterministicFallback: boolean };
  readonly snapshot: CommandSnapshotMeta;
}

export interface CommandServiceDependencies {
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

export async function runCommandCenter(
  input: CommandRequestBody,
  deps: CommandServiceDependencies = {},
): Promise<CommandApiResult> {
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
    audience: "brief",
    primaryProvider,
    question: input.question,
  });

  const confidence = computeCommandConfidence(result.audit, context);

  const risks =
    result.audit.provider === "deterministic"
      ? [
          ...result.response.cautions,
          "This command briefing is a deterministic restatement of current findings because the AI layer could not process the request.",
        ]
      : result.response.cautions;

  return {
    headline: result.response.headline,
    operationalOverview: result.response.narrative,
    commandPriorities: result.response.keyPoints,
    risks,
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
