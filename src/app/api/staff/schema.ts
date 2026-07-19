/**
 * Staff Copilot request schema (Milestone 2)
 * ===========================================
 *
 * The shape accepted by `POST /api/staff`. `.strict()` rejects unknown
 * top-level fields so request validation remains the same safe contract
 * as the Fan Assistant.
 */

import { z } from "zod";
import { MAX_STAFF_QUESTION_LENGTH } from "../../../ai/prompts/staffPrompt";

export const staffRequestSchema = z
  .object({
    question: z
      .string()
      .trim()
      .min(1, "question must not be empty")
      .max(MAX_STAFF_QUESTION_LENGTH, `question must be at most ${MAX_STAFF_QUESTION_LENGTH} characters`)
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

export type StaffRequestBody = z.infer<typeof staffRequestSchema>;
