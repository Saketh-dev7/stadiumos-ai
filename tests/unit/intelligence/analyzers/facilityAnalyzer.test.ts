import { describe, expect, it } from "vitest";
import {
  FACILITY_QUEUE_ALERT_MINUTES,
  analyzeFacilityRisk,
} from "../../../../src/intelligence/analyzers/facilityAnalyzer";
import { makeFacility } from "../fixtures";

describe("analyzeFacilityRisk", () => {
  it("emits no finding below the alert threshold and while open", () => {
    const facilities = [
      makeFacility({ queueMinutes: FACILITY_QUEUE_ALERT_MINUTES - 1, status: "OPEN" }),
    ];
    expect(analyzeFacilityRisk(facilities)).toHaveLength(0);
  });

  it("emits a finding exactly at the threshold boundary", () => {
    const facilities = [
      makeFacility({ id: "f-a", queueMinutes: FACILITY_QUEUE_ALERT_MINUTES, status: "OPEN" }),
    ];
    const findings = analyzeFacilityRisk(facilities);
    expect(findings).toHaveLength(1);
    expect(findings[0]?.riskScore).toBe(75); // 15/20 * 100
  });

  it("emits a finding at or above minimum score for a closed facility", () => {
    const facilities = [makeFacility({ id: "f-b", queueMinutes: 0, status: "CLOSED" })];
    const findings = analyzeFacilityRisk(facilities);
    expect(findings[0]?.riskScore).toBe(80);
    expect(findings[0]?.severity).toBe("CRITICAL");
  });

  it("produces deterministic ids and does not mutate input", () => {
    const facilities = [makeFacility({ id: "f-c", queueMinutes: 20 })];
    const copy = JSON.parse(JSON.stringify(facilities));
    const findings = analyzeFacilityRisk(facilities);
    expect(findings[0]?.id).toBe("finding-facility-f-c");
    expect(findings[0]?.riskScore).toBe(100);
    expect(facilities).toEqual(copy);
  });
});
