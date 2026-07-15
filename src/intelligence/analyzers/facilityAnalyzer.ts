/**
 * Facility risk analyzer
 * =========================
 *
 * Consumes only `StadiumSnapshot.facilities`.
 *
 * Alert threshold: `FACILITY_QUEUE_ALERT_MINUTES` (15). A facility at or
 * above this `queueMinutes`, OR whose `status` is `CLOSED`, emits one
 * finding.
 *
 * `riskScore` scales `queueMinutes` against `FACILITY_QUEUE_SCORE_SCALE`
 * (20 - the documented maximum `queueMinutes` the Phase 1 generator ever
 * produces, see `src/simulation/generators/facilityGenerator.ts`), floored
 * at 80 when the facility is `CLOSED`.
 */

import type { Facility } from "../../domain/stadium/types";
import { boundRiskScore, severityFromScore } from "../scoring";
import type { OperationalFinding } from "../types";

export const FACILITY_QUEUE_ALERT_MINUTES = 15;
const FACILITY_QUEUE_SCORE_SCALE = 20;
const CLOSED_FACILITY_MINIMUM_SCORE = 80;

function buildFinding(facility: Facility): OperationalFinding {
  const scaledQueueScore = (facility.queueMinutes / FACILITY_QUEUE_SCORE_SCALE) * 100;
  const rawScore = facility.status === "CLOSED"
    ? Math.max(scaledQueueScore, CLOSED_FACILITY_MINIMUM_SCORE)
    : scaledQueueScore;
  const riskScore = boundRiskScore(rawScore);
  const severity = severityFromScore(riskScore);

  return {
    id: `finding-facility-${facility.id}`,
    category: "FACILITY",
    severity,
    riskScore,
    title: facility.status === "CLOSED" ? `${facility.name} is closed` : `Long queue at ${facility.name}`,
    summary: `${facility.name} (${facility.type}) queueMinutes ${facility.queueMinutes}, status ${facility.status}.`,
    evidence: [
      {
        metric: "queueMinutes",
        value: facility.queueMinutes,
        threshold: FACILITY_QUEUE_ALERT_MINUTES,
        entityId: facility.id,
        description: `Facility "${facility.id}" queueMinutes ${facility.queueMinutes} vs alert threshold ${FACILITY_QUEUE_ALERT_MINUTES}; status ${facility.status}`,
      },
    ],
    affectedEntityIds: [facility.id],
    recommendedActionIds: [],
  };
}

/**
 * Analyze facilities for queue/closure risk. Pure and deterministic: does
 * not mutate `facilities`, and returns zero findings for facilities that
 * are both under-threshold and not `CLOSED`.
 */
export function analyzeFacilityRisk(facilities: readonly Facility[]): readonly OperationalFinding[] {
  const findings: OperationalFinding[] = [];
  for (const facility of facilities) {
    if (facility.queueMinutes >= FACILITY_QUEUE_ALERT_MINUTES || facility.status === "CLOSED") {
      findings.push(buildFinding(facility));
    }
  }
  return findings;
}
