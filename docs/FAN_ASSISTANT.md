# Fan Assistant (Milestone 1)

The first product surface built on the Phase 3 AI orchestrator: a
chat-style page at `/fan` where a fan can ask a free-text question and
get an answer grounded in the same deterministic operational data the
rest of the system already computes.

## Where it lives

| Path | Role |
|---|---|
| `src/app/fan/page.tsx` | Server component: page shell, metadata, header. |
| `src/app/fan/FanAssistant.tsx` | Client component: chat state, rendering, accessibility. |
| `src/app/fan/fanApiClient.ts` | Pure `fetch` wrapper for `POST /api/fan` - no React, independently testable. |
| `src/app/api/fan/` | The endpoint itself - see `docs/API.md`. |

## Flow

```
Fan types a question
  -> FanAssistant.tsx calls askFanAssistant()
  -> POST /api/fan (validated, see docs/API.md)
  -> deterministic snapshot -> intelligence report -> AIContextPayload
  -> AIOrchestrator.generate({ ..., question })
  -> AI provider (or deterministic fallback) explains the payload
  -> shaped FanApiResult
  -> rendered as a response card
```

The AI never chooses what the findings *are* - it only explains a
payload that deterministic Phase 1/2 code already produced. This is the
same invariant Phase 3 established; Milestone 1 adds a UI and an HTTP
boundary around it, not a new decision path.

## UX

- **Hero** - short explanation of what the assistant is and its limits.
- **Suggested questions** - one-tap starter questions for fans who don't
  know what to ask.
- **Chat interface** - scrollable history, a text input, a send button,
  per-turn loading and error states with **Retry**, and an empty state
  before the first question.
- **Response cards** - headline, plain-language answer, bounded list of
  recommendations, a confidence badge, and a timestamp.
- **"Why this answer?"** - an expandable section per response showing
  the deterministic findings (category, severity, title, summary) that
  grounded the answer, plus any cautions. Categories map directly to the
  Operational Intelligence risk categories: crowd density, gate
  congestion, incident severity, transport state, facility status, and
  staffing/resources. Internal system IDs, prompts, and provider
  internals are never shown - only the same sanitized, bounded fields
  the AI itself was given.

## Confidence

`"high" | "medium" | "low"`, computed deterministically (not
self-reported by the model) from the orchestrator's own audit metadata:
deterministic fallback -> `low`; a non-primary provider or truncated
findings -> `medium`; otherwise -> `high`. See
`src/app/api/fan/confidence.ts`.

## Accessibility

- All interactive elements (suggested questions, input, send, retry,
  the evidence disclosure) are native `<button>`/`<input>` elements,
  keyboard-operable with visible focus styles from the existing design
  system.
- The input has an associated (visually hidden) `<label>`; the chat
  transcript is a `role="log"` region with `aria-live="polite"` so new
  messages are announced without moving focus.
- The evidence disclosure uses `aria-expanded`/`aria-controls` on the
  toggle button.
- Errors are rendered with `role="alert"`.
- Layout is responsive (single-column, mobile-first) and uses the
  existing dark, high-contrast design system throughout - no separate
  light theme was introduced, consistent with the rest of the app.

## Security

See `docs/API.md#security` for the endpoint side. On the client:
`fanApiClient.ts` never trusts the response shape - it validates the
envelope before touching `data`, and every failure mode (network error,
non-JSON body, unexpected shape, server-reported error) renders the same
kind of in-chat error bubble with a **Retry** button, never a raw error
message from `fetch` or the server.

## Known limitation

If every AI provider is unavailable, the assistant falls back to a
deterministic restatement of the operational data (Phase 3's existing
final fallback) rather than a tailored answer to the specific question,
since that fallback path doesn't consult the AI layer at all. The UI
surfaces this as a `low` confidence badge plus an explicit caution
rather than silently presenting a mismatched answer.
