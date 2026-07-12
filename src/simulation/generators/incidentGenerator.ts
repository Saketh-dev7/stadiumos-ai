import type { Incident } from "../../domain/stadium/types";
import type { IncidentCategory, IncidentStatus } from "../../domain/stadium/enums";
import type { EpochMillis } from "../../domain/stadium/time";
import { createEpochMillis } from "../../domain/stadium/time";
import type { Prng } from "../prng/prng";
import { deriveRiskLevel } from "./scale";

const CATEGORIES: readonly IncidentCategory[] = [
  "MEDICAL",
  "SECURITY",
  "CROWD",
  "FACILITY",
  "WEATHER",
];

const MAX_ACTIVE_INCIDENTS = 3;
const MAX_INCIDENT_AGE_MS = 60 * 60_000; // up to 1 hour before simulationTime

function deriveIncidentStatus(draw: number): IncidentStatus {
  if (draw < 0.6) return "OPEN";
  if (draw < 0.85) return "IN_PROGRESS";
  return "RESOLVED";
}

function describeIncident(category: IncidentCategory, zoneName: string): string {
  return `Simulated ${category.toLowerCase()} incident reported in ${zoneName}.`;
}

/**
 * Generate a bounded, deterministic set of active incidents (0 to
 * `MAX_ACTIVE_INCIDENTS`), each referencing a real generated zone and
 * each `createdAt` no later than `simulationTime`.
 */
export function generateIncidents(
  zones: readonly { readonly id: string; readonly name: string }[],
  simulationTime: EpochMillis,
  prng: Prng,
): Incident[] {
  const count = prng.nextInt(0, MAX_ACTIVE_INCIDENTS);
  const incidents: Incident[] = [];

  for (let index = 0; index < count; index++) {
    const zone = prng.pick(zones);
    const category = prng.pick(CATEGORIES);
    const severity = deriveRiskLevel(prng.next());
    const statusDraw = prng.next();
    const ageMs = prng.nextInt(0, MAX_INCIDENT_AGE_MS);
    const createdAt = createEpochMillis(Math.max(0, simulationTime - ageMs));

    incidents.push({
      id: `incident-${String(index + 1).padStart(2, "0")}`,
      category,
      zoneId: zone.id,
      description: describeIncident(category, zone.name),
      severity,
      status: deriveIncidentStatus(statusDraw),
      createdAt,
      requiresEscalation: severity === "CRITICAL",
    });
  }

  return incidents;
}
