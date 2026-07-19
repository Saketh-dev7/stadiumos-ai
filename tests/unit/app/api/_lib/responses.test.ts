import { describe, expect, it } from "vitest";
import { jsonSuccess, jsonError } from "../../../../../src/app/api/_lib/responses";

describe("jsonSuccess", () => {
  it("wraps data in the success envelope with the given request id and default 200 status", async () => {
    const response = jsonSuccess({ answer: "42" }, "req-1");
    expect(response.status).toBe(200);
    expect(response.headers.get("x-request-id")).toBe("req-1");
    await expect(response.json()).resolves.toEqual({ ok: true, requestId: "req-1", data: { answer: "42" } });
  });

  it("honors an explicit status code", () => {
    const response = jsonSuccess({}, "req-2", 201);
    expect(response.status).toBe(201);
  });
});

describe("jsonError", () => {
  it("wraps the error in the error envelope with the given status", async () => {
    const response = jsonError("validation_error", "bad input", "req-3", 400);
    expect(response.status).toBe(400);
    expect(response.headers.get("x-request-id")).toBe("req-3");
    await expect(response.json()).resolves.toEqual({
      ok: false,
      requestId: "req-3",
      error: { code: "validation_error", message: "bad input" },
    });
  });

  it("includes details only when supplied", async () => {
    const withDetails = jsonError("validation_error", "bad input", "req-4", 400, ["question: required"]);
    await expect(withDetails.json()).resolves.toMatchObject({
      error: { details: ["question: required"] },
    });

    const withoutDetails = jsonError("internal_error", "boom", "req-5", 500);
    const body = (await withoutDetails.json()) as { error: Record<string, unknown> };
    expect("details" in body.error).toBe(false);
  });
});
