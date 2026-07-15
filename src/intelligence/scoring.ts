/**
 * Risk scoring model (Phase 2)
 * ==============================
 *
 * `riskScore` is a bounded integer in [0, 100] that every analyzer
 * produces. It is intentionally a single transparent scale - not a
 * category-weighted composite - so a score is directly comparable across
 * `CROWD`, `GATE`, `INCIDENT`, `RESOURCE`, `FACILITY`, and `TRANSPORT`
 * findings without hidden normalization.
 *
 * Severity mapping (documented, exhaustive, and the single source of
 * truth for `OperationalSeverity` - no code ever assigns a severity
 * independently of a score):
 *
 *   score in [0, 20)   -> INFO
 *   score in [20, 40)  -> LOW
 *   score in [40, 60)  -> MEDIUM
 *   score in [60, 80)  -> HIGH
 *   score in [80, 100] -> CRITICAL
 *
 * Each analyzer only emits a finding once its own documented alert
 * threshold is crossed (see the analyzer modules under
 * `src/intelligence/analyzers`), so in practice analyzers never emit an
 * `INFO`-severity finding today - `INFO` exists in the type for a future
 * analyzer that reports below-threshold observations, and is exercised
 * directly in `scoring.test.ts`.
 */

import type { OperationalSeverity } from "./types";

export const RISK_SCORE_MIN = 0;
export const RISK_SCORE_MAX = 100;

const SEVERITY_BANDS: readonly { readonly max: number; readonly severity: OperationalSeverity }[] = [
  { max: 20, severity: "INFO" },
  { max: 40, severity: "LOW" },
  { max: 60, severity: "MEDIUM" },
  { max: 80, severity: "HIGH" },
  { max: 101, severity: "CRITICAL" },
];

/** Clamp and round a raw score into the documented bounded integer range. */
export function boundRiskScore(rawScore: number): number {
  if (!Number.isFinite(rawScore)) {
    throw new RangeError(`riskScore must be a finite number, received: ${rawScore}`);
  }
  const rounded = Math.round(rawScore);
  if (rounded < RISK_SCORE_MIN) return RISK_SCORE_MIN;
  if (rounded > RISK_SCORE_MAX) return RISK_SCORE_MAX;
  return rounded;
}

/**
 * Map a bounded `riskScore` to its `OperationalSeverity` via the band
 * table above. `score` must already be within [0, 100] (i.e. the output
 * of `boundRiskScore`) - this function does not itself clamp.
 */
export function severityFromScore(score: number): OperationalSeverity {
  if (!Number.isInteger(score) || score < RISK_SCORE_MIN || score > RISK_SCORE_MAX) {
    throw new RangeError(
      `severityFromScore requires an integer in [${RISK_SCORE_MIN}, ${RISK_SCORE_MAX}], received: ${score}`,
    );
  }
  for (const band of SEVERITY_BANDS) {
    if (score < band.max) {
      return band.severity;
    }
  }
  // Unreachable: the last band's max (101) exceeds RISK_SCORE_MAX (100),
  // so every valid score matches a band above.
  return "CRITICAL";
}

/**
 * Deterministic ordering rank for a severity, used only to build stable
 * tie-break comparisons - never persisted or exposed as a score itself.
 */
export function severityRank(severity: OperationalSeverity): number {
  return OPERATIONAL_SEVERITY_RANK[severity];
}

const OPERATIONAL_SEVERITY_RANK: Readonly<Record<OperationalSeverity, number>> = {
  INFO: 0,
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
  CRITICAL: 4,
};
