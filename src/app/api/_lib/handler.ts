/**
 * Central route handler wrapper (Milestone 1, Part A)
 * ======================================================
 *
 * `withApiHandler` is the single place a route's error handling lives.
 * Every route in `src/app/api` is wrapped with it instead of writing its
 * own try/catch, which guarantees:
 *
 *   - a `requestId` is generated before any other work and is present on
 *     every response, success or failure;
 *   - a thrown `ApiError` is turned into the matching client-safe
 *     response (see `errors.ts`);
 *   - any other thrown value (a bug, a provider throwing something
 *     unexpected, etc.) is turned into a generic 500 with no stack
 *     trace, no error message, and no provider detail ever reaching the
 *     client - only server-side `console.error` sees the real cause.
 */

import { NextResponse } from "next/server";
import { ApiError } from "./errors";
import { generateRequestId } from "./requestId";
import { jsonError } from "./responses";

export interface ApiHandlerContext {
  readonly requestId: string;
}

export type ApiHandler = (request: Request, ctx: ApiHandlerContext) => Promise<NextResponse>;

export function withApiHandler(handler: ApiHandler) {
  return async function routeHandler(request: Request): Promise<NextResponse> {
    const requestId = generateRequestId();
    try {
      return await handler(request, { requestId });
    } catch (error) {
      if (error instanceof ApiError) {
        return jsonError(error.code, error.message, requestId, error.status, error.details);
      }
      // Defense in depth: log server-side only, never surface the raw
      // error (message, stack, provider payload) to the client.
      // eslint-disable-next-line no-console -- intentional server-side diagnostic log.
      console.error(`[api] unhandled error (requestId=${requestId})`, error);
      return jsonError("internal_error", "An unexpected error occurred. Please try again.", requestId, 500);
    }
  };
}
