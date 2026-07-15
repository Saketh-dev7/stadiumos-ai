import { describe, expect, it } from "vitest";
import { buildOperationalIntelligenceReport } from "../../../src/intelligence/report";
import { DomainInvariantError } from "../../../src/domain/stadium/invariants";
import { makeFullSnapshot } from "./fixtures";

describe("buildOperationalIntelligenceReport", () => {
  it("builds a report from a valid snapshot", () => {
    const report = buildOperationalIntelligenceReport(makeFullSnapshot());
    expect(report.schemaVersion).toBe(1);
    expect(report.findings.length).toBeGreaterThan(0);
    expect(report.recommendedActions.length).toBeGreaterThan(0);
  });

  it("rejects an invalid snapshot", () => {
    const invalid = makeFullSnapshot();
    const brokenZones = invalid.zones.map((zone, index) =>
      index === 0 ? { ...zone, occupancy: zone.capacity + 1000 } : zone,
    );
    const brokenSnapshot = { ...invalid, zones: brokenZones };
    expect(() => buildOperationalIntelligenceReport(brokenSnapshot)).toThrow(DomainInvariantError);
  });

  it("represents every analyzer category in the fixture snapshot", () => {
    const report = buildOperationalIntelligenceReport(makeFullSnapshot());
    const categories = new Set(report.findings.map((f) => f.category));
    expect(categories).toEqual(
      new Set(["CROWD", "GATE", "INCIDENT", "RESOURCE", "FACILITY", "TRANSPORT"]),
    );
  });

  it("produces a deep-equal report for a deep-equal snapshot every time", () => {
    const a = buildOperationalIntelligenceReport(makeFullSnapshot());
    const b = buildOperationalIntelligenceReport(makeFullSnapshot());
    expect(a).toEqual(b);
  });

  it("does not mutate the input snapshot", () => {
    const snapshot = makeFullSnapshot();
    const copy = JSON.parse(JSON.stringify(snapshot));
    buildOperationalIntelligenceReport(snapshot);
    expect(snapshot).toEqual(copy);
  });

  it("sorts findings by riskScore descending", () => {
    const report = buildOperationalIntelligenceReport(makeFullSnapshot());
    for (let i = 1; i < report.findings.length; i++) {
      expect(report.findings[i - 1]?.riskScore ?? 0).toBeGreaterThanOrEqual(
        report.findings[i]?.riskScore ?? 0,
      );
    }
  });

  it("links every finding's recommendedActionIds to an action that supports it back", () => {
    const report = buildOperationalIntelligenceReport(makeFullSnapshot());
    const actionIds = new Set(report.recommendedActions.map((a) => a.id));
    for (const finding of report.findings) {
      for (const actionId of finding.recommendedActionIds) {
        expect(actionIds.has(actionId)).toBe(true);
      }
    }
  });

  it("computes summary metrics consistent with the findings array", () => {
    const report = buildOperationalIntelligenceReport(makeFullSnapshot());
    expect(report.summary.totalFindings).toBe(report.findings.length);
    expect(report.summary.totalRecommendedActions).toBe(report.recommendedActions.length);
    const highest = report.findings.reduce((max, f) => Math.max(max, f.riskScore), 0);
    expect(report.summary.highestRiskScore).toBe(highest);
  });
});
