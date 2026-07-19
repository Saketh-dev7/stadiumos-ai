/**
 * Shared API error model (Milestone 1, Part A)
 * ==============================================
 *
 * Every route handler throws `ApiError` (or lets a `ZodError`/unknown
 * error propagate) instead of constructing its own `NextResponse`
 * directly. `withApiHandler` (see `handler.ts`) is the single place that
 * turns any thrown error into a response, which guarantees every route
 * reports errors in the same shape and never leaks internals (stack
 * traces, provider error text, environment values) to the client.
 */

export type ApiErrorCode =
  | "invalid_json"
  | "validation_error"
  | "unknown_scenario"
  | "not_found"
  | "internal_error";

const STATUS_BY_CODE: Readonly<Record<ApiErrorCode, number>> = {
  invalid_json: 400,
  validation_error: 400,
  unknown_scenario: 400,
  not_found: 404,
  internal_error: 500,
};

/**
 * A typed, client-safe error. `message` and `details` are always safe to
 * return verbatim to the caller - never populate them with raw error
 * messages, stack traces, or provider output.
 */
export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly details?: readonly string[];

  constructor(code: ApiErrorCode, message: string, details?: readonly string[]) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = STATUS_BY_CODE[code];
    this.details = details;
  }
}
