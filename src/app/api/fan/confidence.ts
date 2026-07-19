/**
 * Fan Assistant confidence label (Milestone 1, Part B)
 * ========================================================
 *
 * A small, pure, deterministic function - not an AI judgment - that
 * summarizes how much to trust a given answer, from facts already on
 * the orchestrator result and AI context payload. Exists so the Fan UI
 * can show a simple "high / medium / low" signal without asking the
 * model to grade its own output.
 *
 * Rules (checked in order; the first that matches wins):
 *   1. The orchestrator exhausted every provider and fell back to the
 *      fully deterministic, non-AI explanation -> "low". The narrative
 *      is a plain restatement of the data, not a tailored answer.
 *   2. A fallback provider (not the configured primary) had to be used
 *      -> "medium". The answer is still AI-generated, just not from the
 *      preferred provider.
 *   3. The findings/recommended actions used to ground the answer were
 *      truncated (more existed than fit the bounded AI context) ->
 *      "medium". The answer may be missing lower-priority context.
 *   4. Otherwise -> "high".
 */

import type { AIAuditMetadata } from "../../../ai/types";
import type { AIContextPayload } from "../../../intelligence/types";

export type FanConfidence = "high" | "medium" | "low";

export function computeFanConfidence(
  audit: AIAuditMetadata,
  context: AIContextPayload,
): FanConfidence {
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
