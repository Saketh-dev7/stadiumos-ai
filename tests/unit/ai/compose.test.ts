import { describe, expect, it } from "vitest";
import { composeStructuredResponse } from "../../../src/ai/compose";
import { aiStructuredResponseSchema } from "../../../src/ai/schema";
import { AI_AUDIENCES } from "../../../src/ai/types";
import { makeAIContextPayload } from "./fixtures";

describe("composeStructuredResponse", () => {
  it("produces identical output for identical input (mock source)", () => {
    const context = makeAIContextPayload();
    const first = composeStructuredResponse(context, "fan", "mock");
    const second = composeStructuredResponse(context, "fan", "mock");
    expect(first).toEqual(second);
  });

  it("produces identical output for identical input (deterministic source)", () => {
    const context = makeAIContextPayload();
    const first = composeStructuredResponse(context, "staff", "deterministic");
    const second = composeStructuredResponse(context, "staff", "deterministic");
    expect(first).toEqual(second);
  });

  it("always produces schema-valid output for every audience", () => {
    const context = makeAIContextPayload();
    for (const audience of AI_AUDIENCES) {
      for (const source of ["mock", "deterministic"] as const) {
        const result = composeStructuredResponse(context, audience, source);
        expect(aiStructuredResponseSchema.safeParse(result).success).toBe(true);
      }
    }
  });

  it("sets the audience field to the requested audience", () => {
    const context = makeAIContextPayload();
    expect(composeStructuredResponse(context, "brief", "mock").audience).toBe("brief");
  });

  it("adds a deterministic-fallback caution only for the deterministic source", () => {
    const context = makeAIContextPayload();
    const mock = composeStructuredResponse(context, "fan", "mock");
    const deterministic = composeStructuredResponse(context, "fan", "deterministic");
    expect(deterministic.cautions.some((c) => c.includes("without an AI provider"))).toBe(true);
    expect(mock.cautions.some((c) => c.includes("without an AI provider"))).toBe(false);
  });

  it("produces different output for a different audience with the same context", () => {
    const context = makeAIContextPayload();
    const fan = composeStructuredResponse(context, "fan", "mock");
    const staff = composeStructuredResponse(context, "staff", "mock");
    expect(fan.audience).not.toBe(staff.audience);
  });

  it("adds a zero-findings caution when there are no findings", () => {
    const context = makeAIContextPayload();
    const empty = {
      ...context,
      summary: { ...context.summary, totalFindings: 0 },
      findings: [],
    };
    const result = composeStructuredResponse(empty, "fan", "mock");
    expect(result.cautions.some((c) => c.toLowerCase().includes("no findings"))).toBe(true);
    expect(result.keyPoints.length).toBeGreaterThan(0);
  });

  it("never exceeds schema field length bounds even with adversarially long titles", () => {
    const context = makeAIContextPayload();
    const firstFinding = context.findings[0];
    if (!firstFinding) {
      throw new Error("fixture must have at least one finding");
    }
    const adversarial = {
      ...context,
      findings: [{ ...firstFinding, title: "x".repeat(5000) }, ...context.findings.slice(1)],
    };
    const result = composeStructuredResponse(adversarial, "staff", "mock");
    expect(aiStructuredResponseSchema.safeParse(result).success).toBe(true);
  });
});
