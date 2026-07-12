import { describe, expect, it } from "vitest";
import { createSimulationClock } from "../../../src/simulation/clock/simulationClock";
import { createEpochMillis, type EpochMillis } from "../../../src/domain/stadium/time";

describe("createSimulationClock", () => {
  it("starts at the explicitly supplied initial time", () => {
    const clock = createSimulationClock(createEpochMillis(1_000));
    expect(clock.now()).toBe(1_000);
  });

  it("advance() moves the clock forward deterministically by the given delta", () => {
    const clock = createSimulationClock(createEpochMillis(1_000));
    expect(clock.advance(500)).toBe(1_500);
    expect(clock.now()).toBe(1_500);
    expect(clock.advance(250)).toBe(1_750);
    expect(clock.now()).toBe(1_750);
  });

  it("advance() with the same starting time and delta always lands on the same result", () => {
    const clockA = createSimulationClock(createEpochMillis(2_000));
    const clockB = createSimulationClock(createEpochMillis(2_000));
    clockA.advance(333);
    clockB.advance(333);
    expect(clockA.now()).toBe(clockB.now());
  });

  it("advance() rejects a negative delta", () => {
    const clock = createSimulationClock(createEpochMillis(1_000));
    expect(() => clock.advance(-1)).toThrow(RangeError);
    // rejection must not have mutated the clock
    expect(clock.now()).toBe(1_000);
  });

  it("advance() rejects a non-integer delta", () => {
    const clock = createSimulationClock(createEpochMillis(1_000));
    expect(() => clock.advance(1.5)).toThrow(RangeError);
  });

  it("advance() rejects a non-finite delta", () => {
    const clock = createSimulationClock(createEpochMillis(1_000));
    expect(() => clock.advance(Infinity)).toThrow(RangeError);
    expect(() => clock.advance(NaN)).toThrow(RangeError);
  });

  it("reset() is the only sanctioned way to move time backward, and it is explicit", () => {
    const clock = createSimulationClock(createEpochMillis(5_000));
    clock.advance(1_000);
    expect(clock.now()).toBe(6_000);

    const resetResult = clock.reset(createEpochMillis(100));
    expect(resetResult).toBe(100);
    expect(clock.now()).toBe(100);
  });

  it("rejects an invalid initial time", () => {
    expect(() => createSimulationClock(-5 as unknown as EpochMillis)).toThrow(RangeError);
  });
});
