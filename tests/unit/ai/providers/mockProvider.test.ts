import { describe, expect, it, vi } from "vitest";
import { MockProvider } from "../../../../src/ai/providers/mockProvider";
import { buildFanPrompt, buildStaffPrompt } from "../../../../src/ai/prompts";
import { parseAIStructuredResponse } from "../../../../src/ai/schema";
import { makeAIContextPayload } from "../fixtures";

describe("MockProvider", () => {
  it("is always configured", () => {
    expect(new MockProvider().isConfigured()).toBe(true);
  });

  it("returns identical output for identical input", async () => {
    const provider = new MockProvider();
    const prompt = buildFanPrompt(makeAIContextPayload());
    const controller = new AbortController();
    const first = await provider.generate({ prompt, timeoutMs: 5000 }, controller.signal);
    const second = await provider.generate({ prompt, timeoutMs: 5000 }, controller.signal);
    expect(first.raw).toBe(second.raw);
  });

  it("returns different output for a different audience", async () => {
    const provider = new MockProvider();
    const context = makeAIContextPayload();
    const controller = new AbortController();
    const fan = await provider.generate({ prompt: buildFanPrompt(context), timeoutMs: 5000 }, controller.signal);
    const staff = await provider.generate(
      { prompt: buildStaffPrompt(context), timeoutMs: 5000 },
      controller.signal,
    );
    expect(fan.raw).not.toBe(staff.raw);
  });

  it("produces raw text that parses and validates against the response schema", async () => {
    const provider = new MockProvider();
    const prompt = buildFanPrompt(makeAIContextPayload());
    const controller = new AbortController();
    const result = await provider.generate({ prompt, timeoutMs: 5000 }, controller.signal);
    const parsed = parseAIStructuredResponse(result.raw);
    expect(parsed.success).toBe(true);
  });

  it("never calls fetch (makes no network request)", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const provider = new MockProvider();
    const prompt = buildFanPrompt(makeAIContextPayload());
    const controller = new AbortController();
    await provider.generate({ prompt, timeoutMs: 5000 }, controller.signal);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("throws an AIProviderError for a malformed prompt payload", async () => {
    const provider = new MockProvider();
    const controller = new AbortController();
    await expect(
      provider.generate(
        { prompt: { audience: "fan", system: "s", user: "not json" }, timeoutMs: 5000 },
        controller.signal,
      ),
    ).rejects.toThrow();
  });
});
