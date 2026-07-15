/**
 * Gate risk analyzer
 * ====================
 *
 * Consumes only `StadiumSnapshot.gates`. Reuses the same congestion
 * threshold the Phase 1 generator uses to derive `Gate.status`
 * (`RESTRICTED` begins at 70%, see `src/simulation/generators/gateGenerator.ts`)
 * so a gate finding fires exactly when a gate first becomes
 * operationally restricted.
 *
 * Alert threshold: `GATE_CONGESTION_ALERT_THRESHOLD` (70). A gate at or
 * above this `congestionPercentage`, OR whose `status` is `CLOSED`,
 * emits one finding.
 *
 * `riskScore` is the `congestionPercentage` itself (already a bounded
 * [0, 100] integer), floored at 90 when the gate is `CLOSED` - a closed
 * gate is a critical operational event even on the rare occasion its
 * recorded congestion reading is lower than its status implies.
 */

import type { Gate } from "../../domain/stadium/types";
import { boundRiskScore, severityFromScore } from "../scoring";
import type { OperationalFinding } from "../types";

export const GATE_CONGESTION_ALERT_THRESHOLD = 70;
const CLOSED_GATE_MINIMUM_SCORE = 90;

function buildFinding(gate: Gate): OperationalFinding {
  const rawScore = gate.status === "CLOSED"
    ? Math.max(gate.congestionPercentage, CLOSED_GATE_MINIMUM_SCORE)
    : gate.congestionPercentage;
  const riskScore = boundRiskScore(rawScore);
  const severity = severityFromScore(riskScore);

  return {
    id: `finding-gate-${gate.id}`,
    category: "GATE",
    severity,
    riskScore,
    title: gate.status === "CLOSED" ? `${gate.name} is closed` : `Congestion at ${gate.name}`,
    summary: `${gate.name} congestion is ${gate.congestionPercentage}% (status: ${gate.status}), queue length ${gate.queueLength}, estimated wait ${gate.estimatedWaitMinutes} min.`,
    evidence: [
      {
        metric: "congestionPercentage",
        value: gate.congestionPercentage,
        threshold: GATE_CONGESTION_ALERT_THRESHOLD,
        entityId: gate.id,
        description: `Gate "${gate.id}" congestionPercentage ${gate.congestionPercentage} vs alert threshold ${GATE_CONGESTION_ALERT_THRESHOLD}; status ${gate.status}`,
      },
    ],
    affectedEntityIds: [gate.id],
    recommendedActionIds: [],
  };
}

/**
 * Analyze gates for congestion/closure risk. Pure and deterministic: does
 * not mutate `gates`, and returns zero findings for gates that are both
 * under-threshold and not `CLOSED`.
 */
export function analyzeGateRisk(gates: readonly Gate[]): readonly OperationalFinding[] {
  const findings: OperationalFinding[] = [];
  for (const gate of gates) {
    if (gate.congestionPercentage >= GATE_CONGESTION_ALERT_THRESHOLD || gate.status === "CLOSED") {
      findings.push(buildFinding(gate));
    }
  }
  return findings;
}
