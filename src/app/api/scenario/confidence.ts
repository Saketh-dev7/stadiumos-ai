/**
 * Scenario Simulator confidence label (Milestone 4)
 * ================================================
 *
 * Reuses the shared AI confidence rule used across the operational
 * assistant endpoints.
 */

import { computeConfidence, type Confidence } from "../_lib/confidence";

export type ScenarioConfidence = Confidence;
export const computeScenarioConfidence = computeConfidence;
