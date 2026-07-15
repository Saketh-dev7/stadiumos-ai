import type {
  Facility,
  Gate,
  Incident,
  Resource,
  StadiumSnapshot,
  TransportationNode,
  Zone,
} from "../../../src/domain/stadium/types";
import { createEpochMillis } from "../../../src/domain/stadium/time";
import { MERIDIAN_PARK_STADIUM } from "../../../src/simulation/config/venue";

export function makeZone(overrides: Partial<Zone> = {}): Zone {
  return {
    id: "zone-test",
    name: "Test Zone",
    type: "CONCOURSE",
    capacity: 1000,
    occupancy: 500,
    crowdDensity: 0.5,
    riskLevel: "MODERATE",
    adjacentZoneIds: [],
    ...overrides,
  };
}

export function makeGate(overrides: Partial<Gate> = {}): Gate {
  return {
    id: "gate-test",
    name: "Test Gate",
    capacityPerMinute: 100,
    queueLength: 10,
    estimatedWaitMinutes: 2,
    congestionPercentage: 30,
    status: "OPEN",
    accessible: true,
    ...overrides,
  };
}

export function makeFacility(overrides: Partial<Facility> = {}): Facility {
  return {
    id: "facility-test",
    name: "Test Facility",
    type: "CONCESSION",
    zoneId: "zone-test",
    status: "OPEN",
    queueMinutes: 5,
    accessible: true,
    ...overrides,
  };
}

export function makeResource(overrides: Partial<Resource> = {}): Resource {
  return {
    id: "resource-test",
    type: "MEDICAL",
    currentZone: "zone-test",
    status: "AVAILABLE",
    responseCapability: 3,
    estimatedResponseMinutes: 5,
    ...overrides,
  };
}

export function makeIncident(overrides: Partial<Incident> = {}): Incident {
  return {
    id: "incident-test",
    category: "MEDICAL",
    zoneId: "zone-test",
    description: "Test incident.",
    severity: "LOW",
    status: "OPEN",
    createdAt: createEpochMillis(1_000),
    requiresEscalation: false,
    ...overrides,
  };
}

/**
 * A fully valid `StadiumSnapshot` built directly on the real
 * `MERIDIAN_PARK_STADIUM` venue configuration (so every referential-
 * integrity invariant holds), with values deliberately chosen to cross
 * every analyzer's alert threshold at least once. Used by report/AI
 * context orchestration tests that need "all analyzers represented".
 */
export function makeFullSnapshot(): StadiumSnapshot {
  return {
    id: "snap-fixture",
    seed: "fixture-seed",
    simulationTime: createEpochMillis(2_000_000),
    generatedAt: createEpochMillis(2_000_100),
    venue: MERIDIAN_PARK_STADIUM,
    zones: MERIDIAN_PARK_STADIUM.zones.map((config, index) => {
      const crowdDensity = index === 0 ? 0.95 : 0.2;
      return {
        id: config.id,
        name: config.name,
        type: config.type,
        capacity: config.capacity,
        occupancy: Math.round(crowdDensity * config.capacity),
        crowdDensity,
        riskLevel: crowdDensity >= 0.9 ? "CRITICAL" : "LOW",
        adjacentZoneIds: config.adjacentZoneIds,
      } satisfies Zone;
    }),
    gates: MERIDIAN_PARK_STADIUM.gates.map((config, index) => {
      const congestionPercentage = index === 0 ? 95 : 10;
      return {
        id: config.id,
        name: config.name,
        capacityPerMinute: config.capacityPerMinute,
        queueLength: 5,
        estimatedWaitMinutes: 1,
        congestionPercentage,
        status: congestionPercentage >= 92 ? "CLOSED" : "OPEN",
        accessible: config.accessible,
      } satisfies Gate;
    }),
    facilities: MERIDIAN_PARK_STADIUM.facilities.map((config, index) => {
      const queueMinutes = index === 0 ? 20 : 2;
      return {
        id: config.id,
        name: config.name,
        type: config.type,
        zoneId: config.zoneId,
        status: "OPEN",
        queueMinutes,
        accessible: config.accessible,
      } satisfies Facility;
    }),
    resources: MERIDIAN_PARK_STADIUM.resources.map((config, index) => ({
      id: config.id,
      type: config.type,
      currentZone: config.homeZoneId,
      status: config.type === "MEDICAL" ? "UNAVAILABLE" : "AVAILABLE",
      responseCapability: config.responseCapability,
      estimatedResponseMinutes: index === 0 ? 15 : 3,
    })),
    incidents: [
      makeIncident({
        id: "incident-fixture-1",
        zoneId: MERIDIAN_PARK_STADIUM.zones[0]?.id ?? "zone-entry-plaza",
        status: "OPEN",
        severity: "HIGH",
        createdAt: createEpochMillis(1_999_000),
      }),
    ],
    transportationNodes: MERIDIAN_PARK_STADIUM.transportationNodes.map((config, index) => {
      const crowdLevel = index === 0 ? 0.9 : 0.1;
      return {
        id: config.id,
        type: config.type,
        name: config.name,
        status: "OPEN",
        delayMinutes: 2,
        crowdLevel,
      } satisfies TransportationNode;
    }),
  };
}

export function makeTransportNode(overrides: Partial<TransportationNode> = {}): TransportationNode {
  return {
    id: "transport-test",
    type: "BUS",
    name: "Test Transport Node",
    status: "OPEN",
    delayMinutes: 5,
    crowdLevel: 0.3,
    ...overrides,
  };
}
