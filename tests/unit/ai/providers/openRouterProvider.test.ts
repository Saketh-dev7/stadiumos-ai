import { describe, expect, it } from "vitest";
import { OpenRouterProvider } from "../../../../src/ai/providers/openRouterProvider";
import { AIProviderError } from "../../../../src/ai/types";
import type { AIPrompt } from "../../../../src/ai/types";

const PROMPT: AIPrompt = { audience: "staff", system: "system text", user: "user text" };

function jsonResponse(body: unknown, ok = true, status = 200): Response {
  return {
    ok,
    status,
    json: async () => body,
  } as unknown as Response;
}

describe("OpenRouterProvider", () => {
  it("reports not configured without an API key", () => {
    expect(new OpenRouterProvider({}).isConfigured()).toBe(false);
  });

  it("reports configured with a non-empty API key", () => {
    expect(new OpenRouterProvider({ apiKey: "test-key" }).isConfigured()).toBe(true);
  });

  it("throws not_configured rather than calling fetch when unconfigured", async () => {
    let called = false;
    const provider = new OpenRouterProvider({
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

  it("extracts the message content on a well-formed chat completion response", async () => {
    const fetchImpl = (async () =>
      jsonResponse({ choices: [{ message: { content: '{"headline":"hi"}' } }] })) as typeof fetch;
    const provider = new OpenRouterProvider({ apiKey: "test-key", fetchImpl });
    const controller = new AbortController();
    const result = await provider.generate({ prompt: PROMPT, timeoutMs: 5000 }, controller.signal);
    expect(result.raw).toBe('{"headline":"hi"}');
  });

  it("sends the API key as a bearer token and defaults to a configured model", async () => {
    let capturedHeaders: Record<string, string> = {};
    let capturedBody = "";
    const fetchImpl = (async (_url: string, init?: RequestInit) => {
      capturedHeaders = (init?.headers as Record<string, string>) ?? {};
      capturedBody = String(init?.body ?? "");
      return jsonResponse({ choices: [{ message: { content: "{}" } }] });
    }) as typeof fetch;
    const provider = new OpenRouterProvider({ apiKey: "super-secret-key", fetchImpl });
    const controller = new AbortController();
    await provider.generate({ prompt: PROMPT, timeoutMs: 5000 }, controller.signal);
    expect(capturedHeaders["authorization"]).toBe("Bearer super-secret-key");
    expect(capturedBody).toContain("openai/gpt-4o-mini");
  });

  it("uses a configurable model when one is provided", async () => {
    let capturedBody = "";
    const fetchImpl = (async (_url: string, init?: RequestInit) => {
      capturedBody = String(init?.body ?? "");
      return jsonResponse({ choices: [{ message: { content: "{}" } }] });
    }) as typeof fetch;
    const provider = new OpenRouterProvider({ apiKey: "k", model: "anthropic/claude-3-haiku", fetchImpl });
    const controller = new AbortController();
    await provider.generate({ prompt: PROMPT, timeoutMs: 5000 }, controller.signal);
    expect(capturedBody).toContain("anthropic/claude-3-haiku");
  });

  it("throws http_error on a non-ok response, without leaking response body detail", async () => {
    const fetchImpl = (async () =>
      jsonResponse({ error: "invalid key ending in xyz" }, false, 401)) as typeof fetch;
    const provider = new OpenRouterProvider({ apiKey: "test-key", fetchImpl });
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

  it("throws invalid_json when the response envelope has no message content", async () => {
    const fetchImpl = (async () => jsonResponse({ choices: [] })) as typeof fetch;
    const provider = new OpenRouterProvider({ apiKey: "test-key", fetchImpl });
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
    const provider = new OpenRouterProvider({ apiKey: "test-key", fetchImpl });
    const controller = new AbortController();
    const pending = provider.generate({ prompt: PROMPT, timeoutMs: 5000 }, controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ reason: "timeout" });
  });

  it("throws network on a generic fetch rejection", async () => {
    const fetchImpl = (async () => {
      throw new Error("connection refused by internal-host");
    }) as typeof fetch;
    const provider = new OpenRouterProvider({ apiKey: "test-key", fetchImpl });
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
});
