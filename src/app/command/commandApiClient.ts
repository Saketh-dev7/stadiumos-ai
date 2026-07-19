/**
 * Command Center API client (Milestone 3)
 * =======================================
 *
 * Pure request/response handling for `POST /api/command`, kept separate
 * from React so it can be unit tested without rendering UI.
 */

export type CommandConfidence = "high" | "medium" | "low";

export interface CommandEvidenceItem {
  readonly id: string;
  readonly category: string;
  readonly severity: string;
  readonly riskScore: number;
  readonly title: string;
  readonly summary: string;
}

export interface CommandAuditInfo {
  readonly provider: string;
  readonly retryCount: number;
  readonly fallbackUsed: boolean;
  readonly durationMs: number;
  readonly schemaVersion: number;
  readonly deterministicFallback: boolean;
}

export interface CommandSnapshotInfo {
  readonly snapshotId: string;
  readonly venueId: string;
  readonly scenarioId: string;
  readonly seed: string;
  readonly simulationTime: number;
  readonly generatedAt: number;
}

export interface CommandResponseData {
  readonly headline: string;
  readonly operationalOverview: string;
  readonly commandPriorities: readonly string[];
  readonly risks: readonly string[];
  readonly confidence: CommandConfidence;
  readonly evidence: readonly CommandEvidenceItem[];
  readonly audit: CommandAuditInfo;
  readonly snapshot: CommandSnapshotInfo;
}

export interface CommandError {
  readonly code: string;
  readonly message: string;
  readonly details?: readonly string[];
}

export type CommandResult =
  | { readonly ok: true; readonly requestId: string; readonly data: CommandResponseData }
  | { readonly ok: false; readonly requestId?: string; readonly error: CommandError };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isSuccessEnvelope(value: unknown): value is { ok: true; requestId: string; data: CommandResponseData } {
  return isRecord(value) && value["ok"] === true && typeof value["requestId"] === "string" && isRecord(value["data"]);
}

function isErrorEnvelope(value: unknown): value is { ok: false; requestId?: string; error: CommandError } {
  return isRecord(value) && value["ok"] === false && isRecord(value["error"]) && typeof value["error"]["message"] === "string";
}

const GENERIC_NETWORK_ERROR: CommandError = {
  code: "network_error",
  message: "Could not reach the Command Center. Check your connection and try again.",
};

const GENERIC_PARSE_ERROR: CommandError = {
  code: "invalid_response",
  message: "The Command Center returned an unexpected response. Please try again.",
};

export async function askCommandCenter(
  question?: string,
  fetchImpl: typeof fetch = fetch,
): Promise<CommandResult> {
  let response: Response;
  try {
    response = await fetchImpl("/api/command", {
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
