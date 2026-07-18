import { buildPromptText } from "./common";
import type { AIContextPayload } from "../../intelligence/types";
import type { AIPrompt } from "../types";

const STAFF_INSTRUCTIONS = `Write for on-site operations staff who will act on this. Use precise, technical, actionable language; include entity/finding identifiers where they help staff locate the right system or zone. Order key points by operational priority (highest risk/priority first). It is fine to reference severity and risk scores directly.`;

export function buildStaffPrompt(context: AIContextPayload): AIPrompt {
  return { audience: "staff", ...buildPromptText(context, "staff", STAFF_INSTRUCTIONS) };
}
