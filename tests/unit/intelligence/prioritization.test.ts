import { describe, expect, it } from "vitest";
import { sortFindings, sortRecommendedActions } from "../../../src/intelligence/prioritization";
import type { OperationalFinding, RecommendedAction } from "../../../src/intelligence/types";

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

function action(overrides: Partial<RecommendedAction>): RecommendedAction {
  return {
    id: "action-z",
    actionType: "REDIRECT_CROWD_FLOW",
    priority: 70,
    title: "t",
    description: "d",
    rationale: "r",
    supportingFindingIds: [],
    targetEntityIds: [],
    expectedImpact: "i",
    ...overrides,
  };
}

describe("sortFindings", () => {
  it("sorts by riskScore descending first", () => {
    const findings = [finding({ id: "a", riskScore: 40 }), finding({ id: "b", riskScore: 90 })];
    const sorted = sortFindings(findings);
    expect(sorted.map((f) => f.id)).toEqual(["b", "a"]);
  });

  it("breaks riskScore ties by category declaration order", () => {
    const findings = [
      finding({ id: "a", category: "TRANSPORT", riskScore: 60 }),
      finding({ id: "b", category: "CROWD", riskScore: 60 }),
    ];
    const sorted = sortFindings(findings);
    expect(sorted.map((f) => f.id)).toEqual(["b", "a"]);
  });

  it("breaks category ties by ordinal id order", () => {
    const findings = [
      finding({ id: "finding-crowd-b", category: "CROWD", riskScore: 60 }),
      finding({ id: "finding-crowd-a", category: "CROWD", riskScore: 60 }),
    ];
    const sorted = sortFindings(findings);
    expect(sorted.map((f) => f.id)).toEqual(["finding-crowd-a", "finding-crowd-b"]);
  });

  it("does not mutate the input array", () => {
    const findings = [finding({ id: "a", riskScore: 40 }), finding({ id: "b", riskScore: 90 })];
    const original = [...findings];
    sortFindings(findings);
    expect(findings).toEqual(original);
  });

  it("produces identical output across repeated calls", () => {
    const findings = [
      finding({ id: "a", riskScore: 40 }),
      finding({ id: "b", riskScore: 90 }),
      finding({ id: "c", riskScore: 90, category: "GATE" }),
    ];
    expect(sortFindings(findings)).toEqual(sortFindings(findings));
  });
});

describe("sortRecommendedActions", () => {
  it("sorts by priority descending, then id ascending", () => {
    const actions = [
      action({ id: "action-gate", priority: 60 }),
      action({ id: "action-crowd", priority: 60 }),
      action({ id: "action-incident", priority: 90 }),
    ];
    const sorted = sortRecommendedActions(actions);
    expect(sorted.map((a) => a.id)).toEqual(["action-incident", "action-crowd", "action-gate"]);
  });

  it("does not mutate the input array", () => {
    const actions = [action({ id: "a", priority: 10 }), action({ id: "b", priority: 90 })];
    const original = [...actions];
    sortRecommendedActions(actions);
    expect(actions).toEqual(original);
  });
});
