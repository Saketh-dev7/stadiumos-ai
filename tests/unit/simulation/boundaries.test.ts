import { describe, expect, it } from "vitest";

import {
  createEpochMillis,
  isValidEpochMillis,
} from "../../../src/domain/stadium/time";
import {
  DomainInvariantError,
  validateStadiumSnapshot,
} from "../../../src/domain/stadium/invariants";
import {
  clamp01,
  clampRange,
  deriveRiskLevel,
  densityToPercentage,
} from "../../../src/simulation/generators/scale";
import { generateStadiumSnapshot } from "../../../src/simulation/generators/snapshot";
import { MERIDIAN_PARK_STADIUM } from "../../../src/simulation/config/venue";
import { DEFAULT_SCENARIO } from "../../../src/simulation/config/scenario";

const SIM_TIME = createEpochMillis(1_800_000_000_000);
const GENERATED_AT = createEpochMillis(1_800_000_060_000);

function validSnapshot() {
  return generateStadiumSnapshot({
    venue: MERIDIAN_PARK_STADIUM,
    seed: "boundary-tests",
    simulationTime: SIM_TIME,
    generatedAt: GENERATED_AT,
    scenario: DEFAULT_SCENARIO,
  });
}

describe("EpochMillis boundary validation", () => {
  it("rejects non-finite, fractional, and negative values", () => {
    for (const value of [NaN, Infinity, -Infinity, 1.5, -1]) {
      expect(() => createEpochMillis(value)).toThrow(RangeError);
    }
  });

  it("type guard accepts only finite non-negative integers", () => {
    expect(isValidEpochMillis(0)).toBe(true);
    expect(isValidEpochMillis(42)).toBe(true);
    expect(isValidEpochMillis(-1)).toBe(false);
    expect(isValidEpochMillis(1.5)).toBe(false);
    expect(isValidEpochMillis(Infinity)).toBe(false);
  });
});

describe("scale helper boundaries", () => {
  it("clamps normalized values at both ends and preserves interior values", () => {
    expect(clamp01(-0.1)).toBe(0);
    expect(clamp01(1.1)).toBe(1);
    expect(clamp01(0.4)).toBe(0.4);
  });

  it("clamps arbitrary ranges at both ends and preserves interior values", () => {
    expect(clampRange(-1, 0, 10)).toBe(0);
    expect(clampRange(11, 0, 10)).toBe(10);
    expect(clampRange(5, 0, 10)).toBe(5);
  });

  it("classifies every documented risk boundary", () => {
    expect(deriveRiskLevel(0.39)).toBe("LOW");
    expect(deriveRiskLevel(0.4)).toBe("MODERATE");
    expect(deriveRiskLevel(0.7)).toBe("HIGH");
    expect(deriveRiskLevel(0.9)).toBe("CRITICAL");
  });

  it("converts density to a clamped integer percentage", () => {
    expect(densityToPercentage(-1)).toBe(0);
    expect(densityToPercentage(0.456)).toBe(46);
    expect(densityToPercentage(2)).toBe(100);
  });
});

describe("snapshot invariant rejection paths", () => {
  it("rejects an unknown zone adjacency reference", () => {
    const snapshot = validSnapshot();
    const zone = snapshot.zones[0]! as unknown as { adjacentZoneIds: string[] };
    zone.adjacentZoneIds = ["missing-zone"];

    expect(() => validateStadiumSnapshot(snapshot)).toThrow(
      DomainInvariantError,
    );
  });

  it("rejects an incident created after simulation time", () => {
    const snapshot = validSnapshot();

    if (snapshot.incidents.length === 0) {
      (snapshot.incidents as unknown as Array<{
        id: string;
        category: "MEDICAL";
        status: "OPEN";
        zoneId: string;
        severity: "LOW";
        createdAt: ReturnType<typeof createEpochMillis>;
      }>).push({
        id: "future-incident",
        category: "MEDICAL",
        status: "OPEN",
        zoneId: snapshot.zones[0]!.id,
        severity: "LOW",
        createdAt: createEpochMillis(Number(snapshot.simulationTime) + 1),
      });
    } else {
      const incident = snapshot.incidents[0]! as unknown as {
        createdAt: ReturnType<typeof createEpochMillis>;
      };
      incident.createdAt = createEpochMillis(Number(snapshot.simulationTime) + 1);
    }

    expect(() => validateStadiumSnapshot(snapshot)).toThrow(
      DomainInvariantError,
    );
  });

  it("rejects a facility referencing an unknown zone", () => {
    const snapshot = validSnapshot();
    const facility = snapshot.facilities[0]! as unknown as { zoneId: string };
    facility.zoneId = "missing-zone";

    expect(() => validateStadiumSnapshot(snapshot)).toThrow(
      DomainInvariantError,
    );
  });

  it("rejects a resource referencing an unknown current zone", () => {
    const snapshot = validSnapshot();
    (snapshot.resources[0] as unknown as { currentZone: string }).currentZone = "missing-zone";
    expect(() => validateStadiumSnapshot(snapshot)).toThrow(
      DomainInvariantError,
    );
  });
});
