/**
 * Recommendation engine
 * ========================
 *
 * Deterministically derives `RecommendedAction`s from `OperationalFinding`s.
 *
 * Deduplication/merge rule (the only rule this engine applies): findings
 * are grouped by `category`, and exactly one action is generated per
 * category that has at least one finding. This keeps every action
 * traceable to a fixed, explicit set of supporting findings, and makes
 * output size bounded by the six known categories rather than by finding
 * count.
 *
 * `priority` is the maximum `riskScore` among the group's findings - an
 * action is never less urgent than its most urgent supporting finding.
 *
 * `supportingFindingIds` and `targetEntityIds` are both deterministically
 * sorted (ordinal string sort) and de-duplicated before being attached to
 * the action, so output is stable regardless of the input findings'
 * order.
 */

import type { OperationalFinding, OperationalRiskCategory, RecommendedAction, RecommendedActionType } from "./types";

const ACTION_TYPE_BY_CATEGORY: Readonly<Record<OperationalRiskCategory, RecommendedActionType>> = {
  CROWD: "REDIRECT_CROWD_FLOW",
  GATE: "OPEN_ADDITIONAL_GATE_CAPACITY",
  INCIDENT: "DISPATCH_RESPONSE_RESOURCE",
  RESOURCE: "REBALANCE_RESOURCE_POOL",
  FACILITY: "ESCALATE_FACILITY_SERVICE",
  TRANSPORT: "ADJUST_TRANSPORT_OPERATIONS",
};

const ACTION_TITLE_BY_CATEGORY: Readonly<Record<OperationalRiskCategory, string>> = {
  CROWD: "Redirect crowd flow away from congested zones",
  GATE: "Open additional gate capacity",
  INCIDENT: "Dispatch response resources to open incidents",
  RESOURCE: "Rebalance constrained resource pools",
  FACILITY: "Escalate service at affected facilities",
  TRANSPORT: "Adjust transportation operations",
};

const ACTION_DESCRIPTION_BY_CATEGORY: Readonly<Record<OperationalRiskCategory, string>> = {
  CROWD:
    "Direct arriving crowds toward adjacent lower-density zones and stage additional crowd-management staff at the affected zones.",
  GATE:
    "Open reserve gate lanes or reassign staff to reduce queue length and congestion at the affected gates.",
  INCIDENT:
    "Dispatch the nearest available response resource with sufficient capability to each open or in-progress incident.",
  RESOURCE:
    "Reassign or bring reserve units of the constrained resource type online, or redistribute from lower-demand zones.",
  FACILITY:
    "Add temporary staffing or open an overflow facility to reduce queue time at the affected facilities.",
  TRANSPORT:
    "Coordinate with the transportation operator to add capacity, reduce delay, or communicate disruption to arriving/departing guests.",
};

const ACTION_EXPECTED_IMPACT_BY_CATEGORY: Readonly<Record<OperationalRiskCategory, string>> = {
  CROWD: "Reduced crowd density and lower risk of crowd-crush conditions in the affected zones.",
  GATE: "Reduced queue length and wait time at the affected gates.",
  INCIDENT: "Faster incident resolution and reduced risk of escalation.",
  RESOURCE: "Restored deployable capacity for the constrained resource type.",
  FACILITY: "Reduced wait time and restored access at the affected facilities.",
  TRANSPORT: "Reduced crowding/delay at the affected transportation nodes.",
};

function sortedUnique(ids: readonly string[]): readonly string[] {
  return [...new Set(ids)].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/** Group findings by category, preserving first-seen category order for determinism. */
function groupByCategory(
  findings: readonly OperationalFinding[],
): readonly { readonly category: OperationalRiskCategory; readonly findings: OperationalFinding[] }[] {
  const order: OperationalRiskCategory[] = [];
  const groups = new Map<OperationalRiskCategory, OperationalFinding[]>();
  for (const finding of findings) {
    if (!groups.has(finding.category)) {
      groups.set(finding.category, []);
      order.push(finding.category);
    }
    (groups.get(finding.category) as OperationalFinding[]).push(finding);
  }
  return order.map((category) => ({ category, findings: groups.get(category) as OperationalFinding[] }));
}

function buildAction(
  category: OperationalRiskCategory,
  groupFindings: readonly OperationalFinding[],
): RecommendedAction {
  const priority = groupFindings.reduce((max, f) => Math.max(max, f.riskScore), 0);
  const supportingFindingIds = sortedUnique(groupFindings.map((f) => f.id));
  const targetEntityIds = sortedUnique(groupFindings.flatMap((f) => f.affectedEntityIds));

  return {
    id: `action-${category.toLowerCase()}`,
    actionType: ACTION_TYPE_BY_CATEGORY[category],
    priority,
    title: ACTION_TITLE_BY_CATEGORY[category],
    description: ACTION_DESCRIPTION_BY_CATEGORY[category],
    rationale: `Supported by ${groupFindings.length} ${category} finding(s) with a maximum riskScore of ${priority}.`,
    supportingFindingIds,
    targetEntityIds,
    expectedImpact: ACTION_EXPECTED_IMPACT_BY_CATEGORY[category],
  };
}

/**
 * Generate recommended actions from findings. Pure and deterministic:
 * does not mutate `findings`. Every action traces back to at least one
 * finding id; no action is generated for a category with zero findings.
 */
export function generateRecommendedActions(
  findings: readonly OperationalFinding[],
): readonly RecommendedAction[] {
  return groupByCategory(findings).map(({ category, findings: groupFindings }) =>
    buildAction(category, groupFindings),
  );
}

/**
 * Return a copy of `findings` with each finding's `recommendedActionIds`
 * populated from the actions that trace back to it. Does not mutate
 * `findings` or `actions`.
 */
export function linkFindingsToActions(
  findings: readonly OperationalFinding[],
  actions: readonly RecommendedAction[],
): readonly OperationalFinding[] {
  const actionIdsByFindingId = new Map<string, string[]>();
  for (const action of actions) {
    for (const findingId of action.supportingFindingIds) {
      const existing = actionIdsByFindingId.get(findingId);
      if (existing) {
        existing.push(action.id);
      } else {
        actionIdsByFindingId.set(findingId, [action.id]);
      }
    }
  }

  return findings.map((finding) => ({
    ...finding,
    recommendedActionIds: sortedUnique(actionIdsByFindingId.get(finding.id) ?? []),
  }));
}
