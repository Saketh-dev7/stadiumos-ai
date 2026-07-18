/**
 * GeminiProvider (Phase 3)
 * ===========================
 *
 * Responsibilities, and only these: call the Gemini `generateContent`
 * API under the orchestrator's timeout signal, and extract the raw text
 * of the model's first candidate. It does not interpret, validate, or
 * repair that text - `schema.ts` / the orchestrator own that. It never
 * throws a raw SDK/HTTP error; every failure is mapped to a generic
 * `AIProviderError` reason so the orchestrator can retry/fall back
 * without ever seeing (or accidentally logging) the API key.
 */

import { postJson, readStringPath, type FetchLike } from "./fetchTransport";
import { AIProviderError } from "../types";
import type { AIProvider, AIProviderCallResult, AIProviderRequest } from "../types";

const DEFAULT_MODEL = "gemini-1.5-flash";
const DEFAULT_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";

export interface GeminiProviderOptions {
  readonly apiKey?: string;
  readonly model?: string;
  readonly baseUrl?: string;
  readonly fetchImpl?: FetchLike;
}

export class GeminiProvider implements AIProvider {
  readonly name = "gemini" as const;

  private readonly apiKey?: string;
  private readonly model: string;
  private readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;

  constructor(options: GeminiProviderOptions = {}) {
    this.apiKey = options.apiKey;
    this.model = options.model ?? DEFAULT_MODEL;
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  isConfigured(): boolean {
    return Boolean(this.apiKey && this.apiKey.length > 0);
  }

  async generate(request: AIProviderRequest, signal: AbortSignal): Promise<AIProviderCallResult> {
    if (!this.isConfigured() || !this.apiKey) {
      throw new AIProviderError("gemini", "not_configured");
    }

    const url = `${this.baseUrl}/models/${this.model}:generateContent?key=${this.apiKey}`;
    const body = {
      systemInstruction: { parts: [{ text: request.prompt.system }] },
      contents: [{ role: "user", parts: [{ text: request.prompt.user }] }],
      generationConfig: { responseMimeType: "application/json" },
    };

    const json = await postJson(
      "gemini",
      this.fetchImpl,
      url,
      { "content-type": "application/json" },
      body,
      signal,
    );

    const text = readStringPath(json, ["candidates", 0, "content", "parts", 0, "text"]);
    if (text === undefined) {
      throw new AIProviderError("gemini", "invalid_json");
    }

    return { raw: text };
  }
}
