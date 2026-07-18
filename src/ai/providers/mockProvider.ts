/**
 * MockProvider (Phase 3)
 * =========================
 *
 * A fully deterministic `AIProvider`: identical input always produces an
 * identical response, no network call is ever made, and it is always
 * "configured". This is what makes the rest of the AI layer (and any
 * code that depends on it) testable in CI and usable offline - it is
 * also the orchestrator's second-to-last fallback rung, ahead of the
 * fully non-AI deterministic explanation.
 *
 * The prompt's `user` field is the JSON-serialized `AIContextPayload`
 * (see the prompt library) - this provider parses it back out and reuses
 * the same pure composition function the deterministic fallback uses,
 * so both are provably consistent with the underlying data.
 */

import { composeStructuredResponse } from "../compose";
import type { AIProvider, AIProviderCallResult, AIProviderRequest } from "../types";
import { AIProviderError } from "../types";
import type { AIContextPayload } from "../../intelligence/types";

/** Minimal structural check that the parsed prompt payload looks like an
 * `AIContextPayload` before we trust it - this is our own serialized
 * data, not attacker-controlled, but we still fail closed rather than
 * assume the shape. */
function isAIContextPayloadLike(value: unknown): value is AIContextPayload {
  return (
    typeof value === "object" &&
    value !== null &&
    "schemaVersion" in value &&
    "summary" in value &&
    "findings" in value &&
    "recommendedActions" in value &&
    "truncated" in value
  );
}

export class MockProvider implements AIProvider {
  readonly name = "mock" as const;

  isConfigured(): boolean {
    return true;
  }

  async generate(request: AIProviderRequest, _signal?: AbortSignal): Promise<AIProviderCallResult> {
    let parsed: unknown;
    try {
      parsed = JSON.parse(request.prompt.user);
    } catch {
      throw new AIProviderError("mock", "invalid_json");
    }

    if (!isAIContextPayloadLike(parsed)) {
      throw new AIProviderError("mock", "invalid_json");
    }

    const response = composeStructuredResponse(parsed, request.prompt.audience, "mock");
    return { raw: JSON.stringify(response) };
  }
}
