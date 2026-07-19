/**
 * Fan API request schema (Milestone 1, Part B)
 * ===============================================
 *
 * The only allowlisted shape `POST /api/fan` accepts. `.strict()`
 * rejects any field not listed here, so a caller cannot smuggle extra
 * data (e.g. an internal-only override) past validation.
 */

import { z } from "zod";
import { MAX_FAN_QUESTION_LENGTH } from "../../../ai/prompts/fanPrompt";

export const MIN_QUESTION_LENGTH = 1;

export const fanRequestSchema = z
  .object({
    question: z
      .string()
      .trim()
      .min(MIN_QUESTION_LENGTH, "question must not be empty")
      .max(MAX_FAN_QUESTION_LENGTH, `question must be at most ${MAX_FAN_QUESTION_LENGTH} characters`),
    scenarioId: z.string().trim().min(1, "scenarioId must not be empty").optional(),
    seed: z
      .union([z.string().trim().min(1, "seed must not be empty"), z.number().finite()])
      .optional(),
    simulationTime: z
      .number()
      .int("simulationTime must be an integer epoch-millis value")
      .nonnegative("simulationTime must not be negative")
      .optional(),
  })
  .strict();

export type FanRequestBody = z.infer<typeof fanRequestSchema>;
