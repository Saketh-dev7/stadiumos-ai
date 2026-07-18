/**
 * Structured AI response schema (Phase 3)
 * ==========================================
 *
 * Every provider (Gemini, OpenRouter, Mock) returns raw text. This module
 * is the single place that text is turned into a trusted, typed value:
 * `parseAIStructuredResponse` parses JSON and validates it against
 * `aiStructuredResponseSchema` in one step. Nothing downstream of this
 * module ever sees unvalidated provider output.
 *
 * `.strict()` rejects unexpected fields as well as missing ones, so a
 * provider cannot smuggle extra data (or a prompt-injected instruction
 * disguised as a field) past the boundary.
 */

import { z } from "zod";

export const AI_RESPONSE_SCHEMA_VERSION = 1 as const;

export const MAX_HEADLINE_LENGTH = 200;
export const MAX_NARRATIVE_LENGTH = 2000;
export const MAX_KEY_POINT_LENGTH = 200;
export const MAX_KEY_POINTS = 8;
export const MAX_CAUTION_LENGTH = 200;
export const MAX_CAUTIONS = 5;

export const aiAudienceSchema = z.enum(["fan", "staff", "brief"]);

/**
 * The only shape a provider's structured output is ever trusted to have.
 * `keyPoints` requires at least one entry (a response with nothing to
 * say is not a valid response); `cautions` may be empty (most reports
 * have no caveats to surface).
 */
export const aiStructuredResponseSchema = z
  .object({
    schemaVersion: z.literal(AI_RESPONSE_SCHEMA_VERSION),
    audience: aiAudienceSchema,
    headline: z.string().min(1).max(MAX_HEADLINE_LENGTH),
    narrative: z.string().min(1).max(MAX_NARRATIVE_LENGTH),
    keyPoints: z.array(z.string().min(1).max(MAX_KEY_POINT_LENGTH)).min(1).max(MAX_KEY_POINTS),
    cautions: z.array(z.string().min(1).max(MAX_CAUTION_LENGTH)).max(MAX_CAUTIONS),
  })
  .strict();

export type AIStructuredResponse = z.infer<typeof aiStructuredResponseSchema>;

export type AIStructuredResponseParseResult =
  | { readonly success: true; readonly data: AIStructuredResponse }
  | { readonly success: false; readonly error: "invalid_json" | "schema_invalid" };

/**
 * Parse and validate a provider's raw text output in one step. Never
 * throws - a malformed or malicious payload is reported as a typed
 * failure so the orchestrator can retry/fall back, never as an
 * exception that could crash the request.
 */
export function parseAIStructuredResponse(raw: string): AIStructuredResponseParseResult {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { success: false, error: "invalid_json" };
  }

  const result = aiStructuredResponseSchema.safeParse(json);
  if (!result.success) {
    return { success: false, error: "schema_invalid" };
  }

  return { success: true, data: result.data };
}
