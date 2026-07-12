import type { Resource, ResourceConfiguration } from "../../domain/stadium/types";
import type { ResourceStatus } from "../../domain/stadium/enums";
import type { Prng } from "../prng/prng";

function deriveResourceStatus(draw: number): ResourceStatus {
  if (draw < 0.7) return "AVAILABLE";
  if (draw < 0.9) return "ASSIGNED";
  return "UNAVAILABLE";
}

/**
 * Resources start at their configured home zone in Phase 1 - there is no
 * movement/dispatch simulation yet, so `currentZone` is always
 * `config.homeZoneId`. That referential-integrity guarantee (currentZone
 * always resolves to a real venue zone) is what later routing/dispatch
 * logic will build on.
 */
export function generateResources(
  resourceConfigs: readonly ResourceConfiguration[],
  prng: Prng,
): Resource[] {
  return resourceConfigs.map((config) => {
    const statusDraw = prng.next();
    const status = deriveResourceStatus(statusDraw);
    const estimatedResponseMinutes =
      status === "AVAILABLE" ? prng.nextInt(1, 8) : prng.nextInt(5, 20);

    return {
      id: config.id,
      type: config.type,
      currentZone: config.homeZoneId,
      status,
      responseCapability: config.responseCapability,
      estimatedResponseMinutes,
    };
  });
}
