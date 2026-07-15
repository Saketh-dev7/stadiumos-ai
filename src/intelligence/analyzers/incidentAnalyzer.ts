/**
 * Incident risk analyzer
 * =========================
 *
 * Consumes only `StadiumSnapshot.incidents`. Every incident already
 * carries a `RiskLevel` severity (Phase 1); this analyzer's job is to
 * turn that plus lifecycle status into a bounded, comparable `riskScore`
 * on the same [0, 100] scale every other analyzer uses.
 *
 * Threshold (status-based, not numeric): `RESOLVED` incidents emit no
 * finding. `OPEN` and `IN_PROGRESS` incidents always emit exactly one
 * finding each.
 *
 * Base score by `Incident.severity` (documented mapping, the only place
 * this mapping is defined):
 *
 *   LOW      -> 30
 *   MODERATE -> 50
 *   HIGH     -> 70
 *   CRITICAL -> 90
 *
 * Adjustments (applied to the base score, then bounded to [0, 100]):
 *   - `requiresEscalation: true`   -> +10 (an incident already flagged
 *     for escalation is more urgent than its base severity alone implies).
 *   - `status: "IN_PROGRESS"`      -> -5 (already being actively handled,
 *     slightly less urgent than a still-unaddressed `OPEN` incident of
 *     the same severity).
 */

import type { Incident } from "../../domain/stadium/types";
import type { RiskLevel } from "../../domain/stadium/enums";
import { boundRiskScore, severityFromScore } from "../scoring";
import type { OperationalFinding } from "../types";

const BASE_SCORE_BY_SEVERITY: Readonly<Record<RiskLevel, number>> = {
  LOW: 30,
  MODERATE: 50,
  HIGH: 70,
  CRITICAL: 90,
};

const ESCALATION_BONUS = 10;
const IN_PROGRESS_REDUCTION = 5;

function computeRawScore(incident: Incident): number {
  let score = BASE_SCORE_BY_SEVERITY[incident.severity];
  if (incident.requiresEscalation) {
    score += ESCALATION_BONUS;
  }
  if (incident.status === "IN_PROGRESS") {
    score -= IN_PROGRESS_REDUCTION;
  }
  return score;
}

function buildFinding(incident: Incident): OperationalFinding {
  const riskScore = boundRiskScore(computeRawScore(incident));
  const severity = severityFromScore(riskScore);

  return {
    id: `finding-incident-${incident.id}`,
    category: "INCIDENT",
    severity,
    riskScore,
    title: `${incident.category} incident (${incident.status.toLowerCase()}) in zone ${incident.zoneId}`,
    summary: incident.description,
    evidence: [
      {
        metric: "severity",
        value: BASE_SCORE_BY_SEVERITY[incident.severity],
        entityId: incident.id,
        description: `Incident "${incident.id}" base severity ${incident.severity} (status ${incident.status}, requiresEscalation ${String(incident.requiresEscalation)})`,
      },
    ],
    affectedEntityIds: [incident.zoneId, incident.id],
    recommendedActionIds: [],
  };
}

/**
 * Analyze incidents for operational risk. Pure and deterministic: does
 * not mutate `incidents`, and skips `RESOLVED` incidents entirely.
 */
export function analyzeIncidentRisk(incidents: readonly Incident[]): readonly OperationalFinding[] {
  const findings: OperationalFinding[] = [];
  for (const incident of incidents) {
    if (incident.status !== "RESOLVED") {
      findings.push(buildFinding(incident));
    }
  }
  return findings;
}
