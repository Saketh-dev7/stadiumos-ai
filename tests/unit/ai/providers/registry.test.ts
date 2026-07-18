import { describe, expect, it } from "vitest";
import { ProviderRegistry } from "../../../../src/ai/providers/registry";
import type { AIProvider, AIProviderCallResult } from "../../../../src/ai/types";

class StubProvider implements AIProvider {
  constructor(readonly name: "mock" | "gemini" | "openrouter") {}
  isConfigured(): boolean {
    return true;
  }
  async generate(): Promise<AIProviderCallResult> {
    return { raw: "{}" };
  }
}

describe("ProviderRegistry", () => {
  it("returns undefined for an unregistered provider name", () => {
    const registry = new ProviderRegistry();
    expect(registry.get("gemini")).toBeUndefined();
    expect(registry.has("gemini")).toBe(false);
  });

  it("resolves a provider by the exact name it registered under", () => {
    const registry = new ProviderRegistry();
    const provider = new StubProvider("mock");
    registry.register(provider);
    expect(registry.get("mock")).toBe(provider);
    expect(registry.has("mock")).toBe(true);
  });

  it("lists every registered provider name", () => {
    const registry = new ProviderRegistry();
    registry.register(new StubProvider("mock"));
    registry.register(new StubProvider("gemini"));
    expect([...registry.list()].sort()).toEqual(["gemini", "mock"]);
  });

  it("replaces the previous instance when registering again under the same name", () => {
    const registry = new ProviderRegistry();
    const first = new StubProvider("mock");
    const second = new StubProvider("mock");
    registry.register(first);
    registry.register(second);
    expect(registry.get("mock")).toBe(second);
    expect(registry.list()).toEqual(["mock"]);
  });

  it("keeps independent registries isolated from each other", () => {
    const a = new ProviderRegistry();
    const b = new ProviderRegistry();
    a.register(new StubProvider("mock"));
    expect(a.has("mock")).toBe(true);
    expect(b.has("mock")).toBe(false);
  });
});
