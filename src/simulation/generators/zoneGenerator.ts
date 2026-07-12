import type { Zone, ZoneConfiguration } from "../../domain/stadium/types";
import type { Prng } from "../prng/prng";
import type { ScenarioModifiers } from "../config/scenario";
import { clamp01, deriveRiskLevel } from "./scale";

/**
 * Generate plausible demonstration zone state from static zone
 * configuration. Iterates the configuration array in its fixed order and
 * draws PRNG values in that same fixed order, which is what keeps
 * generation deterministic (see deriveSeed.ts for why iteration order
 * matters here).
 */
export function generateZones(
  zoneConfigs: readonly ZoneConfiguration[],
  prng: Prng,
  modifiers: ScenarioModifiers,
): Zone[] {
  return zoneConfigs.map((config) => {
    const rawDensity = prng.nextFloat(0, 1);
    const crowdDensity = clamp01(rawDensity * modifiers.crowdMultiplier);
    const occupancy = Math.round(crowdDensity * config.capacity);

    return {
      id: config.id,
      name: config.name,
      type: config.type,
      capacity: config.capacity,
      occupancy,
      crowdDensity,
      riskLevel: deriveRiskLevel(crowdDensity),
      adjacentZoneIds: config.adjacentZoneIds,
    };
  });
}
