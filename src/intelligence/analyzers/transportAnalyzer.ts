/**
 * Transportation risk analyzer
 * ===============================
 *
 * Consumes only `StadiumSnapshot.transportationNodes`. A node can be
 * risky along three independent dimensions - crowding, delay, and
 * closure - so this analyzer scores each dimension separately and takes
 * the maximum, rather than summing them (summing would double-count a
 * single underlying disruption that shows up as both high delay and high
 * crowding).
 *
 * Alert threshold: a finding is emitted when ANY of the following hold:
 *   - `crowdLevel >= TRANSPORT_CROWD_ALERT_THRESHOLD` (0.7)
 *   - `delayMinutes >= TRANSPORT_DELAY_ALERT_MINUTES` (15)
 *   - `status === "CLOSED"`
 *
 * Component scores (each bounded to [0, 100] before taking the max):
 *   - crowd component:  `crowdLevel * 100`
 *   - delay component:  `(delayMinutes / TRANSPORT_DELAY_SCORE_SCALE) * 100`,
 *     `TRANSPORT_DELAY_SCORE_SCALE` (30) being the documented maximum
 *     `delayMinutes` the Phase 1 generator ever produces.
 *   - status component: 85 if `CLOSED`, else 0.
 */

import type { TransportationNode } from "../../domain/stadium/types";
import { boundRiskScore, severityFromScore } from "../scoring";
import type { OperationalFinding } from "../types";

export const TRANSPORT_CROWD_ALERT_THRESHOLD = 0.7;
export const TRANSPORT_DELAY_ALERT_MINUTES = 15;
const TRANSPORT_DELAY_SCORE_SCALE = 30;
const CLOSED_TRANSPORT_SCORE = 85;

function buildFinding(node: TransportationNode): OperationalFinding {
  const crowdComponent = node.crowdLevel * 100;
  const delayComponent = (node.delayMinutes / TRANSPORT_DELAY_SCORE_SCALE) * 100;
  const statusComponent = node.status === "CLOSED" ? CLOSED_TRANSPORT_SCORE : 0;
  const riskScore = boundRiskScore(Math.max(crowdComponent, delayComponent, statusComponent));
  const severity = severityFromScore(riskScore);

  return {
    id: `finding-transport-${node.id}`,
    category: "TRANSPORT",
    severity,
    riskScore,
    title: `${node.name} transportation disruption`,
    summary: `${node.name} (${node.type}) crowdLevel ${node.crowdLevel.toFixed(2)}, delayMinutes ${node.delayMinutes}, status ${node.status}.`,
    evidence: [
      {
        metric: "crowdLevel",
        value: node.crowdLevel,
        threshold: TRANSPORT_CROWD_ALERT_THRESHOLD,
        entityId: node.id,
        description: `Transportation node "${node.id}" crowdLevel ${node.crowdLevel.toFixed(4)} vs alert threshold ${TRANSPORT_CROWD_ALERT_THRESHOLD}`,
      },
      {
        metric: "delayMinutes",
        value: node.delayMinutes,
        threshold: TRANSPORT_DELAY_ALERT_MINUTES,
        entityId: node.id,
        description: `Transportation node "${node.id}" delayMinutes ${node.delayMinutes} vs alert threshold ${TRANSPORT_DELAY_ALERT_MINUTES}; status ${node.status}`,
      },
    ],
    affectedEntityIds: [node.id],
    recommendedActionIds: [],
  };
}

/**
 * Analyze transportation nodes for crowding/delay/closure risk. Pure and
 * deterministic: does not mutate `nodes`, and returns zero findings for
 * nodes under every threshold and not `CLOSED`.
 */
export function analyzeTransportRisk(
  nodes: readonly TransportationNode[],
): readonly OperationalFinding[] {
  const findings: OperationalFinding[] = [];
  for (const node of nodes) {
    const isRisky =
      node.crowdLevel >= TRANSPORT_CROWD_ALERT_THRESHOLD ||
      node.delayMinutes >= TRANSPORT_DELAY_ALERT_MINUTES ||
      node.status === "CLOSED";
    if (isRisky) {
      findings.push(buildFinding(node));
    }
  }
  return findings;
}
