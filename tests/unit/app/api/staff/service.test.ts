import { describe, expect, it } from "vitest";
import { runStaffCopilot } from "../../../../../src/app/api/staff/service";
import { AIOrchestrator } from "../../../../../src/ai/orchestrator";
import { ProviderRegistry } from "../../../../../src/ai/providers/registry";
import { ScriptedProvider, fail, okJson, makeValidStructuredResponse } from "../../../ai/fixtures";

const FIXED_NOW = 1_700_000_000_000;

function orchestratorWithPrimary(response = makeValidStructuredResponse("staff")) {
  const registry = new ProviderRegistry();
  const provider = new ScriptedProvider("gemini", [okJson(response)]);
  registry.register(provider);
  return { orchestrator: new AIOrchestrator({ registry, timeoutMs: 50 }), provider };
}

describe("runStaffCopilot", () => {
  it("returns a shaped result on the happy path", async () => {
    const response = makeValidStructuredResponse("staff", {
      headline: "Staff briefing ready",
      narrative: "Respond to the gate congestion in northeast quadrant immediately.",
      keyPoints: ["Dispatch two stewards to Gate 4", "Monitor the crowd in Sector C"],
      cautions: ["The underlying data is a simulation"],
    });
    const { orchestrator } = orchestratorWithPrimary(response);

    const result = await runStaffCopilot({ question: "What should we do?" }, { orchestrator, now: () => FIXED_NOW });

    expect(result.headline).toBe("Staff briefing ready");
    expect(result.operationalBriefing).toBe("Respond to the gate congestion in northeast quadrant immediately.");
    expect(result.prioritizedActions).toEqual(["Dispatch two stewards to Gate 4", "Monitor the crowd in Sector C"]);
    expect(result.confidence).toBe("high");
    expect(result.audit.provider).toBe("gemini");
    expect(result.audit.fallbackUsed).toBe(false);
    expect(result.audit.deterministicFallback).toBe(false);
    expect(result.snapshot.venueId).toBe("venue-meridian-park");
    expect(result.snapshot.scenarioId).toBe("scenario-neutral");
    expect(result.snapshot.generatedAt).toBe(FIXED_NOW);
    expect(Array.isArray(result.evidence)).toBe(true);
  });

  it("forwards the optional staff question into the orchestrator prompt payload", async () => {
    const { orchestrator, provider } = orchestratorWithPrimary();

    await runStaffCopilot({ question: "Do we need extra staff at the gates?" }, { orchestrator, now: () => FIXED_NOW });

    expect(provider.calls).toHaveLength(1);
    const userPayload = JSON.parse(provider.calls[0]!.prompt.user) as { staffQuestion?: string };
    expect(userPayload.staffQuestion).toBe("Do we need extra staff at the gates?");
  });

  it("accepts no question and still runs the pipeline", async () => {
    const { orchestrator } = orchestratorWithPrimary();
    const result = await runStaffCopilot({}, { orchestrator, now: () => FIXED_NOW });
    expect(result.headline).toBe("Test headline");
  });

  it("rejects an unknown scenarioId with unknown_scenario", async () => {
    const { orchestrator } = orchestratorWithPrimary();
    await expect(
      runStaffCopilot({ question: "hi", scenarioId: "scenario-nope" }, { orchestrator, now: () => FIXED_NOW }),
    ).rejects.toMatchObject({ code: "unknown_scenario" });
  });

  it("marks confidence as medium when the primary provider is unavailable and a fallback is used", async () => {
    const registry = new ProviderRegistry();
    registry.register(new ScriptedProvider("gemini", [fail()], false));
    registry.register(new ScriptedProvider("mock", [okJson(makeValidStructuredResponse("staff"))]));
    const orchestrator = new AIOrchestrator({ registry, timeoutMs: 50 });

    const result = await runStaffCopilot({ question: "hi" }, { orchestrator, now: () => FIXED_NOW });

    expect(result.audit.provider).toBe("mock");
    expect(result.audit.fallbackUsed).toBe(true);
    expect(result.confidence).toBe("medium");
  });

  it("marks confidence as low and includes a caution when every provider is exhausted", async () => {
    const registry = new ProviderRegistry();
    registry.register(new ScriptedProvider("gemini", [fail(), fail()]));
    const orchestrator = new AIOrchestrator({ registry, timeoutMs: 50 });

    const result = await runStaffCopilot({ question: "hi" }, { orchestrator, now: () => FIXED_NOW });

    expect(result.audit.provider).toBe("deterministic");
    expect(result.audit.deterministicFallback).toBe(true);
    expect(result.confidence).toBe("low");
    expect(result.risks.some((risk) => risk.includes("could not process the request"))).toBe(true);
  });
});
