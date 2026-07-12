import { describe, expect, it } from "vitest";
import {
  normalizeSeed,
  normalizedSeedToHex,
  SeedNormalizationError,
  UINT32_MAX,
  type SupportedSeedInput,
} from "../../../src/simulation/prng/seed";

describe("normalizeSeed", () => {
  describe("numeric input", () => {
    it("accepts an in-range non-negative integer and returns it unchanged", () => {
      expect(normalizeSeed(42)).toBe(42);
      expect(normalizeSeed(0)).toBe(0);
      expect(normalizeSeed(UINT32_MAX)).toBe(UINT32_MAX);
    });

    it("rejects NaN", () => {
      expect(() => normalizeSeed(NaN)).toThrow(SeedNormalizationError);
    });

    it("rejects Infinity and -Infinity", () => {
      expect(() => normalizeSeed(Infinity)).toThrow(SeedNormalizationError);
      expect(() => normalizeSeed(-Infinity)).toThrow(SeedNormalizationError);
    });

    it("rejects non-integer numbers", () => {
      expect(() => normalizeSeed(3.14)).toThrow(SeedNormalizationError);
    });

    it("rejects negative integers", () => {
      expect(() => normalizeSeed(-1)).toThrow(SeedNormalizationError);
    });

    it("rejects integers above UINT32_MAX (out-of-range)", () => {
      expect(() => normalizeSeed(UINT32_MAX + 1)).toThrow(SeedNormalizationError);
    });
  });

  describe("string input", () => {
    it("accepts a non-empty string and returns a stable uint32", () => {
      const normalized = normalizeSeed("meridian-park-demo");
      expect(Number.isInteger(normalized)).toBe(true);
      expect(normalized).toBeGreaterThanOrEqual(0);
      expect(normalized).toBeLessThanOrEqual(UINT32_MAX);
    });

    it("is deterministic: the same string always normalizes to the same value", () => {
      const a = normalizeSeed("championship-final");
      const b = normalizeSeed("championship-final");
      expect(a).toBe(b);
    });

    it("is case-sensitive", () => {
      const lower = normalizeSeed("seedvalue");
      const upper = normalizeSeed("SEEDVALUE");
      expect(lower).not.toBe(upper);
    });

    it("trims only leading/trailing whitespace, not internal whitespace", () => {
      const trimmed = normalizeSeed("  demo seed  ");
      const untrimmed = normalizeSeed("demo seed");
      expect(trimmed).toBe(untrimmed);

      const internalWhitespaceChanged = normalizeSeed("demo  seed");
      expect(internalWhitespaceChanged).not.toBe(untrimmed);
    });

    it("rejects an empty string", () => {
      expect(() => normalizeSeed("")).toThrow(SeedNormalizationError);
    });

    it("rejects a whitespace-only string", () => {
      expect(() => normalizeSeed("   ")).toThrow(SeedNormalizationError);
    });
  });

  describe("unsupported input types", () => {
    it("rejects booleans, null, undefined, and objects at the runtime boundary", () => {
      // These bypass the static `SupportedSeedInput` type deliberately, to
      // prove the runtime guard also rejects them (defense in depth for
      // future callers at an API boundary where types are not guaranteed).
      const invalidInputs: readonly unknown[] = [true, false, null, undefined, {}, []];
      for (const input of invalidInputs) {
        expect(() => normalizeSeed(input as unknown as SupportedSeedInput)).toThrow(
          SeedNormalizationError,
        );
      }
    });
  });
});

describe("normalizedSeedToHex", () => {
  it("renders a fixed-width 8-character lowercase hex string", () => {
    const seed = normalizeSeed(255);
    expect(normalizedSeedToHex(seed)).toBe("000000ff");
  });

  it("pads short values to 8 characters", () => {
    const seed = normalizeSeed(1);
    expect(normalizedSeedToHex(seed)).toHaveLength(8);
  });
});
