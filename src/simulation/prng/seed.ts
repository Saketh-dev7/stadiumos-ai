/**
 * Seed normalization
 * ===================
 *
 * Supported input types: `string | number`.
 *
 * Normalization rules (all deterministic, all documented so tests can
 * assert against them directly):
 *
 * Numeric input:
 *   - Must be `Number.isFinite` (rejects `NaN`, `Infinity`, `-Infinity`).
 *   - Must be `Number.isInteger` (rejects fractional seeds outright rather
 *     than silently flooring them, so the same textual input always maps
 *     to exactly one behavior).
 *   - Must fall within `[0, UINT32_MAX]` (0 to 4294967295). Values outside
 *     this range are rejected as out-of-range rather than wrapped, so a
 *     mistyped seed fails loudly instead of silently colliding with an
 *     unrelated in-range seed.
 *   - The normalized seed is the number itself (it is already a uint32).
 *
 * String input:
 *   - Must be a non-empty string after trimming leading/trailing
 *     whitespace. An empty or whitespace-only string is rejected.
 *   - The trimmed string is hashed with FNV-1a (32-bit) to produce a
 *     uint32. Hashing is case-sensitive and preserves internal whitespace;
 *     only the leading/trailing trim is applied before hashing.
 *   - FNV-1a is used because it is small enough to hand-write with no
 *     dependency, and - critically - deterministic: the same string always
 *     produces the same 32-bit output on every platform.
 *
 * Any other input type, or a value violating the rules above, throws a
 * `SeedNormalizationError` describing exactly which rule was violated.
 */

import { hashString } from "./hash";

export type SupportedSeedInput = string | number;

declare const normalizedSeedBrand: unique symbol;

/** A validated uint32 (0 to 4294967295) ready to drive the PRNG. */
export type NormalizedSeed = number & { readonly [normalizedSeedBrand]: true };

export const UINT32_MAX = 4294967295;

export class SeedNormalizationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SeedNormalizationError";
  }
}

function normalizeNumericSeed(value: number): NormalizedSeed {
  if (!Number.isFinite(value)) {
    throw new SeedNormalizationError(
      `Numeric seed must be finite (not NaN/Infinity), received: ${value}`,
    );
  }
  if (!Number.isInteger(value)) {
    throw new SeedNormalizationError(`Numeric seed must be an integer, received: ${value}`);
  }
  if (value < 0 || value > UINT32_MAX) {
    throw new SeedNormalizationError(
      `Numeric seed must be within [0, ${UINT32_MAX}], received: ${value}`,
    );
  }
  return value as NormalizedSeed;
}

function normalizeStringSeed(value: string): NormalizedSeed {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new SeedNormalizationError("String seed must not be empty or whitespace-only");
  }
  return hashString(trimmed) as NormalizedSeed;
}

/**
 * Normalize a supported seed input into a `NormalizedSeed`. Throws
 * `SeedNormalizationError` for any unsupported type or invalid value.
 */
export function normalizeSeed(input: SupportedSeedInput): NormalizedSeed {
  if (typeof input === "number") {
    return normalizeNumericSeed(input);
  }
  if (typeof input === "string") {
    return normalizeStringSeed(input);
  }
  throw new SeedNormalizationError(
    `Unsupported seed input type: ${typeof input}. Supported types are "string" and "number".`,
  );
}

/** Render a normalized seed as a fixed-width lowercase hex string for display/IDs. */
export function normalizedSeedToHex(seed: NormalizedSeed): string {
  return seed.toString(16).padStart(8, "0");
}
