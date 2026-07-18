import { buildBriefPrompt } from "./briefPrompt";
import { buildFanPrompt } from "./fanPrompt";
import { buildStaffPrompt } from "./staffPrompt";
import type { AIContextPayload } from "../../intelligence/types";
import type { AIAudience, AIPrompt } from "../types";

export { buildFanPrompt } from "./fanPrompt";
export { buildStaffPrompt } from "./staffPrompt";
export { buildBriefPrompt } from "./briefPrompt";

const PROMPT_BUILDERS: Readonly<Record<AIAudience, (context: AIContextPayload) => AIPrompt>> = {
  fan: buildFanPrompt,
  staff: buildStaffPrompt,
  brief: buildBriefPrompt,
};

/** Resolve the prompt builder for an audience. All three consume the
 * identical `AIContextPayload`; only the instructions differ. */
export function buildPromptForAudience(context: AIContextPayload, audience: AIAudience): AIPrompt {
  return PROMPT_BUILDERS[audience](context);
}
