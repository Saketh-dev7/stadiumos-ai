import { describe, expect, it } from "vitest";
import {
  GATE_CONGESTION_ALERT_THRESHOLD,
  analyzeGateRisk,
} from "../../../../src/intelligence/analyzers/gateAnalyzer";
import { makeGate } from "../fixtures";

describe("analyzeGateRisk", () => {
  it("emits no finding below the alert threshold and while open", () => {
    const gates = [
      makeGate({ congestionPercentage: GATE_CONGESTION_ALERT_THRESHOLD - 1, status: "OPEN" }),
    ];
    expect(analyzeGateRisk(gates)).toHaveLength(0);
  });

  it("emits a finding exactly at the threshold boundary", () => {
    const gates = [
      makeGate({
        id: "gate-a",
        congestionPercentage: GATE_CONGESTION_ALERT_THRESHOLD,
        status: "RESTRICTED",
      }),
    ];
    const findings = analyzeGateRisk(gates);
    expect(findings).toHaveLength(1);
    expect(findings[0]?.riskScore).toBe(GATE_CONGESTION_ALERT_THRESHOLD);
    expect(findings[0]?.severity).toBe("HIGH");
  });

  it("emits a CRITICAL finding for a closed gate even if congestion reads low", () => {
    const gates = [makeGate({ id: "gate-b", congestionPercentage: 10, status: "CLOSED" })];
    const findings = analyzeGateRisk(gates);
    expect(findings).toHaveLength(1);
    expect(findings[0]?.riskScore).toBe(90);
    expect(findings[0]?.severity).toBe("CRITICAL");
  });

  it("produces deterministic ids and does not mutate input", () => {
    const gates = [makeGate({ id: "gate-c", congestionPercentage: 85 })];
    const copy = JSON.parse(JSON.stringify(gates));
    const findings = analyzeGateRisk(gates);
    expect(findings[0]?.id).toBe("finding-gate-gate-c");
    expect(gates).toEqual(copy);
  });
});
