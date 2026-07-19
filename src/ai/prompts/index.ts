import { buildBriefPrompt } from "./briefPrompt";
import { buildFanPrompt } from "./fanPrompt";
import { buildStaffPrompt } from "./staffPrompt";
import type { AIContextPayload } from "../../intelligence/types";
import type { AIAudience, AIPrompt } from "../types";

export { buildFanPrompt } from "./fanPrompt";
export { buildStaffPrompt } from "./staffPrompt";
export { buildBriefPrompt } from "./briefPrompt";

const PROMPT_BUILDERS: Readonly<Record<AIAudience, (context: AIContextPayload, question?: string) => AIPrompt>> = {
  fan: buildFanPrompt,
  staff: buildStaffPrompt,
  brief: buildBriefPrompt,
};

/** Resolve the prompt builder for an audience. All three consume the
 * identical `AIContextPayload`; only the instructions differ. `question`
 * is optional free text (currently only meaningful for the "fan"
 * audience, see `buildFanPrompt`) - other builders simply ignore it. */
export function buildPromptForAudience(
  context: AIContextPayload,
  audience: AIAudience,
  question?: string,
): AIPrompt {
  return PROMPT_BUILDERS[audience](context, question);
}
