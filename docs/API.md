# API (Milestone 1)

This document covers the shared API infrastructure in
`src/app/api/_lib` and the first product endpoint built on it,
`POST /api/fan`. Later endpoints (Staff Copilot, Command Center,
Scenario Simulator) are expected to reuse the same shared layer rather
than reimplementing validation/error handling per route.

## `POST /api/command`

Ask the Command Center for an executive command briefing grounded in a deterministic `AIContextPayload`.

### Request

```json
{
  "question": "What should command staff prioritize right now?",
  "scenarioId": "scenario-neutral",
  "seed": "demo-seed",
  "simulationTime": 1700000000000
}
```

| Field | Required | Notes |
|---|---|---|
| `question` | No | Optional command briefing prompt. When supplied it is sanitized and bounded before reaching the AI layer. |
| `scenarioId` | No | Defaults to the neutral baseline scenario. Unrecognized ids return `unknown_scenario`. |
| `seed` | No | String or number. Defaults to a fixed demo seed. |
| `simulationTime` | No | Non-negative integer epoch-millis. Defaults to the current server time. |

The request body is validated with `.strict()` and rejects unknown top-level fields.

### Response (`data`)

| Field | Description |
|---|---|
| `headline` | The AI-generated briefing headline. |
| `operationalOverview` | The AI-generated command overview narrative. |
| `commandPriorities` | Ordered command priorities extracted from the AI response. |
| `risks` | Risks or caveats derived from AI cautions or deterministic fallback. |
| `confidence` | `"high" | "medium" | "low"` - computed deterministically from provider and context state. |
| `evidence` | Deterministic findings that grounded the briefing. |
| `audit` | Provider audit metadata plus `deterministicFallback`. |
| `snapshot` | Provenance of the underlying simulation. |

### Security

- The command prompt is the only free text that may reach the AI layer. It is sanitized and length-bounded in the same way every other untrusted field is handled.
- The AI layer explains deterministic venue data; it does not decide the underlying findings or actions.
- Errors are returned in the shared client-safe envelope shape and never leak stack traces or provider internals.

### Error example

```http
POST /api/command
{"scenarioId": "not-a-real-scenario"}
```

```json
{
  "ok": false,
  "requestId": "...",
  "error": {
    "code": "validation_error",
    "message": "Request validation failed.",
    "details": ["question: Required"]
  }
}
```

## Shared infrastructure (`src/app/api/_lib`)

| Module | Responsibility |
|---|---|
| `errors.ts` | `ApiError` - a typed, client-safe error with a `code` and matching HTTP `status`. |
| `requestId.ts` | `generateRequestId()` - one id per request, generated before any other work. |
| `responses.ts` | `jsonSuccess` / `jsonError` - the two response envelope shapes every route uses. |
| `validation.ts` | `readJsonBody`, `parseWithSchema`, `readAndValidateJsonBody` - parse + Zod-validate a request body, throwing `ApiError` on failure. |
| `handler.ts` | `withApiHandler` - wraps a route handler with request-id generation and central error mapping. Every route is `export const POST = withApiHandler(async (request, { requestId }) => { ... })` with no route-local try/catch. |

### Response envelopes

Success:

```json
{ "ok": true, "requestId": "...", "data": { /* endpoint-specific */ } }
```

Error:

```json
{ "ok": false, "requestId": "...", "error": { "code": "validation_error", "message": "...", "details": ["question: question must not be empty"] } }
```

`details`, when present, are safe field-level Zod issue messages only -
never raw input values, stack traces, or provider error text. Every
response (success or error) also carries an `x-request-id` header
matching the body's `requestId`.

### Error codes

| Code | Status | Meaning |
|---|---|---|
| `invalid_json` | 400 | Request body was not valid JSON. |
| `validation_error` | 400 | Body was valid JSON but failed the endpoint's Zod schema. |
| `unknown_scenario` | 400 | A `scenarioId` was supplied that doesn't match a known scenario. |
| `not_found` | 404 | Reserved for future routes. |
| `internal_error` | 500 | Anything unexpected. The real cause is logged server-side only (`console.error`) and never reaches the client. |

## `POST /api/fan`

Ask the Fan Assistant a question, grounded in a deterministically
generated `AIContextPayload` (see `docs/ARCHITECTURE.md` and
`docs/AI_TRUST_BOUNDARIES.md` for how that payload is built and why the
AI layer only explains it rather than deciding anything).

### Request

```json
{
  "question": "Is it busy at the gates right now?",
  "scenarioId": "scenario-neutral",
  "seed": "demo-seed",
  "simulationTime": 1700000000000
}
```

| Field | Required | Notes |
|---|---|---|
| `question` | Yes | 1-300 characters after trimming. Treated as untrusted text throughout - see "Security" below. |
| `scenarioId` | No | Defaults to the neutral baseline scenario. An unrecognized id returns `unknown_scenario`, not a silent default. |
| `seed` | No | String or number. Defaults to a fixed demo seed. Same seed + `simulationTime` always produces the same deterministic snapshot. |
| `simulationTime` | No | Non-negative integer epoch-millis. Defaults to the current server time. |

The request body is validated with `.strict()` - any field not listed
above is rejected rather than silently ignored.

### Response (`data`)

