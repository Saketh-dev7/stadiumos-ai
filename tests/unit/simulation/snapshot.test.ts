import { describe, expect, it } from "vitest";
import { generateStadiumSnapshot } from "../../../src/simulation/generators/snapshot";
import { MERIDIAN_PARK_STADIUM } from "../../../src/simulation/config/venue";
import { DEFAULT_SCENARIO, type ScenarioConfiguration } from "../../../src/simulation/config/scenario";
import { createEpochMillis } from "../../../src/domain/stadium/time";
import { validateStadiumSnapshot } from "../../../src/domain/stadium/invariants";

const SIM_TIME = createEpochMillis(1_800_000_000_000);
const GENERATED_AT = createEpochMillis(1_800_000_060_000);

function baseInput(overrides: Partial<Parameters<typeof generateStadiumSnapshot>[0]> = {}) {
  return {
    venue: MERIDIAN_PARK_STADIUM,
    seed: "determinism-seed",
    simulationTime: SIM_TIME,
    generatedAt: GENERATED_AT,
    scenario: DEFAULT_SCENARIO,
    ...overrides,
  };
}

describe("generateStadiumSnapshot - determinism contract", () => {
  it("same seed + same simulationTime + same generatedAt + same config + same scenario -> deeply equal snapshots", () => {
    const a = generateStadiumSnapshot(baseInput());
    const b = generateStadiumSnapshot(baseInput());
    expect(a).toEqual(b);
  });

  it("different seeds produce an observably different snapshot", () => {
    const a = generateStadiumSnapshot(baseInput({ seed: "seed-alpha" }));
    const b = generateStadiumSnapshot(baseInput({ seed: "seed-beta" }));
    expect(a).not.toEqual(b);
    expect(a.zones).not.toEqual(b.zones);
  });

  it("different simulationTime values produce an observably different snapshot", () => {
    const a = generateStadiumSnapshot(baseInput({ simulationTime: SIM_TIME }));
    const b = generateStadiumSnapshot(
      baseInput({ simulationTime: createEpochMillis(SIM_TIME + 3_600_000) }),
    );
    expect(a.zones).not.toEqual(b.zones);
  });

  it("different generatedAt values alone do not need to produce a different snapshot body, only different metadata", () => {
    const a = generateStadiumSnapshot(baseInput({ generatedAt: GENERATED_AT }));
    const b = generateStadiumSnapshot(
      baseInput({ generatedAt: createEpochMillis(GENERATED_AT + 999_000) }),
    );
    expect(a.generatedAt).not.toBe(b.generatedAt);
    // Everything except generatedAt must still be identical.
    const { generatedAt: _a, ...restA } = a;
    const { generatedAt: _b, ...restB } = b;
    expect(restA).toEqual(restB);
  });

  it("explicit generatedAt is carried through unchanged and is never derived internally", () => {
    const snapshot = generateStadiumSnapshot(baseInput({ generatedAt: createEpochMillis(42) }));
    expect(snapshot.generatedAt).toBe(42);
  });

  it("logically identical scenario objects with different key insertion order produce the same snapshot id and output", () => {
    const scenarioOrderA: ScenarioConfiguration = {
      id: "scenario-neutral",
      name: "Neutral baseline",
      description: "same scenario, key order A",
      modifiers: { crowdMultiplier: 1 },
    };
    // Same values, deliberately different key insertion order.
    const scenarioOrderB: ScenarioConfiguration = {
      modifiers: { crowdMultiplier: 1 },
      description: "same scenario, key order A",
      name: "Neutral baseline",
      id: "scenario-neutral",
    };

    const a = generateStadiumSnapshot(baseInput({ scenario: scenarioOrderA }));
    const b = generateStadiumSnapshot(baseInput({ scenario: scenarioOrderB }));

    expect(a.id).toBe(b.id);
    expect(a).toEqual(b);
  });

  it("snapshot id is deterministic for identical inputs and differs across seeds", () => {
    const a = generateStadiumSnapshot(baseInput({ seed: "id-seed-1" }));
    const b = generateStadiumSnapshot(baseInput({ seed: "id-seed-1" }));
    const c = generateStadiumSnapshot(baseInput({ seed: "id-seed-2" }));

    expect(a.id).toBe(b.id);
    expect(a.id).not.toBe(c.id);
  });
});

