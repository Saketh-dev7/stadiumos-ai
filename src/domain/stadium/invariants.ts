/**
 * Invariant enforcement strategy
 * ===============================
 *
 * Domain invariants (occupancy bounds, non-negative queues, referential
 * integrity, unique IDs, etc.) are enforced by BOTH construction and
 * runtime validation:
 *
 * - By construction: the simulation generator (src/simulation/generators)
 *   only ever derives values through helpers in this module and the PRNG's
 *   bounded generators (`nextInt`, `nextFloat`), so out-of-range values
 *   cannot be produced by the generation path in the first place.
 * - By runtime validation: `validateStadiumSnapshot` independently re-checks
 *   every invariant listed in the Phase 1 specification against a fully
 *   materialized snapshot. This is what the generator calls before
 *   returning, and what tests call directly against hand-built fixtures
 *   (including deliberately invalid ones) to prove the checks actually
 *   catch violations rather than only ever seeing valid input.
 *
 * A dedicated schema library (Zod) is intentionally not introduced in
 * Phase 0/1: nothing here needs to parse untrusted external input yet, and
 * "do not add dependencies merely because they may be useful later" rules
 * out installing it ahead of the phase (AI output / API validation) that
 * actually needs it.
 *
 * All assertion helpers throw a `DomainInvariantError` with a message
 * naming the field and the values involved, so failures are legible in
 * test output and never silently swallowed.
 */

import type { StadiumSnapshot } from "./types";

export class DomainInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DomainInvariantError";
  }
}

export function assertFiniteNumber(value: number, label: string): void {
  if (!Number.isFinite(value)) {
    throw new DomainInvariantError(`${label} must be a finite number, received: ${value}`);
  }
}

export function assertNonNegative(value: number, label: string): void {
  assertFiniteNumber(value, label);
  if (value < 0) {
    throw new DomainInvariantError(`${label} must be >= 0, received: ${value}`);
  }
}

export function assertBounded(value: number, min: number, max: number, label: string): void {
  assertFiniteNumber(value, label);
  if (value < min || value > max) {
    throw new DomainInvariantError(`${label} must be within [${min}, ${max}], received: ${value}`);
  }
}

/** Percentage values (e.g. gate congestion) must be an integer in [0, 100]. */
export function assertPercentage(value: number, label: string): void {
  assertBounded(value, 0, 100, label);
  if (!Number.isInteger(value)) {
    throw new DomainInvariantError(`${label} must be an integer percentage, received: ${value}`);
  }
}

/** Normalized density values (crowd density, crowd level) must be a float in [0, 1]. */
export function assertNormalizedDensity(value: number, label: string): void {
  assertBounded(value, 0, 1, label);
}

export function assertUniqueIds(ids: readonly string[], label: string): void {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) {
      throw new DomainInvariantError(`${label} contains a duplicate id: "${id}"`);
    }
    seen.add(id);
  }
}

export function assertReferenceExists(
  referenceId: string,
  validIds: ReadonlySet<string>,
  label: string,
): void {
  if (!validIds.has(referenceId)) {
    throw new DomainInvariantError(
      `${label} references unknown id "${referenceId}", which does not exist in the venue configuration`,
    );
  }
}

/**
 * Independently re-validate every invariant a `StadiumSnapshot` must
 * satisfy. Throws `DomainInvariantError` on the first violation found.
 * Used by the generator (defense in depth) and directly by tests.
 */
export function validateStadiumSnapshot(snapshot: StadiumSnapshot): void {
  const zoneIds = new Set(snapshot.zones.map((zone) => zone.id));
  assertUniqueIds(snapshot.zones.map((z) => z.id), "Zone ids");
  assertUniqueIds(snapshot.gates.map((g) => g.id), "Gate ids");
  assertUniqueIds(snapshot.facilities.map((f) => f.id), "Facility ids");
  assertUniqueIds(snapshot.resources.map((r) => r.id), "Resource ids");
  assertUniqueIds(snapshot.incidents.map((i) => i.id), "Incident ids");
  assertUniqueIds(snapshot.transportationNodes.map((t) => t.id), "Transportation node ids");

  for (const zone of snapshot.zones) {
    assertNonNegative(zone.occupancy, `Zone "${zone.id}" occupancy`);
    assertBounded(zone.occupancy, 0, zone.capacity, `Zone "${zone.id}" occupancy vs capacity`);
    assertNormalizedDensity(zone.crowdDensity, `Zone "${zone.id}" crowdDensity`);
    for (const adjacentId of zone.adjacentZoneIds) {
      assertReferenceExists(adjacentId, zoneIds, `Zone "${zone.id}" adjacentZoneIds`);
    }
  }

  for (const gate of snapshot.gates) {
    assertNonNegative(gate.queueLength, `Gate "${gate.id}" queueLength`);
    assertNonNegative(gate.estimatedWaitMinutes, `Gate "${gate.id}" estimatedWaitMinutes`);
    assertPercentage(gate.congestionPercentage, `Gate "${gate.id}" congestionPercentage`);
  }

  for (const facility of snapshot.facilities) {
    assertNonNegative(facility.queueMinutes, `Facility "${facility.id}" queueMinutes`);
    assertReferenceExists(facility.zoneId, zoneIds, `Facility "${facility.id}" zoneId`);
  }

  for (const resource of snapshot.resources) {
    assertNonNegative(
      resource.estimatedResponseMinutes,
      `Resource "${resource.id}" estimatedResponseMinutes`,
    );
    assertBounded(resource.responseCapability, 1, 5, `Resource "${resource.id}" responseCapability`);
    assertReferenceExists(resource.currentZone, zoneIds, `Resource "${resource.id}" currentZone`);
  }

  for (const incident of snapshot.incidents) {
    assertReferenceExists(incident.zoneId, zoneIds, `Incident "${incident.id}" zoneId`);
    assertNonNegative(incident.createdAt, `Incident "${incident.id}" createdAt`);
    if (incident.createdAt > snapshot.simulationTime) {
      throw new DomainInvariantError(
        `Incident "${incident.id}" createdAt (${incident.createdAt}) is after snapshot.simulationTime (${snapshot.simulationTime})`,
      );
    }
  }

  for (const node of snapshot.transportationNodes) {
    assertNonNegative(node.delayMinutes, `Transportation node "${node.id}" delayMinutes`);
    assertNormalizedDensity(node.crowdLevel, `Transportation node "${node.id}" crowdLevel`);
  }
}
