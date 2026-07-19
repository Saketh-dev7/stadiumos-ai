/**
 * Fan API client (Milestone 1, Part C)
 * =======================================
 *
 * Pure request/response handling for `POST /api/fan`, kept separate
 * from `FanAssistant.tsx` so it can be unit tested without rendering
 * React. Never throws - every failure mode (network error, malformed
 * response, server-reported error) is returned as a typed
 * `FanChatResult` so the UI can render a consistent error state.
 */

export type FanConfidence = "high" | "medium" | "low";

export interface FanEvidenceItem {
  readonly id: string;
  readonly category: string;
  readonly severity: string;
  readonly riskScore: number;
  readonly title: string;
  readonly summary: string;
}

export interface FanAuditInfo {
  readonly provider: string;
  readonly retryCount: number;
  readonly fallbackUsed: boolean;
  readonly durationMs: number;
  readonly schemaVersion: number;
  readonly deterministicFallback: boolean;
}

export interface FanSnapshotInfo {
  readonly snapshotId: string;
  readonly venueId: string;
  readonly scenarioId: string;
  readonly seed: string;
  readonly simulationTime: number;
  readonly generatedAt: number;
}

export interface FanChatResponseData {
  readonly answer: string;
  readonly summary: string;
  readonly recommendations: readonly string[];
  readonly cautions: readonly string[];
  readonly confidence: FanConfidence;
  readonly evidence: readonly FanEvidenceItem[];
  readonly audit: FanAuditInfo;
  readonly snapshot: FanSnapshotInfo;
}

export interface FanChatError {
  readonly code: string;
  readonly message: string;
  readonly details?: readonly string[];
}

export type FanChatResult =
  | { readonly ok: true; readonly requestId: string; readonly data: FanChatResponseData }
  | { readonly ok: false; readonly requestId?: string; readonly error: FanChatError };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isSuccessEnvelope(value: unknown): value is { ok: true; requestId: string; data: FanChatResponseData } {
  return isRecord(value) && value["ok"] === true && typeof value["requestId"] === "string" && isRecord(value["data"]);
}

function isErrorEnvelope(value: unknown): value is { ok: false; requestId?: string; error: FanChatError } {
  return isRecord(value) && value["ok"] === false && isRecord(value["error"]) && typeof value["error"]["message"] === "string";
}

const GENERIC_NETWORK_ERROR: FanChatError = {
  code: "network_error",
  message: "Could not reach the Fan Assistant. Check your connection and try again.",
};

const GENERIC_PARSE_ERROR: FanChatError = {
  code: "invalid_response",
  message: "The Fan Assistant returned an unexpected response. Please try again.",
};

/**
 * Ask the Fan Assistant one question. `fetchImpl` is injectable so tests
 * can substitute a fake `fetch` without a network or a running server.
 */
export async function askFanAssistant(
  question: string,
  fetchImpl: typeof fetch = fetch,
): Promise<FanChatResult> {
  let response: Response;
  try {
    response = await fetchImpl("/api/fan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question }),
    });
  } catch {
    return { ok: false, error: GENERIC_NETWORK_ERROR };
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return { ok: false, error: GENERIC_PARSE_ERROR };
  }

  if (isSuccessEnvelope(body)) {
    return { ok: true, requestId: body.requestId, data: body.data };
  }
  if (isErrorEnvelope(body)) {
    return { ok: false, requestId: body.requestId, error: body.error };
  }
  return { ok: false, error: GENERIC_PARSE_ERROR };
}
