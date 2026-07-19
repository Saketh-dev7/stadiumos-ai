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

export const SEVERE_WEATHER_SCENARIO: ScenarioConfiguration = {
  id: "scenario-severe-weather",
  name: "Severe weather",
  description:
    "Storm conditions are disrupting incoming transport and increasing crowding around sheltered entry points.",
  modifiers: {
    crowdMultiplier: 1.25,
  },
};

export const GATE_CLOSURES_SCENARIO: ScenarioConfiguration = {
  id: "scenario-gate-closures",
  name: "Gate closures",
  description:
    "One or more primary entry gates are closed, forcing attendees to reroute through adjacent access points.",
  modifiers: {
    crowdMultiplier: 1.2,
  },
};

export const TRANSPORT_DISRUPTION_SCENARIO: ScenarioConfiguration = {
  id: "scenario-transport-disruption",
  name: "Transportation disruption",
  description:
    "Public transport and parking ingress are constrained, increasing pressure on pedestrian corridors and shuttle services.",
  modifiers: {
    crowdMultiplier: 1.2,
  },
};

export const CROWD_SURGE_SCENARIO: ScenarioConfiguration = {
  id: "scenario-crowd-surge",
  name: "Crowd surge",
  description:
    "A rapid influx of attendees has driven crowd density above normal levels in multiple zones.",
  modifiers: {
    crowdMultiplier: 1.3,
  },
};

export const MEDICAL_INCIDENT_SCENARIO: ScenarioConfiguration = {
  id: "scenario-medical-incident",
  name: "Medical incident",
  description:
    "A serious medical issue has occurred, drawing response resources and creating local operational strain.",
  modifiers: {
    crowdMultiplier: 1.1,
  },
};

export const RESOURCE_SHORTAGES_SCENARIO: ScenarioConfiguration = {
  id: "scenario-resource-shortages",
  name: "Resource shortages",
  description:
    "Staffing and response resources are stretched thin, making it harder to resolve incidents quickly.",
  modifiers: {
    crowdMultiplier: 1.1,
  },
};

export const SCENARIO_CONFIGURATIONS = [
  DEFAULT_SCENARIO,
  SEVERE_WEATHER_SCENARIO,
  GATE_CLOSURES_SCENARIO,
  TRANSPORT_DISRUPTION_SCENARIO,
  CROWD_SURGE_SCENARIO,
  MEDICAL_INCIDENT_SCENARIO,
  RESOURCE_SHORTAGES_SCENARIO,
] as const;

export const KNOWN_SCENARIOS: Readonly<Record<string, ScenarioConfiguration>> =
  Object.fromEntries(SCENARIO_CONFIGURATIONS.map((scenario) => [scenario.id, scenario])) as Readonly<
    Record<string, ScenarioConfiguration>
  >;
