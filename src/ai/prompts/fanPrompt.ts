import { buildPromptText, MAX_AUDIENCE_QUESTION_LENGTH } from "./common";
import { sanitizeText } from "../../intelligence/aiContext";
import type { AIContextPayload } from "../../intelligence/types";
import type { AIPrompt } from "../types";

/** Fan questions are free text typed by the public - bounded to the same
 * order of magnitude as other free-text fields in the payload so one
 * oversized question can't blow out prompt size. Sanitized with the same
 * `sanitizeText` used for every other untrusted string in the AI
 * context (see `src/intelligence/aiContext.ts`). */
export const MAX_FAN_QUESTION_LENGTH = MAX_AUDIENCE_QUESTION_LENGTH;

const FAN_INSTRUCTIONS = `Write for a stadium fan with no operations background. Use plain, friendly, reassuring language. Avoid jargon (e.g. say "entry gates" not "ingress nodes"). Do not name internal system IDs. Focus on anything that could affect a fan's experience (crowding, gate waits, transport); omit findings that are purely technical/back-of-house unless they are severe. If the payload includes a "fanQuestion" field, answer it directly and specifically, in the "narrative" field, using only the facts in "findings" and "recommendedActions".`;

/**
 * Build the fan-audience prompt. `question` is optional free text from
 * the Fan Assistant chat UI (see `src/app/api/fan`) - when supplied it
 * is sanitized and folded into the serialized payload as "fanQuestion"
 * so the model can answer it, but it never changes the system
 * instructions or grounding policy themselves.
 */
export function buildFanPrompt(context: AIContextPayload, question?: string): AIPrompt {
  const sanitizedQuestion =
    question && question.trim().length > 0 ? sanitizeText(question, MAX_FAN_QUESTION_LENGTH) : undefined;

  return {
    audience: "fan",
    ...buildPromptText(
      context,
      "fan",
      FAN_INSTRUCTIONS,
      sanitizedQuestion ? { question: sanitizedQuestion, questionField: "fanQuestion" } : undefined,
    ),
  };
}
