# StadiumOS AI

A GenAI-enhanced smart stadium and tournament operations platform, built
for **Hack2Skill's PromptWars Challenge 4: Smart Stadiums & Tournament
Operations** (FIFA World Cup 2026 context).

**All operational data in this project is simulated.** StadiumOS AI has no
connection to real FIFA operational systems, real emergency dispatch, or
live venue data. The venue itself ("Meridian Park Stadium") is entirely
fictional.

## Purpose

Deterministic engines resolve routing, risk, and resource decisions;
generative AI is used only to explain, summarize, and communicate - never
to decide. The application is designed to remain fully usable through its
deterministic core even if the AI provider is unavailable, slow, or
returns malformed output. See `docs/ARCHITECTURE.md` for the full
rationale.

## Current implementation status

- ✅ **Phase 0** - Repository bootstrap: Next.js App Router, TypeScript
  strict mode, Tailwind, ESLint, Vitest, CI, and a minimal accessible
  landing page.
- ✅ **Phase 1** - Domain model + deterministic simulation: typed domain
  entities, seed normalization, a seeded PRNG, a virtual simulation clock,
  one demonstration venue configuration, and deterministic
  `StadiumSnapshot` generation with a full test suite.
- ✅ **Phase 2** - Deterministic Operational Intelligence layer: six pure
  risk analyzers, a transparent bounded risk-scoring model, deterministic
  prioritization, a traceable recommendation engine, an
  `OperationalIntelligenceReport` orchestrator, and a bounded/sanitized
  `AIContextPayload` builder for the future AI layer. No LLM, AI API, or
  network integration yet. See `docs/ARCHITECTURE.md`.
- ✅ **Phase 3** - AI infrastructure: a provider registry (Mock, Gemini,
  OpenRouter), an `AIOrchestrator` with a 5-second timeout, exactly-once
  retry, and a deterministic (non-AI) final fallback, a Zod-validated
  structured response schema, and a three-audience prompt library (fan,
  staff, brief). The AI layer only explains/summarizes/translates the
  Phase 2 report - it never makes a decision. See `docs/ARCHITECTURE.md`.
- ✅ **Phase 4** - Command Center and Scenario Simulator: `POST /api/command`, `POST /api/scenario`, `src/app/command`, `src/app/scenario`, service layers, schema, confidence helpers, client APIs, and documentation.
- ✅ **Milestone 3** - Command Center: `POST /api/command`, `src/app/command`, service layer, schema, confidence helper, client API, and documentation.
- ✅ **Milestone 4** - Scenario Simulator: `POST /api/scenario`, `src/app/scenario`, service layer, schema, confidence helper, client API, and documentation.
- ✅ **Milestone 1** - Fan Assistant: shared API infrastructure (`src/app/api/_lib`),
  a validated `POST /api/fan` endpoint, and an accessible `/fan` chat UI.
  Fans can ask a free-text question and get an answer grounded entirely in
  the same deterministic `AIContextPayload` the Phase 3 orchestrator
  already produces, with a visible "Why this answer?" evidence trail. See
  `docs/FAN_ASSISTANT.md` and `docs/API.md`.
- ✅ **Milestone 2** - Staff Copilot: shared API infrastructure reused,
  a validated `POST /api/staff` endpoint, and an accessible `/staff`
  briefing UI. Staff can request an optional operational question and receive
  actionable briefings grounded in deterministic venue data. See
  `docs/STAFF_COPILOT.md` and `docs/API.md`.

## Local development

```bash
npm install
npm run dev
```

Then open http://localhost:3000. No environment variables are required
for Phase 0/1 (see `.env.example`).

## Available scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Start the Next.js dev server |
| `npm run build` | Production build |
| `npm run start` | Run the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run test` | Vitest, watch mode |
| `npm run test:run` | Vitest, single run |
| `npm run test:coverage` | Vitest with v8 coverage |

## Repository constraints

- Public GitHub repository, single `main` branch, kept under 10 MB.
- No user authentication, payments, production database, real FIFA
  integrations, real emergency dispatch, or autonomous safety-critical
  actions, in this or any later phase (see `docs/ARCHITECTURE.md` for the
  full non-goals list).
- Development preserves a meaningful incremental commit history.

## Documentation

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) - Phase 0-3 architecture,
  the deterministic simulation design, the Operational Intelligence layer,
  the AI orchestration layer, and the invariant-enforcement strategy.
- [`docs/TESTING.md`](docs/TESTING.md) - test suite layout, the
  determinism contract, and how this suite was verified in an
  offline/no-network authoring environment.
- [`docs/AI_TRUST_BOUNDARIES.md`](docs/AI_TRUST_BOUNDARIES.md) - what the
  AI layer is and is not trusted to do, how untrusted data and secrets
  are handled, and the failure-handling/fallback contract in detail.
- [`docs/API.md`](docs/API.md) - the shared API infrastructure and the
  `POST /api/fan` contract.
- [`docs/FAN_ASSISTANT.md`](docs/FAN_ASSISTANT.md) - the `/fan` product
  surface: UX, evidence model, accessibility, and security notes.

## Local AI development

Phase 3 works with zero configuration: with no API keys set, every
`AIOrchestrator.generate()` call falls back through Mock and finally to a
deterministic, non-AI explanation - there's always a usable response. To
exercise the real Gemini or OpenRouter providers, copy `.env.example` to
`.env.local` and fill in `GEMINI_API_KEY` and/or `OPENROUTER_API_KEY`. Set
`AI_PRIMARY_PROVIDER` to `gemini` (default), `openrouter`, or `mock` to
choose which provider product surfaces like the Fan Assistant try first.
See `docs/AI_TRUST_BOUNDARIES.md` for the full failure-handling contract.

## Roadmap

| Phase | Scope | Status |
|---|---|---|
| 0 | Repository bootstrap | Complete |
| 1 | Domain model + deterministic simulation | Complete |
| 2 | Deterministic Operational Intelligence layer | Complete |
| 3 | AI orchestration (provider registry, orchestrator, prompts, schema) | Complete |
| Milestone 1 | Fan Assistant (API + UI) | Complete |
| Milestone 2 | Staff Copilot (API + UI) | Complete |
| Milestone 3 | Command Center (API + UI) | Complete |
| Milestone 4 | Scenario Simulator (API + UI) | Complete |

## License

MIT - see [`LICENSE`](LICENSE).
