import { describe, expect, it } from "vitest";
import { parseAIStructuredResponse } from "../../../src/ai/schema";
import { makeValidStructuredResponse } from "./fixtures";

describe("parseAIStructuredResponse", () => {
  it("accepts a fully valid structured response", () => {
    const valid = makeValidStructuredResponse("fan");
    const result = parseAIStructuredResponse(JSON.stringify(valid));
    expect(result).toEqual({ success: true, data: valid });
  });

  it("rejects invalid JSON", () => {
    const result = parseAIStructuredResponse("{not json");
    expect(result).toEqual({ success: false, error: "invalid_json" });
  });

  it("rejects a JSON value that is not an object (e.g. a bare string)", () => {
    const result = parseAIStructuredResponse(JSON.stringify("just a string"));
    expect(result.success).toBe(false);
  });

  it("rejects a response missing a required field", () => {
    const valid = makeValidStructuredResponse("staff") as Record<string, unknown>;
    delete valid["narrative"];
    const result = parseAIStructuredResponse(JSON.stringify(valid));
    expect(result).toEqual({ success: false, error: "schema_invalid" });
  });

  it("rejects a response with an unexpected extra field", () => {
    const withExtra = { ...makeValidStructuredResponse("brief"), unexpectedField: "should be rejected" };
    const result = parseAIStructuredResponse(JSON.stringify(withExtra));
    expect(result).toEqual({ success: false, error: "schema_invalid" });
  });

  it("rejects a malformed audience value", () => {
    const invalid = { ...makeValidStructuredResponse("fan"), audience: "not-a-real-audience" };
    const result = parseAIStructuredResponse(JSON.stringify(invalid));
    expect(result.success).toBe(false);
  });

  it("rejects a wrong schemaVersion", () => {
    const invalid = { ...makeValidStructuredResponse("fan"), schemaVersion: 2 };
    const result = parseAIStructuredResponse(JSON.stringify(invalid));
    expect(result.success).toBe(false);
  });

  it("rejects an empty keyPoints array", () => {
    const invalid = { ...makeValidStructuredResponse("fan"), keyPoints: [] };
    const result = parseAIStructuredResponse(JSON.stringify(invalid));
    expect(result.success).toBe(false);
  });

  it("rejects a headline exceeding the max length", () => {
    const invalid = { ...makeValidStructuredResponse("fan"), headline: "x".repeat(201) };
    const result = parseAIStructuredResponse(JSON.stringify(invalid));
    expect(result.success).toBe(false);
  });

  it("rejects a keyPoints entry that is not a string", () => {
    const invalid = { ...makeValidStructuredResponse("fan"), keyPoints: [42] };
    const result = parseAIStructuredResponse(JSON.stringify(invalid));
    expect(result.success).toBe(false);
  });

  it("accepts an empty cautions array", () => {
    const valid = makeValidStructuredResponse("staff", { cautions: [] });
    const result = parseAIStructuredResponse(JSON.stringify(valid));
    expect(result.success).toBe(true);
  });

  it("rejects more than the maximum number of cautions", () => {
    const invalid = {
      ...makeValidStructuredResponse("fan"),
      cautions: Array.from({ length: 6 }, (_, i) => `caution ${i}`),
    };
    const result = parseAIStructuredResponse(JSON.stringify(invalid));
    expect(result.success).toBe(false);
  });
});
