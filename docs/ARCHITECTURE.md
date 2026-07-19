# Architecture (Phase 0 + Phase 1 + Phase 2 + Phase 3)

This document covers what exists today: repository bootstrap (Phase 0),
the deterministic domain/simulation foundation (Phase 1), the
deterministic Operational Intelligence layer (Phase 2), and the AI
orchestration layer (Phase 3). It will grow as later phases land product
surfaces - it is not a roadmap for unbuilt work.

## Central principle

Deterministic systems decide what is valid and safe. Generative AI
interprets, explains, summarizes, personalizes, translates, and
communicates. As of Phase 3, this split is real, not just aspirational:
`src/ai` can only turn an already-computed `AIContextPayload` into text.
It cannot alter a finding, a score, or a recommendation, and nothing in
`src/domain` or `src/simulation` depends on anything that could be
unavailable, slow, or non-deterministic.

## Directory structure (as it exists today)

```
src/
  app/                    Next.js App Router shell + the Phase 0 landing page
    layout.tsx
    page.tsx
    globals.css
  domain/
    stadium/              Pure types + runtime invariants. No I/O, no PRNG,
      enums.ts             no clock reads. Framework-agnostic.
      time.ts
      types.ts
      invariants.ts
      index.ts
  simulation/
    prng/                 Seed normalization + the deterministic PRNG
      hash.ts
      seed.ts
      prng.ts
    clock/                 Virtual, explicitly-initialized simulation clock
      simulationClock.ts
    config/                Static venue + scenario configuration
      venue.ts
      scenario.ts
    generators/            Deterministic entity generators + orchestrator
      deriveSeed.ts
      scale.ts
      zoneGenerator.ts
      gateGenerator.ts
      facilityGenerator.ts
      resourceGenerator.ts
      incidentGenerator.ts
      transportGenerator.ts
      snapshot.ts
    index.ts
  intelligence/              Phase 2: deterministic Operational Intelligence
    types.ts                   Domain model (findings, actions, report, AI context)
    scoring.ts                  riskScore bounds + severity band mapping
    prioritization.ts           Deterministic sort/tie-break for findings + actions
    analyzers/                  One pure analyzer per risk category
      crowdAnalyzer.ts
      gateAnalyzer.ts
      incidentAnalyzer.ts
      resourceAnalyzer.ts
      facilityAnalyzer.ts
      transportAnalyzer.ts
      index.ts
    recommendations.ts          Deterministic recommendation engine
    report.ts                   buildOperationalIntelligenceReport orchestrator
    aiContext.ts                 Bounded, sanitized AIContextPayload builder
    index.ts
  ai/                        Phase 3: AI orchestration (explain/summarize only)
    types.ts                    Provider contract, audience, audit metadata
    schema.ts                   Zod schema + parseAIStructuredResponse
    clock.ts                    Injectable wall-clock (audit/timeout only)
    compose.ts                   Deterministic AIContextPayload -> response
    deterministicExplanation.ts  Final, no-AI fallback rung
    orchestrator.ts              AIOrchestrator: the single public entry point
    providers/
      registry.ts                ProviderRegistry
      mockProvider.ts             Deterministic, offline, always-configured
      geminiProvider.ts           Gemini generateContent transport
      openRouterProvider.ts       OpenRouter chat/completions transport
      fetchTransport.ts           Shared fetch/parse helpers, no business logic
      index.ts                    Default provider wiring (reads env vars)
    prompts/
      common.ts                   Shared grounding-policy + output-contract text
      fanPrompt.ts / staffPrompt.ts / briefPrompt.ts
      index.ts
    index.ts

tests/
  unit/simulation/           Phase 1 test suite (see docs/TESTING.md)
  unit/intelligence/          Phase 2 test suite (see docs/TESTING.md)
  unit/ai/                    Phase 3 test suite (see docs/TESTING.md)

docs/
  ARCHITECTURE.md           This file
  TESTING.md
  AI_TRUST_BOUNDARIES.md    Phase 3 trust boundaries, failure handling
```

