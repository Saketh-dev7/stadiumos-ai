import type { Gate, GateConfiguration } from "../../domain/stadium/types";
import type { OperationalStatus } from "../../domain/stadium/enums";
import type { Prng } from "../prng/prng";
import { densityToPercentage } from "./scale";

function deriveGateStatus(congestionPercentage: number): OperationalStatus {
  if (congestionPercentage < 70) return "OPEN";
  if (congestionPercentage < 92) return "RESTRICTED";
  return "CLOSED";
}

export function generateGates(gateConfigs: readonly GateConfiguration[], prng: Prng): Gate[] {
  return gateConfigs.map((config) => {
    const congestionDensity = prng.nextFloat(0, 1);
    const congestionPercentage = densityToPercentage(congestionDensity);
    const queueLength = Math.round(congestionDensity * config.capacityPerMinute * 2);
    const estimatedWaitMinutes =
      config.capacityPerMinute > 0 ? Math.round(queueLength / config.capacityPerMinute) : 0;

    return {
      id: config.id,
      name: config.name,
      capacityPerMinute: config.capacityPerMinute,
      queueLength,
      estimatedWaitMinutes,
      congestionPercentage,
      status: deriveGateStatus(congestionPercentage),
      accessible: config.accessible,
    };
  });
}
