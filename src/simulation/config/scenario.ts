/**
 * Minimal scenario configuration
 * ================================
 *
 * The full Scenario Simulator (clone state, apply modifiers, recalculate
 * congestion/queues/risk, prioritize actions) is out of scope for Phase 1.
 * What Phase 1 needs is just a stable, typed extension point so later
 * phases can add real modifiers without changing the generator's function
 * signature.
 *
 * `modifiers.crowdMultiplier` is the one modifier wired up in Phase 1 - it
 * scales generated crowd density (clamped back into [0, 1]) - both to
 * prove the extension point actually flows through generation, and
 * because it needs no scenario "intelligence" to implement correctly.
 * Additional modifiers belong to the later Scenario Simulator phase.
 */
export interface ScenarioModifiers {
  /**
   * Multiplies generated crowd density before clamping to [0, 1].
   * `1` (the default scenario's value) means no adjustment.
   */
  readonly crowdMultiplier: number;
}

export interface ScenarioConfiguration {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly modifiers: ScenarioModifiers;
}

/** The neutral, no-adjustment scenario used whenever no scenario is specified. */
export const DEFAULT_SCENARIO: ScenarioConfiguration = {
  id: "scenario-neutral",
  name: "Neutral baseline",
  description:
    "No scenario modifiers applied. Represents ordinary matchday conditions with no simulated stressor.",
  modifiers: {
    crowdMultiplier: 1,
  },
};
