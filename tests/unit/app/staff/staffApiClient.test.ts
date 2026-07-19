import { describe, expect, it } from "vitest";
import { askStaffCopilot } from "../../../../src/app/staff/staffApiClient";

function fakeFetch(status: number, body: unknown): typeof fetch {
  return (async () =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    })) as unknown as typeof fetch;
}

const SUCCESS_DATA = {
  headline: "Staff briefing",
  operationalBriefing: "Deploy resources to the west gate.",
  prioritizedActions: ["Send two patrol units", "Increase gate staffing"],
  risks: ["Gate congestion is increasing"],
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

describe("askStaffCopilot", () => {
  it("returns parsed data on success", async () => {
    const result = await askStaffCopilot(
      "What should staff do?",
      fakeFetch(200, { ok: true, requestId: "req-1", data: SUCCESS_DATA }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.headline).toBe("Staff briefing");
      expect(result.requestId).toBe("req-1");
    }
  });

  it("returns server-reported error when the envelope is correct", async () => {
    const result = await askStaffCopilot(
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

  it("returns network_error when fetch rejects", async () => {
    const throwingFetch = (async () => {
      throw new TypeError("Failed to fetch");
    }) as unknown as typeof fetch;
    const result = await askStaffCopilot("hi", throwingFetch);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("network_error");
    }
  });

  it("returns invalid_response when body is not JSON", async () => {
    const badJsonFetch = (async () => new Response("not json", { status: 200 })) as unknown as typeof fetch;
    const result = await askStaffCopilot("hi", badJsonFetch);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("invalid_response");
    }
  });

  it("returns invalid_response when the body shape is unexpected", async () => {
    const result = await askStaffCopilot("hi", fakeFetch(200, { unexpected: "shape" }));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("invalid_response");
    }
  });

  it("sends optional question when provided", async () => {
    let capturedInit: RequestInit | undefined;
    const capturingFetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      capturedInit = init;
      return new Response(JSON.stringify({ ok: true, requestId: "req-3", data: SUCCESS_DATA }), { status: 200 });
    }) as unknown as typeof fetch;

    await askStaffCopilot("How are gates performing?", capturingFetch);
    expect(capturedInit?.method).toBe("POST");
    expect(JSON.parse(String(capturedInit?.body))).toEqual({ question: "How are gates performing?" });
  });
});
