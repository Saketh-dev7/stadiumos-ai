/**
 * Deterministic ordering
 * ========================
 *
 * Findings and recommended actions are sorted with a single explicit
 * comparator each, never `Array.prototype.sort()`'s default (locale- and
 * engine-dependent) ordering, and never left in generator/insertion order.
 *
 * Tie-break rules (applied in order, each only consulted when every prior
 * rule ties):
 *
 * Findings:
 *   1. `riskScore` descending (highest risk first).
 *   2. `category` ascending, by the fixed `OPERATIONAL_RISK_CATEGORIES`
 *      declaration order (not locale string comparison).
 *   3. `id` ascending, by ordinal (code-unit) string comparison.
 *
 * Recommended actions:
 *   1. `priority` descending.
 *   2. `id` ascending, by ordinal string comparison.
 *
 * Ordinal comparison (`<` / `>` on strings) is used deliberately instead
 * of `localeCompare`, which is locale- and platform-dependent and would
 * violate the "no locale-dependent sorting" requirement.
 */

import { OPERATIONAL_RISK_CATEGORIES, type OperationalFinding, type RecommendedAction } from "./types";

const CATEGORY_ORDER: ReadonlyMap<string, number> = new Map(
  OPERATIONAL_RISK_CATEGORIES.map((category, index) => [category, index]),
);

function compareOrdinal(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

export function compareFindings(a: OperationalFinding, b: OperationalFinding): number {
  if (a.riskScore !== b.riskScore) {
    return b.riskScore - a.riskScore;
  }
  const categoryA = CATEGORY_ORDER.get(a.category) ?? OPERATIONAL_RISK_CATEGORIES.length;
  const categoryB = CATEGORY_ORDER.get(b.category) ?? OPERATIONAL_RISK_CATEGORIES.length;
  if (categoryA !== categoryB) {
    return categoryA - categoryB;
  }
  return compareOrdinal(a.id, b.id);
}

export function compareRecommendedActions(a: RecommendedAction, b: RecommendedAction): number {
  if (a.priority !== b.priority) {
    return b.priority - a.priority;
  }
  return compareOrdinal(a.id, b.id);
}

/** Sort a readonly findings array without mutating the input. */
export function sortFindings(
  findings: readonly OperationalFinding[],
): readonly OperationalFinding[] {
  return [...findings].sort(compareFindings);
}

/** Sort a readonly recommended-actions array without mutating the input. */
export function sortRecommendedActions(
  actions: readonly RecommendedAction[],
): readonly RecommendedAction[] {
  return [...actions].sort(compareRecommendedActions);
}
