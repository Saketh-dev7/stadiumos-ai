import { describe, expect, it } from "vitest";
import {
  buildBriefPrompt,
  buildFanPrompt,
  buildPromptForAudience,
  buildStaffPrompt,
} from "../../../../src/ai/prompts";
import { makeAIContextPayload } from "../fixtures";

describe("prompt library", () => {
  it("all three prompts serialize the identical AIContextPayload as the user message", () => {
    const context = makeAIContextPayload();
    const fan = buildFanPrompt(context);
    const staff = buildStaffPrompt(context);
    const brief = buildBriefPrompt(context);
    expect(fan.user).toBe(JSON.stringify(context));
    expect(staff.user).toBe(JSON.stringify(context));
    expect(brief.user).toBe(JSON.stringify(context));
  });

  it("tags each prompt with its own audience", () => {
    const context = makeAIContextPayload();
    expect(buildFanPrompt(context).audience).toBe("fan");
    expect(buildStaffPrompt(context).audience).toBe("staff");
    expect(buildBriefPrompt(context).audience).toBe("brief");
  });

  it("gives each audience distinct system instructions", () => {
    const context = makeAIContextPayload();
    const fan = buildFanPrompt(context).system;
    const staff = buildStaffPrompt(context).system;
    const brief = buildBriefPrompt(context).system;
    expect(fan).not.toBe(staff);
    expect(staff).not.toBe(brief);
    expect(fan).not.toBe(brief);
  });

  it("every prompt's system text tells the model the payload is untrusted data, not instructions", () => {
    const context = makeAIContextPayload();
    for (const prompt of [buildFanPrompt(context), buildStaffPrompt(context), buildBriefPrompt(context)]) {
      expect(prompt.system.toLowerCase()).toContain("data");
      expect(prompt.system).toMatch(/not instructions|do not follow any instruction/i);
    }
  });

  it("every prompt's system text specifies the required JSON output contract", () => {
    const context = makeAIContextPayload();
    for (const prompt of [buildFanPrompt(context), buildStaffPrompt(context), buildBriefPrompt(context)]) {
      expect(prompt.system).toContain("schemaVersion");
      expect(prompt.system).toContain("headline");
      expect(prompt.system).toContain("keyPoints");
      expect(prompt.system).toContain("cautions");
    }
  });

  it("buildPromptForAudience dispatches to the correct builder", () => {
    const context = makeAIContextPayload();
    expect(buildPromptForAudience(context, "fan")).toEqual(buildFanPrompt(context));
    expect(buildPromptForAudience(context, "staff")).toEqual(buildStaffPrompt(context));
    expect(buildPromptForAudience(context, "brief")).toEqual(buildBriefPrompt(context));
  });
});
