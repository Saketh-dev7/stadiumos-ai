/**
 * Shared confidence calculation for operational assistant endpoints.
 * ================================================================
 *
 * The same deterministic rule applies to every product surface built on
 * `AIOrchestrator`: the audit metadata and truncated context are the only
 * factors used to compute a user-facing trust signal.
 */

import type { AIAuditMetadata } from "../../../ai/types";
import type { AIContextPayload } from "../../../intelligence/types";

export type Confidence = "high" | "medium" | "low";

export function computeConfidence(audit: AIAuditMetadata, context: AIContextPayload): Confidence {
  if (audit.provider === "deterministic") {
    return "low";
  }
  if (audit.fallbackUsed) {
    return "medium";
  }
  if (context.truncated.findings || context.truncated.recommendedActions) {
    return "medium";
  }
  return "high";
}
