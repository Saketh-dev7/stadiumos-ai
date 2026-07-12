import type { EpochMillis } from "../../domain/stadium/time";
import { hashString } from "../prng/hash";
import type { NormalizedSeed } from "../prng/seed";

/**
 * Combine the normalized input seed with `simulationTime`, the venue id,
 * and the scenario id into one derived uint32 seed that actually drives
 * generation.
 *
 * This is what makes both determinism requirements hold simultaneously:
 *   - Same seed + same simulationTime + same venue + same scenario always
 *     produce the same derived seed -> the same PRNG sequence -> a deeply
 *     equal snapshot (`generatedAt` aside, which is never part of this
 *     derivation - see snapshot.ts).
 *   - A different simulationTime (or seed, venue, or scenario) almost
 *     certainly produces a different derived seed -> an observably
 *     different snapshot.
 *
 * Only explicit typed fields are read off `scenario` (its `id`), never a
 * raw `JSON.stringify` of the object - so two logically-identical scenario
 * objects with different key insertion order derive the identical seed.
 */
export function deriveGenerationSeed(
  normalizedSeed: NormalizedSeed,
  simulationTime: EpochMillis,
  venueId: string,
  scenarioId: string,
): NormalizedSeed {
  const combined = `${normalizedSeed}:${simulationTime}:${venueId}:${scenarioId}`;
  return hashString(combined) as NormalizedSeed;
}
