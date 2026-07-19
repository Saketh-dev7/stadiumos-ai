# Testing (Phase 0 + Phase 1 + Phase 2 + Phase 3)

## Principle

Tests are developed alongside implementation, prioritizing decision
boundaries, safety/domain invariants, deterministic reproducibility,
invalid-input behavior, and AI failure/malformed-output handling. Tests
assert behavior and invariants - not implementation trivia - and are not
padded to inflate a coverage number.

## Running the suite

```bash
npm run test          # watch mode
npm run test:run      # single run
npm run test:coverage # single run with v8 coverage
```

Coverage is configured in `vitest.config.ts`, scoped to
`src/domain/**/*.ts`, `src/simulation/**/*.ts`, `src/intelligence/**/*.ts`,
and `src/ai/**/*.ts` (barrel `index.ts` files excluded), with thresholds
of 90% lines/statements/functions and 85% branches.

## Suite layout

| File | Covers |
|---|---|
| `tests/unit/simulation/seed.test.ts` | Seed normalization: supported numeric/string input, every rejection rule (NaN, Infinity, non-integer, negative, out-of-range, empty/whitespace string, unsupported type), case sensitivity, whitespace trimming, hex rendering. |
| `tests/unit/simulation/prng.test.ts` | PRNG reproducibility (same seed -> same sequence), differentiation (different seed -> different sequence), and documented bounds for `next`, `nextInt`, `nextFloat`, `pick`, `nextBoolean`, plus their invalid-argument rejections. |
| `tests/unit/simulation/clock.test.ts` | Explicit initialization, deterministic `advance()`, rejection of negative/non-integer/non-finite deltas, and the explicit, sanctioned `reset()` path for moving time backward. |
| `tests/unit/simulation/snapshot.test.ts` | The full determinism contract (identical inputs -> deeply equal output; different seed/time -> different output; `generatedAt` is metadata-only; scenario key-order invariance; snapshot ID determinism), every domain invariant across a spread of seeds, referential integrity, unique IDs, and no-mutation-of-inputs. |
| `tests/unit/simulation/noWallClock.test.ts` | Static verification that no file under `src/domain` or `src/simulation` contains `Math.random()`, `Date.now()`, a no-argument `new Date()`, `performance.now()`, or `process.uptime()`. |
| `tests/unit/intelligence/scoring.test.ts` | `boundRiskScore` rounding/clamping/rejection, and every `severityFromScore` band boundary. |
| `tests/unit/intelligence/prioritization.test.ts` | Findings/actions sort order, every documented tie-break level, no-mutation, and repeated-call stability. |
| `tests/unit/intelligence/recommendations.test.ts` | One-action-per-category generation, traceability, deterministic ids/ordering, no-mutation. |
| `tests/unit/intelligence/report.test.ts` | Valid-snapshot report construction, invalid-snapshot rejection (`DomainInvariantError`), all six analyzer categories represented, determinism, no-mutation, sort order, finding-to-action traceability, summary metric consistency. |
| `tests/unit/intelligence/aiContext.test.ts` | `sanitizeText` control-character stripping and deterministic truncation, allowlisted-fields-only, finding/action count limits, text length limits, fixed grounding policy, no non-allowlisted data leakage, determinism, no-mutation. |
| `tests/unit/intelligence/analyzers/*.test.ts` | Per analyzer (crowd, gate, incident, resource, facility, transport): no finding below threshold, finding at the exact threshold boundary, finding above threshold, correct severity/score/evidence, deterministic ids, no-mutation. |
| `tests/unit/ai/schema.test.ts` | `parseAIStructuredResponse`: valid response, invalid JSON, missing field, unexpected field, malformed audience/schemaVersion, empty `keyPoints`, over-length `headline`, non-string array entry, empty `cautions` allowed, too many `cautions`. |
| `tests/unit/ai/compose.test.ts` | `composeStructuredResponse`: determinism for identical input, schema-validity for every audience/source, audience tagging, deterministic-only caution, per-audience output difference, zero-findings caution, length bounds hold even with adversarially long titles. |
| `tests/unit/ai/deterministicExplanation.test.ts` | The final fallback rung: schema-valid with no provider/network, deterministic, flags itself as AI-unavailable. |
| `tests/unit/ai/providers/registry.test.ts` | Lookup by name, listing, re-registration replaces the previous instance, independent registries stay isolated. |
| `tests/unit/ai/providers/mockProvider.test.ts` | Always configured, deterministic per input, differs per audience, schema-valid output, never calls `fetch`, rejects a malformed prompt payload. |
| `tests/unit/ai/providers/geminiProvider.test.ts` | Configured/unconfigured, no fetch call when unconfigured, candidate-text extraction, configurable model, timeout/network/http/invalid-JSON error mapping, no secret/response-body leakage in thrown errors. |
| `tests/unit/ai/providers/openRouterProvider.test.ts` | Same coverage as Gemini, plus bearer-token auth and configurable model selection. |
| `tests/unit/ai/prompts/prompts.test.ts` | All three prompts serialize the identical `AIContextPayload`; distinct system instructions per audience; every prompt states the untrusted-data/no-instruction-following policy and the JSON output contract; `buildPromptForAudience` dispatches correctly. |
| `tests/unit/ai/orchestrator.test.ts` | First-try success, exactly-one retry then success, never a third attempt, fallback to OpenRouter/Mock/deterministic in order, no double-dip when the primary *is* OpenRouter, skip-not-retry when primary is unconfigured, timeout-as-failure, malformed-JSON-as-failure, schema-invalid-as-failure, extra-field-as-failure, wrong-audience-as-failure, `durationMs` via injected clock, audit metadata field allowlist, and an end-to-end run against the real `MockProvider`. |