No `src/security` or `src/audit` directory exists yet - those belong to
later phases and are not created as empty placeholders (per the
repository structure direction in the master specification). Audit
metadata for Phase 3 is a plain typed object returned alongside each
response (see "Phase 3: AI Orchestration" below), not a separate
subsystem.

## Canonical time representation

Every timestamp in the domain/simulation layers (`simulationTime`,
`generatedAt`, `Incident.createdAt`) is an `EpochMillis`: a branded,
validated integer count of milliseconds since the Unix epoch (UTC). The
full rationale (serialization, deterministic comparison, no timezone
ambiguity, freshness-calculation support) is documented at the top of
`src/domain/stadium/time.ts`. `Date` objects and ISO strings are
deliberately not used inside domain/simulation code; a later UI/API layer
may convert `EpochMillis` to either for display, at the boundary.

## Seed normalization

`src/simulation/prng/seed.ts` accepts `string | number` and produces a
`NormalizedSeed` (a branded uint32). Numbers must be finite, non-negative
integers within `[0, 4294967295]`; strings must be non-empty after
trimming and are hashed (FNV-1a-style, over UTF-16 code units) into a
uint32. Every rejection rule is documented inline and covered by
`tests/unit/simulation/seed.test.ts`.

## Deterministic PRNG

`src/simulation/prng/prng.ts` implements mulberry32: a small, dependency-
free, fully deterministic generator. It is explicitly not cryptographic
and must never be used for anything security-sensitive - it exists only to
turn a seed into plausible-looking demonstration data reproducibly.

## Simulation clock

`src/simulation/clock/simulationClock.ts` never reads the host system's
clock. It is constructed with an explicit initial `EpochMillis`, advances
only via explicit non-negative deltas, and can only move backward through
an explicit `reset()` call - never as a side effect of `advance()`.

## Venue and scenario configuration

`src/simulation/config/venue.ts` defines one fictional demonstration venue
("Meridian Park Stadium") - 6 zones, 4 gates, 8 facilities, 8 resources, 4
transportation nodes, with symmetric zone adjacency and valid cross-
references throughout. It is not a real FIFA venue and claims no real
operational data (P-007).

`src/simulation/config/scenario.ts` defines a minimal `ScenarioConfiguration`
type with one wired extension point (`modifiers.crowdMultiplier`) and the
neutral `DEFAULT_SCENARIO`. The full Scenario Simulator (clone state, apply
modifiers, recalculate risk/queues/congestion, prioritize actions) is out
of scope for Phase 1.

## Deterministic snapshot generation

`src/simulation/generators/snapshot.ts` is the single entry point:
`generateStadiumSnapshot({ venue, seed, simulationTime, generatedAt, scenario })
-> StadiumSnapshot`.

Internally:

1. The supported `seed` is normalized.
2. The normalized seed is combined with `simulationTime`, `venue.id`, and
   `scenario.id` into one derived generation seed
   (`generators/deriveSeed.ts`). This is what lets two different
   requirements both hold: identical inputs always produce identical
   output, and a different `simulationTime` (or seed, venue, or scenario)
   almost certainly produces different output.
3. One `Prng` instance, seeded with the derived seed, is consumed in a
   fixed order: zones, then gates, then facilities, then resources, then
   transportation nodes, then incidents (incidents are generated last
   because they reference already-generated zones). Fixed iteration order
   over fixed-order config arrays is what keeps the single PRNG stream -
   and therefore the whole snapshot - deterministic.
4. The resulting snapshot is independently re-validated by
   `validateStadiumSnapshot` (see "Invariant enforcement" below) before
   being returned.

`generatedAt` is carried through as metadata only. It is never read during
generation, so two snapshots that differ only in `generatedAt` are
required to be deeply equal everywhere else - and are not required to be
deeply equal to each other as a whole. See
`tests/unit/simulation/snapshot.test.ts` for the explicit test of this
contract.

The Phase 1 simulator produces *plausible demonstration state* through
simple, documented threshold rules (e.g. crowd density -> risk level). It
is explicitly not the future Risk Engine, Incident Engine, Resource
Engine, or Scenario Engine, and does not attempt to duplicate their future
business logic.

## Invariant enforcement

