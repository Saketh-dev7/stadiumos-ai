/**
 * Command Center confidence label (Milestone 3)
 * ==============================================
 *
 * Reuses the shared deterministic confidence rule used by every other
 * operational endpoint so the Command Center shows a consistent trust
 * signal across all AI-powered surfaces.
 */

import { computeConfidence, type Confidence } from "../_lib/confidence";

export type CommandConfidence = Confidence;
export const computeCommandConfidence = computeConfidence;
