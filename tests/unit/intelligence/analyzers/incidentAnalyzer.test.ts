import { describe, expect, it } from "vitest";
import { analyzeIncidentRisk } from "../../../../src/intelligence/analyzers/incidentAnalyzer";
import { makeIncident } from "../fixtures";

describe("analyzeIncidentRisk", () => {
  it("emits no finding for a RESOLVED incident", () => {
    const incidents = [makeIncident({ status: "RESOLVED", severity: "CRITICAL" })];
    expect(analyzeIncidentRisk(incidents)).toHaveLength(0);
  });

  it("emits a finding for an OPEN incident with the documented base score", () => {
    const incidents = [makeIncident({ id: "incident-a", status: "OPEN", severity: "LOW" })];
    const findings = analyzeIncidentRisk(incidents);
    expect(findings).toHaveLength(1);
    expect(findings[0]?.riskScore).toBe(30);
    expect(findings[0]?.severity).toBe("LOW");
  });

  it("adds the escalation bonus for requiresEscalation", () => {
    const incidents = [
      makeIncident({ id: "incident-b", status: "OPEN", severity: "HIGH", requiresEscalation: true }),
    ];
    const findings = analyzeIncidentRisk(incidents);
    expect(findings[0]?.riskScore).toBe(80);
    expect(findings[0]?.severity).toBe("CRITICAL");
  });

  it("applies the in-progress reduction", () => {
    const incidents = [
      makeIncident({ id: "incident-c", status: "IN_PROGRESS", severity: "MODERATE" }),
    ];
    const findings = analyzeIncidentRisk(incidents);
    expect(findings[0]?.riskScore).toBe(45);
  });

  it("bounds the score at 100 even with escalation on a CRITICAL incident", () => {
    const incidents = [
      makeIncident({
        id: "incident-d",
        status: "OPEN",
        severity: "CRITICAL",
        requiresEscalation: true,
      }),
    ];
    const findings = analyzeIncidentRisk(incidents);
    expect(findings[0]?.riskScore).toBe(100);
    expect(findings[0]?.severity).toBe("CRITICAL");
  });

  it("produces deterministic ids and does not mutate input", () => {
    const incidents = [makeIncident({ id: "incident-e" })];
    const copy = JSON.parse(JSON.stringify(incidents));
    const findings = analyzeIncidentRisk(incidents);
    expect(findings[0]?.id).toBe("finding-incident-incident-e");
    expect(incidents).toEqual(copy);
  });
});
