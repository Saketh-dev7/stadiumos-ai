import { describe, expect, it } from "vitest";
import { GeminiProvider } from "../../../../src/ai/providers/geminiProvider";
import { AIProviderError } from "../../../../src/ai/types";
import type { AIPrompt } from "../../../../src/ai/types";

const PROMPT: AIPrompt = { audience: "fan", system: "system text", user: "user text" };

function jsonResponse(body: unknown, ok = true, status = 200): Response {
  return {
    ok,
    status,
    json: async () => body,
  } as unknown as Response;
}

describe("GeminiProvider", () => {
  it("reports not configured without an API key", () => {
    const provider = new GeminiProvider({});
    expect(provider.isConfigured()).toBe(false);
  });

  it("reports configured with a non-empty API key", () => {
    const provider = new GeminiProvider({ apiKey: "test-key" });
    expect(provider.isConfigured()).toBe(true);
  });

  it("throws not_configured rather than calling fetch when unconfigured", async () => {
    let called = false;
    const provider = new GeminiProvider({
      fetchImpl: (async () => {
        called = true;
        return jsonResponse({});
      }) as typeof fetch,
    });
    const controller = new AbortController();
    await expect(
      provider.generate({ prompt: PROMPT, timeoutMs: 5000 }, controller.signal),
    ).rejects.toMatchObject({ reason: "not_configured" });
    expect(called).toBe(false);
  });

  it("extracts the candidate text on a well-formed response", async () => {
    const fetchImpl = (async () =>
      jsonResponse({
        candidates: [{ content: { parts: [{ text: '{"headline":"hi"}' }] } }],
      })) as typeof fetch;
    const provider = new GeminiProvider({ apiKey: "test-key", fetchImpl });
    const controller = new AbortController();
    const result = await provider.generate({ prompt: PROMPT, timeoutMs: 5000 }, controller.signal);
    expect(result.raw).toBe('{"headline":"hi"}');
  });

  it("sends the API key as a query parameter and prompt text in the body, never in an error", async () => {
    let capturedUrl = "";
    let capturedBody = "";
    const fetchImpl = (async (url: string, init?: RequestInit) => {
      capturedUrl = url;
      capturedBody = String(init?.body ?? "");
      return jsonResponse({ candidates: [{ content: { parts: [{ text: "{}" }] } }] });
    }) as typeof fetch;
    const provider = new GeminiProvider({ apiKey: "super-secret-key", fetchImpl });
    const controller = new AbortController();
    await provider.generate({ prompt: PROMPT, timeoutMs: 5000 }, controller.signal);
    expect(capturedUrl).toContain("super-secret-key");
    expect(capturedBody).toContain("system text");
  });

  it("throws http_error on a non-ok response, without leaking response body detail", async () => {
    const fetchImpl = (async () => jsonResponse({ error: "quota exceeded for key xyz" }, false, 429)) as typeof fetch;
    const provider = new GeminiProvider({ apiKey: "test-key", fetchImpl });
    const controller = new AbortController();
    let caught: unknown;
    try {
      await provider.generate({ prompt: PROMPT, timeoutMs: 5000 }, controller.signal);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(AIProviderError);
    expect(String(caught)).not.toContain("xyz");
  });

  it("throws invalid_json when the response body is not JSON", async () => {
    const fetchImpl = (async () =>
      ({
        ok: true,
        status: 200,
        json: async () => {
          throw new Error("not json");
        },
      }) as unknown as Response) as typeof fetch;
    const provider = new GeminiProvider({ apiKey: "test-key", fetchImpl });
    const controller = new AbortController();
    await expect(
      provider.generate({ prompt: PROMPT, timeoutMs: 5000 }, controller.signal),
    ).rejects.toMatchObject({ reason: "invalid_json" });
  });

  it("throws invalid_json when the response envelope has no candidate text", async () => {
    const fetchImpl = (async () => jsonResponse({ candidates: [] })) as typeof fetch;
    const provider = new GeminiProvider({ apiKey: "test-key", fetchImpl });
    const controller = new AbortController();
    await expect(
      provider.generate({ prompt: PROMPT, timeoutMs: 5000 }, controller.signal),
    ).rejects.toMatchObject({ reason: "invalid_json" });
  });

  it("throws timeout when the fetch call is aborted", async () => {
    const fetchImpl = ((_url: string, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const error = new Error("aborted");
          error.name = "AbortError";
          reject(error);
        });
      })) as typeof fetch;
    const provider = new GeminiProvider({ apiKey: "test-key", fetchImpl });
    const controller = new AbortController();
    const pending = provider.generate({ prompt: PROMPT, timeoutMs: 5000 }, controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ reason: "timeout" });
  });

  it("throws network on a generic fetch rejection", async () => {
    const fetchImpl = (async () => {
      throw new Error("DNS lookup failed for internal-host");
    }) as typeof fetch;
    const provider = new GeminiProvider({ apiKey: "test-key", fetchImpl });
    const controller = new AbortController();
    let caught: unknown;
    try {
      await provider.generate({ prompt: PROMPT, timeoutMs: 5000 }, controller.signal);
    } catch (error) {
      caught = error;
    }
    expect(caught).toMatchObject({ reason: "network" });
    expect(String(caught)).not.toContain("internal-host");
  });

  it("uses the configured model in the request URL", async () => {
    let capturedUrl = "";
    const fetchImpl = (async (url: string) => {
      capturedUrl = url;
      return jsonResponse({ candidates: [{ content: { parts: [{ text: "{}" }] } }] });
    }) as typeof fetch;
    const provider = new GeminiProvider({ apiKey: "k", model: "gemini-custom-model", fetchImpl });
    const controller = new AbortController();
    await provider.generate({ prompt: PROMPT, timeoutMs: 5000 }, controller.signal);
    expect(capturedUrl).toContain("gemini-custom-model");
  });
});
