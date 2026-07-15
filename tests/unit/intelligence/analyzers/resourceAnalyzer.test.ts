import { describe, expect, it } from "vitest";
import {
  RESOURCE_UNAVAILABLE_RATIO_THRESHOLD,
  analyzeResourceRisk,
} from "../../../../src/intelligence/analyzers/resourceAnalyzer";
import { makeResource } from "../fixtures";

describe("analyzeResourceRisk", () => {
  it("emits no finding when unavailable ratio is below threshold", () => {
    const resources = [
      makeResource({ id: "r1", type: "MEDICAL", status: "AVAILABLE" }),
      makeResource({ id: "r2", type: "MEDICAL", status: "AVAILABLE" }),
      makeResource({ id: "r3", type: "MEDICAL", status: "ASSIGNED" }),
    ];
    expect(analyzeResourceRisk(resources)).toHaveLength(0);
  });

  it("emits a finding exactly at the threshold boundary (50% unavailable)", () => {
    const resources = [
      makeResource({ id: "r1", type: "SECURITY", status: "AVAILABLE" }),
      makeResource({ id: "r2", type: "SECURITY", status: "ASSIGNED" }),
    ];
    const findings = analyzeResourceRisk(resources);
    expect(findings).toHaveLength(1);
    expect(findings[0]?.riskScore).toBe(50);
    expect(findings[0]?.evidence[0]?.threshold).toBe(RESOURCE_UNAVAILABLE_RATIO_THRESHOLD);
  });

  it("emits a CRITICAL finding when no resources of a type are available", () => {
    const resources = [
      makeResource({ id: "r1", type: "CROWD_MANAGEMENT", status: "UNAVAILABLE" }),
      makeResource({ id: "r2", type: "CROWD_MANAGEMENT", status: "ASSIGNED" }),
    ];
    const findings = analyzeResourceRisk(resources);
    expect(findings[0]?.riskScore).toBe(100);
    expect(findings[0]?.severity).toBe("CRITICAL");
    expect(findings[0]?.affectedEntityIds).toEqual(["r1", "r2"]);
  });

  it("groups per resource type independently and produces deterministic ids", () => {
    const resources = [
      makeResource({ id: "m1", type: "MEDICAL", status: "UNAVAILABLE" }),
      makeResource({ id: "m2", type: "MEDICAL", status: "UNAVAILABLE" }),
      makeResource({ id: "s1", type: "SECURITY", status: "AVAILABLE" }),
    ];
    const findings = analyzeResourceRisk(resources);
    expect(findings).toHaveLength(1);
    expect(findings[0]?.id).toBe("finding-resource-medical");
  });

  it("does not mutate the input resources array", () => {
    const resources = [makeResource({ id: "r1", status: "UNAVAILABLE" })];
    const copy = JSON.parse(JSON.stringify(resources));
    analyzeResourceRisk(resources);
    expect(resources).toEqual(copy);
  });
});
