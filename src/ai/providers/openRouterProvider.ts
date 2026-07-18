/**
 * OpenRouterProvider (Phase 3)
 * ===============================
 *
 * Same contract and the same scope discipline as `GeminiProvider`: call
 * OpenRouter's OpenAI-compatible `chat/completions` endpoint under the
 * orchestrator's timeout signal, extract the first choice's message
 * text, and map every failure to a generic `AIProviderError`. Model
 * selection is configurable (defaults to a small, fast model) since
 * OpenRouter fronts many providers/models behind one API.
 */

import { postJson, readStringPath, type FetchLike } from "./fetchTransport";
import { AIProviderError } from "../types";
import type { AIProvider, AIProviderCallResult, AIProviderRequest } from "../types";

const DEFAULT_MODEL = "openai/gpt-4o-mini";
const DEFAULT_BASE_URL = "https://openrouter.ai/api/v1/chat/completions";

export interface OpenRouterProviderOptions {
  readonly apiKey?: string;
  readonly model?: string;
  readonly baseUrl?: string;
  readonly fetchImpl?: FetchLike;
}

export class OpenRouterProvider implements AIProvider {
  readonly name = "openrouter" as const;

  private readonly apiKey?: string;
  private readonly model: string;
  private readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;

  constructor(options: OpenRouterProviderOptions = {}) {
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
      throw new AIProviderError("openrouter", "not_configured");
    }

    const body = {
      model: this.model,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: request.prompt.system },
        { role: "user", content: request.prompt.user },
      ],
    };

    const json = await postJson(
      "openrouter",
      this.fetchImpl,
      this.baseUrl,
      {
        "content-type": "application/json",
        authorization: `Bearer ${this.apiKey}`,
      },
      body,
      signal,
    );

    const text = readStringPath(json, ["choices", 0, "message", "content"]);
    if (text === undefined) {
      throw new AIProviderError("openrouter", "invalid_json");
    }

    return { raw: text };
  }
}
