/**
 * Default provider wiring (Phase 3)
 * ====================================
 *
 * The one place `GeminiProvider` / `OpenRouterProvider` / `MockProvider`
 * are constructed. Everywhere else (orchestrator, app/API code) resolves
 * providers by name through a `ProviderRegistry` - never by importing a
 * concrete provider class directly. Configuration is read from
 * environment variables here, once; a provider that is missing its API
 * key is still registered (so it shows up in `registry.list()`) but
 * reports `isConfigured() === false`, which the orchestrator treats as
 * "skip straight to the next fallback rung".
 */

import { GeminiProvider } from "./geminiProvider";
import { MockProvider } from "./mockProvider";
import { OpenRouterProvider } from "./openRouterProvider";
import { ProviderRegistry, defaultRegistry } from "./registry";

export function registerDefaultProviders(registry: ProviderRegistry = defaultRegistry): ProviderRegistry {
  registry.register(new MockProvider());
  registry.register(
    new GeminiProvider({
      apiKey: process.env["GEMINI_API_KEY"],
      model: process.env["GEMINI_MODEL"],
    }),
  );
  registry.register(
    new OpenRouterProvider({
      apiKey: process.env["OPENROUTER_API_KEY"],
      model: process.env["OPENROUTER_MODEL"],
    }),
  );
  return registry;
}

// Populate the process-wide registry as soon as this module is imported.
registerDefaultProviders(defaultRegistry);

export { ProviderRegistry, defaultRegistry } from "./registry";
export { MockProvider } from "./mockProvider";
export { GeminiProvider } from "./geminiProvider";
export type { GeminiProviderOptions } from "./geminiProvider";
export { OpenRouterProvider } from "./openRouterProvider";
export type { OpenRouterProviderOptions } from "./openRouterProvider";