describe("generateStadiumSnapshot - invariants", () => {
  it("produces a snapshot that independently passes validateStadiumSnapshot", () => {
    const snapshot = generateStadiumSnapshot(baseInput());
    expect(() => validateStadiumSnapshot(snapshot)).not.toThrow();
  });

  it("every zone's occupancy stays within [0, capacity]", () => {
    // Run across a spread of seeds so this is not just true for one lucky draw.
    for (const seed of ["s1", "s2", "s3", "s4", "s5"]) {
      const snapshot = generateStadiumSnapshot(baseInput({ seed }));
      for (const zone of snapshot.zones) {
        expect(zone.occupancy).toBeGreaterThanOrEqual(0);
        expect(zone.occupancy).toBeLessThanOrEqual(zone.capacity);
      }
    }
  });

  it("every zone's crowdDensity stays within [0, 1]", () => {
    for (const seed of ["s1", "s2", "s3", "s4", "s5"]) {
      const snapshot = generateStadiumSnapshot(baseInput({ seed }));
      for (const zone of snapshot.zones) {
        expect(zone.crowdDensity).toBeGreaterThanOrEqual(0);
        expect(zone.crowdDensity).toBeLessThanOrEqual(1);
      }
    }
  });

  it("every gate's congestionPercentage is an integer within [0, 100]", () => {
    for (const seed of ["s1", "s2", "s3", "s4", "s5"]) {
      const snapshot = generateStadiumSnapshot(baseInput({ seed }));
      for (const gate of snapshot.gates) {
        expect(Number.isInteger(gate.congestionPercentage)).toBe(true);
        expect(gate.congestionPercentage).toBeGreaterThanOrEqual(0);
        expect(gate.congestionPercentage).toBeLessThanOrEqual(100);
      }
    }
  });

  it("queue lengths, wait minutes, delay minutes, and response minutes are never negative", () => {
    for (const seed of ["s1", "s2", "s3", "s4", "s5"]) {
      const snapshot = generateStadiumSnapshot(baseInput({ seed }));
      for (const gate of snapshot.gates) {
        expect(gate.queueLength).toBeGreaterThanOrEqual(0);
        expect(gate.estimatedWaitMinutes).toBeGreaterThanOrEqual(0);
      }
      for (const facility of snapshot.facilities) {
        expect(facility.queueMinutes).toBeGreaterThanOrEqual(0);
      }
      for (const resource of snapshot.resources) {
        expect(resource.estimatedResponseMinutes).toBeGreaterThanOrEqual(0);
      }
      for (const node of snapshot.transportationNodes) {
        expect(node.delayMinutes).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("referential integrity: every facility/resource/incident references a real zone id", () => {
    const snapshot = generateStadiumSnapshot(baseInput());
    const zoneIds = new Set(snapshot.zones.map((z) => z.id));
    for (const facility of snapshot.facilities) {
      expect(zoneIds.has(facility.zoneId)).toBe(true);
    }
    for (const resource of snapshot.resources) {
      expect(zoneIds.has(resource.currentZone)).toBe(true);
    }
    for (const incident of snapshot.incidents) {
      expect(zoneIds.has(incident.zoneId)).toBe(true);
    }
  });

  it("all entity ids are unique within a snapshot", () => {
    const snapshot = generateStadiumSnapshot(baseInput());
    const allIds = [
      ...snapshot.zones.map((z) => z.id),
      ...snapshot.gates.map((g) => g.id),
      ...snapshot.facilities.map((f) => f.id),
      ...snapshot.resources.map((r) => r.id),
      ...snapshot.incidents.map((i) => i.id),
      ...snapshot.transportationNodes.map((t) => t.id),
    ];
    expect(new Set(allIds).size).toBe(allIds.length);
  });

  it("no incident is created after simulationTime", () => {
    for (const seed of ["s1", "s2", "s3", "s4", "s5", "s6", "s7"]) {
      const snapshot = generateStadiumSnapshot(baseInput({ seed }));
      for (const incident of snapshot.incidents) {
        expect(incident.createdAt).toBeLessThanOrEqual(snapshot.simulationTime);
      }
    }
  });

  it("generates at most the documented maximum number of active incidents", () => {
    for (const seed of ["s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8"]) {
      const snapshot = generateStadiumSnapshot(baseInput({ seed }));
      expect(snapshot.incidents.length).toBeLessThanOrEqual(3);
    }
  });
});

describe("generateStadiumSnapshot - no mutation of inputs", () => {
  it("does not mutate the venue configuration passed in", () => {
    const venueSnapshotBefore = structuredClone(MERIDIAN_PARK_STADIUM);
    generateStadiumSnapshot(baseInput({ venue: MERIDIAN_PARK_STADIUM }));
    expect(MERIDIAN_PARK_STADIUM).toEqual(venueSnapshotBefore);
  });

  it("does not mutate a frozen venue configuration (throws if it tries)", () => {
    const frozenVenue = structuredClone(MERIDIAN_PARK_STADIUM);
    const deepFreeze = (obj: unknown): void => {
      if (obj && typeof obj === "object") {
        Object.values(obj).forEach(deepFreeze);
        Object.freeze(obj);
      }
    };
    deepFreeze(frozenVenue);
    expect(() => generateStadiumSnapshot(baseInput({ venue: frozenVenue }))).not.toThrow();
  });

  it("does not mutate the scenario configuration passed in", () => {
    const scenario: ScenarioConfiguration = {
      id: "scenario-neutral",
      name: "Neutral baseline",
      description: "test copy",
      modifiers: { crowdMultiplier: 1.2 },
    };
    const before = structuredClone(scenario);
    generateStadiumSnapshot(baseInput({ scenario }));
    expect(scenario).toEqual(before);
  });
});