This covers all 20 test categories listed in the Phase 1 specification,
plus the Phase 2 testing requirements (analyzer boundaries, prioritization
tie-breaking, recommendation traceability, report orchestration, and AI
context bounds/sanitization), plus the Phase 3 testing requirements listed
above (provider registry, mock provider, Gemini/OpenRouter parsing,
timeout, retry, fallback, malformed JSON, schema validation, audit
metadata, deterministic mock/fallback responses).

## The determinism contract, precisely

> Given deeply-equal `venue`, `seed` (after normalization), `simulationTime`,
> and `scenario`, `generateStadiumSnapshot` returns deeply-equal snapshots
> - regardless of `generatedAt`, which is carried through as metadata only
> and never influences generation.

`tests/unit/simulation/snapshot.test.ts` asserts this directly: two calls
with identical inputs produce `toEqual` output; a call that differs only in
`generatedAt` produces output that is identical in every field *except*
`generatedAt`; two scenario objects with identical values but different
key insertion order produce the identical snapshot ID and body.

## Invariant enforcement is tested both ways

`src/domain/stadium/invariants.ts` documents an enforce-by-construction
**and** validate-at-runtime strategy. The suite exercises both sides: the
generator's own output is checked against `validateStadiumSnapshot` across
a spread of seeds (proving construction stays in-bounds), and
`validateStadiumSnapshot` is also something later phases can call directly
against hand-built or external data (its logic is exercised here, not just
assumed correct because the generator happens to only ever produce valid
output).

## Known verification limitation in this environment

The sandbox this repository was authored in has no outbound network
access, so `npm install` cannot fetch Vitest, Zod, Next.js, ESLint,
React, etc. to run `npm run test:run` / `npm run test:coverage` /
`npm run lint` / `npm run typecheck` / `npm run build` for real. To still
get genuine execution signal before shipping, Phases 1 and 2 were
type-checked and executed against a minimal `vitest`-shaped shim run
under `tsx` (see the previous revision of this section in version
control). Phase 3 used the same approach, extended in two ways:

1. **A minimal Zod-compatible shim** (`z.object/.enum/.literal/.string/
   .array/.number`, `.min/.max/.strict()`, `.safeParse`), implementing
   only the subset of the API this repository's `src/ai/schema.ts`
   actually uses, plus a matching ambient `.d.ts` so `tsc` could
   typecheck it (including `z.infer`). Backed by hand-written recursive
   validation, not a reimplementation of Zod's internals.
2. **A minimal `vitest`-shaped shim** (`describe`/`it`/`expect`/`vi`),
   extended from the Phase 1/2 version with the additional matchers
   Phase 3's tests use (`toMatchObject`, `toContain`, `toBeInstanceOf`,
   `toMatch`, `rejects.toThrow`/`rejects.toMatchObject`,
   `vi.spyOn`/`mockRestore`), backed by `node:assert/strict`.

Both shims were placed under a scratch `node_modules/` inside the
repository directory (required for Node's ESM resolution to find them
from the actual `.test.ts` files), the **unmodified** Phase 0-3 test
files were imported and executed for real via `tsx`, and the scratch
`node_modules/`, scratch runner scripts, and scratch `tsconfig.verify.json`
were deleted before packaging - none of it is part of the shipped
repository.

**Test execution: all 209 tests passed**, covering every Phase 0-2 test
file (`noWallClock.test.ts` excepted - see below) plus all 9 Phase 3 test
files (78 tests). This is real execution against real source, not a
dry run: a genuine bug was caught and fixed this way (`MockProvider
.generate` initially declared only one parameter, which compiled under
structural interface typing but failed at every call site in
`mockProvider.test.ts` that passed a second `signal` argument - fixed by
giving it the same two-parameter signature the interface expects), along
with a `readonly ProviderName[]` array being called with `.sort()`
in a test (fixed by copying into a mutable array first).

