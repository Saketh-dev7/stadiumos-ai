/**
 * Scenario Simulator request schema (Milestone 4)
 * ================================================
 *
 * The simulator accepts an optional `scenarioId`, plus the same simulation
 * provenance fields already used by the other operational endpoints.
 */

import { z } from "zod";

export const scenarioRequestSchema = z
  .object({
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

export type ScenarioRequestBody = z.infer<typeof scenarioRequestSchema>;
