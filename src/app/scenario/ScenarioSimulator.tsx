"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { askScenarioSimulation, type ScenarioResponseData, type ScenarioConfidence } from "./scenarioApiClient";
import { SCENARIO_CONFIGURATIONS } from "../../simulation/config/scenario";

const CONFIDENCE_LABELS: Readonly<Record<ScenarioConfidence, string>> = {
  high: "High confidence",
  medium: "Medium confidence",
  low: "Limited confidence",
};

const CONFIDENCE_STYLES: Readonly<Record<ScenarioConfidence, string>> = {
  high: "border-signal-green/40 bg-signal-green/10 text-signal-green",
  medium: "border-signal-amber/40 bg-signal-amber/10 text-signal-amber",
  low: "border-ops-600 bg-ops-800 text-ops-300",
};

type SimulationEntry =
  | { readonly kind: "result"; readonly id: string; readonly timestamp: number; readonly data: ScenarioResponseData }
  | { readonly kind: "error"; readonly id: string; readonly timestamp: number; readonly message: string; readonly scenarioId: string };

function formatTimestamp(epochMillis: number): string {
  try {
    return new Date(epochMillis).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

export default function ScenarioSimulator() {
  const [selectedScenarioId, setSelectedScenarioId] = useState(SCENARIO_CONFIGURATIONS[0].id);
  const [entries, setEntries] = useState<readonly SimulationEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const nextId = useRef(0);

  function makeId(prefix: string): string {
    nextId.current += 1;
    return `${prefix}-${nextId.current}`;
  }

  async function submitScenario(scenarioId: string): Promise<void> {
    if (isLoading) {
      return;
    }

    setIsLoading(true);

    const result = await askScenarioSimulation(scenarioId);

    setIsLoading(false);
    if (result.ok) {
      setEntries((current) => [
        ...current,
        { kind: "result", id: makeId("result"), timestamp: Date.now(), data: result.data },
      ]);
    } else {
      setEntries((current) => [
        ...current,
        { kind: "error", id: makeId("error"), timestamp: Date.now(), message: result.error.message, scenarioId },
      ]);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    void submitScenario(selectedScenarioId);
  }

  return (
    <section className="border-t border-ops-600">
      <div className="mx-auto max-w-3xl px-6 py-10">
        <div className="space-y-6">
          <div className="rounded-3xl border border-ops-600 bg-ops-900 p-6">
            <h2 className="font-display text-2xl font-medium tracking-tight text-ops-100">Scenario Simulator</h2>
            <p className="mt-3 text-sm leading-relaxed text-ops-300">
              Run a deterministic operational scenario and compare the AI-brokered explanation to the underlying venue intelligence.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="grid gap-4 rounded-3xl border border-ops-600 bg-ops-900 p-6 sm:grid-cols-[1fr_auto]">
            <label className="flex flex-col gap-2">
              <span className="font-data text-xs uppercase tracking-wider text-ops-300">Scenario</span>
              <select
                value={selectedScenarioId}
                onChange={(event: ChangeEvent<HTMLSelectElement>) => setSelectedScenarioId(event.target.value)}
                disabled={isLoading}
                className="rounded-md border border-ops-600 bg-ops-800 px-4 py-3 text-sm text-ops-100 focus-visible:border-signal-amber"
              >
                {SCENARIO_CONFIGURATIONS.map((scenario) => (
                  <option key={scenario.id} value={scenario.id}>
                    {scenario.name}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex items-center justify-center rounded-md border border-ops-600 bg-signal-amber px-5 py-3 text-sm font-semibold text-ops-950 transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isLoading ? "Simulating…" : "Run scenario"}
            </button>
          </form>

          <div className="rounded-3xl border border-ops-600 bg-ops-900 p-6">
            <h3 className="font-display text-xl font-medium tracking-tight text-ops-100">Scenario definitions</h3>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {SCENARIO_CONFIGURATIONS.map((scenario) => (
                <div key={scenario.id} className="rounded-2xl border border-ops-700 bg-ops-950 p-4">
                  <p className="font-medium text-ops-100">{scenario.name}</p>
                  <p className="mt-2 text-sm leading-relaxed text-ops-300">{scenario.description}</p>
                </div>
              ))}
            </div>
          </div>

          <div role="log" aria-live="polite" aria-relevant="additions" className="space-y-4">
            {entries.length === 0 ? (
              <div className="rounded-3xl border border-ops-600 bg-ops-900 p-6">
                <p className="text-sm text-ops-300">No simulations run yet. Select a scenario and press the run button to see the result.</p>
              </div>
            ) : null}

            {entries.map((entry) => {
              if (entry.kind === "error") {
                return (
                  <div key={entry.id} className="rounded-3xl border border-red-500/40 bg-red-500/10 p-5">
                    <p className="font-medium text-ops-100">Could not run scenario</p>
                    <p className="mt-2 text-sm text-ops-300">{entry.message}</p>
                    <p className="mt-3 text-xs uppercase tracking-wider text-ops-500">Scenario</p>
                    <p className="text-sm text-ops-200">{entry.scenarioId}</p>
                  </div>
                );
              }

              return (
                <article key={entry.id} className="rounded-3xl border border-ops-600 bg-ops-900 p-6">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="font-data text-xs uppercase tracking-wider text-signal-amber">{entry.data.scenario.name}</p>
                      <h4 className="mt-2 font-display text-2xl font-medium tracking-tight text-ops-100">{entry.data.summary}</h4>
                      <p className="mt-2 text-sm leading-relaxed text-ops-300">{entry.data.scenario.description}</p>
                    </div>
                    <span
                      className={`inline-flex items-center rounded-full border px-3 py-1 font-data text-[11px] uppercase tracking-wider ${CONFIDENCE_STYLES[entry.data.confidence]}`}
                    >
                      {CONFIDENCE_LABELS[entry.data.confidence]}
                    </span>
                  </div>

                  <div className="mt-5 grid gap-5 sm:grid-cols-2">
                    <div>
                      <p className="font-data text-xs uppercase tracking-wider text-ops-300">Operational impact</p>
                      <p className="mt-2 text-sm leading-relaxed text-ops-200">{entry.data.operationalImpact}</p>
                    </div>
                    <div>
                      <p className="font-data text-xs uppercase tracking-wider text-ops-300">AI explanation</p>
                      <p className="mt-2 text-sm leading-relaxed text-ops-200">{entry.data.aiExplanation}</p>
                    </div>
                  </div>

                  {entry.data.recommendedActions.length > 0 && (
                    <div className="mt-5 rounded-2xl border border-ops-700 bg-ops-950 p-4">
                      <p className="font-data text-xs uppercase tracking-wider text-ops-300">Recommended actions</p>
                      <ul className="mt-3 space-y-2 text-sm text-ops-200">
                        {entry.data.recommendedActions.map((action) => (
                          <li key={action} className="rounded-xl border border-ops-800 bg-ops-900 px-3 py-2">
                            {action}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="mt-5 space-y-3">
                    <p className="font-data text-xs uppercase tracking-wider text-ops-300">Evidence</p>
                    <ul className="space-y-3">
                      {entry.data.evidence.map((item) => (
                        <li key={item.id} className="rounded-2xl border border-ops-700 bg-ops-950 p-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-data text-[11px] uppercase tracking-wider text-signal-amber">{item.category}</span>
                            <span className="font-data text-[11px] uppercase tracking-wider text-ops-300">{item.severity}</span>
                          </div>
                          <p className="mt-1 font-medium text-ops-100">{item.title}</p>
                          <p className="mt-1 text-sm text-ops-300">{item.summary}</p>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-5 rounded-2xl border border-ops-700 bg-ops-950 px-4 py-3 text-sm text-ops-300">
                    <p className="font-data text-[11px] uppercase tracking-wider text-ops-300">Audit</p>
                    <p className="mt-2">Provider: {entry.data.audit.provider}</p>
                    <p>Retry count: {entry.data.audit.retryCount}</p>
                    <p>Fallback used: {entry.data.audit.fallbackUsed ? "Yes" : "No"}</p>
                    <p>Duration: {entry.data.audit.durationMs} ms</p>
                    <p>Snapshot: {entry.data.snapshot.snapshotId}</p>
                  </div>
                  <p className="mt-4 text-xs text-ops-500">{formatTimestamp(entry.timestamp)}</p>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
