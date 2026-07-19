/**
 * Command Center request schema (Milestone 3)
 * ============================================
 *
 * The shape accepted by `POST /api/command`. `.strict()` rejects unknown
 * top-level fields so the new endpoint reuses the same safe contract as
 * the existing Fan and Staff endpoints.
 */

import { z } from "zod";
import { MAX_AUDIENCE_QUESTION_LENGTH } from "../../../ai/prompts/common";

export const commandRequestSchema = z
  .object({
    question: z
      .string()
      .trim()
      .min(1, "question must not be empty")
      .max(MAX_AUDIENCE_QUESTION_LENGTH, `question must be at most ${MAX_AUDIENCE_QUESTION_LENGTH} characters`)
      .optional(),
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

export type CommandRequestBody = z.infer<typeof commandRequestSchema>;
