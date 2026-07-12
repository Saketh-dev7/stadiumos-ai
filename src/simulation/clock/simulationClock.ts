import { createEpochMillis, type EpochMillis } from "../../domain/stadium/time";

/**
 * Virtual simulation clock
 * =========================
 *
 * The clock never reads the host system's wall-clock time (no reading the
 * system clock via `Date`, no `performance` timer, no OS/process uptime).
 * Its initial time is explicitly supplied by the caller and it only ever
 * advances (or resets) via explicit calls. This is what makes "same
 * inputs -> same StadiumSnapshot" possible: nothing in the simulation path
 * has a hidden dependency on when it happens to run.
 */
export interface SimulationClock {
  /** Current simulation time. */
  now(): EpochMillis;
  /** Advance the clock by a non-negative number of milliseconds and return the new time. */
  advance(deltaMs: number): EpochMillis;
  /**
   * Explicitly reset the clock to an arbitrary time, including one earlier
   * than the current time. This is the only sanctioned way simulation time
   * moves backward - it must be an explicit, intentional call, never an
   * implicit side effect of `advance`.
   */
  reset(newTime: EpochMillis): EpochMillis;
}

export function createSimulationClock(initialTime: EpochMillis): SimulationClock {
  // Re-validated even though EpochMillis is a branded type: callers can
  // still construct an invalid number and assert the type away, so the
  // clock does not trust the brand alone at its own boundary.
  let current = createEpochMillis(initialTime);

  return {
    now(): EpochMillis {
      return current;
    },
    advance(deltaMs: number): EpochMillis {
      if (!Number.isFinite(deltaMs) || !Number.isInteger(deltaMs)) {
        throw new RangeError(
          `SimulationClock.advance requires a finite integer number of milliseconds, received: ${deltaMs}`,
        );
      }
      if (deltaMs < 0) {
        throw new RangeError(
          `SimulationClock.advance does not accept negative deltas (received ${deltaMs}); use reset() to move time backward explicitly`,
        );
      }
      current = createEpochMillis(current + deltaMs);
      return current;
    },
    reset(newTime: EpochMillis): EpochMillis {
      current = createEpochMillis(newTime);
      return current;
    },
  };
}
