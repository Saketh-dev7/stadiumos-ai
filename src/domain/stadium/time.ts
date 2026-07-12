/**
 * Canonical time representation
 * ==============================
 *
 * Every timestamp in the domain and simulation layers (`simulationTime`,
 * `generatedAt`, `Incident.createdAt`) is represented as `EpochMillis`: an
 * integer count of milliseconds since the Unix epoch (UTC).
 *
 * Why this representation, and not `Date` or an ISO string:
 *
 * - Serializes cleanly: a `number` round-trips through JSON with no custom
 *   (de)serializer and no risk of losing precision.
 * - Compares deterministically: `a < b`, `a === b`, `b - a` are simple
 *   numeric operations. No string-format edge cases, no locale.
 * - Avoids timezone ambiguity: epoch milliseconds have no timezone. A
 *   `Date` object or an ISO string without a `Z`/offset can be
 *   misinterpreted; a plain UTC integer cannot.
 * - Supports freshness calculations directly: P-008 ("stale operational
 *   data must produce a warning and reduced confidence", implemented in a
 *   later phase) is a subtraction and threshold check against two
 *   `EpochMillis` values.
 * - `Date` objects are mutable and carry hidden reliance on the host
 *   environment's clock/timezone; keeping the domain layer on primitive
 *   numbers keeps it free of that surface area entirely.
 *
 * `Date` objects and ISO strings are not mixed into domain/simulation
 * boundaries. UI and API layers (added in later phases) may convert an
 * `EpochMillis` to a `Date` or ISO string purely for human display, but
 * that conversion happens at the boundary, not inside domain/simulation
 * logic.
 */

declare const epochMillisBrand: unique symbol;

/** An integer count of milliseconds since the Unix epoch (UTC). */
export type EpochMillis = number & { readonly [epochMillisBrand]: true };

/**
 * Validate and brand a raw number as `EpochMillis`.
 *
 * Rejects non-finite values (NaN, Infinity), non-integers, and negative
 * values (a venue simulation never runs before the epoch).
 */
export function createEpochMillis(value: number): EpochMillis {
  if (!Number.isFinite(value)) {
    throw new RangeError(`EpochMillis must be finite, received: ${value}`);
  }
  if (!Number.isInteger(value)) {
    throw new RangeError(`EpochMillis must be an integer, received: ${value}`);
  }
  if (value < 0) {
    throw new RangeError(`EpochMillis must be non-negative, received: ${value}`);
  }
  return value as EpochMillis;
}

/** Type guard for `EpochMillis` without throwing. */
export function isValidEpochMillis(value: number): value is EpochMillis {
  return Number.isFinite(value) && Number.isInteger(value) && value >= 0;
}
