/**
 * Shared request validation (Milestone 1, Part A)
 * ==================================================
 *
 * Every route reads its body and validates it through these two
 * functions rather than calling `request.json()` / `schema.parse()`
 * directly, so malformed JSON and schema violations are always reported
 * as the same `ApiError` shape (see `errors.ts`).
 */

import type { ZodSchema } from "zod";
import { ApiError } from "./errors";

/** Parse the request body as JSON. Never throws a raw `SyntaxError` -
 * malformed JSON is reported as a client-safe `ApiError`. */
export async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError("invalid_json", "Request body must be valid JSON.");
  }
}

/** Validate `data` against `schema`. On failure, throws an `ApiError`
 * whose `details` are safe, field-level messages (Zod issue paths and
 * messages only - never the input values themselves). */
export function parseWithSchema<T>(schema: ZodSchema<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    const details = result.error.issues.map(
      (issue) => `${issue.path.length > 0 ? issue.path.join(".") : "(root)"}: ${issue.message}`,
    );
    throw new ApiError("validation_error", "Request validation failed.", details);
  }
  return result.data;
}

/** Convenience: read the body and validate it in one step. */
export async function readAndValidateJsonBody<T>(request: Request, schema: ZodSchema<T>): Promise<T> {
  const body = await readJsonBody(request);
  return parseWithSchema(schema, body);
}
