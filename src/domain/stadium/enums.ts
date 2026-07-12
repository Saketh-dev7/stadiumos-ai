/**
 * Core domain enumerations for the StadiumOS AI stadium model.
 *
 * These are intentionally plain union types rather than TypeScript `enum`
 * declarations: union types are erased at compile time (no runtime object),
 * work naturally as discriminants, and avoid the reverse-mapping footguns
 * of numeric enums. Every value is a string literal so it serializes
 * losslessly to JSON.
 */

/** Deterministic risk classification used by zones, incidents, and later engines. */
export type RiskLevel = "LOW" | "MODERATE" | "HIGH" | "CRITICAL";

export const RISK_LEVELS: readonly RiskLevel[] = [
  "LOW",
  "MODERATE",
  "HIGH",
  "CRITICAL",
] as const;

/** Operational availability of a gate, facility, or transportation node. */
export type OperationalStatus = "OPEN" | "RESTRICTED" | "CLOSED";

export const OPERATIONAL_STATUSES: readonly OperationalStatus[] = [
  "OPEN",
  "RESTRICTED",
  "CLOSED",
] as const;

/** Deployability of an operational resource (medical, security, etc.). */
export type ResourceStatus = "AVAILABLE" | "ASSIGNED" | "UNAVAILABLE";

export const RESOURCE_STATUSES: readonly ResourceStatus[] = [
  "AVAILABLE",
  "ASSIGNED",
  "UNAVAILABLE",
] as const;

/**
 * Confidence in a decision or recommendation. In later phases this is
 * computed exclusively by the deterministic Decision Engine (see docs/
 * ARCHITECTURE.md) - AI may communicate it but never sets it.
 */
export type ConfidenceLevel = "LOW" | "MEDIUM" | "HIGH";

export const CONFIDENCE_LEVELS: readonly ConfidenceLevel[] = [
  "LOW",
  "MEDIUM",
  "HIGH",
] as const;

/** Functional category of a stadium zone. */
export type ZoneType =
  | "ENTRY_PLAZA"
  | "CONCOURSE"
  | "SEATING_BOWL"
  | "TRANSIT_HUB"
  | "BACK_OF_HOUSE"
  | "MEDIA_ZONE";

/** Functional category of a fixed facility within a zone. */
export type FacilityType =
  | "RESTROOM"
  | "CONCESSION"
  | "MEDICAL_STATION"
  | "GUEST_SERVICES"
  | "RETAIL"
  | "ACCESSIBILITY_SERVICES";

/** Functional category of a deployable operational resource. */
export type ResourceType =
  | "MEDICAL"
  | "SECURITY"
  | "CROWD_MANAGEMENT"
  | "MAINTENANCE"
  | "GUEST_SERVICES";

/** Category of a simulated operational incident. */
export type IncidentCategory =
  | "MEDICAL"
  | "SECURITY"
  | "CROWD"
  | "FACILITY"
  | "WEATHER";

/** Lifecycle status of a simulated incident. */
export type IncidentStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED";

/** Mode of a transportation node serving the venue. */
export type TransportNodeType = "BUS" | "TRAIN" | "SHUTTLE" | "PARKING";
