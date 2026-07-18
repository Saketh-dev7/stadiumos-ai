import { describe, expect, it } from "vitest";
import { buildDeterministicExplanation } from "../../../src/ai/deterministicExplanation";
import { aiStructuredResponseSchema } from "../../../src/ai/schema";
import { makeAIContextPayload } from "./fixtures";

describe("buildDeterministicExplanation", () => {
  it("produces schema-valid output with no provider and no network", () => {
    const context = makeAIContextPayload();
    const result = buildDeterministicExplanation(context, "staff");
    expect(aiStructuredResponseSchema.safeParse(result).success).toBe(true);
  });

  it("is deterministic for identical input", () => {
    const context = makeAIContextPayload();
    expect(buildDeterministicExplanation(context, "fan")).toEqual(buildDeterministicExplanation(context, "fan"));
  });

  it("flags itself as generated without an AI provider", () => {
    const result = buildDeterministicExplanation(makeAIContextPayload(), "brief");
    expect(result.cautions.some((c) => c.includes("without an AI provider"))).toBe(true);
  });
});
