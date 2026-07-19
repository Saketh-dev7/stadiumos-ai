/**
 * Scenario Simulator API client (Milestone 4)
 * ===========================================
 *
 * Pure request/response handling for `POST /api/scenario`. Kept separate
 * from the React component so it can be unit tested independently.
 */

export type ScenarioConfidence = "high" | "medium" | "low";

export interface ScenarioEvidenceItem {
  readonly id: string;
  readonly category: string;
  readonly severity: string;
  readonly riskScore: number;
  readonly title: string;
  readonly summary: string;
}

export interface ScenarioAuditInfo {
  readonly provider: string;
  readonly retryCount: number;
  readonly fallbackUsed: boolean;
  readonly durationMs: number;
  readonly schemaVersion: number;
  readonly deterministicFallback: boolean;
}

export interface ScenarioSnapshotInfo {
  readonly snapshotId: string;
  readonly venueId: string;
  readonly scenarioId: string;
  readonly seed: string;
  readonly simulationTime: number;
  readonly generatedAt: number;
}

export interface ScenarioScenarioInfo {
  readonly id: string;
  readonly name: string;
  readonly description: string;
}

export interface ScenarioResponseData {
  readonly summary: string;
  readonly operationalImpact: string;
  readonly recommendedActions: readonly string[];
  readonly aiExplanation: string;
  readonly confidence: ScenarioConfidence;
  readonly evidence: readonly ScenarioEvidenceItem[];
  readonly audit: ScenarioAuditInfo;
  readonly snapshot: ScenarioSnapshotInfo;
  readonly scenario: ScenarioScenarioInfo;
}

export interface ScenarioError {
  readonly code: string;
  readonly message: string;
  readonly details?: readonly string[];
}

export type ScenarioResult =
  | { readonly ok: true; readonly requestId: string; readonly data: ScenarioResponseData }
  | { readonly ok: false; readonly requestId?: string; readonly error: ScenarioError };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isSuccessEnvelope(value: unknown): value is { ok: true; requestId: string; data: ScenarioResponseData } {
  return (
    isRecord(value) &&
    value["ok"] === true &&
    typeof value["requestId"] === "string" &&
    isRecord(value["data"])
  );
}

function isErrorEnvelope(value: unknown): value is { ok: false; requestId?: string; error: ScenarioError } {
  return (
    isRecord(value) &&
    value["ok"] === false &&
    isRecord(value["error"]) &&
    typeof value["error"]["message"] === "string"
  );
}

const GENERIC_NETWORK_ERROR: ScenarioError = {
  code: "network_error",
  message: "Could not reach the Scenario Simulator. Check your connection and try again.",
};

const GENERIC_PARSE_ERROR: ScenarioError = {
  code: "invalid_response",
  message: "The Scenario Simulator returned an unexpected response. Please try again.",
};

export async function askScenarioSimulation(
  scenarioId?: string,
  fetchImpl: typeof fetch = fetch,
): Promise<ScenarioResult> {
  let response: Response;
  try {
    response = await fetchImpl("/api/scenario", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(scenarioId ? { scenarioId } : {}),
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