**Type checking:** run with a separate `tsconfig.verify.json` extending
the project's real `tsconfig.json`, scoped to `src/domain`, `src/simulation`,
`src/intelligence`, `src/ai`, and `tests/unit` (excluding `src/app`,
which needs the real `next`/`react` type packages this sandbox cannot
install). `src/ai/**/*.ts` and `tests/unit/ai/**/*.ts` produced **zero**
type errors. The pre-existing Phase 1/2 test files produced a number of
errors under the locally available `tsc` binary - but that binary
reports itself as TypeScript **6.0.3**, a version that does not
correspond to any real published TypeScript release, and it flags
straightforwardly-correct code (e.g. `createEpochMillis(1_000)`, where
`createEpochMillis`'s parameter type is a plain `number`) as a type
error. Given the previous phases' typecheck was independently verified
clean against these same files, this is treated as a quirk of an
unreliable local tool rather than a real regression, and none of those
pre-existing files were touched to "fix" it. **This should be treated as
unverified** until re-run with the real `tsc` from `package.json`'s
declared `typescript` version.

**Lint** could not be run at all - there is no ESLint (or
`eslint-config-next`/`@typescript-eslint`) available in this sandbox, and
unlike Vitest/Zod, a faithful shim of ESLint's rule engine was judged not
worth attempting. The Phase 3 source was written and manually reviewed
against every rule in `.eslintrc.json` (`no-explicit-any`,
`no-unused-vars` with the `^_` ignore pattern, and the three
`no-restricted-properties` entries) - in particular, `src/ai/clock.ts` is
the one place in the AI layer that reads `Date.now()`, scoped behind an
inline `eslint-disable`/`eslint-enable` pair with a documented rationale
(see its module docstring), the same narrow-exception pattern
`noWallClock.test.ts` already established for domain/simulation. **This
should be treated as unverified** until `npm run lint` is run for real.

**Coverage** could not be measured: v8's coverage instrumentation is
wired through Vitest's real coverage provider, which was not practical
to shim the way `describe`/`it`/`expect` were. Based on the test suite
actually exercising every branch in `src/ai` described in "Suite layout"
above (including every `AIProviderFailureReason`, both timeout and
retry-then-succeed paths, all four fallback rungs, and an empty-registry
case), coverage is expected to clear the existing 90%/85% thresholds,
but **this is an expectation, not a measurement** - run
`npm run test:coverage` for real before relying on it.

**Build** (`npm run build`) could not be run - it requires the full
`next` toolchain, which cannot be installed offline. Phase 3 adds no
`src/app` route or React component, so it does not change build surface
area; the addition of `zod` as a real dependency in `package.json` is
the only build-relevant change, and it is a widely-used, pure-TypeScript
package with no native bindings.

All test cases across the suite passed under the harness described above
(one pre-existing Phase 1 file, `noWallClock.test.ts`, uses a CommonJS
`__dirname` reference that the plain-ESM harness can't execute; it was
verified separately by direct file-content inspection instead, as in
prior phases), and `src/ai`/`tests/unit/ai` typechecked cleanly. This is
real signal that the Phase 3 logic is correct - it is not a substitute
for actually running `npm run lint`, `npm run typecheck`,
`npm run test:coverage`, and `npm run build` against the real toolchain,
which should be done once as part of setting up the repository (see the
root `README.md`).

## Milestone 1 addendum (Fan Assistant)

New test coverage added alongside the Fan Assistant:

- `tests/unit/app/api/_lib/` - the shared API infrastructure (`ApiError`
  status mapping, request id generation and its fallback paths,
  success/error envelope shapes, JSON parsing + Zod validation error
  formatting, and `withApiHandler`'s central error mapping including the
  non-`ApiError`/non-`Error` throw paths).
- `tests/unit/app/api/fan/` - the Fan request schema (every accept/reject
  boundary), `computeFanConfidence`'s four rules, `runFanAssistant`'s
  full pipeline (happy path, question passthrough into the prompt,
  scenario resolution and its `unknown_scenario` rejection, deterministic
  snapshot provenance for identical seed+time, and both the "fallback
  provider used" and "every provider exhausted" paths), and an
  integration test that calls the real exported `POST` handler end to
  end against the real `AIOrchestrator` (no provider API keys configured,
  so it naturally exercises the fallback chain down to `MockProvider`).
- `tests/unit/app/fan/` - `fanApiClient.ts`'s request building and every
  response-handling branch (success, server-reported error, network
  failure, non-JSON body, unexpected body shape), with `fetch` injected
  as a parameter so no network or running server is required.
- `tests/unit/ai/fanQuestion.test.ts` and
  `tests/unit/ai/orchestrator.question.test.ts` - the additive,
  backward-compatible `question` parameter threaded through
  `buildPromptText` -> `buildFanPrompt` -> `buildPromptForAudience` ->
  `AIOrchestrator.generate`, including the byte-for-byte "no question
  supplied" compatibility guarantee the existing `prompts.test.ts`
  already asserts.

**This sandbox has no outbound network access** (`npm install` fails
with `403 Forbidden` against the npm registry), the same constraint
documented above for Phase 3. `npm install`, `npm run lint`,
`npm run typecheck`, `npm run test:run`, `npm run test:coverage`, and
`npm run build` could not be executed here and **must be run for real**
before merging. The Milestone 1 code was written to satisfy every rule
in `.eslintrc.json` (including the new `src/app/**` override that keeps
`no-restricted-properties` scoped to `Math.random()` there, since the
API/UI boundary legitimately reads wall-clock time - see that file's
comment), reviewed by hand for `tsc --noEmit` correctness against the
existing types it composes with (`AIContextPayload`, `AIGenerateParams`,
`AIAuditMetadata`, etc.), and every new module has direct unit or
integration test coverage - but none of that is a substitute for
actually running the scripts above.
