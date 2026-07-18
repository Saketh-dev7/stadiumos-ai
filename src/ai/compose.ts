/**
 * Deterministic structured-response composition (Phase 3)
 * ===========================================================
 *
 * A pure function from `AIContextPayload` -> `AIStructuredResponse` that
 * involves no network call, no randomness, and no LLM. It backs two
 * things that must both be deterministic and offline:
 *
 *   - `MockProvider`, which is required to return an identical response
 *     for an identical input, with no network access (used in tests/CI).
 *   - The orchestrator's final fallback rung ("deterministic
 *     explanation"), used when every real provider has failed - the
 *     application must remain useful without AI at all.
 *
 * `source` only changes a short framing prefix so tests/audit logs can
 * tell the two callers apart; the underlying facts are identical either
 * way and are drawn exclusively from the already-sanitized, already
 * bounded `AIContextPayload` (see `src/intelligence/aiContext.ts`) -
 * never from re-reading the report or snapshot directly.
 */

import { sanitizeText } from "../intelligence/aiContext";
import {
  AI_RESPONSE_SCHEMA_VERSION,
  MAX_CAUTION_LENGTH,
  MAX_HEADLINE_LENGTH,
  MAX_KEY_POINT_LENGTH,
  MAX_NARRATIVE_LENGTH,
} from "./schema";
import type { AIStructuredResponse } from "./schema";
import type { AIAudience } from "./types";
import type { AIContextPayload } from "../intelligence/types";

export type ComposeSource = "mock" | "deterministic";

const AUDIENCE_FRAMING: Readonly<Record<AIAudience, string>> = {
  fan: "Here's what's happening at the venue right now",
  staff: "Operational summary for on-site staff",
  brief: "Executive brief",
};

function pluralize(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

export function composeStructuredResponse(
  context: AIContextPayload,
  audience: AIAudience,
  source: ComposeSource,
): AIStructuredResponse {
  const sourceLabel = source === "mock" ? "Mock summary" : "Automated summary (AI unavailable)";
  const { summary, findings, recommendedActions } = context;

  const headline = sanitizeText(
    `${sourceLabel}: ${pluralize(summary.totalFindings, "finding")}, ` +
      `highest risk score ${summary.highestRiskScore}`,
    MAX_HEADLINE_LENGTH,
  );

  const topFindings = findings.slice(0, 3);
  const findingsClause =
    topFindings.length > 0
      ? topFindings.map((finding) => `${finding.category} (${finding.severity}): ${finding.title}`).join("; ")
      : "no active findings above threshold";

  const narrative = sanitizeText(
    `${AUDIENCE_FRAMING[audience]}. ${pluralize(summary.totalFindings, "finding")} recorded ` +
      `across the monitored systems, with ${pluralize(summary.totalRecommendedActions, "recommended action")} ` +
      `on file. Top items: ${findingsClause}. This summary states only facts present in the ` +
      `supplied operational data; it does not infer or invent information beyond it.`,
    MAX_NARRATIVE_LENGTH,
  );

  const keyPointSource = recommendedActions.length > 0 ? recommendedActions : findings;
  const keyPoints =
    keyPointSource.length > 0
      ? keyPointSource
          .slice(0, 5)
          .map((item) => sanitizeText(item.title, MAX_KEY_POINT_LENGTH))
      : [sanitizeText("No findings or recommended actions are currently on record.", MAX_KEY_POINT_LENGTH)];

  const cautions: string[] = [];
  if (source === "deterministic") {
    cautions.push(
      sanitizeText(
        "Generated without an AI provider; this is a direct, non-interpretive restatement of the operational data.",
        MAX_CAUTION_LENGTH,
      ),
    );
  }
  if (context.truncated.findings || context.truncated.recommendedActions) {
    cautions.push(
      sanitizeText(
        "Additional findings or actions exist beyond what is summarized here; see the full operational report.",
        MAX_CAUTION_LENGTH,
      ),
    );
  }
  if (summary.totalFindings === 0) {
    cautions.push(
      sanitizeText(
        "No findings were available at generation time; evidence may be insufficient to assess current risk.",
        MAX_CAUTION_LENGTH,
      ),
    );
  }

  return {
    schemaVersion: AI_RESPONSE_SCHEMA_VERSION,
    audience,
    headline,
    narrative,
    keyPoints,
    cautions,
  };
}
