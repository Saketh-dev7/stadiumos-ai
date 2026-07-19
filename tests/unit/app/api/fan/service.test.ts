import { describe, expect, it } from "vitest";
import { runFanAssistant } from "../../../../../src/app/api/fan/service";
import { AIOrchestrator } from "../../../../../src/ai/orchestrator";
import { ProviderRegistry } from "../../../../../src/ai/providers/registry";
import { ScriptedProvider, fail, okJson, makeValidStructuredResponse } from "../../../ai/fixtures";

const FIXED_NOW = 1_700_000_000_000;

function orchestratorWithPrimary(response = makeValidStructuredResponse("fan")): {
  orchestrator: AIOrchestrator;
  provider: ScriptedProvider;
} {
  const registry = new ProviderRegistry();
  const provider = new ScriptedProvider("gemini", [okJson(response)]);
  registry.register(provider);
  return { orchestrator: new AIOrchestrator({ registry, timeoutMs: 50 }), provider };
}

describe("runFanAssistant", () => {
  it("returns a fully shaped result on the happy path", async () => {
    const response = makeValidStructuredResponse("fan", {
      headline: "Gates are moving smoothly",
      narrative: "No significant waits are currently reported at any entry gate.",
      keyPoints: ["Arrive any time before kickoff", "All gates are open"],
      cautions: [],
    });
    const { orchestrator } = orchestratorWithPrimary(response);

    const result = await runFanAssistant(
      { question: "Is it busy at the gates?" },
      { orchestrator, now: () => FIXED_NOW },
    );

    expect(result.summary).toBe("Gates are moving smoothly");
    expect(result.answer).toBe("No significant waits are currently reported at any entry gate.");
    expect(result.recommendations).toEqual(["Arrive any time before kickoff", "All gates are open"]);
    expect(result.confidence).toBe("medium");
    expect(result.audit.provider).toBe("gemini");
    expect(result.audit.fallbackUsed).toBe(false);
    expect(result.audit.deterministicFallback).toBe(false);
    expect(result.snapshot.venueId).toBe("venue-meridian-park");
    expect(result.snapshot.scenarioId).toBe("scenario-neutral");
    expect(result.snapshot.generatedAt).toBe(FIXED_NOW);
    expect(Array.isArray(result.evidence)).toBe(true);
  });

  it("forwards the fan's question to the orchestrator/provider prompt", async () => {
    const { orchestrator, provider } = orchestratorWithPrimary();

    await runFanAssistant(
      { question: "Are there transport delays?" },
      { orchestrator, now: () => FIXED_NOW },
    );

    expect(provider.calls).toHaveLength(1);
    const userPayload = JSON.parse(provider.calls[0]!.prompt.user) as { fanQuestion?: string };
    expect(userPayload.fanQuestion).toBe("Are there transport delays?");
  });

  it("defaults to the neutral scenario when scenarioId is omitted", async () => {
    const { orchestrator } = orchestratorWithPrimary();
    const result = await runFanAssistant({ question: "hi" }, { orchestrator, now: () => FIXED_NOW });
    expect(result.snapshot.scenarioId).toBe("scenario-neutral");
  });

  it("accepts the known scenarioId explicitly", async () => {
    const { orchestrator } = orchestratorWithPrimary();
    const result = await runFanAssistant(
      { question: "hi", scenarioId: "scenario-neutral" },
      { orchestrator, now: () => FIXED_NOW },
    );
    expect(result.snapshot.scenarioId).toBe("scenario-neutral");
  });

  it("throws an unknown_scenario ApiError for an unrecognized scenarioId", async () => {
    const { orchestrator } = orchestratorWithPrimary();
    await expect(
      runFanAssistant({ question: "hi", scenarioId: "scenario-nope" }, { orchestrator, now: () => FIXED_NOW }),
    ).rejects.toMatchObject({ code: "unknown_scenario" });
  });

  it("produces identical snapshot provenance for identical seed + simulationTime", async () => {
    const { orchestrator: orchestratorA } = orchestratorWithPrimary();
    const { orchestrator: orchestratorB } = orchestratorWithPrimary();

    const resultA = await runFanAssistant(
      { question: "hi", seed: "fixed-seed", simulationTime: 1_650_000_000_000 },
      { orchestrator: orchestratorA, now: () => FIXED_NOW },
    );
    const resultB = await runFanAssistant(
      { question: "a different question entirely", seed: "fixed-seed", simulationTime: 1_650_000_000_000 },
      { orchestrator: orchestratorB, now: () => FIXED_NOW },
    );

    expect(resultA.snapshot.snapshotId).toBe(resultB.snapshot.snapshotId);
  });

  it("marks confidence as 'medium' and fallbackUsed when the primary provider is unconfigured", async () => {
    const registry = new ProviderRegistry();
    registry.register(new ScriptedProvider("gemini", [fail()], false));
    registry.register(new ScriptedProvider("mock", [okJson(makeValidStructuredResponse("fan"))]));
    const orchestrator = new AIOrchestrator({ registry, timeoutMs: 50 });

    const result = await runFanAssistant({ question: "hi" }, { orchestrator, now: () => FIXED_NOW });

    expect(result.audit.provider).toBe("mock");
    expect(result.audit.fallbackUsed).toBe(true);
    expect(result.confidence).toBe("medium");
  });

  it("marks confidence as 'low' and adds a caution when every provider is exhausted", async () => {
    const registry = new ProviderRegistry();
    registry.register(new ScriptedProvider("gemini", [fail(), fail()]));
    const orchestrator = new AIOrchestrator({ registry, timeoutMs: 50 });

    const result = await runFanAssistant({ question: "hi" }, { orchestrator, now: () => FIXED_NOW });

    expect(result.audit.provider).toBe("deterministic");
    expect(result.audit.deterministicFallback).toBe(true);
    expect(result.confidence).toBe("low");
    expect(result.cautions.some((c) => c.includes("could not process your specific question"))).toBe(true);
  });
});
