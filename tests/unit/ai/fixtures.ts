import { buildAIContextPayload } from "../../../src/intelligence/aiContext";
import { buildOperationalIntelligenceReport } from "../../../src/intelligence/report";
import type { AIContextPayload } from "../../../src/intelligence/types";
import { AI_RESPONSE_SCHEMA_VERSION } from "../../../src/ai/schema";
import type { AIStructuredResponse } from "../../../src/ai/schema";
import type {
  AIAudience,
  AIProvider,
  AIProviderCallResult,
  AIProviderRequest,
} from "../../../src/ai/types";
import type { Clock } from "../../../src/ai/clock";
import { makeFullSnapshot } from "../intelligence/fixtures";

/** A real, fully-populated `AIContextPayload` produced through the
 * actual Phase 2 pipeline (snapshot -> report -> context payload),
 * rather than a hand-rolled stub - so AI-layer tests exercise the real
 * boundary shape. */
export function makeAIContextPayload(): AIContextPayload {
  const report = buildOperationalIntelligenceReport(makeFullSnapshot());
  return buildAIContextPayload(report);
}

export function makeValidStructuredResponse(
  audience: AIAudience,
  overrides: Partial<AIStructuredResponse> = {},
): AIStructuredResponse {
  return {
    schemaVersion: AI_RESPONSE_SCHEMA_VERSION,
    audience,
    headline: "Test headline",
    narrative: "Test narrative describing the current operational state.",
    keyPoints: ["First key point", "Second key point"],
    cautions: [],
    ...overrides,
  };
}

/** A provider whose behavior is fully scripted per-call, for testing the
 * orchestrator's retry/fallback/timeout logic in isolation from any real
 * provider implementation. */
export class ScriptedProvider implements AIProvider {
  callCount = 0;
  readonly calls: AIProviderRequest[] = [];

  constructor(
    readonly name: "gemini" | "openrouter" | "mock",
    private readonly script: readonly (() => Promise<AIProviderCallResult>)[],
    private readonly configured: boolean = true,
  ) {}

  isConfigured(): boolean {
    return this.configured;
  }

  async generate(request: AIProviderRequest, signal: AbortSignal): Promise<AIProviderCallResult> {
    this.calls.push(request);
    const step = this.script[this.callCount] ?? this.script[this.script.length - 1];
    this.callCount += 1;
    if (!step) {
      throw new Error("ScriptedProvider has no script step configured");
    }
    return withAbortRace(step(), signal);
  }
}

function withAbortRace<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) {
    const error = new Error("The operation was aborted");
    error.name = "AbortError";
    return Promise.reject(error);
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      const error = new Error("The operation was aborted");
      error.name = "AbortError";
      reject(error);
    };
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener("abort", onAbort);
        reject(error);
      },
    );
  });
}

export function ok(raw: string): () => Promise<AIProviderCallResult> {
  return () => Promise.resolve({ raw });
}

export function okJson(response: AIStructuredResponse): () => Promise<AIProviderCallResult> {
  return ok(JSON.stringify(response));
}

export function fail(message = "provider failure"): () => Promise<AIProviderCallResult> {
  return () => Promise.reject(new Error(message));
}

/** Resolves after a delay longer than any timeout under test, so the
 * orchestrator's abort signal - not the promise itself - determines the
 * outcome. */
export function hang(delayMs = 60_000): () => Promise<AIProviderCallResult> {
  return () =>
    new Promise((resolve) => {
      setTimeout(() => resolve({ raw: "{}" }), delayMs);
    });
}

export class FakeClock implements Clock {
  private currentTime: number;

  constructor(startAt = 0) {
    this.currentTime = startAt;
  }

  now = (): number => this.currentTime;

  advance(ms: number): void {
    this.currentTime += ms;
  }
}
