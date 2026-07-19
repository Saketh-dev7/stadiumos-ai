/**
 * AI Orchestrator (Phase 3)
 * ============================
 *
 * The single public entry point for turning an `AIContextPayload` into a
 * validated `AIStructuredResponse`. No UI or API code calls a provider
 * directly - everything goes through `AIOrchestrator.generate()`.
 *
 * Responsibilities:
 *   1. Select a prompt for the requested audience (prompt library).
 *   2. Resolve the requested ("primary") provider from the registry.
 *   3. Call it under a 5-second timeout; on any failure (timeout,
 *      network error, malformed JSON, schema-invalid response), retry
 *      exactly once.
 *   4. If the primary provider is unavailable/unconfigured or both
 *      attempts fail, fall back in order: OpenRouter (if configured and
 *      not already the primary) -> Mock -> a fully deterministic,
 *      no-AI explanation. The chain always terminates successfully -
 *      the deterministic explanation cannot itself fail.
 *   5. Attach audit metadata (`provider`, `retryCount`, `fallbackUsed`,
 *      `durationMs`, `schemaVersion`) to every result, AI-generated or
 *      deterministic. The audit object is built from typed fields only -
 *      it never carries prompt text, provider error detail, or
 *      environment values.
 *
 * The orchestrator never returns an unvalidated response: every non-
 * deterministic branch passes through `parseAIStructuredResponse`
 * (Zod), and the deterministic branch is constructed to already satisfy
 * that same schema.
 */

import { buildDeterministicExplanation } from "./deterministicExplanation";
import { buildPromptForAudience } from "./prompts";
import { defaultRegistry, ProviderRegistry } from "./providers";
import { parseAIStructuredResponse, AI_RESPONSE_SCHEMA_VERSION } from "./schema";
import type { AIStructuredResponse } from "./schema";
import { systemClock } from "./clock";
import type { Clock } from "./clock";
import type {
  AIAudience,
  AIAuditMetadata,
  AIOrchestratorResult,
  AIPrompt,
  AIProvider,
  AuditProviderLabel,
  ProviderName,
} from "./types";
import type { AIContextPayload } from "../intelligence/types";

const DEFAULT_TIMEOUT_MS = 5000;

export interface AIOrchestratorOptions {
  readonly registry?: ProviderRegistry;
  readonly clock?: Clock;
  readonly timeoutMs?: number;
}

export interface AIGenerateParams {
  readonly context: AIContextPayload;
  readonly audience: AIAudience;
  /** Which provider to try first. Callers choose this (e.g. from
   * configuration); the orchestrator still falls back past it if it
   * fails or is unconfigured. */
  readonly primaryProvider: ProviderName;
  /** Optional free-text question from the caller (currently meaningful
   * only for the "fan" audience - see `buildFanPrompt`). Passed through
   * to the prompt builder unchanged; ignored by audiences that don't use
   * it and by the deterministic fallback. */
  readonly question?: string;
}

interface AttemptOutcome {
  readonly success: boolean;
  readonly data?: AIStructuredResponse;
}

export class AIOrchestrator {
  private readonly registry: ProviderRegistry;
  private readonly clock: Clock;
  private readonly timeoutMs: number;

  constructor(options: AIOrchestratorOptions = {}) {
    // Importing "./providers" (above) registers Mock/Gemini/OpenRouter into
    // `defaultRegistry` as a module side effect, so the zero-argument
    // `new AIOrchestrator()` works out of the box. Pass an explicit
    // `registry` (as tests do) to avoid depending on that side effect.
    this.registry = options.registry ?? defaultRegistry;
    this.clock = options.clock ?? systemClock;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  async generate(params: AIGenerateParams): Promise<AIOrchestratorResult> {
    const startedAt = this.clock.now();
    const prompt = buildPromptForAudience(params.context, params.audience, params.question);

    let retryCount = 0;

    const primary = this.registry.get(params.primaryProvider);
    if (primary && primary.isConfigured()) {
      const first = await this.attempt(primary, prompt, params.audience);
      if (first.success && first.data) {
        return this.succeed(first.data, params.primaryProvider, retryCount, false, startedAt);
      }

      retryCount += 1;
      const second = await this.attempt(primary, prompt, params.audience);
      if (second.success && second.data) {
        return this.succeed(second.data, params.primaryProvider, retryCount, false, startedAt);
      }
    }

    // Every remaining rung counts as a fallback, whether the primary
    // provider was unconfigured or actively failed.
    if (params.primaryProvider !== "openrouter") {
      const openrouter = this.registry.get("openrouter");
      if (openrouter && openrouter.isConfigured()) {
        const attempt = await this.attempt(openrouter, prompt, params.audience);
        if (attempt.success && attempt.data) {
          return this.succeed(attempt.data, "openrouter", retryCount, true, startedAt);
        }
      }
    }

    if (params.primaryProvider !== "mock") {
      const mock = this.registry.get("mock");
      if (mock && mock.isConfigured()) {
        const attempt = await this.attempt(mock, prompt, params.audience);
        if (attempt.success && attempt.data) {
          return this.succeed(attempt.data, "mock", retryCount, true, startedAt);
        }
      }
    }

    const deterministic = buildDeterministicExplanation(params.context, params.audience);
    return this.succeed(deterministic, "deterministic", retryCount, true, startedAt);
  }

  private async attempt(provider: AIProvider, prompt: AIPrompt, audience: AIAudience): Promise<AttemptOutcome> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const result = await provider.generate({ prompt, timeoutMs: this.timeoutMs }, controller.signal);
      const parsed = parseAIStructuredResponse(result.raw);
      if (!parsed.success) {
        return { success: false };
      }
      // Defense in depth: even if a provider's JSON validates against the
      // schema, it must also report the audience it was asked for.
      if (parsed.data.audience !== audience) {
        return { success: false };
      }
      return { success: true, data: parsed.data };
    } catch {
      // Every provider failure mode (timeout abort, network error, HTTP
      // error, malformed envelope) surfaces here as a plain failed
      // attempt - the orchestrator's retry/fallback logic is uniform
      // regardless of *why* a provider failed.
      return { success: false };
    } finally {
      clearTimeout(timer);
    }
  }

  private succeed(
    response: AIStructuredResponse,
    provider: AuditProviderLabel,
    retryCount: number,
    fallbackUsed: boolean,
    startedAt: number,
  ): AIOrchestratorResult {
    const audit: AIAuditMetadata = {
      provider,
      retryCount,
      fallbackUsed,
      durationMs: this.clock.now() - startedAt,
      schemaVersion: AI_RESPONSE_SCHEMA_VERSION,
    };
    return {
      ok: true,
      response,
      deterministicFallback: provider === "deterministic",
      audit,
    };
  }
}
