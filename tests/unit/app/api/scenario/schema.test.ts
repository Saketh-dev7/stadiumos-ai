/**
 * Unit tests for the Scenario Simulator API request schema.
 */

import { describe, expect, it } from "vitest";
import { scenarioRequestSchema } from "../../../../../src/app/api/scenario/schema";
import { type ScenarioRequestBody } from "../../../../../src/app/api/scenario/schema";

function parse(body: unknown): ScenarioRequestBody {
  return scenarioRequestSchema.parse(body);
}

describe("scenarioRequestSchema", () => {
  it("accepts a valid request with only scenarioId", () => {
    expect(parse({ scenarioId: "scenario-neutral" })).toEqual({ scenarioId: "scenario-neutral" });
  });

  it("accepts seed as a number or string", () => {
    expect(parse({ seed: "hello" })).toEqual({ seed: "hello" });
    expect(parse({ seed: 123 })).toEqual({ seed: 123 });
  });

  it("rejects an empty scenarioId", () => {
    expect(() => parse({ scenarioId: "" })).toThrow();
  });

  it("rejects a negative simulationTime", () => {
    expect(() => parse({ simulationTime: -1 })).toThrow();
  });

  it("rejects unknown top-level fields", () => {
    expect(() => parse({ scenarioId: "scenario-neutral", foo: "bar" })).toThrow();
  });
});
