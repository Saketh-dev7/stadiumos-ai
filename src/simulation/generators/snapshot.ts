import type { StadiumSnapshot, VenueConfiguration } from "../../domain/stadium/types";
import type { EpochMillis } from "../../domain/stadium/time";
import { validateStadiumSnapshot } from "../../domain/stadium/invariants";
import { createPrng } from "../prng/prng";
import { normalizeSeed, normalizedSeedToHex, type SupportedSeedInput } from "../prng/seed";
import type { ScenarioConfiguration } from "../config/scenario";
import { deriveGenerationSeed } from "./deriveSeed";
import { generateZones } from "./zoneGenerator";
import { generateGates } from "./gateGenerator";
import { generateFacilities } from "./facilityGenerator";
import { generateResources } from "./resourceGenerator";
import { generateTransportationNodes } from "./transportGenerator";
import { generateIncidents } from "./incidentGenerator";

export interface SnapshotGenerationInput {
  readonly venue: VenueConfiguration;
  readonly seed: SupportedSeedInput;
  readonly simulationTime: EpochMillis;
  readonly generatedAt: EpochMillis;
  readonly scenario: ScenarioConfiguration;
}

/**
 * Deterministically generate a `StadiumSnapshot` from a venue
 * configuration, a supported seed, a simulation time, an explicit
 * `generatedAt`, and a scenario configuration.
 *
 * Determinism contract: given deeply-equal `venue`, `seed` (after
 * normalization), `simulationTime`, and `scenario`, this function returns
 * deeply-equal snapshots regardless of `generatedAt` - `generatedAt` is
 * carried through as metadata only and never influences generation (see
 * tests/unit/simulation/snapshot.test.ts for the explicit contract test).
 *
 * This function never mutates `input.venue` or `input.scenario`: it only
 * ever reads their fields to build new output objects.
 */
export function generateStadiumSnapshot(input: SnapshotGenerationInput): StadiumSnapshot {
  const normalizedSeed = normalizeSeed(input.seed);
  const derivedSeed = deriveGenerationSeed(
    normalizedSeed,
    input.simulationTime,
    input.venue.id,
    input.scenario.id,
  );
  const prng = createPrng(derivedSeed);

  // Fixed generation order: zones before incidents (incidents reference
  // generated zones), and every other entity type generated from the
  // venue configuration's own array order. This fixed order is what makes
  // the PRNG's single sequential stream deterministic end to end.
  const zones = generateZones(input.venue.zones, prng, input.scenario.modifiers);
  const gates = generateGates(input.venue.gates, prng);
  const facilities = generateFacilities(input.venue.facilities, prng);
  const resources = generateResources(input.venue.resources, prng);
  const transportationNodes = generateTransportationNodes(
    input.venue.transportationNodes,
    prng,
    input.scenario.modifiers,
  );
  const incidents = generateIncidents(zones, input.simulationTime, prng);

  const snapshot: StadiumSnapshot = {
    id: `snap-${normalizedSeedToHex(derivedSeed)}`,
    seed: normalizedSeedToHex(normalizedSeed),
    simulationTime: input.simulationTime,
    generatedAt: input.generatedAt,
    venue: input.venue,
    zones,
    gates,
    facilities,
    resources,
    incidents,
    transportationNodes,
  };

  validateStadiumSnapshot(snapshot);

  return snapshot;
}
