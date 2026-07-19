import { describe, expect, it } from "vitest";
import { POST } from "../../../../../src/app/api/staff/route";

function postRequest(body: unknown): Request {
  return new Request("http://localhost/api/staff", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/staff", () => {
  it("returns a shaped success envelope for a valid request", async () => {
    const response = await POST(postRequest({ question: "What does staff need to do?" }));
    expect(response.status).toBe(200);

    const body = (await response.json()) as {
      ok: true;
      requestId: string;
      data: { headline: string; operationalBriefing: string; confidence: string; evidence: unknown[] };
    };
    expect(body.ok).toBe(true);
    expect(typeof body.requestId).toBe("string");
    expect(typeof body.data.headline).toBe("string");
    expect(typeof body.data.operationalBriefing).toBe("string");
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

  it("rejects an empty question when provided as whitespace", async () => {
    const response = await POST(postRequest({ question: "   " }));
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error: { code: string } };
    expect(body.error.code).toBe("validation_error");
  });

  it("rejects an unknown scenarioId with unknown_scenario", async () => {
    const response = await POST(postRequest({ scenarioId: "not-a-real-scenario" }));
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error: { code: string } };
    expect(body.error.code).toBe("unknown_scenario");
  });

  it("rejects unknown top-level fields", async () => {
    const response = await POST(postRequest({ question: "hi", notAllowed: true }));
    expect(response.status).toBe(400);
  });

  it("never leaks internals in an error response body", async () => {
    const response = await POST(postRequest({ question: "   " }));
    const text = await response.text();
    expect(text).not.toMatch(/at .*\(.*:\d+:\d+\)/);
    expect(text.toLowerCase()).not.toContain("api_key");
  });
});
