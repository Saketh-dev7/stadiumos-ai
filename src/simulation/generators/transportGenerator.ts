import type {
  TransportationNode,
  TransportNodeConfiguration,
} from "../../domain/stadium/types";
import type { OperationalStatus } from "../../domain/stadium/enums";
import type { Prng } from "../prng/prng";
import type { ScenarioModifiers } from "../config/scenario";
import { clamp01 } from "./scale";

function deriveTransportStatus(draw: number): OperationalStatus {
  if (draw < 0.85) return "OPEN";
  if (draw < 0.96) return "RESTRICTED";
  return "CLOSED";
}

export function generateTransportationNodes(
  nodeConfigs: readonly TransportNodeConfiguration[],
  prng: Prng,
  modifiers: ScenarioModifiers,
): TransportationNode[] {
  return nodeConfigs.map((config) => {
    const statusDraw = prng.next();
    const delayMinutes = prng.nextInt(0, 30);
    const rawCrowdLevel = prng.nextFloat(0, 1);
    const crowdLevel = clamp01(rawCrowdLevel * modifiers.crowdMultiplier);

    return {
      id: config.id,
      type: config.type,
      name: config.name,
      status: deriveTransportStatus(statusDraw),
      delayMinutes,
      crowdLevel,
    };
  });
}
