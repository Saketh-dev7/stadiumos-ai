import { describe, expect, it } from "vitest";
import { POST } from "../../../../../src/app/api/fan/route";

function postRequest(body: unknown): Request {
  return new Request("http://localhost/api/fan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

// No AI provider API keys are configured in the test environment, so
// these exercise the orchestrator's real fallback chain all the way to
// the always-available, fully deterministic MockProvider - end to end,
// with no network access required.
describe("POST /api/fan", () => {
  it("returns a shaped success envelope for a valid question", async () => {
    const response = await POST(postRequest({ question: "Is it busy at the gates right now?" }));
    expect(response.status).toBe(200);

    const body = (await response.json()) as {
      ok: true;
      requestId: string;
      data: { answer: string; summary: string; confidence: string; evidence: unknown[] };
    };
    expect(body.ok).toBe(true);
    expect(typeof body.requestId).toBe("string");
    expect(typeof body.data.answer).toBe("string");
    expect(typeof body.data.summary).toBe("string");
    expect(["high", "medium", "low"]).toContain(body.data.confidence);
    expect(Array.isArray(body.data.evidence)).toBe(true);
    expect(response.headers.get("x-request-id")).toBe(body.requestId);
  });

  it("rejects malformed JSON with invalid_json", async () => {
    const response = await POST(postRequest("{not json"));
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error: { code: string } };
    expect(body.error.code).toBe("invalid_json");
  });

  it("rejects a missing question with validation_error", async () => {
    const response = await POST(postRequest({}));
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error: { code: string; details: string[] } };
    expect(body.error.code).toBe("validation_error");
    expect(body.error.details.length).toBeGreaterThan(0);
  });

  it("rejects an unknown scenarioId with unknown_scenario", async () => {
    const response = await POST(postRequest({ question: "hi", scenarioId: "not-a-real-scenario" }));
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error: { code: string } };
    expect(body.error.code).toBe("unknown_scenario");
  });

  it("rejects unknown top-level fields", async () => {
    const response = await POST(postRequest({ question: "hi", notAllowed: true }));
    expect(response.status).toBe(400);
  });

  it("never leaks internals in an error response body", async () => {
    const response = await POST(postRequest({}));
    const text = await response.text();
    expect(text).not.toMatch(/at .*\(.*:\d+:\d+\)/); // no stack-trace-shaped text
    expect(text.toLowerCase()).not.toContain("api_key");
  });
});
