import type { NormalizedSeed } from "./seed";

/**
 * Deterministic PRNG
 * ===================
 *
 * Algorithm: mulberry32. Chosen because it is ~6 lines of integer math,
 * has no external dependency, passes common statistical randomness test
 * suites well enough for demonstration/simulation use (this is explicitly
 * not a cryptographic PRNG and must never be used for anything
 * security-sensitive), and - the property that actually matters here -
 * is fully deterministic: the same uint32 seed always produces the same
 * output sequence, on any platform, forever.
 *
 * The built-in `Math` random function never appears in simulation/domain
 * logic (enforced by
 * ESLint `no-restricted-properties` and re-checked by a static source
 * scan in tests/unit/simulation).
 */
export interface Prng {
  /** Next float in [0, 1). */
  next(): number;
  /** Next integer in [min, max], inclusive on both ends. */
  nextInt(min: number, max: number): number;
  /** Next float in [min, max). */
  nextFloat(min: number, max: number): number;
  /** True with probability `probability` (defaults to 0.5). */
  nextBoolean(probability?: number): boolean;
  /** A uniformly chosen element of a non-empty readonly array. */
  pick<T>(items: readonly T[]): T;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return function nextRaw(): number {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Create a deterministic PRNG from a `NormalizedSeed`. */
export function createPrng(seed: NormalizedSeed): Prng {
  const nextRaw = mulberry32(seed);

  const next = (): number => nextRaw();

  const nextFloat = (min: number, max: number): number => {
    if (!(Number.isFinite(min) && Number.isFinite(max)) || min > max) {
      throw new RangeError(`nextFloat requires finite min <= max, received: [${min}, ${max}]`);
    }
    return min + next() * (max - min);
  };

  const nextInt = (min: number, max: number): number => {
    if (!Number.isInteger(min) || !Number.isInteger(max) || min > max) {
      throw new RangeError(`nextInt requires integer min <= max, received: [${min}, ${max}]`);
    }
    return Math.floor(nextFloat(min, max + 1));
  };

  const nextBoolean = (probability = 0.5): boolean => {
    if (probability < 0 || probability > 1) {
      throw new RangeError(`nextBoolean probability must be within [0, 1], received: ${probability}`);
    }
    return next() < probability;
  };

  const pick = <T>(items: readonly T[]): T => {
    if (items.length === 0) {
      throw new RangeError("pick requires a non-empty array");
    }
    const index = nextInt(0, items.length - 1);
    // Non-null assertion is safe: index is derived from nextInt bounded to
    // [0, items.length - 1], which is always a valid array index here.
    return items[index] as T;
  };

  return { next, nextInt, nextFloat, nextBoolean, pick };
}
