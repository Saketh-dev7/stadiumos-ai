/**
 * Staff API client (Milestone 2)
 * =====================================
 *
 * Pure request/response handling for `POST /api/staff`, kept separate
 * from the React component so tests can exercise the contract without
 * rendering any UI.
 */

export type StaffConfidence = "high" | "medium" | "low";

export interface StaffEvidenceItem {
  readonly id: string;
  readonly category: string;
  readonly severity: string;
  readonly riskScore: number;
  readonly title: string;
  readonly summary: string;
}

export interface StaffAuditInfo {
  readonly provider: string;
  readonly retryCount: number;
  readonly fallbackUsed: boolean;
  readonly durationMs: number;
  readonly schemaVersion: number;
  readonly deterministicFallback: boolean;
}

export interface StaffSnapshotInfo {
  readonly snapshotId: string;
  readonly venueId: string;
  readonly scenarioId: string;
  readonly seed: string;
  readonly simulationTime: number;
  readonly generatedAt: number;
}

export interface StaffChatResponseData {
  readonly headline: string;
  readonly operationalBriefing: string;
  readonly prioritizedActions: readonly string[];
  readonly risks: readonly string[];
  readonly confidence: StaffConfidence;
  readonly evidence: readonly StaffEvidenceItem[];
  readonly audit: StaffAuditInfo;
  readonly snapshot: StaffSnapshotInfo;
}

export interface StaffChatError {
  readonly code: string;
  readonly message: string;
  readonly details?: readonly string[];
}

export type StaffChatResult =
  | { readonly ok: true; readonly requestId: string; readonly data: StaffChatResponseData }
  | { readonly ok: false; readonly requestId?: string; readonly error: StaffChatError };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isSuccessEnvelope(value: unknown): value is { ok: true; requestId: string; data: StaffChatResponseData } {
  return isRecord(value) && value["ok"] === true && typeof value["requestId"] === "string" && isRecord(value["data"]);
}

function isErrorEnvelope(value: unknown): value is { ok: false; requestId?: string; error: StaffChatError } {
  return isRecord(value) && value["ok"] === false && isRecord(value["error"]) && typeof value["error"]["message"] === "string";
}

const GENERIC_NETWORK_ERROR: StaffChatError = {
  code: "network_error",
  message: "Could not reach the Staff Copilot. Check your connection and try again.",
};

const GENERIC_PARSE_ERROR: StaffChatError = {
  code: "invalid_response",
  message: "The Staff Copilot returned an unexpected response. Please try again.",
};

export async function askStaffCopilot(
  question?: string,
  fetchImpl: typeof fetch = fetch,
): Promise<StaffChatResult> {
  let response: Response;
  try {
    response = await fetchImpl("/api/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(question ? { question } : {}),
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
