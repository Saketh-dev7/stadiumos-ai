import { describe, expect, it } from "vitest";
import {
  CROWD_DENSITY_ALERT_THRESHOLD,
  analyzeCrowdRisk,
} from "../../../../src/intelligence/analyzers/crowdAnalyzer";
import { makeZone } from "../fixtures";

describe("analyzeCrowdRisk", () => {
  it("emits no finding below the alert threshold", () => {
    const zones = [makeZone({ crowdDensity: CROWD_DENSITY_ALERT_THRESHOLD - 0.01 })];
    expect(analyzeCrowdRisk(zones)).toHaveLength(0);
  });

  it("emits a finding exactly at the threshold boundary", () => {
    const zones = [makeZone({ id: "zone-a", crowdDensity: CROWD_DENSITY_ALERT_THRESHOLD })];
    const findings = analyzeCrowdRisk(zones);
    expect(findings).toHaveLength(1);
    expect(findings[0]?.riskScore).toBe(70);
    expect(findings[0]?.severity).toBe("HIGH");
  });

  it("emits a finding above the threshold with correct severity and evidence", () => {
    const zones = [makeZone({ id: "zone-b", crowdDensity: 0.95 })];
    const findings = analyzeCrowdRisk(zones);
    expect(findings).toHaveLength(1);
    const finding = findings[0];
    expect(finding?.category).toBe("CROWD");
    expect(finding?.severity).toBe("CRITICAL");
    expect(finding?.riskScore).toBe(95);
    expect(finding?.affectedEntityIds).toEqual(["zone-b"]);
    expect(finding?.evidence[0]?.metric).toBe("crowdDensity");
    expect(finding?.evidence[0]?.value).toBe(0.95);
    expect(finding?.evidence[0]?.threshold).toBe(CROWD_DENSITY_ALERT_THRESHOLD);
  });

  it("produces deterministic ids derived from the zone id", () => {
    const zones = [makeZone({ id: "zone-deterministic", crowdDensity: 0.8 })];
    const a = analyzeCrowdRisk(zones);
    const b = analyzeCrowdRisk(zones);
    expect(a[0]?.id).toBe("finding-crowd-zone-deterministic");
    expect(a[0]?.id).toBe(b[0]?.id);
  });

  it("does not mutate the input zones array", () => {
    const zones = [makeZone({ id: "zone-c", crowdDensity: 0.9 })];
    const snapshotCopy = JSON.parse(JSON.stringify(zones));
    analyzeCrowdRisk(zones);
    expect(zones).toEqual(snapshotCopy);
  });
});
