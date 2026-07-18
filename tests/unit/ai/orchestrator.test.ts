import { describe, expect, it } from "vitest";
import { AIOrchestrator } from "../../../src/ai/orchestrator";
import { MockProvider } from "../../../src/ai/providers/mockProvider";
import { ProviderRegistry } from "../../../src/ai/providers/registry";
import { AI_RESPONSE_SCHEMA_VERSION } from "../../../src/ai/schema";
import {
  FakeClock,
  ScriptedProvider,
  fail,
  hang,
  makeAIContextPayload,
  makeValidStructuredResponse,
  ok,
  okJson,
} from "./fixtures";

function freshOrchestrator(
  registry: ProviderRegistry,
  overrides: { timeoutMs?: number; clock?: FakeClock } = {},
): AIOrchestrator {
  return new AIOrchestrator({
    registry,
    timeoutMs: overrides.timeoutMs ?? 30,
    clock: overrides.clock,
  });
}

describe("AIOrchestrator", () => {
  it("returns the primary provider's response on first success, with zero retries and no fallback", async () => {
    const registry = new ProviderRegistry();
    const response = makeValidStructuredResponse("fan");
    registry.register(new ScriptedProvider("gemini", [okJson(response)]));
    const orchestrator = freshOrchestrator(registry);

    const result = await orchestrator.generate({
      context: makeAIContextPayload(),
      audience: "fan",
      primaryProvider: "gemini",
    });

    expect(result.response).toEqual(response);
    expect(result.deterministicFallback).toBe(false);
    expect(result.audit).toMatchObject({
      provider: "gemini",
      retryCount: 0,
      fallbackUsed: false,
      schemaVersion: AI_RESPONSE_SCHEMA_VERSION,
    });
  });

  it("retries exactly once after a failure, then succeeds without falling back to another provider", async () => {
    const registry = new ProviderRegistry();
    const response = makeValidStructuredResponse("staff");
    const gemini = new ScriptedProvider("gemini", [fail("first call fails"), okJson(response)]);
    registry.register(gemini);
    const orchestrator = freshOrchestrator(registry);

    const result = await orchestrator.generate({
      context: makeAIContextPayload(),
      audience: "staff",
      primaryProvider: "gemini",
    });

    expect(gemini.callCount).toBe(2);
    expect(result.response).toEqual(response);
    expect(result.audit).toMatchObject({ provider: "gemini", retryCount: 1, fallbackUsed: false });
  });

  it("never retries more than once - a third success is never reached", async () => {
    const registry = new ProviderRegistry();
    const gemini = new ScriptedProvider("gemini", [fail("1"), fail("2"), okJson(makeValidStructuredResponse("fan"))]);
    registry.register(gemini);
    const orchestrator = freshOrchestrator(registry);

    const result = await orchestrator.generate({
      context: makeAIContextPayload(),
      audience: "fan",
      primaryProvider: "gemini",
    });

    // Exactly 2 calls to the primary provider (initial + one retry), even
    // though a 3rd scripted call would have succeeded.
    expect(gemini.callCount).toBe(2);
    expect(result.audit.fallbackUsed).toBe(true);
    expect(result.audit.provider).not.toBe("gemini");
  });

  it("falls back to OpenRouter when the primary provider fails both attempts", async () => {
    const registry = new ProviderRegistry();
    const gemini = new ScriptedProvider("gemini", [fail(), fail()]);
    const openRouterResponse = makeValidStructuredResponse("fan");
    const openrouter = new ScriptedProvider("openrouter", [okJson(openRouterResponse)]);
    registry.register(gemini);
    registry.register(openrouter);
    const orchestrator = freshOrchestrator(registry);

    const result = await orchestrator.generate({
      context: makeAIContextPayload(),
      audience: "fan",
      primaryProvider: "gemini",
    });

    expect(result.response).toEqual(openRouterResponse);
    expect(result.audit).toMatchObject({ provider: "openrouter", retryCount: 1, fallbackUsed: true });
  });

  it("does not call OpenRouter a second time as a fallback when OpenRouter is itself the primary", async () => {
    const registry = new ProviderRegistry();
    const openrouter = new ScriptedProvider("openrouter", [fail(), fail()]);
    const mock = new ScriptedProvider("mock", [okJson(makeValidStructuredResponse("fan"))]);
    registry.register(openrouter);
    registry.register(mock);
    const orchestrator = freshOrchestrator(registry);

    const result = await orchestrator.generate({
      context: makeAIContextPayload(),
      audience: "fan",
      primaryProvider: "openrouter",
    });

    // Only the 2 primary attempts - no 3rd/4th OpenRouter call from the
    // fallback stage.
    expect(openrouter.callCount).toBe(2);
    expect(result.audit.provider).toBe("mock");
  });

  it("falls back to Mock when the primary fails and OpenRouter is not configured", async () => {
    const registry = new ProviderRegistry();
    const gemini = new ScriptedProvider("gemini", [fail(), fail()]);
    const unconfiguredOpenrouter = new ScriptedProvider("openrouter", [fail()], false);
    const mockResponse = makeValidStructuredResponse("brief");
    const mock = new ScriptedProvider("mock", [okJson(mockResponse)]);
    registry.register(gemini);
    registry.register(unconfiguredOpenrouter);
    registry.register(mock);
    const orchestrator = freshOrchestrator(registry);

    const result = await orchestrator.generate({
      context: makeAIContextPayload(),
      audience: "brief",
      primaryProvider: "gemini",
    });

    expect(result.response).toEqual(mockResponse);
    expect(result.audit.provider).toBe("mock");
  });

  it("falls back to the deterministic explanation when every provider fails or is unconfigured", async () => {
    const registry = new ProviderRegistry();
    registry.register(new ScriptedProvider("gemini", [fail(), fail()]));
    registry.register(new ScriptedProvider("openrouter", [fail()]));
    registry.register(new ScriptedProvider("mock", [fail()]));
    const orchestrator = freshOrchestrator(registry);
    const context = makeAIContextPayload();

    const result = await orchestrator.generate({ context, audience: "staff", primaryProvider: "gemini" });

    expect(result.deterministicFallback).toBe(true);
    expect(result.audit).toMatchObject({ provider: "deterministic", fallbackUsed: true });
    expect(result.response.audience).toBe("staff");
  });

  it("the deterministic explanation is reached with an empty registry (application stays useful with zero providers)", async () => {
    const registry = new ProviderRegistry();
    const orchestrator = freshOrchestrator(registry);
    const result = await orchestrator.generate({
      context: makeAIContextPayload(),
      audience: "fan",
      primaryProvider: "gemini",
    });
    expect(result.ok).toBe(true);
    expect(result.deterministicFallback).toBe(true);
  });

  it("skips straight to fallback (no retries) when the primary provider is not configured", async () => {
    const registry = new ProviderRegistry();
    const unconfiguredGemini = new ScriptedProvider("gemini", [okJson(makeValidStructuredResponse("fan"))], false);
    const mock = new ScriptedProvider("mock", [okJson(makeValidStructuredResponse("fan"))]);
    registry.register(unconfiguredGemini);
    registry.register(mock);
    const orchestrator = freshOrchestrator(registry);

    const result = await orchestrator.generate({
      context: makeAIContextPayload(),
      audience: "fan",
      primaryProvider: "gemini",
    });

    expect(unconfiguredGemini.callCount).toBe(0);
    expect(result.audit).toMatchObject({ provider: "mock", retryCount: 0, fallbackUsed: true });
  });

  it("treats a provider that hangs past the timeout as a failed attempt", async () => {
    const registry = new ProviderRegistry();
    const gemini = new ScriptedProvider("gemini", [hang(500), hang(500)]);
    const mockResponse = makeValidStructuredResponse("fan");
    registry.register(gemini);
    registry.register(new ScriptedProvider("mock", [okJson(mockResponse)]));
    const orchestrator = freshOrchestrator(registry, { timeoutMs: 20 });

    const result = await orchestrator.generate({
      context: makeAIContextPayload(),
      audience: "fan",
      primaryProvider: "gemini",
    });

    expect(gemini.callCount).toBe(2);
    expect(result.audit).toMatchObject({ provider: "mock", retryCount: 1, fallbackUsed: true });
  });

  it("treats malformed JSON from a provider as a failed attempt and retries", async () => {
    const registry = new ProviderRegistry();
    const response = makeValidStructuredResponse("fan");
    const gemini = new ScriptedProvider("gemini", [ok("{not valid json"), okJson(response)]);
    registry.register(gemini);
    const orchestrator = freshOrchestrator(registry);

    const result = await orchestrator.generate({
      context: makeAIContextPayload(),
      audience: "fan",
      primaryProvider: "gemini",
    });

    expect(result.response).toEqual(response);
    expect(result.audit.retryCount).toBe(1);
  });

  it("treats a schema-invalid response (missing field) as a failed attempt", async () => {
    const registry = new ProviderRegistry();
    const invalid = { ...makeValidStructuredResponse("fan") } as Record<string, unknown>;
    delete invalid["headline"];
    const gemini = new ScriptedProvider("gemini", [
      ok(JSON.stringify(invalid)),
      okJson(makeValidStructuredResponse("fan")),
    ]);
    registry.register(gemini);
    const orchestrator = freshOrchestrator(registry);

    const result = await orchestrator.generate({
      context: makeAIContextPayload(),
      audience: "fan",
      primaryProvider: "gemini",
    });

    expect(result.audit.retryCount).toBe(1);
    expect(result.response.headline).toBeTruthy();
  });

  it("treats a response with an unexpected extra field as a failed attempt", async () => {
    const registry = new ProviderRegistry();
    const withExtra = { ...makeValidStructuredResponse("fan"), extra: "smuggled" };
    const gemini = new ScriptedProvider("gemini", [
      ok(JSON.stringify(withExtra)),
      okJson(makeValidStructuredResponse("fan")),
    ]);
    registry.register(gemini);
    const orchestrator = freshOrchestrator(registry);

    const result = await orchestrator.generate({
      context: makeAIContextPayload(),
      audience: "fan",
      primaryProvider: "gemini",
    });

    expect(result.audit.retryCount).toBe(1);
    expect("extra" in result.response).toBe(false);
  });

  it("rejects a response whose audience does not match the requested audience", async () => {
    const registry = new ProviderRegistry();
    const wrongAudience = makeValidStructuredResponse("staff");
    const gemini = new ScriptedProvider("gemini", [okJson(wrongAudience), okJson(makeValidStructuredResponse("fan"))]);
    registry.register(gemini);
    const orchestrator = freshOrchestrator(registry);

    const result = await orchestrator.generate({
      context: makeAIContextPayload(),
      audience: "fan",
      primaryProvider: "gemini",
    });

    expect(result.audit.retryCount).toBe(1);
    expect(result.response.audience).toBe("fan");
  });

  it("measures durationMs using the injected clock", async () => {
    const registry = new ProviderRegistry();
    const clock = new FakeClock(1000);
    registry.register(
      new ScriptedProvider("gemini", [
        () => {
          clock.advance(42);
          return Promise.resolve({ raw: JSON.stringify(makeValidStructuredResponse("fan")) });
        },
      ]),
    );
    const orchestrator = freshOrchestrator(registry, { clock });

    const result = await orchestrator.generate({
      context: makeAIContextPayload(),
      audience: "fan",
      primaryProvider: "gemini",
    });

    expect(result.audit.durationMs).toBe(42);
  });

  it("audit metadata never contains prompt text or environment values", async () => {
    const registry = new ProviderRegistry();
    registry.register(new ScriptedProvider("gemini", [okJson(makeValidStructuredResponse("fan"))]));
    const orchestrator = freshOrchestrator(registry);

    const result = await orchestrator.generate({
      context: makeAIContextPayload(),
      audience: "fan",
      primaryProvider: "gemini",
    });

    expect(Object.keys(result.audit).sort()).toEqual(
      ["durationMs", "fallbackUsed", "provider", "retryCount", "schemaVersion"].sort(),
    );
  });

  it("works end-to-end with the real MockProvider as the primary provider", async () => {
    const registry = new ProviderRegistry();
    registry.register(new MockProvider());
    const orchestrator = freshOrchestrator(registry);

    const result = await orchestrator.generate({
      context: makeAIContextPayload(),
      audience: "staff",
      primaryProvider: "mock",
    });

    expect(result.audit).toMatchObject({ provider: "mock", retryCount: 0, fallbackUsed: false });
    expect(result.response.audience).toBe("staff");
  });
});
