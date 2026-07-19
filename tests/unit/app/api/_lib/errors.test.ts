import { describe, expect, it } from "vitest";
import { ApiError } from "../../../../../src/app/api/_lib/errors";

describe("ApiError", () => {
  it("maps each error code to its documented HTTP status", () => {
    expect(new ApiError("invalid_json", "bad json").status).toBe(400);
    expect(new ApiError("validation_error", "bad input").status).toBe(400);
    expect(new ApiError("unknown_scenario", "no such scenario").status).toBe(400);
    expect(new ApiError("not_found", "missing").status).toBe(404);
    expect(new ApiError("internal_error", "boom").status).toBe(500);
  });

  it("carries the code, message, and optional details", () => {
    const error = new ApiError("validation_error", "Request validation failed.", ["question: required"]);
    expect(error.code).toBe("validation_error");
    expect(error.message).toBe("Request validation failed.");
    expect(error.details).toEqual(["question: required"]);
    expect(error.name).toBe("ApiError");
  });

  it("is a real Error instance and defaults details to undefined", () => {
    const error = new ApiError("not_found", "missing");
    expect(error).toBeInstanceOf(Error);
    expect(error.details).toBeUndefined();
  });
});
