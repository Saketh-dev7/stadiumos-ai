/**
 * Clock abstraction for the AI layer (Phase 3)
 * ==============================================
 *
 * `src/domain` and `src/simulation` are forbidden from reading wall-clock
 * time directly (see `no-restricted-properties` in `.eslintrc.json` and
 * `tests/unit/simulation/noWallClock.test.ts`) because deterministic
 * replay requires every timestamp to be injected.
 *
 * The AI layer is different in kind: it measures the *actual* wall-clock
 * duration of a real network call for the `durationMs` audit field, and
 * enforces a real 5-second timeout against real elapsed time. That is
 * observability/operational data about an inherently non-deterministic
 * call, not a simulation input - so a single, narrow, injectable `Clock`
 * is used instead of scattering `Date.now()` through the orchestrator.
 * Tests inject a fake `Clock` to make duration assertions deterministic.
 */

export interface Clock {
  readonly now: () => number;
}

/* eslint-disable no-restricted-properties -- see module docstring: this is
   the single, intentionally narrow home for wall-clock access in the AI
   layer, used only for audit/timeout measurement. */
export const systemClock: Clock = {
  now: () => Date.now(),
};
/* eslint-enable no-restricted-properties */
