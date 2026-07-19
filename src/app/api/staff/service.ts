/**
 * Staff Copilot service (Milestone 2)
 * =====================================
 *
 * The one place `POST /api/staff` turns a validated `StaffRequestBody`
 * into the structured Staff Copilot response. It reuses the existing
 * deterministic pipeline exactly the way the Fan Assistant does:
 *
 *   question/scenarioId/seed/simulationTime
 *     -> generateStadiumSnapshot
 *     -> buildOperationalIntelligenceReport
 *     -> buildAIContextPayload
 *     -> AIOrchestrator.generate()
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
import { computeStaffConfidence, type StaffConfidence } from "./confidence";
import type { StaffRequestBody } from "./schema";

const KNOWN_SCENARIOS: Readonly<Record<string, ScenarioConfiguration>> = {
  [DEFAULT_SCENARIO.id]: DEFAULT_SCENARIO,
};

const DEFAULT_SEED = "stadiumos-staff-default";

export interface StaffEvidenceItem {
  readonly id: string;
  readonly category: string;
  readonly severity: string;
  readonly riskScore: number;
  readonly title: string;
  readonly summary: string;
}

export interface StaffSnapshotMeta {
  readonly snapshotId: string;
  readonly venueId: string;
  readonly scenarioId: string;
  readonly seed: string;
  readonly simulationTime: number;
  readonly generatedAt: number;
}

export interface StaffApiResult {
  readonly headline: string;
  readonly operationalBriefing: string;
  readonly prioritizedActions: readonly string[];
  readonly risks: readonly string[];
  readonly confidence: StaffConfidence;
  readonly evidence: readonly StaffEvidenceItem[];
  readonly audit: {
    readonly provider: string;
    readonly retryCount: number;
    readonly fallbackUsed: boolean;
    readonly durationMs: number;
    readonly schemaVersion: number;
    readonly deterministicFallback: boolean;
  };
  readonly snapshot: StaffSnapshotMeta;
}

export interface StaffServiceDependencies {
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

export async function runStaffCopilot(
  input: StaffRequestBody,
  deps: StaffServiceDependencies = {},
): Promise<StaffApiResult> {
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
    question: input.question,
  });

  const confidence = computeStaffConfidence(result.audit, context);

  const risks =
    result.audit.provider === "deterministic"
      ? [
          ...result.response.cautions,
          "This briefing is a deterministic restatement of current findings because the AI layer could not process the request.",
        ]
      : result.response.cautions;

  return {
    headline: result.response.headline,
    operationalBriefing: result.response.narrative,
    prioritizedActions: result.response.keyPoints,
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
