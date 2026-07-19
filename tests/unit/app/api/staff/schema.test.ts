import { describe, expect, it } from "vitest";
import { staffRequestSchema } from "../../../../../src/app/api/staff/schema";
import { MAX_STAFF_QUESTION_LENGTH } from "../../../../../src/ai/prompts/staffPrompt";

describe("staffRequestSchema", () => {
  it("accepts a request with no question", () => {
    const result = staffRequestSchema.safeParse({});
    expect(result.success).toBe(true);
  });

  it("accepts a question and every optional field", () => {
    const result = staffRequestSchema.safeParse({
      question: "What should we do next?",
      scenarioId: "scenario-neutral",
      seed: "demo-seed",
      simulationTime: 1_700_000_000_000,
    });
    expect(result.success).toBe(true);
  });

  it("accepts a numeric seed", () => {
    const result = staffRequestSchema.safeParse({ question: "hi", seed: 42 });
    expect(result.success).toBe(true);
  });

  it("accepts a blank question only when omitted", () => {
    expect(staffRequestSchema.safeParse({}).success).toBe(true);
    expect(staffRequestSchema.safeParse({ question: "   " }).success).toBe(false);
  });

  it("rejects a question longer than the maximum length", () => {
    const result = staffRequestSchema.safeParse({ question: "a".repeat(MAX_STAFF_QUESTION_LENGTH + 1) });
    expect(result.success).toBe(false);
  });

  it("rejects an empty scenarioId", () => {
    const result = staffRequestSchema.safeParse({ question: "hi", scenarioId: "" });
    expect(result.success).toBe(false);
  });

  it("rejects an unknown top-level field", () => {
    const result = staffRequestSchema.safeParse({ question: "hi", extra: true });
    expect(result.success).toBe(false);
  });
});