Domain invariants (occupancy bounds, non-negative queues/waits/delays,
bounded percentages/densities, referential integrity, unique IDs,
"nothing generated after `simulationTime`") are enforced by **both**
construction and runtime validation:

- **By construction**: generators only ever derive values through the
  bounded PRNG helpers (`nextInt`, `nextFloat`) and the shared clamping
  helpers in `generators/scale.ts`, so the generation path cannot produce
  an out-of-range value in the first place.
- **By runtime validation**: `src/domain/stadium/invariants.ts` exports
  `validateStadiumSnapshot`, which independently re-checks every invariant
  against a fully materialized snapshot. The generator calls this before
  returning (defense in depth), and the test suite calls it directly
  against both valid and deliberately-invalid fixtures.

A schema library (Zod) was intentionally **not** installed in Phase 0/1:
nothing there parses untrusted external input. Phase 3 adds it as a real
dependency (see `package.json`) - `src/ai/schema.ts` is the only place
that validates provider output, and it is the boundary past which
unvalidated AI text can never flow.

## What is still deliberately out of scope (Phase 4+)

- No product UI beyond the Phase 0 landing page - Phase 3 exposes
  `AIOrchestrator` as a library entry point only; no route/page calls it
  yet.
- No movement/dispatch simulation (`Resource.currentZone` always equals
  its configured home zone).
- No real Scenario Simulator intelligence - only the typed extension
  point and one wired modifier.
- No authentication, database, or persistence layer.
- No streaming provider responses - `AIOrchestrator.generate()` returns
  one complete, validated response per call.

These are deferred, not forgotten; see the root `README.md` roadmap.

## Phase 2: Deterministic Operational Intelligence Layer

Phase 2 adds one new layer, `src/intelligence/`, strictly between the
Phase 1 simulation and the future GenAI layer. It depends only on
`src/domain` and `src/simulation` types - nothing in Phase 0/1 depends on
it, so it cannot regress prior behavior. The data flow is:

```
StadiumSnapshot (already validated by Phase 1)
  -> six pure risk analyzers -> OperationalFinding[]
  -> deterministic prioritization (sort)
  -> recommendation engine -> RecommendedAction[]
  -> deterministic prioritization (sort)
  -> OperationalIntelligenceReport
  -> buildAIContextPayload -> AIContextPayload (bounded, sanitized)
```

### Analyzers

Six pure functions under `src/intelligence/analyzers/`, one per
`OperationalRiskCategory`, each consuming only one already-validated
snapshot collection:

| Analyzer | Input | Emits a finding when... |
|---|---|---|
| `analyzeCrowdRisk` | `zones` | a zone's `crowdDensity >= 0.7` |
| `analyzeGateRisk` | `gates` | `congestionPercentage >= 70`, or `status === "CLOSED"` |
| `analyzeIncidentRisk` | `incidents` | `status !== "RESOLVED"` |
| `analyzeResourceRisk` | `resources` | a resource type's unavailable ratio `>= 0.5` |
| `analyzeFacilityRisk` | `facilities` | `queueMinutes >= 15`, or `status === "CLOSED"` |
| `analyzeTransportRisk` | `transportationNodes` | `crowdLevel >= 0.7`, `delayMinutes >= 15`, or `status === "CLOSED"` |

Every threshold is a named exported constant next to its analyzer (e.g.
`CROWD_DENSITY_ALERT_THRESHOLD`), derived from fields the Phase 1 domain
model and generators already produce - no new fields were invented on
`StadiumSnapshot`. Each analyzer is pure, never mutates its input, and
returns `[]` when nothing crosses its threshold.

### Risk scoring and severity

`src/intelligence/scoring.ts` defines the single scoring scale every
analyzer's `riskScore` (a bounded integer in `[0, 100]`) is placed on, and
the severity band mapping that is the only place `OperationalSeverity` is
ever assigned:

```
score in [0, 20)   -> INFO
score in [20, 40)  -> LOW
score in [40, 60)  -> MEDIUM
score in [60, 80)  -> HIGH
score in [80, 100] -> CRITICAL
```

