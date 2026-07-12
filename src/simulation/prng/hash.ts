/**
 * Deterministic 32-bit string hash (FNV-1a, adapted to hash UTF-16 code
 * units rather than bytes so it needs no text-encoding step). Same input
 * string always produces the same uint32 output, on any platform.
 *
 * Shared by seed normalization (src/simulation/prng/seed.ts) and
 * deterministic ID derivation (src/simulation/generators) so both use one
 * audited implementation instead of two copies that could drift.
 */
export function hashString(input: string): number {
  let hash = 0x811c9dc5; // FNV offset basis
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    // hash = (hash * 0x01000193) mod 2^32, expressed as shifts/adds so the
    // arithmetic stays exact in float64 with no external bigint/dependency.
    hash =
      (hash +
        ((hash << 1) >>> 0) +
        ((hash << 4) >>> 0) +
        ((hash << 7) >>> 0) +
        ((hash << 8) >>> 0) +
        ((hash << 24) >>> 0)) >>>
      0;
  }
  return hash >>> 0;
}
