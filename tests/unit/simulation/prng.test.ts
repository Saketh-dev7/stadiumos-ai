import { describe, expect, it } from "vitest";
import { createPrng } from "../../../src/simulation/prng/prng";
import { normalizeSeed } from "../../../src/simulation/prng/seed";

describe("createPrng", () => {
  it("reproduces the identical sequence for the same seed", () => {
    const seed = normalizeSeed("reproducibility-seed");
    const a = createPrng(seed);
    const b = createPrng(seed);

    const sequenceA = Array.from({ length: 20 }, () => a.next());
    const sequenceB = Array.from({ length: 20 }, () => b.next());

    expect(sequenceA).toEqual(sequenceB);
  });

  it("produces a different sequence for a different seed", () => {
    const a = createPrng(normalizeSeed("seed-one"));
    const b = createPrng(normalizeSeed("seed-two"));

    const sequenceA = Array.from({ length: 10 }, () => a.next());
    const sequenceB = Array.from({ length: 10 }, () => b.next());

    expect(sequenceA).not.toEqual(sequenceB);
  });

  it("next() stays within the documented [0, 1) bound", () => {
    const prng = createPrng(normalizeSeed(7));
    for (let i = 0; i < 500; i++) {
      const value = prng.next();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it("nextInt(min, max) stays within the inclusive bound on both ends", () => {
    const prng = createPrng(normalizeSeed(99));
    const seen = new Set<number>();
    for (let i = 0; i < 500; i++) {
      const value = prng.nextInt(1, 5);
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(1);
      expect(value).toBeLessThanOrEqual(5);
      seen.add(value);
    }
    // With 500 draws over a 5-value range, every value should appear at
    // least once - this guards against an off-by-one that silently
    // excludes one end of the range.
    expect(seen.has(1)).toBe(true);
    expect(seen.has(5)).toBe(true);
  });

  it("nextFloat(min, max) stays within the documented [min, max) bound", () => {
    const prng = createPrng(normalizeSeed(123));
    for (let i = 0; i < 300; i++) {
      const value = prng.nextFloat(-2, 2);
      expect(value).toBeGreaterThanOrEqual(-2);
      expect(value).toBeLessThan(2);
    }
  });

  it("nextInt rejects a non-integer or inverted range", () => {
    const prng = createPrng(normalizeSeed(1));
    expect(() => prng.nextInt(1.5, 3)).toThrow(RangeError);
    expect(() => prng.nextInt(5, 1)).toThrow(RangeError);
  });

  it("pick() only ever returns elements from the supplied array", () => {
    const prng = createPrng(normalizeSeed("pick-seed"));
    const items = ["a", "b", "c"] as const;
    for (let i = 0; i < 50; i++) {
      expect(items).toContain(prng.pick(items));
    }
  });

  it("pick() rejects an empty array", () => {
    const prng = createPrng(normalizeSeed(2));
    expect(() => prng.pick([])).toThrow(RangeError);
  });

  it("nextBoolean() rejects an out-of-range probability", () => {
    const prng = createPrng(normalizeSeed(3));
    expect(() => prng.nextBoolean(1.5)).toThrow(RangeError);
    expect(() => prng.nextBoolean(-0.1)).toThrow(RangeError);
  });
});