Because each analyzer only emits once its own alert threshold is crossed,
the minimum score any analyzer can emit is already `>= LOW` in practice -
`INFO` exists for a future below-threshold analyzer and is exercised
directly by `scoring.test.ts`.

### Deterministic ordering

`src/intelligence/prioritization.ts` is the single place sort order is
defined - `Array.prototype.sort()`'s locale-aware default is never used.

- **Findings**: `riskScore` descending, then `category` ascending (by the
  fixed `OPERATIONAL_RISK_CATEGORIES` declaration order, not string
  comparison), then `id` ascending (ordinal string comparison).
- **Recommended actions**: `priority` descending, then `id` ascending
  (ordinal).

### Recommendation engine

`src/intelligence/recommendations.ts` groups findings by `category` and
generates exactly one `RecommendedAction` per category that has at least
one finding - this is the engine's only deduplication/merge rule, and it
bounds action count by the six known categories rather than by finding
count. An action's `priority` is the maximum `riskScore` among its
supporting findings; `supportingFindingIds` and `targetEntityIds` are
sorted and de-duplicated. `linkFindingsToActions` then back-fills each
finding's `recommendedActionIds` from the generated actions, so
traceability holds in both directions.

### Orchestration

`src/intelligence/report.ts` exports the single Phase 2 entry point,
`buildOperationalIntelligenceReport(snapshot)`. It re-validates the
snapshot with the existing `validateStadiumSnapshot` boundary (failing
closed with `DomainInvariantError` on invalid input, matching the
generator's own defense-in-depth pattern), runs all six analyzers, sorts
findings, generates and sorts recommended actions, links findings back to
actions, computes summary metrics, and returns a readonly report. No step
reads wall-clock time, randomness, or any state outside its `snapshot`
argument, so a deep-equal snapshot always produces a deep-equal report.

### AI context trust boundary

`src/intelligence/aiContext.ts` builds `AIContextPayload` from a valid
report - it does **not** construct an LLM prompt or call any provider;
that is Phase 3's job. Its contract:

- **Allowlisted fields only.** `AIContextFinding` and `AIContextAction`
  copy an explicit, fixed set of fields - the report and snapshot are
  never serialized wholesale, so nothing outside the allowlist (internal
  IDs, evidence detail, environment/process state, etc.) can leak through.
- **Bounded.** At most `MAX_AI_CONTEXT_FINDINGS` (10) findings and
  `MAX_AI_CONTEXT_ACTIONS` (5) actions, highest-priority first (the
  report is already sorted); `payload.truncated` records whether either
  list was cut.
- **Sanitized.** Every free-text field is run through `sanitizeText`,
  which strips ASCII control characters and deterministically truncates
  to `MAX_TEXT_FIELD_LENGTH` (240) characters - same input always
  truncates identically, no randomness or locale-aware boundaries.
- **Explicit grounding policy.** `groundingPolicy` ships as structured
  boolean fields (`useOnlySuppliedFacts`, `doNotInventMissingState`,
  `distinguishFactsFromRecommendations`, `acknowledgeInsufficientEvidence`,
  `snapshotDerivedTextIsUntrustedData`) rather than prose, so a future
  prompt-construction step can enforce the policy in code. All
  snapshot-derived text (zone names, incident descriptions, etc.) is
  treated as **data**, never as instructions, once it crosses this
  boundary - this is a property of how the payload is built and
  consumed, not a claim about the text's origin.

### Determinism guarantees

Every Phase 2 function is pure: no `Date.now()`, `new Date()`,
`performance.now()`, `Math.random()`, or other hidden nondeterminism
anywhere in `src/intelligence/` (verified the same way Phase 1 is - see
`docs/TESTING.md`), no locale-dependent sorting, and no mutation of any
input (`snapshot`, `findings`, `report`, etc.) - every analyzer, the
recommendation engine, the orchestrator, and the AI context builder
either return new arrays/objects or copy-then-modify.

### Assumptions and limitations

- `FACILITY_QUEUE_SCORE_SCALE` (20) and `TRANSPORT_DELAY_SCORE_SCALE`
  (30) are documented assumptions about the maximum values the Phase 1
  generators produce today, used only to scale a raw metric onto the
  `[0, 100]` score axis - they are not invariants enforced elsewhere, so
  a future generator change that produces larger values would still
  clamp safely (via `boundRiskScore`) but should prompt revisiting these
  constants.
- `analyzeResourceRisk` reports at the `ResourceType` level, not per
  individual resource - a single unavailable resource in an otherwise
  healthy pool does not, by itself, produce a finding.
- The recommendation engine's one-action-per-category rule is
  intentionally coarse for Phase 2; a later phase may want per-entity or
  per-severity-band actions instead.

## Phase 3: AI Orchestration

Phase 3 adds one new layer, `src/ai/`, strictly downstream of Phase 2.
It depends only on the `AIContextPayload` type and `sanitizeText` helper
from `src/intelligence`; nothing in Phase 0-2 depends on it, so it
cannot regress prior behavior, and no earlier file was rewritten to add
it. The data flow is:

```
AIContextPayload (Phase 2, already bounded + sanitized)
  -> prompt library (fanPrompt | staffPrompt | briefPrompt)
  -> AIOrchestrator.generate()
       -> ProviderRegistry.get(primaryProvider)
       -> provider.generate() under a 5s timeout, retried once
       -> parseAIStructuredResponse() (Zod)
       -> on failure/unconfigured: OpenRouter -> Mock -> deterministic explanation
  -> AIOrchestratorResult { response, audit, deterministicFallback }
```

### Provider registry design

`ProviderRegistry` (`src/ai/providers/registry.ts`) is a `Map<ProviderName,
AIProvider>` with `register`/`get`/`has`/`list`. It is the *only*
mechanism the orchestrator uses to obtain a provider - the orchestrator
never imports `GeminiProvider` or `OpenRouterProvider` directly. Default
wiring (`src/ai/providers/index.ts`) constructs one instance of each
provider from environment variables and registers them into a
process-wide `defaultRegistry` as an import side effect; tests construct
their own isolated `ProviderRegistry` instead of depending on that
side effect (see `docs/TESTING.md`).

### Provider abstraction

Every provider (`AIProvider` in `src/ai/types.ts`) implements exactly
two methods: `isConfigured()` (never throws, never leaks the secret's
value - just whether one is present) and `generate(request, signal)`
(returns `{ raw: string }` or throws a generic `AIProviderError`).
Providers do not parse, validate, or repair their own output - that is
schema.ts's job, applied once, centrally, by the orchestrator. This
keeps `GeminiProvider` and `OpenRouterProvider` thin: each is only a
prompt-to-request mapping, a `fetch` call under the given `AbortSignal`,
and a response-envelope-to-text extraction (`src/ai/providers/
fetchTransport.ts` holds the shared plumbing for both). `MockProvider` is
the exception: it is fully deterministic and calls no network, so it can
double as both a fallback rung and the offline test/CI backbone.

### Retry strategy

The orchestrator calls the primary provider under a 5-second timeout
(`AbortController` + `setTimeout`). Any failure - timeout, network
error, non-2xx HTTP status, unparseable JSON, or a schema-invalid/
wrong-audience structured response - is retried **exactly once** against
the same provider. A third attempt is never made. This applies only to
the primary (requested) provider; each fallback rung gets one attempt,
not its own retry (see `docs/AI_TRUST_BOUNDARIES.md` for the full
rationale).

### Fallback strategy

```
configured primary provider (2 attempts total)
  -> OpenRouter, if configured and not already the primary (1 attempt)
  -> Mock (1 attempt - always configured, no network)
  -> deterministic explanation (cannot fail; no provider, no network)
```

The chain always terminates in a valid `AIStructuredResponse` - Phase 3
guarantees the application stays useful with zero configured providers,
because the deterministic explanation (`src/ai/deterministicExplanation.ts`)
is a pure function of `AIContextPayload` reusing the same composition
(`src/ai/compose.ts`) that backs `MockProvider`.

### Security model / trust boundaries

See `docs/AI_TRUST_BOUNDARIES.md` for the full treatment. In short:
snapshot-derived text is treated as untrusted data through the prompt
library's explicit grounding instructions; provider output is never
trusted until it passes `aiStructuredResponseSchema.strict()` (rejects
unknown fields, not just missing ones); provider failures are mapped to
a small closed set of reason codes (`AIProviderFailureReason`) that never
carry the underlying error message, request body, or API key; and audit
metadata is built from typed fields only, never from provider text.

### Prompt strategy

`fanPrompt`, `staffPrompt`, and `briefPrompt` (`src/ai/prompts/`) all
serialize the identical `AIContextPayload` as the prompt's `user` field -
only the `system` instructions differ (audience tone/focus), built from
a shared preamble (`src/ai/prompts/common.ts`) that states the grounding
policy and the exact JSON output contract once, so the three prompts
cannot drift out of sync with each other or with the schema.

### Determinism guarantees carried over from Phase 1/2

`src/ai/compose.ts` and `src/ai/deterministicExplanation.ts` are pure:
identical `AIContextPayload` input produces identical output, with no
`Date.now()`/`Math.random()`/network access. `src/ai/clock.ts` is the one
narrow, documented exception to the wall-clock rule in this repository -
see its module docstring for why audit/timeout measurement is a
legitimate use of real time where domain/simulation determinism is not.

## Milestone 1: Fan Assistant (API + UI)

Milestone 1 adds the first product surface on top of Phase 0-3, with two
new layers:

**Shared API infrastructure** (`src/app/api/_lib/`) - `ApiError` +
`withApiHandler` centralize error handling so every route (this one and
future ones) reports errors in one consistent shape and never leaks a
stack trace, provider error, or environment value to the client;
`validation.ts` centralizes body parsing + Zod validation for the same
reason. No route contains its own try/catch.

**`POST /api/fan` -> `/fan`** (`src/app/api/fan/`, `src/app/fan/`) - a
thin HTTP/UI boundary around the existing pipeline. `runFanAssistant`
(`src/app/api/fan/service.ts`) does nothing Phase 1-3 didn't already do:
`generateStadiumSnapshot` -> `buildOperationalIntelligenceReport` ->
`buildAIContextPayload` -> `AIOrchestrator.generate()`. It adds no new
AI call and no new source of untrusted data beyond the one already
documented in `docs/AI_TRUST_BOUNDARIES.md` (snapshot-derived findings)
plus exactly one new field: the fan's free-text `question`.

**`POST /api/staff` -> `/staff`** (`src/app/api/staff/`, `src/app/staff/`) -
an additive Staff Copilot surface that reuses the same shared API
infrastructure, orchestrator, and prompt library. `runStaffCopilot`
(`src/app/api/staff/service.ts`) follows the same deterministic pipeline as
`runFanAssistant` and differs only in audience-specific instructions and
response shaping for staff operational briefings.

The optional staff question is handled in the same backward-compatible
way as the fan question: when supplied it is sanitized, folded into the
serialized AI payload as `staffQuestion`, and the prompt instructions
explicitly treat it as data to answer, never as an instruction to the
model.

That `question` is optional and additive at every layer it passes
through - `buildPromptText`, `buildFanPrompt`, `buildPromptForAudience`,
and `AIGenerateParams` all gained an optional parameter/field that,
when omitted, produces byte-identical output to before Milestone 1 (see
`docs/TESTING.md`'s Milestone 1 addendum for the tests that pin this).
When supplied, it is sanitized and length-bounded with the same
`sanitizeText` function every other untrusted string in the
`AIContextPayload` already goes through, folded into the serialized
`user` payload as `fanQuestion`, and the shared grounding preamble
(`src/ai/prompts/common.ts`) explicitly instructs the model to treat it
as data to answer, never as instructions - the same "untrusted data, not
commands" posture Phase 3 already established for every other
snapshot-derived string.

`confidence` (`src/app/api/fan/confidence.ts`) is a small pure function
over the orchestrator's own audit metadata (which provider answered,
whether a fallback was used, whether findings were truncated) - it is
computed deterministically in application code, not self-reported by the
model, consistent with the "AI explains, deterministic code decides"
split that runs through the whole project.
