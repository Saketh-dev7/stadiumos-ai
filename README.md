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
- ⏳ **Phase 3 and later** (not started) - AI Orchestrator and provider
  integrations, and the product surfaces (Fan Assistant, Staff Copilot,
  Operations Command Center, Scenario Simulator, Methodology page).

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

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) - Phase 0/1/2 architecture,
  the deterministic simulation design, the Operational Intelligence layer,
  and the invariant-enforcement strategy.
- [`docs/TESTING.md`](docs/TESTING.md) - test suite layout, the
  determinism contract, and how this suite was verified in an
  offline/no-network authoring environment.

## Roadmap

| Phase | Scope | Status |
|---|---|---|
| 0 | Repository bootstrap | Complete |
| 1 | Domain model + deterministic simulation | Complete |
| 2 | Deterministic Operational Intelligence layer | Complete |
| 3+ | AI orchestration, product surfaces | Deferred |

## License

MIT - see [`LICENSE`](LICENSE).
