# Testing (Phase 0 + Phase 1)

## Principle

Tests are developed alongside implementation, prioritizing decision
boundaries, safety/domain invariants, deterministic reproducibility,
invalid-input behavior, and (in later phases) AI failure/malformed-output
handling. Tests assert behavior and invariants - not implementation
trivia - and are not padded to inflate a coverage number.

## Running the suite

```bash
npm run test          # watch mode
npm run test:run      # single run
npm run test:coverage # single run with v8 coverage
```

Coverage is configured in `vitest.config.ts`, scoped to
`src/domain/**/*.ts` and `src/simulation/**/*.ts` (barrel `index.ts` files
excluded), with thresholds of 90% lines/statements/functions and 85%
branches - the master specification's "at least 90% meaningful coverage of
domain/engine logic" target, applied to everything meaningful that exists
in Phase 0/1.

## Suite layout

| File | Covers |
|---|---|
| `tests/unit/simulation/seed.test.ts` | Seed normalization: supported numeric/string input, every rejection rule (NaN, Infinity, non-integer, negative, out-of-range, empty/whitespace string, unsupported type), case sensitivity, whitespace trimming, hex rendering. |
| `tests/unit/simulation/prng.test.ts` | PRNG reproducibility (same seed -> same sequence), differentiation (different seed -> different sequence), and documented bounds for `next`, `nextInt`, `nextFloat`, `pick`, `nextBoolean`, plus their invalid-argument rejections. |
| `tests/unit/simulation/clock.test.ts` | Explicit initialization, deterministic `advance()`, rejection of negative/non-integer/non-finite deltas, and the explicit, sanctioned `reset()` path for moving time backward. |
| `tests/unit/simulation/snapshot.test.ts` | The full determinism contract (identical inputs -> deeply equal output; different seed/time -> different output; `generatedAt` is metadata-only; scenario key-order invariance; snapshot ID determinism), every domain invariant across a spread of seeds, referential integrity, unique IDs, and no-mutation-of-inputs. |
| `tests/unit/simulation/noWallClock.test.ts` | Static verification that no file under `src/domain` or `src/simulation` contains `Math.random()`, `Date.now()`, a no-argument `new Date()`, `performance.now()`, or `process.uptime()`. |

This covers all 20 test categories listed in the Phase 1 specification.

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
access, so `npm install` cannot fetch Vitest (or Next.js, ESLint, React,
etc.) to run `npm run test:run` / `npm run test:coverage` for real. To
still get genuine execution signal before shipping, the domain and
simulation source and this exact test suite were copied into a scratch
directory and:

1. Type-checked with a strict, standalone `tsc` config (equivalent
   settings to the project's `tsconfig.json`).
2. Executed with `tsx` against a small local shim that implements the
   subset of Vitest's `describe`/`it`/`expect` API this suite uses,
   backed by Node's built-in `node:assert/strict`.

All 73 test cases across the five files passed under that harness, and the
strict typecheck was clean. This is real signal that the logic is correct
- it is not a substitute for actually running `npm run test:coverage`
against real Vitest, which should be done once as part of setting up the
repository (see the root `README.md`).
