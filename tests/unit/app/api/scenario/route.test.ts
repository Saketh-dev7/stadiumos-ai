/**
 * End-to-end tests for the Scenario Simulator API route.
 */

import { describe, expect, it } from "vitest";
import { POST } from "../../../../../src/app/api/scenario/route";

function postRequest(body: unknown): Request {
  return new Request("http://localhost/api/scenario", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/scenario", () => {
  it("returns a shaped success envelope for a valid request", async () => {
    const response = await POST(postRequest({ scenarioId: "scenario-neutral" }));
    expect(response.status).toBe(200);

    const body = (await response.json()) as {
      ok: true;
      requestId: string;
      data: { summary: string; operationalImpact: string; confidence: string; evidence: unknown[] };
    };
    expect(body.ok).toBe(true);
    expect(typeof body.requestId).toBe("string");
    expect(typeof body.data.summary).toBe("string");
    expect(typeof body.data.operationalImpact).toBe("string");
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

  it("rejects an unknown scenarioId with unknown_scenario", async () => {
    const response = await POST(postRequest({ scenarioId: "not-a-real-scenario" }));
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error: { code: string } };
    expect(body.error.code).toBe("unknown_scenario");
  });

  it("rejects unknown top-level fields", async () => {
    const response = await POST(postRequest({ scenarioId: "scenario-neutral", extra: true }));
    expect(response.status).toBe(400);
  });
});
