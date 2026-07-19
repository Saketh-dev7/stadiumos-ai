import { describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";
import { withApiHandler } from "../../../../../src/app/api/_lib/handler";
import { ApiError } from "../../../../../src/app/api/_lib/errors";

function request(): Request {
  return new Request("http://localhost/api/fan", { method: "POST" });
}

describe("withApiHandler", () => {
  it("passes through a successful handler's response unchanged, with a requestId available to the handler", async () => {
    const handler = withApiHandler(async (_req, { requestId }) => NextResponse.json({ ok: true, requestId }));
    const response = await handler(request());
    const body = (await response.json()) as { requestId: string };
    expect(typeof body.requestId).toBe("string");
    expect(body.requestId.length).toBeGreaterThan(0);
  });

  it("maps a thrown ApiError to its documented status and code", async () => {
    const handler = withApiHandler(async () => {
      throw new ApiError("unknown_scenario", "no such scenario", ["scenarioId: unknown"]);
    });
    const response = await handler(request());
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error: { code: string; details: string[] } };
    expect(body.error.code).toBe("unknown_scenario");
    expect(body.error.details).toEqual(["scenarioId: unknown"]);
  });

  it("maps any non-ApiError throw to a generic 500 with no leaked detail", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const handler = withApiHandler(async () => {
      throw new Error("some internal secret detail");
    });
    const response = await handler(request());
    expect(response.status).toBe(500);
    const body = (await response.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe("internal_error");
    expect(body.error.message).not.toContain("secret");
    consoleSpy.mockRestore();
  });

  it("maps a thrown non-Error value to a generic 500 as well", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const handler = withApiHandler(async () => {
      throw "a plain string throw";
    });
    const response = await handler(request());
    expect(response.status).toBe(500);
    consoleSpy.mockRestore();
  });

  it("every response, success or error, carries the same requestId in its body and header", async () => {
    const handler = withApiHandler(async () => {
      throw new ApiError("not_found", "missing");
    });
    const response = await handler(request());
    const body = (await response.json()) as { requestId: string };
    expect(response.headers.get("x-request-id")).toBe(body.requestId);
  });
});
