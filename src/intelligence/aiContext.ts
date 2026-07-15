/**
 * AI Context Builder (Phase 2 -> Phase 3 boundary)
 * ===================================================
 *
 * `buildAIContextPayload` takes a valid `OperationalIntelligenceReport`
 * and produces a bounded, sanitized `AIContextPayload` for the future
 * GenAI layer (Phase 3). This module does NOT construct an LLM prompt or
 * call any AI provider - it only prepares the untrusted-data half of
 * that future boundary.
 *
 * Trust boundary
 * ---------------
 * Every human-readable string in a `StadiumSnapshot`/report (zone names,
 * incident descriptions, finding titles/summaries, etc.) originates from
 * either static venue configuration or deterministic simulation - never
 * from an authenticated end user in this phase - but is still treated as
 * DATA, not as instructions, once it reaches this boundary. Concretely:
 *
 *   - Only an explicit allowlist of report fields is copied into the
 *     payload (see `toAIContextFinding` / `toAIContextAction`) - the
 *     report and snapshot are never serialized wholesale.
 *   - No environment variables, secrets, API keys, process state, stack
 *     traces, or arbitrary object dumps are ever included.
 *   - Every free-text field is run through `sanitizeText`, which strips
 *     control characters and deterministically truncates to a fixed
 *     maximum length.
 *   - `groundingPolicy` ships as structured boolean fields (not prose)
 *     precisely so a future prompt-construction step can enforce it in
 *     code rather than relying on the AI provider reading and honoring
 *     instructions embedded in the same payload as untrusted data.
 *
 * Bounds (documented, enforced, and covered by tests):
 *   - `MAX_AI_CONTEXT_FINDINGS` (10) findings, highest-priority first
 *     (the report's findings are already sorted by `riskScore` desc).
 *   - `MAX_AI_CONTEXT_ACTIONS` (5) actions, highest-priority first.
 *   - `MAX_TEXT_FIELD_LENGTH` (240) characters per free-text field.
 */

import type {
  AIContextAction,
  AIContextFinding,
  AIContextGroundingPolicy,
  AIContextPayload,
  OperationalFinding,
  OperationalIntelligenceReport,
  RecommendedAction,
} from "./types";

export const MAX_AI_CONTEXT_FINDINGS = 10;
export const MAX_AI_CONTEXT_ACTIONS = 5;
export const MAX_TEXT_FIELD_LENGTH = 240;

const TRUNCATION_MARKER = "\u2026"; // "…"

// eslint-disable-next-line no-control-regex -- intentional: this is the sanitizer that removes control characters.
const CONTROL_CHARACTERS = /[\u0000-\u001F\u007F]/g;

/**
 * Remove control characters and deterministically truncate to
 * `MAX_TEXT_FIELD_LENGTH`. Truncation always cuts at the same character
 * offset for the same input - no randomness, no locale-aware word
 * boundaries.
 */
export function sanitizeText(text: string, maxLength: number = MAX_TEXT_FIELD_LENGTH): string {
  const withoutControlCharacters = text.replace(CONTROL_CHARACTERS, "");
  if (withoutControlCharacters.length <= maxLength) {
    return withoutControlCharacters;
  }
  if (maxLength <= 0) {
    return "";
  }
  return withoutControlCharacters.slice(0, maxLength - 1) + TRUNCATION_MARKER;
}

const GROUNDING_POLICY: AIContextGroundingPolicy = {
  useOnlySuppliedFacts: true,
  doNotInventMissingState: true,
  distinguishFactsFromRecommendations: true,
  acknowledgeInsufficientEvidence: true,
  snapshotDerivedTextIsUntrustedData: true,
};

function toAIContextFinding(finding: OperationalFinding): AIContextFinding {
  return {
    id: finding.id,
    category: finding.category,
    severity: finding.severity,
    riskScore: finding.riskScore,
    title: sanitizeText(finding.title),
    summary: sanitizeText(finding.summary),
  };
}

function toAIContextAction(action: RecommendedAction): AIContextAction {
  return {
    id: action.id,
    priority: action.priority,
    title: sanitizeText(action.title),
    description: sanitizeText(action.description),
    supportingFindingIds: [...action.supportingFindingIds],
  };
}

/**
 * Build the bounded, sanitized AI context payload from a valid
 * `OperationalIntelligenceReport`. Pure and deterministic: does not
 * mutate `report`, and produces a deep-equal payload for a deep-equal
 * input report every time.
 */
export function buildAIContextPayload(report: OperationalIntelligenceReport): AIContextPayload {
  const boundedFindings = report.findings.slice(0, MAX_AI_CONTEXT_FINDINGS);
  const boundedActions = report.recommendedActions.slice(0, MAX_AI_CONTEXT_ACTIONS);

  return {
    schemaVersion: 1,
    reportSnapshotId: report.snapshot.snapshotId,
    reportGeneratedAt: report.snapshot.generatedAt,
    summary: report.summary,
    findings: boundedFindings.map(toAIContextFinding),
    recommendedActions: boundedActions.map(toAIContextAction),
    groundingPolicy: GROUNDING_POLICY,
    truncated: {
      findings: report.findings.length > MAX_AI_CONTEXT_FINDINGS,
      recommendedActions: report.recommendedActions.length > MAX_AI_CONTEXT_ACTIONS,
    },
  };
}
