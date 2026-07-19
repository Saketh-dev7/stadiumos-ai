import { describe, expect, it } from "vitest";
import { buildFanPrompt, MAX_FAN_QUESTION_LENGTH } from "../../../../src/ai/prompts/fanPrompt";
import { buildPromptForAudience } from "../../../../src/ai/prompts";
import { makeAIContextPayload } from "../fixtures";

describe("buildFanPrompt question support", () => {
  it("produces the exact same prompt as before when no question is given", () => {
    const context = makeAIContextPayload();
    const withoutQuestionArg = buildFanPrompt(context);
    const withUndefinedQuestion = buildFanPrompt(context, undefined);
    expect(withoutQuestionArg).toEqual(withUndefinedQuestion);
    expect(withoutQuestionArg.user).toBe(JSON.stringify(context));
  });

  it("folds a supplied question into the serialized payload as fanQuestion", () => {
    const context = makeAIContextPayload();
    const prompt = buildFanPrompt(context, "Is it busy at the gates?");
    const parsed = JSON.parse(prompt.user) as { fanQuestion?: string };
    expect(parsed.fanQuestion).toBe("Is it busy at the gates?");
  });

  it("leaves every other field of the payload untouched when a question is added", () => {
    const context = makeAIContextPayload();
    const prompt = buildFanPrompt(context, "hi");
    const parsed = JSON.parse(prompt.user) as Record<string, unknown>;
    for (const key of Object.keys(context)) {
      expect(parsed[key]).toEqual((context as unknown as Record<string, unknown>)[key]);
    }
  });

  it("ignores a blank or whitespace-only question", () => {
    const context = makeAIContextPayload();
    expect(buildFanPrompt(context, "").user).toBe(JSON.stringify(context));
    expect(buildFanPrompt(context, "   ").user).toBe(JSON.stringify(context));
  });

  it("sanitizes and bounds an oversized question", () => {
    const context = makeAIContextPayload();
    const oversized = "x".repeat(MAX_FAN_QUESTION_LENGTH + 50);
    const prompt = buildFanPrompt(context, oversized);
    const parsed = JSON.parse(prompt.user) as { fanQuestion: string };
    expect(parsed.fanQuestion.length).toBeLessThanOrEqual(MAX_FAN_QUESTION_LENGTH);
  });

  it("strips control characters from the question the same way other free text is sanitized", () => {
    const context = makeAIContextPayload();
    const prompt = buildFanPrompt(context, "line one\u0000line two");
    const parsed = JSON.parse(prompt.user) as { fanQuestion: string };
    expect(parsed.fanQuestion).not.toContain("\u0000");
  });

  it("documents fanQuestion handling in the system prompt", () => {
    const context = makeAIContextPayload();
    const prompt = buildFanPrompt(context, "hi");
    expect(prompt.system).toContain("fanQuestion");
  });

  it("is reachable through buildPromptForAudience with the fan audience", () => {
    const context = makeAIContextPayload();
    expect(buildPromptForAudience(context, "fan", "hi")).toEqual(buildFanPrompt(context, "hi"));
  });

  it("staff audiences include a supplied question in the payload", () => {
    const context = makeAIContextPayload();
    const withQuestion = buildPromptForAudience(context, "staff", "hi");
    const withoutQuestion = buildPromptForAudience(context, "staff");
    expect(JSON.parse(withQuestion.user)).toMatchObject({ staffQuestion: "hi" });
    expect(withQuestion).not.toEqual(withoutQuestion);
  });

  it("brief audiences include a supplied brief question in the payload", () => {
    const context = makeAIContextPayload();
    const withQuestion = buildPromptForAudience(context, "brief", "hi");
    const withoutQuestion = buildPromptForAudience(context, "brief");
    expect(JSON.parse(withQuestion.user)).toMatchObject({ briefQuestion: "hi" });
    expect(withQuestion).not.toEqual(withoutQuestion);
  });
});