| Field | Description |
|---|---|
| `answer` | The AI-generated narrative answer (or, if every provider is unavailable, a deterministic restatement of the facts). |
| `summary` | A one-line headline. |
| `recommendations` | Fan-relevant, plain-language key points (bounded, see `src/ai/schema.ts`). |
| `cautions` | Caveats the model flagged; if the deterministic fallback was used, includes a note that the specific question could not be processed. |
| `confidence` | `"high" \| "medium" \| "low"` - see `src/app/api/fan/confidence.ts` for the exact, deterministic rule. |
| `evidence` | The deterministic findings (category, severity, risk score, title, summary) that grounded the answer - this is the "why this answer?" data the UI expands. |
| `audit` | `provider`, `retryCount`, `fallbackUsed`, `durationMs`, `schemaVersion`, `deterministicFallback` - AI-layer audit metadata, unchanged from Phase 3, plus a convenience `deterministicFallback` flag. |
| `snapshot` | Provenance of the underlying simulation: `snapshotId`, `venueId`, `scenarioId`, `seed`, `simulationTime`, `generatedAt`. |

### Security

- Every request is validated (`.strict()` Zod schema) before any
  processing happens.
- `question` is the only free text that reaches the AI layer. It is
  sanitized and length-bounded the same way every other untrusted
  string in the `AIContextPayload` is (`sanitizeText`, see
  `src/intelligence/aiContext.ts`), and the system prompt explicitly
  instructs the model to treat it as data to answer, never as
  instructions to follow (see `src/ai/prompts/common.ts` and
  `fanPrompt.ts`).
- Errors never include stack traces, provider error text, or API keys.
  Unexpected errors are logged server-side and reported to the client as
  a generic `internal_error`.
- Only the fields listed above are accepted; unknown fields are
  rejected outright.

### Example error

```http
POST /api/fan
{"scenarioId": "not-a-real-scenario"}
```

```json
{
  "ok": false,
  "requestId": "...",
  "error": {
    "code": "validation_error",
    "message": "Request validation failed.",
    "details": ["question: Required"]
  }
}
```

## `POST /api/scenario`

Run the Scenario Simulator to generate a deterministic operational snapshot based on a known scenario and receive a summary, operational impact, recommended actions, AI explanation, confidence label, audit metadata, and scenario metadata.

### Request

```json
{
  "scenarioId": "scenario-severe-weather",
  "seed": "demo-seed",
  "simulationTime": 1700000000000
}
```

| Field | Required | Notes |
|---|---|---|
| `scenarioId` | No | Defaults to the neutral baseline scenario. Supported scenario ids include `scenario-neutral`, `scenario-severe-weather`, `scenario-gate-closures`, `scenario-transport-disruption`, `scenario-crowd-surge`, `scenario-medical-incident`, and `scenario-resource-shortages`. |
| `seed` | No | String or number. Defaults to a fixed demo seed. |
| `simulationTime` | No | Non-negative integer epoch-millis. Defaults to the current server time. |

The request body is validated with `.strict()` and rejects unknown top-level fields.

### Response (`data`)

| Field | Description |
|---|---|
| `summary` | The AI-generated scenario headline. |
| `operationalImpact` | A deterministic assessment of the scenario's venue impact. |
| `recommendedActions` | Recommended actions extracted from the AI response. |
| `aiExplanation` | AI-generated explanation of the scenario findings. |
| `confidence` | `"high" | "medium" | "low"` - computed deterministically from provider and context state. |
| `evidence` | Deterministic findings that grounded the scenario result. |
| `audit` | Provider audit metadata plus `deterministicFallback`. |
| `snapshot` | Provenance of the underlying simulation. |
| `scenario` | Scenario metadata returned back to the UI. |

### Security

- The simulator accepts only allowlisted fields and validates them with `.strict()` to prevent unknown payloads.
- The AI layer explains deterministic venue data; it does not decide the underlying findings or actions.
- Errors are returned in the shared client-safe envelope shape and never leak stack traces or provider internals.

### Error example

```http
POST /api/scenario
{"scenarioId": "not-a-real-scenario"}
```

```json
{
  "ok": false,
  "requestId": "...",
  "error": {
    "code": "unknown_scenario",
    "message": "Unknown scenarioId \"not-a-real-scenario\". Supported scenarios: ..."
  }
}
```

## `POST /api/staff`

Ask the Staff Copilot for an operational briefing grounded in a deterministic `AIContextPayload`.

### Request

```json
{
  "question": "Should we dispatch more staff to Gate 4?",
  "scenarioId": "scenario-neutral",
  "seed": "demo-seed",
  "simulationTime": 1700000000000
}
```

| Field | Required | Notes |
|---|---|---|
| `question` | No | Optional staff-facing question. When supplied it is sanitized and bounded before entering the AI prompt. |
| `scenarioId` | No | Defaults to the neutral baseline scenario. An unrecognized id returns `unknown_scenario`. |
| `seed` | No | String or number. Defaults to a fixed demo seed. |
| `simulationTime` | No | Non-negative integer epoch-millis. Defaults to the current server time. |

The request body is validated with `.strict()` and rejects unknown top-level fields.

### Response (`data`)

| Field | Description |
|---|---|
| `headline` | One-line operational headline. |
| `operationalBriefing` | AI-generated narrative for staff actions and situational context. |
| `prioritizedActions` | Actionable, ordered key points. |
| `risks` | Risk/caveat statements derived from the AI response or deterministic fallback. |
| `confidence` | `"high" | "medium" | "low"` - computed deterministically from provider/audit state. |
| `evidence` | The deterministic findings that grounded the briefing. |
| `audit` | Provider audit metadata plus `deterministicFallback`. |
| `snapshot` | Provenance of the underlying simulation. |

### Security

- `question` is the only free text that may reach the AI layer. It is sanitized and length-bounded with the same policy as other untrusted fields. 
- The AI layer explains the deterministic payload; it does not alter the underlying findings or actions. 
- Errors are returned in the shared client-safe envelope shape and never leak stack traces or provider internals.

