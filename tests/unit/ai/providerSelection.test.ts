import { describe, expect, it } from "vitest";
import { resolvePrimaryProviderName } from "../../../src/ai/providerSelection";

describe("resolvePrimaryProviderName", () => {
  it("defaults to 'gemini' when unset", () => {
    expect(resolvePrimaryProviderName({})).toBe("gemini");
  });

  it("uses AI_PRIMARY_PROVIDER when it names a valid provider", () => {
    expect(resolvePrimaryProviderName({ AI_PRIMARY_PROVIDER: "openrouter" })).toBe("openrouter");
    expect(resolvePrimaryProviderName({ AI_PRIMARY_PROVIDER: "mock" })).toBe("mock");
    expect(resolvePrimaryProviderName({ AI_PRIMARY_PROVIDER: "gemini" })).toBe("gemini");
  });

  it("falls back to 'gemini' for an unrecognized value", () => {
    expect(resolvePrimaryProviderName({ AI_PRIMARY_PROVIDER: "not-a-provider" })).toBe("gemini");
  });

  it("falls back to 'gemini' for an empty string", () => {
    expect(resolvePrimaryProviderName({ AI_PRIMARY_PROVIDER: "" })).toBe("gemini");
  });
});
