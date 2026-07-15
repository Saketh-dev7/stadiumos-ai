/**
 * Crowd risk analyzer
 * =====================
 *
 * Consumes only `StadiumSnapshot.zones` (already-validated `Zone.crowdDensity`,
 * a `NormalizedDensity` in [0, 1]).
 *
 * Alert threshold: `CROWD_DENSITY_ALERT_THRESHOLD` (0.7). A zone at or
 * above this density emits one finding. `riskScore = round(crowdDensity * 100)`,
 * so the threshold boundary (0.7 exactly) always scores 70 -> `HIGH`
 * severity, and density can never push a crowd finding below `LOW`
 * (minimum possible triggering score is 70).
 */

import type { Zone } from "../../domain/stadium/types";
import { boundRiskScore, severityFromScore } from "../scoring";
import type { OperationalFinding } from "../types";

export const CROWD_DENSITY_ALERT_THRESHOLD = 0.7;

function buildFinding(zone: Zone): OperationalFinding {
  const riskScore = boundRiskScore(zone.crowdDensity * 100);
  const severity = severityFromScore(riskScore);
  const occupancyPercentage = Math.round((zone.occupancy / Math.max(zone.capacity, 1)) * 100);

  return {
    id: `finding-crowd-${zone.id}`,
    category: "CROWD",
    severity,
    riskScore,
    title: `Elevated crowd density in ${zone.name}`,
    summary: `${zone.name} is at ${occupancyPercentage}% of capacity (${zone.occupancy}/${zone.capacity}), crowd density ${zone.crowdDensity.toFixed(2)} meets or exceeds the ${CROWD_DENSITY_ALERT_THRESHOLD} alert threshold.`,
    evidence: [
      {
        metric: "crowdDensity",
        value: zone.crowdDensity,
        threshold: CROWD_DENSITY_ALERT_THRESHOLD,
        entityId: zone.id,
        description: `Zone "${zone.id}" crowdDensity ${zone.crowdDensity.toFixed(4)} vs alert threshold ${CROWD_DENSITY_ALERT_THRESHOLD}`,
      },
    ],
    affectedEntityIds: [zone.id],
    recommendedActionIds: [],
  };
}

/**
 * Analyze zones for crowd-density risk. Pure and deterministic: does not
 * mutate `zones`, and returns zero findings when no zone crosses the
 * alert threshold.
 */
export function analyzeCrowdRisk(zones: readonly Zone[]): readonly OperationalFinding[] {
  const findings: OperationalFinding[] = [];
  for (const zone of zones) {
    if (zone.crowdDensity >= CROWD_DENSITY_ALERT_THRESHOLD) {
      findings.push(buildFinding(zone));
    }
  }
  return findings;
}
