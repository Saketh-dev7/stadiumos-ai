import type { Facility, FacilityConfiguration } from "../../domain/stadium/types";
import type { OperationalStatus } from "../../domain/stadium/enums";
import type { Prng } from "../prng/prng";

function deriveFacilityStatus(draw: number): OperationalStatus {
  if (draw < 0.85) return "OPEN";
  if (draw < 0.97) return "RESTRICTED";
  return "CLOSED";
}

export function generateFacilities(
  facilityConfigs: readonly FacilityConfiguration[],
  prng: Prng,
): Facility[] {
  return facilityConfigs.map((config) => {
    const statusDraw = prng.next();
    const queueMinutes = prng.nextInt(0, 20);

    return {
      id: config.id,
      name: config.name,
      type: config.type,
      zoneId: config.zoneId,
      status: deriveFacilityStatus(statusDraw),
      queueMinutes,
      accessible: config.accessible,
    };
  });
}
