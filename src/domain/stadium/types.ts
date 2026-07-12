import type {
  FacilityType,
  IncidentCategory,
  IncidentStatus,
  OperationalStatus,
  ResourceStatus,
  ResourceType,
  RiskLevel,
  TransportNodeType,
  ZoneType,
} from "./enums";
import type { EpochMillis } from "./time";

/**
 * A bounded float in [0, 1]. Used for `Zone.crowdDensity` and
 * `TransportationNode.crowdLevel` so both share one normalized scale:
 * 0 = empty, 1 = at or beyond design capacity.
 */
export type NormalizedDensity = number;

/** An integer percentage in [0, 100]. */
export type Percentage = number;

export interface Zone {
  readonly id: string;
  readonly name: string;
  readonly type: ZoneType;
  readonly capacity: number;
  readonly occupancy: number;
  readonly crowdDensity: NormalizedDensity;
  readonly riskLevel: RiskLevel;
  readonly adjacentZoneIds: readonly string[];
}

export interface Gate {
  readonly id: string;
  readonly name: string;
  readonly capacityPerMinute: number;
  readonly queueLength: number;
  readonly estimatedWaitMinutes: number;
  readonly congestionPercentage: Percentage;
  readonly status: OperationalStatus;
  readonly accessible: boolean;
}

export interface Facility {
  readonly id: string;
  readonly name: string;
  readonly type: FacilityType;
  readonly zoneId: string;
  readonly status: OperationalStatus;
  readonly queueMinutes: number;
  readonly accessible: boolean;
}

export interface Resource {
  readonly id: string;
  readonly type: ResourceType;
  readonly currentZone: string;
  readonly status: ResourceStatus;
  /** Capability tier of this resource unit, on a bounded 1 (basic) - 5 (specialized) scale. */
  readonly responseCapability: number;
  readonly estimatedResponseMinutes: number;
}

export interface Incident {
  readonly id: string;
  readonly category: IncidentCategory;
  readonly zoneId: string;
  readonly description: string;
  readonly severity: RiskLevel;
  readonly status: IncidentStatus;
  readonly createdAt: EpochMillis;
  readonly requiresEscalation: boolean;
}

export interface TransportationNode {
  readonly id: string;
  readonly type: TransportNodeType;
  readonly name: string;
  readonly status: OperationalStatus;
  readonly delayMinutes: number;
  readonly crowdLevel: NormalizedDensity;
}

/**
 * Static configuration for a venue: the fixed topology (zones, gates,
 * facilities, resources) that the simulator populates with plausible
 * operational values. Read-only end to end - the simulator must never
 * mutate a `VenueConfiguration` it is given.
 */
export interface VenueConfiguration {
  readonly id: string;
  readonly name: string;
  readonly capacity: number;
  readonly zones: readonly ZoneConfiguration[];
  readonly gates: readonly GateConfiguration[];
  readonly facilities: readonly FacilityConfiguration[];
  readonly resources: readonly ResourceConfiguration[];
  readonly transportationNodes: readonly TransportNodeConfiguration[];
}

export interface ZoneConfiguration {
  readonly id: string;
  readonly name: string;
  readonly type: ZoneType;
  readonly capacity: number;
  readonly adjacentZoneIds: readonly string[];
}

export interface GateConfiguration {
  readonly id: string;
  readonly name: string;
  readonly capacityPerMinute: number;
  readonly accessible: boolean;
}

export interface FacilityConfiguration {
  readonly id: string;
  readonly name: string;
  readonly type: FacilityType;
  readonly zoneId: string;
  readonly accessible: boolean;
}

export interface ResourceConfiguration {
  readonly id: string;
  readonly type: ResourceType;
  readonly homeZoneId: string;
  readonly responseCapability: number;
}

export interface TransportNodeConfiguration {
  readonly id: string;
  readonly type: TransportNodeType;
  readonly name: string;
}

/**
 * A fully materialized, deterministic view of venue operational state at
 * one point in simulated time. This is Phase 1's output: plausible
 * demonstration state, not the authoritative product of a future Risk,
 * Incident, or Resource engine.
 */
export interface StadiumSnapshot {
  readonly id: string;
  readonly seed: string;
  readonly simulationTime: EpochMillis;
  readonly generatedAt: EpochMillis;
  readonly venue: VenueConfiguration;
  readonly zones: readonly Zone[];
  readonly gates: readonly Gate[];
  readonly facilities: readonly Facility[];
  readonly resources: readonly Resource[];
  readonly incidents: readonly Incident[];
  readonly transportationNodes: readonly TransportationNode[];
}
