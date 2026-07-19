import { describe, expect, it } from "vitest";
import { askFanAssistant } from "../../../../src/app/fan/fanApiClient";

function fakeFetch(status: number, body: unknown): typeof fetch {
  return (async () =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    })) as unknown as typeof fetch;
}

const SUCCESS_DATA = {
  answer: "Gates are moving smoothly.",
  summary: "All clear",
  recommendations: ["Arrive any time"],
  cautions: [],
  confidence: "high",
  evidence: [],
  audit: { provider: "gemini", retryCount: 0, fallbackUsed: false, durationMs: 5, schemaVersion: 1, deterministicFallback: false },
  snapshot: {
    snapshotId: "snap-1",
    venueId: "venue-meridian-park",
    scenarioId: "scenario-neutral",
    seed: "s",
    simulationTime: 1,
    generatedAt: 1,
  },
};

describe("askFanAssistant", () => {
  it("returns the parsed data on a successful response", async () => {
    const result = await askFanAssistant(
      "Is it busy?",
      fakeFetch(200, { ok: true, requestId: "req-1", data: SUCCESS_DATA }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.summary).toBe("All clear");
      expect(result.requestId).toBe("req-1");
    }
  });

  it("returns the server error on a well-formed error envelope", async () => {
    const result = await askFanAssistant(
      "hi",
      fakeFetch(400, { ok: false, requestId: "req-2", error: { code: "validation_error", message: "bad input" } }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("validation_error");
      expect(result.error.message).toBe("bad input");
      expect(result.requestId).toBe("req-2");
    }
  });

  it("returns a network_error result when fetch itself rejects", async () => {
    const throwingFetch = (async () => {
      throw new TypeError("Failed to fetch");
    }) as unknown as typeof fetch;

    const result = await askFanAssistant("hi", throwingFetch);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("network_error");
    }
  });

  it("returns an invalid_response result when the body isn't valid JSON", async () => {
    const badJsonFetch = (async () => new Response("not json", { status: 200 })) as unknown as typeof fetch;
    const result = await askFanAssistant("hi", badJsonFetch);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("invalid_response");
    }
  });

  it("returns an invalid_response result when the body matches neither envelope shape", async () => {
    const result = await askFanAssistant("hi", fakeFetch(200, { unexpected: "shape" }));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("invalid_response");
    }
  });

  it("sends the question as a JSON POST body", async () => {
    let capturedInit: RequestInit | undefined;
    const capturingFetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      capturedInit = init;
      return new Response(JSON.stringify({ ok: true, requestId: "req-3", data: SUCCESS_DATA }), { status: 200 });
    }) as unknown as typeof fetch;

    await askFanAssistant("How crowded is it?", capturingFetch);

    expect(capturedInit?.method).toBe("POST");
    expect(JSON.parse(String(capturedInit?.body))).toEqual({ question: "How crowded is it?" });
  });
});
