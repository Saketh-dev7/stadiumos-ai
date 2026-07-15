import { describe, expect, it } from "vitest";
import { boundRiskScore, severityFromScore, severityRank } from "../../../src/intelligence/scoring";

describe("boundRiskScore", () => {
  it("rounds to the nearest integer", () => {
    expect(boundRiskScore(41.4)).toBe(41);
    expect(boundRiskScore(41.5)).toBe(42);
  });

  it("clamps values above 100 down to 100", () => {
    expect(boundRiskScore(150)).toBe(100);
  });

  it("clamps negative values up to 0", () => {
    expect(boundRiskScore(-10)).toBe(0);
  });

  it("throws for non-finite input", () => {
    expect(() => boundRiskScore(Number.NaN)).toThrow(RangeError);
    expect(() => boundRiskScore(Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });
});

describe("severityFromScore", () => {
  it("maps the documented bands, including exact boundaries", () => {
    expect(severityFromScore(0)).toBe("INFO");
    expect(severityFromScore(19)).toBe("INFO");
    expect(severityFromScore(20)).toBe("LOW");
    expect(severityFromScore(39)).toBe("LOW");
    expect(severityFromScore(40)).toBe("MEDIUM");
    expect(severityFromScore(59)).toBe("MEDIUM");
    expect(severityFromScore(60)).toBe("HIGH");
    expect(severityFromScore(79)).toBe("HIGH");
    expect(severityFromScore(80)).toBe("CRITICAL");
    expect(severityFromScore(100)).toBe("CRITICAL");
  });

  it("throws for a non-integer or out-of-range score", () => {
    expect(() => severityFromScore(50.5)).toThrow(RangeError);
    expect(() => severityFromScore(-1)).toThrow(RangeError);
    expect(() => severityFromScore(101)).toThrow(RangeError);
  });
});

describe("severityRank", () => {
  it("is monotonically increasing with severity", () => {
    expect(severityRank("INFO")).toBeLessThan(severityRank("LOW"));
    expect(severityRank("LOW")).toBeLessThan(severityRank("MEDIUM"));
    expect(severityRank("MEDIUM")).toBeLessThan(severityRank("HIGH"));
    expect(severityRank("HIGH")).toBeLessThan(severityRank("CRITICAL"));
  });
});
