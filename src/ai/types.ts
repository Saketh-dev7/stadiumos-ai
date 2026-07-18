/**
 * AI layer domain model (Phase 3)
 * =================================
 *
 * These types sit strictly downstream of the Phase 2 `AIContextPayload`
 * (see `src/intelligence/types.ts`). Nothing in this module performs
 * deterministic decision-making; it only shapes how an `AIContextPayload`
 * is explained, summarized, translated, or communicated.
 *
 *   AIContextPayload (Phase 2)
 *     -> AIPrompt                 (prompt library)
 *     -> AIProvider.generate()    (Gemini / OpenRouter / Mock)
 *     -> AIStructuredResponse     (Zod-validated, see schema.ts)
 *     -> AIOrchestratorResult     (structured response + audit metadata)
 */

/** The three prompt/response audiences supported by the prompt library. */
export type AIAudience = "fan" | "staff" | "brief";

export const AI_AUDIENCES: readonly AIAudience[] = ["fan", "staff", "brief"] as const;

/** Registered provider identifiers. `"deterministic"` is not a provider -
 * it is the audit label used when every provider attempt was exhausted
 * and the orchestrator fell back to a non-AI, deterministic explanation. */
export type ProviderName = "gemini" | "openrouter" | "mock";

export type AuditProviderLabel = ProviderName | "deterministic";

/** A fully-built prompt, ready to hand to any `AIProvider`. Providers
 * never construct or alter prompt text themselves - see the prompt
 * library (`src/ai/prompts`). */
export interface AIPrompt {
  readonly audience: AIAudience;
  readonly system: string;
  readonly user: string;
}

export interface AIProviderRequest {
  readonly prompt: AIPrompt;
  readonly timeoutMs: number;
}

/** The raw (pre-validation) text a provider returned. Providers do not
 * parse or validate this beyond extracting it from their own transport
 * envelope - schema validation happens once, centrally, in the
 * orchestrator (see `schema.ts`). */
export interface AIProviderCallResult {
  readonly raw: string;
}

/**
 * The contract every provider (Mock, Gemini, OpenRouter) implements.
 * Application code never instantiates a provider directly - it always
 * goes through the `AIOrchestrator`, which resolves providers by name
 * via the `ProviderRegistry`.
 */
export interface AIProvider {
  readonly name: ProviderName;
  /** Whether this provider has everything it needs (e.g. an API key) to
   * attempt a real call. Never throws; never leaks the underlying
   * secret's value. */
  isConfigured(): boolean;
  /** Perform one call attempt. Must reject (throw) rather than return an
   * invalid result on timeout, network failure, or a malformed transport
   * envelope - the orchestrator is solely responsible for retry/fallback
   * decisions. */
  generate(request: AIProviderRequest, signal: AbortSignal): Promise<AIProviderCallResult>;
}

/** Reasons a provider attempt can fail. Deliberately coarse-grained and
 * free of any secret/environment/stack-trace detail - this is the only
 * failure information that ever leaves a provider. */
export type AIProviderFailureReason =
  | "not_configured"
  | "timeout"
  | "network"
  | "http_error"
  | "invalid_json"
  | "schema_invalid";

export class AIProviderError extends Error {
  constructor(
    public readonly provider: ProviderName,
    public readonly reason: AIProviderFailureReason,
  ) {
    super(`AI provider "${provider}" failed: ${reason}`);
    this.name = "AIProviderError";
  }
}

/** Audit metadata attached to every orchestrator result, AI-generated or
 * deterministic. Contains no secrets, no prompt text, and no environment
 * variable values - only observability facts about the call itself. */
export interface AIAuditMetadata {
  readonly provider: AuditProviderLabel;
  readonly retryCount: number;
  readonly fallbackUsed: boolean;
  readonly durationMs: number;
  readonly schemaVersion: 1;
}

export interface AIOrchestratorResult {
  readonly ok: true;
  readonly response: import("./schema").AIStructuredResponse;
  readonly deterministicFallback: boolean;
  readonly audit: AIAuditMetadata;
}
