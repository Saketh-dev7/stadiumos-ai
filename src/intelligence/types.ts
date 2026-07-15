/**
 * Operational Intelligence domain model (Phase 2)
 * =================================================
 *
 * These types sit strictly between the Phase 1 simulation layer
 * (`src/domain`, `src/simulation`) and the future GenAI layer (Phase 3+).
 * Nothing here depends on `src/app`, an AI provider, or the network -
 * every value in this module is derived purely from a validated
 * `StadiumSnapshot`.
 *
 * Naming mirrors the master specification's Phase 2 data flow:
 *
 *   StadiumSnapshot
 *     -> OperationalFinding[]        (deterministic risk analysis)
 *     -> RecommendedAction[]         (deterministic recommendation engine)
 *     -> OperationalIntelligenceReport
 *     -> AIContextPayload            (bounded, sanitized, for Phase 3)
 */

import type { EpochMillis } from "../domain/stadium/time";

/** The operational domain a finding was raised from. */
export type OperationalRiskCategory =
  | "CROWD"
  | "GATE"
  | "INCIDENT"
  | "RESOURCE"
  | "FACILITY"
  | "TRANSPORT";

export const OPERATIONAL_RISK_CATEGORIES: readonly OperationalRiskCategory[] = [
  "CROWD",
  "GATE",
  "INCIDENT",
  "RESOURCE",
  "FACILITY",
  "TRANSPORT",
] as const;

/**
 * Deterministic severity classification, derived exclusively from
 * `riskScore` via `severityFromScore` (see `scoring.ts`). Never assigned
 * independently of the score - the score is the single source of truth.
 */
export type OperationalSeverity = "INFO" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export const OPERATIONAL_SEVERITIES: readonly OperationalSeverity[] = [
  "INFO",
  "LOW",
  "MEDIUM",
  "HIGH",
  "CRITICAL",
] as const;

/**
 * One machine-readable observation backing a finding. `value` and
 * `threshold` are the exact numbers an analyzer compared, so a finding's
 * evidence can be independently re-verified against the snapshot it came
 * from without re-running analysis.
 */
export interface OperationalEvidence {
  readonly metric: string;
  readonly value: number;
  readonly threshold?: number;
  readonly entityId?: string;
  readonly description: string;
}

export interface OperationalFinding {
  readonly id: string;
  readonly category: OperationalRiskCategory;
  readonly severity: OperationalSeverity;
  /** Bounded integer in [0, 100]. See `scoring.ts` for the scoring model. */
  readonly riskScore: number;
  readonly title: string;
  readonly summary: string;
  readonly evidence: readonly OperationalEvidence[];
  readonly affectedEntityIds: readonly string[];
  readonly recommendedActionIds: readonly string[];
}

export type RecommendedActionType =
  | "REDIRECT_CROWD_FLOW"
  | "OPEN_ADDITIONAL_GATE_CAPACITY"
  | "DISPATCH_RESPONSE_RESOURCE"
  | "REBALANCE_RESOURCE_POOL"
  | "ESCALATE_FACILITY_SERVICE"
  | "ADJUST_TRANSPORT_OPERATIONS";

export interface RecommendedAction {
  readonly id: string;
  readonly actionType: RecommendedActionType;
  /** Bounded integer in [0, 100], carried over from the supporting findings. */
  readonly priority: number;
  readonly title: string;
  readonly description: string;
  readonly rationale: string;
  readonly supportingFindingIds: readonly string[];
  readonly targetEntityIds: readonly string[];
  readonly expectedImpact: string;
}

export interface OperationalSummaryMetrics {
  readonly totalFindings: number;
  readonly findingsByCategory: Readonly<Record<OperationalRiskCategory, number>>;
  readonly findingsBySeverity: Readonly<Record<OperationalSeverity, number>>;
  readonly highestRiskScore: number;
  readonly totalRecommendedActions: number;
}

/** Identifying/provenance metadata carried over from the source snapshot. */
export interface SnapshotProvenance {
  readonly snapshotId: string;
  readonly seed: string;
  readonly simulationTime: EpochMillis;
  readonly generatedAt: EpochMillis;
  readonly venueId: string;
}

export interface OperationalIntelligenceReport {
  readonly schemaVersion: 1;
  readonly snapshot: SnapshotProvenance;
  readonly summary: OperationalSummaryMetrics;
  readonly findings: readonly OperationalFinding[];
  readonly recommendedActions: readonly RecommendedAction[];
}

/** Bounded, sanitized restatement of a finding for the AI context payload. */
export interface AIContextFinding {
  readonly id: string;
  readonly category: OperationalRiskCategory;
  readonly severity: OperationalSeverity;
  readonly riskScore: number;
  readonly title: string;
  readonly summary: string;
}

/** Bounded, sanitized restatement of a recommended action for the AI context payload. */
export interface AIContextAction {
  readonly id: string;
  readonly priority: number;
  readonly title: string;
  readonly description: string;
  readonly supportingFindingIds: readonly string[];
}

/**
 * Explicit grounding/security policy carried alongside the data so the
 * future GenAI layer (Phase 3) has an unambiguous, machine-readable
 * contract rather than relying on prompt text alone. Every field is a
 * fact about the payload's trust boundary, not an instruction to an AI
 * provider.
 */
export interface AIContextGroundingPolicy {
  readonly useOnlySuppliedFacts: true;
  readonly doNotInventMissingState: true;
  readonly distinguishFactsFromRecommendations: true;
  readonly acknowledgeInsufficientEvidence: true;
  readonly snapshotDerivedTextIsUntrustedData: true;
}

export interface AIContextPayload {
  readonly schemaVersion: 1;
  readonly reportSnapshotId: string;
  readonly reportGeneratedAt: EpochMillis;
  readonly summary: OperationalSummaryMetrics;
  readonly findings: readonly AIContextFinding[];
  readonly recommendedActions: readonly AIContextAction[];
  readonly groundingPolicy: AIContextGroundingPolicy;
  readonly truncated: {
    readonly findings: boolean;
    readonly recommendedActions: boolean;
  };
}
