/**
 * Provider Registry (Phase 3)
 * =============================
 *
 * The only mechanism by which the orchestrator obtains a provider
 * instance. Providers register themselves here (see
 * `providers/index.ts`); nothing in `src/ai` or `src/app` is permitted
 * to `new GeminiProvider(...)` / `new OpenRouterProvider(...)` directly -
 * they ask the registry for a provider by name instead. This keeps
 * provider construction (API keys, base URLs, models) in one place and
 * makes it possible to substitute fakes in tests without any provider
 * class knowing it is under test.
 */

import type { AIProvider, ProviderName } from "../types";

export class ProviderRegistry {
  private readonly providers = new Map<ProviderName, AIProvider>();

  /** Register a provider under its own `name`. Registering again under
   * the same name replaces the previous instance - this is intentional
   * (it is how tests substitute a fake provider) rather than an error. */
  register(provider: AIProvider): void {
    this.providers.set(provider.name, provider);
  }

  get(name: ProviderName): AIProvider | undefined {
    return this.providers.get(name);
  }

  has(name: ProviderName): boolean {
    return this.providers.has(name);
  }

  list(): readonly ProviderName[] {
    return [...this.providers.keys()];
  }
}

/** The process-wide registry used by application code. Tests that need
 * isolation construct their own `new ProviderRegistry()` instead of
 * touching this one. */
export const defaultRegistry = new ProviderRegistry();
