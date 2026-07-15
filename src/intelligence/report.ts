/**
 * Operational Intelligence Report orchestration
 * ================================================
 *
 * `buildOperationalIntelligenceReport` is the single Phase 2 entry point:
 * validated `StadiumSnapshot` in, immutable `OperationalIntelligenceReport`
 * out. It performs, in this fixed order:
 *
 *   1. Re-validate the snapshot with the existing invariant boundary
 *      (`validateStadiumSnapshot`) - fails closed (throws
 *      `DomainInvariantError`) on any invalid snapshot, matching the
 *      generator's own defense-in-depth pattern.
 *   2. Run every risk analyzer.
 *   3. Deterministically prioritize (sort) findings.
 *   4. Generate recommended actions from the prioritized findings.
 *   5. Deterministically prioritize (sort) recommended actions.
 *   6. Link each finding back to the action ids that support it.
 *   7. Compute summary metrics.
 *   8. Return a frozen, readonly report.
 *
 * The same valid snapshot always produces a structurally and semantically
 * identical report: every analyzer is pure, sorting is total and
 * locale-independent, and no step reads wall-clock time or randomness.
 */

import type { StadiumSnapshot } from "../domain/stadium/types";
import { validateStadiumSnapshot } from "../domain/stadium/invariants";
import {
  analyzeCrowdRisk,
  analyzeFacilityRisk,
  analyzeGateRisk,
  analyzeIncidentRisk,
  analyzeResourceRisk,
  analyzeTransportRisk,
} from "./analyzers";
import { generateRecommendedActions, linkFindingsToActions } from "./recommendations";
import { sortFindings, sortRecommendedActions } from "./prioritization";
import {
  OPERATIONAL_RISK_CATEGORIES,
  OPERATIONAL_SEVERITIES,
  type OperationalFinding,
  type OperationalIntelligenceReport,
  type OperationalRiskCategory,
  type OperationalSeverity,
  type OperationalSummaryMetrics,
} from "./types";

function emptyCategoryCounts(): Record<OperationalRiskCategory, number> {
  const counts = {} as Record<OperationalRiskCategory, number>;
  for (const category of OPERATIONAL_RISK_CATEGORIES) {
    counts[category] = 0;
  }
  return counts;
}

function emptySeverityCounts(): Record<OperationalSeverity, number> {
  const counts = {} as Record<OperationalSeverity, number>;
  for (const severity of OPERATIONAL_SEVERITIES) {
    counts[severity] = 0;
  }
  return counts;
}

function computeSummaryMetrics(
  findings: readonly OperationalFinding[],
  recommendedActionsCount: number,
): OperationalSummaryMetrics {
  const findingsByCategory = emptyCategoryCounts();
  const findingsBySeverity = emptySeverityCounts();
  let highestRiskScore = 0;

  for (const finding of findings) {
    findingsByCategory[finding.category] += 1;
    findingsBySeverity[finding.severity] += 1;
    if (finding.riskScore > highestRiskScore) {
      highestRiskScore = finding.riskScore;
    }
  }

  return {
    totalFindings: findings.length,
    findingsByCategory,
    findingsBySeverity,
    highestRiskScore,
    totalRecommendedActions: recommendedActionsCount,
  };
}

/**
 * Build the deterministic Operational Intelligence Report for a validated
 * `StadiumSnapshot`. Throws `DomainInvariantError` if `snapshot` fails
 * re-validation. Never mutates `snapshot`.
 */
export function buildOperationalIntelligenceReport(
  snapshot: StadiumSnapshot,
): OperationalIntelligenceReport {
  validateStadiumSnapshot(snapshot);

  const rawFindings: OperationalFinding[] = [
    ...analyzeCrowdRisk(snapshot.zones),
    ...analyzeGateRisk(snapshot.gates),
    ...analyzeIncidentRisk(snapshot.incidents),
    ...analyzeResourceRisk(snapshot.resources),
    ...analyzeFacilityRisk(snapshot.facilities),
    ...analyzeTransportRisk(snapshot.transportationNodes),
  ];

  const prioritizedFindingsPreLink = sortFindings(rawFindings);
  const recommendedActions = sortRecommendedActions(
    generateRecommendedActions(prioritizedFindingsPreLink),
  );
  const findings = sortFindings(
    linkFindingsToActions(prioritizedFindingsPreLink, recommendedActions),
  );

  const summary = computeSummaryMetrics(findings, recommendedActions.length);

  return {
    schemaVersion: 1,
    snapshot: {
      snapshotId: snapshot.id,
      seed: snapshot.seed,
      simulationTime: snapshot.simulationTime,
      generatedAt: snapshot.generatedAt,
      venueId: snapshot.venue.id,
    },
    summary,
    findings,
    recommendedActions,
  };
}
