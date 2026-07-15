import { describe, expect, it } from "vitest";
import {
  generateRecommendedActions,
  linkFindingsToActions,
} from "../../../src/intelligence/recommendations";
import type { OperationalFinding } from "../../../src/intelligence/types";

function finding(overrides: Partial<OperationalFinding>): OperationalFinding {
  return {
    id: "finding-z",
    category: "CROWD",
    severity: "HIGH",
    riskScore: 70,
    title: "t",
    summary: "s",
    evidence: [],
    affectedEntityIds: [],
    recommendedActionIds: [],
    ...overrides,
  };
}

describe("generateRecommendedActions", () => {
  it("generates no action when there are no findings", () => {
    expect(generateRecommendedActions([])).toHaveLength(0);
  });

  it("generates exactly one action per category present", () => {
    const findings = [
      finding({ id: "f1", category: "CROWD", riskScore: 70, affectedEntityIds: ["zone-a"] }),
      finding({ id: "f2", category: "CROWD", riskScore: 90, affectedEntityIds: ["zone-b"] }),
      finding({ id: "f3", category: "GATE", riskScore: 60, affectedEntityIds: ["gate-a"] }),
    ];
    const actions = generateRecommendedActions(findings);
    expect(actions).toHaveLength(2);
    const crowdAction = actions.find((a) => a.id === "action-crowd");
    expect(crowdAction).toBeDefined();
    expect(crowdAction?.priority).toBe(90); // max of supporting findings
    expect(crowdAction?.supportingFindingIds).toEqual(["f1", "f2"]);
    expect(crowdAction?.targetEntityIds).toEqual(["zone-a", "zone-b"]);
  });

  it("every action traces back to at least one finding id", () => {
    const findings = [finding({ id: "f1", category: "INCIDENT" })];
    const actions = generateRecommendedActions(findings);
    expect(actions[0]?.supportingFindingIds.length).toBeGreaterThan(0);
    expect(actions[0]?.supportingFindingIds).toContain("f1");
  });

  it("produces deterministic ids and stable ordering across repeated calls", () => {
    const findings = [
      finding({ id: "f1", category: "TRANSPORT" }),
      finding({ id: "f2", category: "CROWD" }),
    ];
    const a = generateRecommendedActions(findings);
    const b = generateRecommendedActions(findings);
    expect(a).toEqual(b);
  });

  it("does not mutate the input findings array", () => {
    const findings = [finding({ id: "f1", category: "CROWD" })];
    const copy = JSON.parse(JSON.stringify(findings));
    generateRecommendedActions(findings);
    expect(findings).toEqual(copy);
  });
});

describe("linkFindingsToActions", () => {
  it("populates recommendedActionIds on each finding from its supporting actions", () => {
    const findings = [finding({ id: "f1", category: "CROWD" })];
    const actions = generateRecommendedActions(findings);
    const linked = linkFindingsToActions(findings, actions);
    expect(linked[0]?.recommendedActionIds).toEqual(["action-crowd"]);
  });

  it("does not mutate the input findings or actions arrays", () => {
    const findings = [finding({ id: "f1", category: "CROWD" })];
    const actions = generateRecommendedActions(findings);
    const findingsCopy = JSON.parse(JSON.stringify(findings));
    const actionsCopy = JSON.parse(JSON.stringify(actions));
    linkFindingsToActions(findings, actions);
    expect(findings).toEqual(findingsCopy);
    expect(actions).toEqual(actionsCopy);
  });
});
