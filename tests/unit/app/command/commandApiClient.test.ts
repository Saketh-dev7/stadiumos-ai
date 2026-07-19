import { describe, expect, it } from "vitest";
import { askCommandCenter } from "../../../../src/app/command/commandApiClient";

describe("askCommandCenter", () => {
  it("returns a success result for a valid response envelope", async () => {
    const fakeFetch = async () =>
      new Response(
        JSON.stringify({
          ok: true,
          requestId: "request-123",
          data: {
            headline: "Command briefing",
            operationalOverview: "Monitor the west gate.",
            commandPriorities: ["Reposition staff"],
            risks: ["Potential congestion"],
            confidence: "high",
            evidence: [],
            audit: {
              provider: "mock",
              retryCount: 0,
              fallbackUsed: false,
              durationMs: 10,
              schemaVersion: 1,
              deterministicFallback: false,
            },
            snapshot: {
              snapshotId: "snap-1",
              venueId: "venue-meridian-park",
              scenarioId: "scenario-neutral",
              seed: "seed",
              simulationTime: 1_700_000_000_000,
              generatedAt: 1_700_000_000_000,
            },
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );

    const result = await askCommandCenter("What is the priority?", fakeFetch as typeof fetch);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.requestId).toBe("request-123");
      expect(result.data.headline).toBe("Command briefing");
    }
  });

  it("returns a network error when fetch throws", async () => {
    const fakeFetch = async () => {
      throw new Error("network fail");
    };

    const result = await askCommandCenter("hi", fakeFetch as typeof fetch);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("network_error");
    }
  });

  it("returns a parse error when the response body is invalid JSON", async () => {
    const fakeFetch = async () => new Response("not json", { status: 200 });

    const result = await askCommandCenter("hi", fakeFetch as typeof fetch);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("invalid_response");
    }
  });

  it("returns the server error envelope when provided", async () => {
    const fakeFetch = async () =>
      new Response(
        JSON.stringify({ ok: false, requestId: "req-1", error: { code: "validation_error", message: "Request invalid." } }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );

    const result = await askCommandCenter("hi", fakeFetch as typeof fetch);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.requestId).toBe("req-1");
      expect(result.error.code).toBe("validation_error");
    }
  });
});
