/**
 * Primary provider selection (Milestone 1)
 * ===========================================
 *
 * Callers of `AIOrchestrator.generate()` must choose a `primaryProvider`
 * (see `orchestrator.ts`); this module is the one place that choice is
 * read from configuration, so every product surface (Fan Assistant now,
 * Staff Copilot/Command Center later) resolves it the same way instead
 * of each route re-reading `process.env` itself.
 *
 * Never throws and never returns anything other than a valid
 * `ProviderName` - an unset or unrecognized value silently falls back to
 * `"gemini"`, and the orchestrator's own fallback chain (see
 * `orchestrator.ts`) already handles that provider being unconfigured.
 */

import type { ProviderName } from "./types";

const VALID_PROVIDER_NAMES: readonly ProviderName[] = ["gemini", "openrouter", "mock"];

function isProviderName(value: string): value is ProviderName {
  return (VALID_PROVIDER_NAMES as readonly string[]).includes(value);
}

export function resolvePrimaryProviderName(
    env?: { AI_PRIMARY_PROVIDER?: string }
    ): ProviderName {
      const configured =
          (env ?? process.env).AI_PRIMARY_PROVIDER;

            if (configured && isProviderName(configured)) {
                return configured;
                  }

                    return "gemini";
                    }