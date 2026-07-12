import type { RiskLevel } from "../../domain/stadium/enums";

/** Clamp a number into [0, 1]. */
export function clamp01(value: number): number {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

/** Clamp a number into an arbitrary [min, max] range. */
export function clampRange(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

/**
 * Derive a demonstration risk level from a normalized density in [0, 1].
 * This is a simple threshold function for Phase 1 demonstration data only
 * - it is explicitly not the future Risk Engine, which will incorporate
 * far more than crowd density.
 */
export function deriveRiskLevel(density: number): RiskLevel {
  if (density < 0.4) return "LOW";
  if (density < 0.7) return "MODERATE";
  if (density < 0.9) return "HIGH";
  return "CRITICAL";
}

/** Round a [0, 1] density into an integer percentage in [0, 100]. */
export function densityToPercentage(density: number): number {
  return Math.round(clamp01(density) * 100);
}
