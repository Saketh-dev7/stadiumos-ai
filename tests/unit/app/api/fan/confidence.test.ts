import { describe, expect, it } from "vitest";
import { computeFanConfidence } from "../../../../../src/app/api/fan/confidence";
import { makeAIContextPayload } from "../../../ai/fixtures";
import type { AIAuditMetadata } from "../../../../../src/ai/types";

function audit(overrides: Partial<AIAuditMetadata> = {}): AIAuditMetadata {
  return {
    provider: "gemini",
    retryCount: 0,
    fallbackUsed: false,
    durationMs: 10,
    schemaVersion: 1,
    ...overrides,
  };
}

describe("computeFanConfidence", () => {
  it("is 'low' when the orchestrator fell all the way back to the deterministic explanation", () => {
    const context = makeAIContextPayload();
    expect(computeFanConfidence(audit({ provider: "deterministic", fallbackUsed: true }), context)).toBe("low");
  });

  it("is 'medium' when a fallback (non-primary) provider was used", () => {
    const context = makeAIContextPayload();
    expect(computeFanConfidence(audit({ provider: "mock", fallbackUsed: true }), context)).toBe("medium");
  });

  it("is 'medium' when findings or actions were truncated, even with the primary provider", () => {
    const context = { ...makeAIContextPayload(), truncated: { findings: true, recommendedActions: false } };
    expect(computeFanConfidence(audit(), context)).toBe("medium");

    const contextActionsTruncated = {
      ...makeAIContextPayload(),
      truncated: { findings: false, recommendedActions: true },
    };
    expect(computeFanConfidence(audit(), contextActionsTruncated)).toBe("medium");
  });

  it("is 'high' when the primary provider succeeded with no truncation", () => {
    const context = { ...makeAIContextPayload(), truncated: { findings: false, recommendedActions: false } };
    expect(computeFanConfidence(audit(), context)).toBe("high");
  });

  it("deterministic fallback wins even when truncation is also present", () => {
    const context = { ...makeAIContextPayload(), truncated: { findings: true, recommendedActions: true } };
    expect(computeFanConfidence(audit({ provider: "deterministic", fallbackUsed: true }), context)).toBe("low");
  });
});
