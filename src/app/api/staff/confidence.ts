/**
 * Staff Assistant confidence label (Milestone 2)
 * ================================================
 *
 * Reuses the same shared deterministic rule as the Fan Assistant
 * so every operational surface reports a consistent trust signal.
 */

import { computeConfidence, type Confidence } from "../_lib/confidence";

export type StaffConfidence = Confidence;
export const computeStaffConfidence = computeConfidence;
