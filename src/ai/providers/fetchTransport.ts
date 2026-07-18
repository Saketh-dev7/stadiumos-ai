/**
 * Shared fetch transport helpers for network-backed providers (Phase 3)
 * =========================================================================
 *
 * Both `GeminiProvider` and `OpenRouterProvider` need the same three
 * things: call `fetch` under an abort signal and translate transport
 * failures into a safe `AIProviderError` (never leaking the request body,
 * headers, or API key), parse the response body as JSON, and read a
 * nested string field out of an untyped JSON value without `any`. This
 * module holds only that plumbing - no prompt construction, no response
 * interpretation, no retry/fallback decisions. Those stay in the
 * orchestrator and in each provider's own thin mapping of its vendor's
 * response envelope.
 */

import type { ProviderName } from "../types";
import { AIProviderError } from "../types";

export type FetchLike = typeof fetch;

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

/**
 * POST `body` to `url` under `signal`, mapping every failure mode to a
 * generic, secret-free `AIProviderError`. Never includes the request
 * body, headers, URL query string, or the raw underlying error message
 * (which could contain a key or endpoint detail) in the thrown error.
 */
export async function postJson(
  provider: ProviderName,
  fetchImpl: FetchLike,
  url: string,
  headers: Readonly<Record<string, string>>,
  body: unknown,
  signal: AbortSignal,
): Promise<unknown> {
  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (isAbortError(error)) {
      throw new AIProviderError(provider, "timeout");
    }
    throw new AIProviderError(provider, "network");
  }

  if (!response.ok) {
    throw new AIProviderError(provider, "http_error");
  }

  try {
    return await response.json();
  } catch {
    throw new AIProviderError(provider, "invalid_json");
  }
}

/** Read `value[path[0]][path[1]]...` from an untyped JSON value, one
 * property-access step at a time, returning `undefined` (never
 * throwing) the moment the shape doesn't match. */
export function readPath(value: unknown, path: readonly (string | number)[]): unknown {
  let current: unknown = value;
  for (const key of path) {
    if (current === null || typeof current !== "object") {
      return undefined;
    }
    current = (current as Record<string | number, unknown>)[key];
  }
  return current;
}

export function readStringPath(value: unknown, path: readonly (string | number)[]): string | undefined {
  const found = readPath(value, path);
  return typeof found === "string" ? found : undefined;
}
