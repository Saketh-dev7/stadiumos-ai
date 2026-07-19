/**
 * Shared response envelopes (Milestone 1, Part A)
 * ==================================================
 *
 * Every route response - success or error - uses one of these two
 * envelope shapes, so client code can branch on `ok` alone rather than
 * on status-code conventions that could drift route to route.
 */

import { NextResponse } from "next/server";
import type { ApiErrorCode } from "./errors";

export interface ApiSuccessEnvelope<T> {
  readonly ok: true;
  readonly requestId: string;
  readonly data: T;
}

export interface ApiErrorBody {
  readonly code: ApiErrorCode;
  readonly message: string;
  readonly details?: readonly string[];
}

export interface ApiErrorEnvelope {
  readonly ok: false;
  readonly requestId: string;
  readonly error: ApiErrorBody;
}

export function jsonSuccess<T>(
  data: T,
  requestId: string,
  status = 200,
): NextResponse<ApiSuccessEnvelope<T>> {
  return NextResponse.json(
    { ok: true, requestId, data },
    { status, headers: { "x-request-id": requestId } },
  );
}

export function jsonError(
  code: ApiErrorCode,
  message: string,
  requestId: string,
  status: number,
  details?: readonly string[],
): NextResponse<ApiErrorEnvelope> {
  const error: ApiErrorBody = details ? { code, message, details } : { code, message };
  return NextResponse.json(
    { ok: false, requestId, error },
    { status, headers: { "x-request-id": requestId } },
  );
}
