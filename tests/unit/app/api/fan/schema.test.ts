import { describe, expect, it } from "vitest";
import { fanRequestSchema } from "../../../../../src/app/api/fan/schema";
import { MAX_FAN_QUESTION_LENGTH } from "../../../../../src/ai/prompts/fanPrompt";

describe("fanRequestSchema", () => {
  it("accepts a minimal valid request (question only)", () => {
    const result = fanRequestSchema.safeParse({ question: "Is it busy at the gates?" });
    expect(result.success).toBe(true);
  });

  it("accepts every optional field when supplied", () => {
    const result = fanRequestSchema.safeParse({
      question: "How crowded is it?",
      scenarioId: "scenario-neutral",
      seed: "demo-seed",
      simulationTime: 1_700_000_000_000,
    });
    expect(result.success).toBe(true);
  });

  it("accepts a numeric seed", () => {
    const result = fanRequestSchema.safeParse({ question: "hi", seed: 42 });
    expect(result.success).toBe(true);
  });

  it("rejects a missing question", () => {
    const result = fanRequestSchema.safeParse({});
    expect(result.success).toBe(false);
  });

  it("rejects an empty or whitespace-only question", () => {
    expect(fanRequestSchema.safeParse({ question: "" }).success).toBe(false);
    expect(fanRequestSchema.safeParse({ question: "   " }).success).toBe(false);
  });

  it("rejects a question longer than the maximum length", () => {
    const result = fanRequestSchema.safeParse({ question: "a".repeat(MAX_FAN_QUESTION_LENGTH + 1) });
    expect(result.success).toBe(false);
  });

  it("accepts a question exactly at the maximum length", () => {
    const result = fanRequestSchema.safeParse({ question: "a".repeat(MAX_FAN_QUESTION_LENGTH) });
    expect(result.success).toBe(true);
  });

  it("rejects a non-integer simulationTime", () => {
    const result = fanRequestSchema.safeParse({ question: "hi", simulationTime: 1.5 });
    expect(result.success).toBe(false);
  });

  it("rejects a negative simulationTime", () => {
    const result = fanRequestSchema.safeParse({ question: "hi", simulationTime: -1 });
    expect(result.success).toBe(false);
  });

  it("rejects an empty scenarioId", () => {
    const result = fanRequestSchema.safeParse({ question: "hi", scenarioId: "" });
    expect(result.success).toBe(false);
  });

  it("rejects unknown top-level fields", () => {
    const result = fanRequestSchema.safeParse({ question: "hi", extra: "not allowed" });
    expect(result.success).toBe(false);
  });

  it("rejects the wrong type for question", () => {
    const result = fanRequestSchema.safeParse({ question: 12345 });
    expect(result.success).toBe(false);
  });
});
