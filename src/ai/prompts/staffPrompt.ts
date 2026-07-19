import { buildPromptText, MAX_AUDIENCE_QUESTION_LENGTH } from "./common";
import { sanitizeText } from "../../intelligence/aiContext";
import type { AIContextPayload } from "../../intelligence/types";
import type { AIPrompt } from "../types";

export const MAX_STAFF_QUESTION_LENGTH = MAX_AUDIENCE_QUESTION_LENGTH;

const STAFF_INSTRUCTIONS = `Write for on-site operations staff who will act on this. Use precise, technical, actionable language; include entity/finding identifiers where they help staff locate the right system or zone. Order key points by operational priority (highest risk/priority first). It is fine to reference severity and risk scores directly. If the payload includes a "staffQuestion" field, answer it directly and specifically, in the "narrative" field, using only the facts in "findings" and "recommendedActions".`;

export function buildStaffPrompt(context: AIContextPayload, question?: string): AIPrompt {
  const sanitizedQuestion =
    question && question.trim().length > 0 ? sanitizeText(question, MAX_STAFF_QUESTION_LENGTH) : undefined;

  return {
    audience: "staff",
    ...buildPromptText(
      context,
      "staff",
      STAFF_INSTRUCTIONS,
      sanitizedQuestion ? { question: sanitizedQuestion, questionField: "staffQuestion" } : undefined,
    ),
  };
}
