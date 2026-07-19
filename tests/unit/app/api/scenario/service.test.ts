/**
 * Unit tests for the Scenario Simulator service.
 */

import { describe, expect, it } from "vitest";
import { runScenarioSimulation } from "../../../../../src/app/api/scenario/service";
import { AIOrchestrator } from "../../../../../src/ai/orchestrator";
import { ProviderRegistry } from "../../../../../src/ai/providers/registry";
import { ScriptedProvider, fail, okJson, makeValidStructuredResponse } from "../../../ai/fixtures";

const FIXED_NOW = 1_700_000_000_000;

describe("runScenarioSimulation", () => {
  function orchestratorWithPrimary(response = makeValidStructuredResponse("staff")) {
    const registry = new ProviderRegistry();
    const provider = new ScriptedProvider("gemini", [okJson(response)]);
    registry.register(provider);
    return { orchestrator: new AIOrchestrator({ registry, timeoutMs: 50 }), provider };
  }

  it("returns a shaped result on the happy path", async () => {
    const response = makeValidStructuredResponse("staff", {
      headline: "Scenario simulation complete",
      narrative: "The scenario is stressing west gates and transport corridors.",
      keyPoints: ["Evaluate west gate overflow", "Hold extra transport capacity"],
      cautions: ["This summary is based on simulated venue data."],
    });
    const { orchestrator } = orchestratorWithPrimary(response);

    const result = await runScenarioSimulation({ scenarioId: "scenario-neutral" }, { orchestrator, now: () => FIXED_NOW });

    expect(result.summary).toBe("Scenario simulation complete");
    expect(result.operationalImpact).toContain("highest risk score");
    expect(result.recommendedActions).toEqual(["Evaluate west gate overflow", "Hold extra transport capacity"]);
    expect(result.aiExplanation).toContain("The scenario is stressing west gates");
    expect(result.confidence).toBe("medium");
    expect(result.audit.provider).toBe("gemini");
    expect(result.snapshot.scenarioId).toBe("scenario-neutral");
    expect(result.scenario.id).toBe("scenario-neutral");
    expect(Array.isArray(result.evidence)).toBe(true);
  });

  it("includes scenario metadata in the result", async () => {
    const { orchestrator } = orchestratorWithPrimary();
    const result = await runScenarioSimulation({ scenarioId: "scenario-severe-weather" }, { orchestrator, now: () => FIXED_NOW });
    expect(result.scenario.id).toBe("scenario-severe-weather");
    expect(result.scenario.name).toBe("Severe weather");
    expect(result.scenario.description).toContain("Storm conditions");
  });

  it("rejects an unknown scenarioId", async () => {
    const { orchestrator } = orchestratorWithPrimary();
    await expect(runScenarioSimulation({ scenarioId: "unknown" }, { orchestrator, now: () => FIXED_NOW })).rejects.toMatchObject({
      code: "unknown_scenario",
    });
  });

  it("marks confidence as low when every provider is exhausted", async () => {
    const registry = new ProviderRegistry();
    registry.register(new ScriptedProvider("gemini", [fail(), fail()]));
    const orchestrator = new AIOrchestrator({ registry, timeoutMs: 50 });

    const result = await runScenarioSimulation({ scenarioId: "scenario-neutral" }, { orchestrator, now: () => FIXED_NOW });
    expect(result.audit.provider).toBe("deterministic");
    expect(result.confidence).toBe("low");
    expect(result.aiExplanation).toContain("The AI explanation is unavailable");
  });
});
