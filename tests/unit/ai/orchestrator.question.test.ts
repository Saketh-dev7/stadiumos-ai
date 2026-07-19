import { describe, expect, it } from "vitest";
import { AIOrchestrator } from "../../../src/ai/orchestrator";
import { ProviderRegistry } from "../../../src/ai/providers/registry";
import { ScriptedProvider, makeAIContextPayload, makeValidStructuredResponse, okJson } from "./fixtures";

describe("AIOrchestrator question passthrough", () => {
  it("includes the question in the prompt sent to the provider when supplied", async () => {
    const registry = new ProviderRegistry();
    const provider = new ScriptedProvider("gemini", [okJson(makeValidStructuredResponse("fan"))]);
    registry.register(provider);
    const orchestrator = new AIOrchestrator({ registry, timeoutMs: 30 });

    await orchestrator.generate({
      context: makeAIContextPayload(),
      audience: "fan",
      primaryProvider: "gemini",
      question: "Is it busy at the gates?",
    });

    const parsed = JSON.parse(provider.calls[0]!.prompt.user) as { fanQuestion?: string };
    expect(parsed.fanQuestion).toBe("Is it busy at the gates?");
  });

  it("omits fanQuestion from the prompt when no question is supplied", async () => {
    const registry = new ProviderRegistry();
    const provider = new ScriptedProvider("gemini", [okJson(makeValidStructuredResponse("fan"))]);
    registry.register(provider);
    const orchestrator = new AIOrchestrator({ registry, timeoutMs: 30 });

    await orchestrator.generate({
      context: makeAIContextPayload(),
      audience: "fan",
      primaryProvider: "gemini",
    });

    const parsed = JSON.parse(provider.calls[0]!.prompt.user) as { fanQuestion?: string };
    expect(parsed.fanQuestion).toBeUndefined();
  });
});
