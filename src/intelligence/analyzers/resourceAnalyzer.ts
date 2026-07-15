/**
 * Resource risk analyzer
 * =========================
 *
 * Consumes only `StadiumSnapshot.resources`. Unlike the other analyzers,
 * this one aggregates per `ResourceType` rather than per entity: a single
 * `UNAVAILABLE` resource is not itself actionable, but a resource *type*
 * running low on deployable capacity is.
 *
 * For each `ResourceType` present in the snapshot:
 *   `unavailableRatio = (total - availableCount) / total`
 *
 * Alert threshold: `RESOURCE_UNAVAILABLE_RATIO_THRESHOLD` (0.5). A
 * resource type at or above this ratio (i.e. at least half of its units
 * are `ASSIGNED` or `UNAVAILABLE`) emits one finding, scored
 * `round(unavailableRatio * 100)`.
 *
 * Resource types with zero resources of that type in the snapshot are
 * skipped entirely (division by zero is never reached, and there is
 * nothing to report on).
 */

import type { Resource } from "../../domain/stadium/types";
import type { ResourceType } from "../../domain/stadium/enums";
import { boundRiskScore, severityFromScore } from "../scoring";
import type { OperationalFinding } from "../types";

export const RESOURCE_UNAVAILABLE_RATIO_THRESHOLD = 0.5;

interface ResourceTypeGroup {
  readonly type: ResourceType;
  readonly resources: Resource[];
}

/** Group resources by type, preserving first-seen type order for determinism. */
function groupByType(resources: readonly Resource[]): readonly ResourceTypeGroup[] {
  const order: ResourceType[] = [];
  const groups = new Map<ResourceType, Resource[]>();
  for (const resource of resources) {
    if (!groups.has(resource.type)) {
      groups.set(resource.type, []);
      order.push(resource.type);
    }
    // Non-null: the type was just ensured to be in the map above.
    (groups.get(resource.type) as Resource[]).push(resource);
  }
  return order.map((type) => ({ type, resources: groups.get(type) as Resource[] }));
}

function buildFinding(group: ResourceTypeGroup, unavailableRatio: number): OperationalFinding {
  const availableCount = group.resources.filter((r) => r.status === "AVAILABLE").length;
  const totalCount = group.resources.length;
  const riskScore = boundRiskScore(unavailableRatio * 100);
  const severity = severityFromScore(riskScore);
  // Deterministic: entities are gathered in snapshot array order, which
  // is itself derived deterministically from the venue configuration.
  const affectedEntityIds = group.resources
    .filter((r) => r.status !== "AVAILABLE")
    .map((r) => r.id);

  return {
    id: `finding-resource-${group.type.toLowerCase()}`,
    category: "RESOURCE",
    severity,
    riskScore,
    title: `${group.type} resource pool constrained`,
    summary: `${availableCount} of ${totalCount} ${group.type} resources are AVAILABLE (${Math.round(unavailableRatio * 100)}% unavailable or assigned).`,
    evidence: [
      {
        metric: "unavailableRatio",
        value: unavailableRatio,
        threshold: RESOURCE_UNAVAILABLE_RATIO_THRESHOLD,
        description: `Resource type "${group.type}" unavailableRatio ${unavailableRatio.toFixed(4)} (${totalCount - availableCount}/${totalCount}) vs alert threshold ${RESOURCE_UNAVAILABLE_RATIO_THRESHOLD}`,
      },
    ],
    affectedEntityIds,
    recommendedActionIds: [],
  };
}

/**
 * Analyze resources for pool-level availability risk. Pure and
 * deterministic: does not mutate `resources`, and returns zero findings
 * when every present resource type is below the unavailable-ratio
 * threshold.
 */
export function analyzeResourceRisk(resources: readonly Resource[]): readonly OperationalFinding[] {
  const findings: OperationalFinding[] = [];
  for (const group of groupByType(resources)) {
    const totalCount = group.resources.length;
    if (totalCount === 0) continue;
    const availableCount = group.resources.filter((r) => r.status === "AVAILABLE").length;
    const unavailableRatio = (totalCount - availableCount) / totalCount;
    if (unavailableRatio >= RESOURCE_UNAVAILABLE_RATIO_THRESHOLD) {
      findings.push(buildFinding(group, unavailableRatio));
    }
  }
  return findings;
}
