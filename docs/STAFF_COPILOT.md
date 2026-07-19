# Staff Copilot (Milestone 2)

The Staff Copilot is the second operational product surface built on top of
StadiumOS AI’s deterministic simulation and Phase 3 AI orchestration layer.
It provides on-site operations staff with a concise briefing, prioritized
actions, and risk summaries grounded entirely in simulated venue data.

## Where it lives

| Path | Role |
|---|---|
| `src/app/staff/page.tsx` | Server component: page shell, metadata, header |
| `src/app/staff/StaffCopilot.tsx` | Client component: chat state, rendering, evidence UX |
| `src/app/staff/staffApiClient.ts` | Pure `fetch` wrapper for `POST /api/staff` |
| `src/app/api/staff/` | The endpoint itself and its service layer |

## Flow

```
Staff types an optional question
  -> StaffCopilot.tsx calls askStaffCopilot()
  -> POST /api/staff (validated, see docs/API.md)
  -> deterministic snapshot -> intelligence report -> AIContextPayload
  -> AIOrchestrator.generate({ audience: "staff", question })
  -> shaped StaffApiResult
  -> rendered as briefing with evidence
```

## Response contract

The Staff Copilot returns the following fields in `data`:

- `headline` - a one-line operational headline.
- `operationalBriefing` - the AI-generated narrative describing what staff need to know.
- `prioritizedActions` - actionable key points ordered by operational priority.
- `risks` - risk or caveat statements derived from AI cautions or deterministic fallback.
- `confidence` - high/medium/low, computed deterministically from provider and context state.
- `evidence` - the deterministic findings that grounded the briefing.
- `audit` - provider audit metadata plus `deterministicFallback`.
- `snapshot` - snapshot provenance for observability.

## Security and trust

- `POST /api/staff` accepts only the allowlisted fields in `src/app/api/staff/schema.ts`.
- The optional `question` text is sanitized and length-bounded the same way every other
  untrusted field is handled in the AI context.
- The AI layer never decides the operational findings or actions; it only explains the
  bounded `AIContextPayload` produced by deterministic Phase 1/2 code.
- If every provider is unavailable, the platform falls back to a deterministic explanation,
  which the client surfaces with a `low` confidence signal.

## UI

The Staff Copilot UI is a simple staff-facing briefing pane with:

- suggested staff questions to start a request.
- a scrollable log of requests and briefings.
- a line input for optional custom questions.
- expanded evidence sections showing findings and risk caveats.
- a deterministic confidence badge that is not self-reported by the model.

## Testing

The Staff Copilot is covered by unit tests for:

- request schema validation
- the service layer and scenario resolution
- the route handler end-to-end with real orchestrator fallback behavior
- the client fetch wrapper’s success and error envelopes
- prompt serialization of optional staff questions
