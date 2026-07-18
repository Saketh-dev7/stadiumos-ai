/**
 * Deterministic explanation (Phase 3 final fallback)
 * ======================================================
 *
 * The last rung of the fallback chain: no provider, no network, no
 * prompt round-trip - a direct, pure restatement of the `AIContextPayload`
 * in the same `AIStructuredResponse` shape everything else returns. This
 * exists so the application remains useful even with every AI provider
 * unavailable or misconfigured.
 */

import { composeStructuredResponse } from "./compose";
import type { AIStructuredResponse } from "./schema";
import type { AIAudience } from "./types";
import type { AIContextPayload } from "../intelligence/types";

export function buildDeterministicExplanation(
  context: AIContextPayload,
  audience: AIAudience,
): AIStructuredResponse {
  return composeStructuredResponse(context, audience, "deterministic");
}
