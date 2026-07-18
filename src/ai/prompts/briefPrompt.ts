import { buildPromptText } from "./common";
import type { AIContextPayload } from "../../intelligence/types";
import type { AIPrompt } from "../types";

const BRIEF_INSTRUCTIONS = `Write a concise executive brief for a venue director skimming between other duties. Lead the headline and narrative with the single most important fact. Keep key points terse (one short clause each). Omit routine/low-severity findings entirely unless nothing else is available.`;

export function buildBriefPrompt(context: AIContextPayload): AIPrompt {
  return { audience: "brief", ...buildPromptText(context, "brief", BRIEF_INSTRUCTIONS) };
}
