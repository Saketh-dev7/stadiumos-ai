import { describe, expect, it } from "vitest";
import {
  TRANSPORT_CROWD_ALERT_THRESHOLD,
  TRANSPORT_DELAY_ALERT_MINUTES,
  analyzeTransportRisk,
} from "../../../../src/intelligence/analyzers/transportAnalyzer";
import { makeTransportNode } from "../fixtures";

describe("analyzeTransportRisk", () => {
  it("emits no finding when under every threshold and not closed", () => {
    const nodes = [
      makeTransportNode({
        crowdLevel: TRANSPORT_CROWD_ALERT_THRESHOLD - 0.1,
        delayMinutes: TRANSPORT_DELAY_ALERT_MINUTES - 1,
        status: "OPEN",
      }),
    ];
    expect(analyzeTransportRisk(nodes)).toHaveLength(0);
  });

  it("emits a finding exactly at the crowd threshold boundary", () => {
    const nodes = [
      makeTransportNode({ id: "t-a", crowdLevel: TRANSPORT_CROWD_ALERT_THRESHOLD, delayMinutes: 0 }),
    ];
    const findings = analyzeTransportRisk(nodes);
    expect(findings).toHaveLength(1);
    expect(findings[0]?.riskScore).toBe(70);
  });

  it("takes the max of crowd/delay/status components", () => {
    const nodes = [
      makeTransportNode({ id: "t-b", crowdLevel: 0.2, delayMinutes: 30, status: "OPEN" }),
    ];
    const findings = analyzeTransportRisk(nodes);
    expect(findings[0]?.riskScore).toBe(100); // delay component: 30/30*100
  });

  it("emits a finding for a closed node even with low crowd/delay", () => {
    const nodes = [
      makeTransportNode({ id: "t-c", crowdLevel: 0.1, delayMinutes: 0, status: "CLOSED" }),
    ];
    const findings = analyzeTransportRisk(nodes);
    expect(findings[0]?.riskScore).toBe(85);
    expect(findings[0]?.severity).toBe("CRITICAL");
  });

  it("produces deterministic ids and does not mutate input", () => {
    const nodes = [makeTransportNode({ id: "t-d", crowdLevel: 0.9 })];
    const copy = JSON.parse(JSON.stringify(nodes));
    const findings = analyzeTransportRisk(nodes);
    expect(findings[0]?.id).toBe("finding-transport-t-d");
    expect(nodes).toEqual(copy);
  });
});
