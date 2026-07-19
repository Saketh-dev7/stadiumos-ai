import { buildPromptText, MAX_AUDIENCE_QUESTION_LENGTH } from "./common";
import { sanitizeText } from "../../intelligence/aiContext";
import type { AIContextPayload } from "../../intelligence/types";
import type { AIPrompt } from "../types";

const BRIEF_INSTRUCTIONS = `Write a concise executive brief for a venue director skimming between other duties. Lead the headline and narrative with the single most important fact. Keep key points terse (one short clause each). Omit routine/low-severity findings entirely unless nothing else is available. If the payload includes a "briefQuestion" field, answer it directly and specifically, in the "narrative" field, using only the facts in "findings" and "recommendedActions".`;

export function buildBriefPrompt(context: AIContextPayload, question?: string): AIPrompt {
  const sanitizedQuestion =
    question && question.trim().length > 0 ? sanitizeText(question, MAX_AUDIENCE_QUESTION_LENGTH) : undefined;

  return {
    audience: "brief",
    ...buildPromptText(
      context,
      "brief",
      BRIEF_INSTRUCTIONS,
      sanitizedQuestion ? { question: sanitizedQuestion, questionField: "briefQuestion" } : undefined,
    ),
  };
}
