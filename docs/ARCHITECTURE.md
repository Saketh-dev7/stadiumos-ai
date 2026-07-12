# Architecture (Phase 0 + Phase 1)

This document covers only what exists today: repository bootstrap (Phase 0)
and the deterministic domain/simulation foundation (Phase 1). It will grow
as later phases land engines, AI orchestration, and product surfaces - it
is not a roadmap for unbuilt work.

## Central principle

Deterministic systems decide what is valid and safe. Generative AI
interprets, explains, summarizes, personalizes, translates, and
communicates. No AI infrastructure exists yet in Phase 0/1, but every
design decision below is made with that eventual split in mind - in
particular, nothing in `src/domain` or `src/simulation` depends on
anything that could be unavailable, slow, or non-deterministic.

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

tests/
  unit/simulation/         Phase 1 test suite (see docs/TESTING.md)

docs/
  ARCHITECTURE.md           This file
  TESTING.md
```

No `src/engines`, `src/ai`, `src/security`, or `src/audit` directories
exist yet - those belong to later phases and are not created as empty
placeholders (per the repository structure direction in the master
specification).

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

A schema library (Zod, listed in the project's overall technology
baseline) is intentionally **not** installed in Phase 0/1: nothing here
parses untrusted external input yet, and it is needed starting with AI
output validation in a later phase - not before.

## What Phase 1 deliberately does not do

- No engines (Risk, Routing, Incident, Resource, Decision, Policy, etc.).
- No AI provider integration of any kind.
- No product UI beyond the Phase 0 landing page.
- No movement/dispatch simulation (`Resource.currentZone` always equals
  its configured home zone).
- No real Scenario Simulator intelligence - only the typed extension
  point and one wired modifier.

These are deferred, not forgotten; see the root `README.md` roadmap.
