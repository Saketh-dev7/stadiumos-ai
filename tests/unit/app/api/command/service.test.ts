import { describe, expect, it } from "vitest";
import { runCommandCenter } from "../../../../../src/app/api/command/service";
import { AIOrchestrator } from "../../../../../src/ai/orchestrator";
import { ProviderRegistry } from "../../../../../src/ai/providers/registry";
import { ScriptedProvider, fail, okJson, makeValidStructuredResponse } from "../../../ai/fixtures";

const FIXED_NOW = 1_700_000_000_000;

function orchestratorWithPrimary(response = makeValidStructuredResponse("brief")) {
  const registry = new ProviderRegistry();
  const provider = new ScriptedProvider("gemini", [okJson(response)]);
  registry.register(provider);
  return { orchestrator: new AIOrchestrator({ registry, timeoutMs: 50 }), provider };
}

describe("runCommandCenter", () => {
  it("returns a shaped result on the happy path", async () => {
    const response = makeValidStructuredResponse("brief", {
      headline: "Command briefing ready",
      narrative: "Deploy command resources to the west gate and monitor ingress.",
      keyPoints: ["Reposition security to Gate 3", "Coordinate with transport for east parking"],
      cautions: ["This briefing is based on simulated venue data."],
    });
    const { orchestrator } = orchestratorWithPrimary(response);

    const result = await runCommandCenter({ question: "What does command need to do?" }, { orchestrator, now: () => FIXED_NOW });

    expect(result.headline).toBe("Command briefing ready");
    expect(result.operationalOverview).toBe("Deploy command resources to the west gate and monitor ingress.");
    expect(result.commandPriorities).toEqual([
      "Reposition security to Gate 3",
      "Coordinate with transport for east parking",
    ]);
    expect(result.confidence).toBe("medium");
    expect(result.audit.provider).toBe("gemini");
    expect(result.audit.fallbackUsed).toBe(false);
    expect(result.audit.deterministicFallback).toBe(false);
    expect(result.snapshot.venueId).toBe("venue-meridian-park");
    expect(result.snapshot.scenarioId).toBe("scenario-neutral");
    expect(result.snapshot.generatedAt).toBe(FIXED_NOW);
    expect(Array.isArray(result.evidence)).toBe(true);
  });

  it("forwards the optional command question into the orchestrator prompt payload", async () => {
    const { orchestrator, provider } = orchestratorWithPrimary();

    await runCommandCenter({ question: "Are there any emerging escalations?" }, { orchestrator, now: () => FIXED_NOW });

    expect(provider.calls).toHaveLength(1);
    const userPayload = JSON.parse(provider.calls[0]!.prompt.user) as { briefQuestion?: string };
    expect(userPayload.briefQuestion).toBe("Are there any emerging escalations?");
  });

  it("accepts no question and still runs the pipeline", async () => {
    const { orchestrator } = orchestratorWithPrimary();
    const result = await runCommandCenter({}, { orchestrator, now: () => FIXED_NOW });
    expect(result.headline).toBe("Test headline");
  });

  it("rejects an unknown scenarioId with unknown_scenario", async () => {
    const { orchestrator } = orchestratorWithPrimary();
    await expect(
      runCommandCenter({ question: "hi", scenarioId: "scenario-nope" }, { orchestrator, now: () => FIXED_NOW }),
    ).rejects.toMatchObject({ code: "unknown_scenario" });
  });

  it("marks confidence as medium when the primary provider is unavailable and a fallback is used", async () => {
    const registry = new ProviderRegistry();
    registry.register(new ScriptedProvider("gemini", [fail()], false));
    registry.register(new ScriptedProvider("mock", [okJson(makeValidStructuredResponse("brief"))]));
    const orchestrator = new AIOrchestrator({ registry, timeoutMs: 50 });

    const result = await runCommandCenter({ question: "hi" }, { orchestrator, now: () => FIXED_NOW });

    expect(result.audit.provider).toBe("mock");
    expect(result.audit.fallbackUsed).toBe(true);
    expect(result.confidence).toBe("medium");
  });

  it("marks confidence as low and includes a caution when every provider is exhausted", async () => {
    const registry = new ProviderRegistry();
    registry.register(new ScriptedProvider("gemini", [fail(), fail()]));
    const orchestrator = new AIOrchestrator({ registry, timeoutMs: 50 });

    const result = await runCommandCenter({ question: "hi" }, { orchestrator, now: () => FIXED_NOW });

    expect(result.audit.provider).toBe("deterministic");
    expect(result.audit.deterministicFallback).toBe(true);
    expect(result.confidence).toBe("low");
    expect(result.risks.some((risk) => risk.includes("could not process the request"))).toBe(true);
  });
});
