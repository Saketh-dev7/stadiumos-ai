import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  readJsonBody,
  parseWithSchema,
  readAndValidateJsonBody,
} from "../../../../../src/app/api/_lib/validation";
import { ApiError } from "../../../../../src/app/api/_lib/errors";

const schema = z.object({ question: z.string().min(1) }).strict();

function requestWithBody(body: string): Request {
  return new Request("http://localhost/api/fan", { method: "POST", body });
}

describe("readJsonBody", () => {
  it("parses a valid JSON body", async () => {
    const result = await readJsonBody(requestWithBody(JSON.stringify({ a: 1 })));
    expect(result).toEqual({ a: 1 });
  });

  it("throws an invalid_json ApiError for malformed JSON", async () => {
    await expect(readJsonBody(requestWithBody("{not json"))).rejects.toMatchObject({
      code: "invalid_json",
      status: 400,
    });
  });
});

describe("parseWithSchema", () => {
  it("returns the parsed value on success", () => {
    expect(parseWithSchema(schema, { question: "hi" })).toEqual({ question: "hi" });
  });

  it("throws a validation_error ApiError with field-level details on failure", () => {
    try {
      parseWithSchema(schema, { question: "" });
      expect.unreachable("parseWithSchema should have thrown");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      const apiError = error as ApiError;
      expect(apiError.code).toBe("validation_error");
      expect(apiError.status).toBe(400);
      expect(apiError.details?.[0]).toContain("question");
    }
  });

  it("labels root-level issues with (root)", () => {
    try {
      parseWithSchema(schema, "not an object");
      expect.unreachable("parseWithSchema should have thrown");
    } catch (error) {
      const apiError = error as ApiError;
      expect(apiError.details?.[0]).toContain("(root)");
    }
  });
});

describe("readAndValidateJsonBody", () => {
  it("reads and validates in one step", async () => {
    const result = await readAndValidateJsonBody(requestWithBody(JSON.stringify({ question: "hi" })), schema);
    expect(result).toEqual({ question: "hi" });
  });

  it("propagates a validation error for a well-formed but invalid body", async () => {
    await expect(
      readAndValidateJsonBody(requestWithBody(JSON.stringify({ question: "" })), schema),
    ).rejects.toMatchObject({ code: "validation_error" });
  });
});
