import { buildPromptText } from "./common";
import type { AIContextPayload } from "../../intelligence/types";
import type { AIPrompt } from "../types";

const FAN_INSTRUCTIONS = `Write for a stadium fan with no operations background. Use plain, friendly, reassuring language. Avoid jargon (e.g. say "entry gates" not "ingress nodes"). Do not name internal system IDs. Focus on anything that could affect a fan's experience (crowding, gate waits, transport); omit findings that are purely technical/back-of-house unless they are severe.`;

export function buildFanPrompt(context: AIContextPayload): AIPrompt {
  return { audience: "fan", ...buildPromptText(context, "fan", FAN_INSTRUCTIONS) };
}
