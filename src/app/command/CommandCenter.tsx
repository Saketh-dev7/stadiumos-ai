"use client";

import { useRef, useState, type FormEvent } from "react";
import { askCommandCenter, type CommandResponseData, type CommandConfidence } from "./commandApiClient";

const SUGGESTED_COMMANDS: readonly string[] = [
  "What is the current venue threat picture?",
  "What should the command center prioritize right now?",
  "Are there any emerging risks or escalations?",
  "Do we need to reposition resources before kickoff?",
];

const CONFIDENCE_LABELS: Readonly<Record<CommandConfidence, string>> = {
  high: "High confidence",
  medium: "Medium confidence",
  low: "Limited confidence",
};

const CONFIDENCE_STYLES: Readonly<Record<CommandConfidence, string>> = {
  high: "border-signal-green/40 bg-signal-green/10 text-signal-green",
  medium: "border-signal-amber/40 bg-signal-amber/10 text-signal-amber",
  low: "border-ops-600 bg-ops-800 text-ops-300",
};

type ChatEntry =
  | { readonly kind: "user"; readonly id: string; readonly question?: string; readonly timestamp: number }
  | { readonly kind: "assistant"; readonly id: string; readonly timestamp: number; readonly data: CommandResponseData }
  | {
      readonly kind: "error";
      readonly id: string;
      readonly timestamp: number;
      readonly message: string;
      readonly retryQuestion?: string;
    };

function formatTimestamp(epochMillis: number): string {
  try {
    return new Date(epochMillis).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

interface EvidenceSectionProps {
  readonly entryId: string;
  readonly data: CommandResponseData;
}

function EvidenceSection({ entryId, data }: EvidenceSectionProps) {
  const [expanded, setExpanded] = useState(false);
  const panelId = `${entryId}-evidence`;

  return (
    <div className="mt-4 border-t border-ops-600 pt-3">
      <button
        type="button"
        onClick={() => setExpanded((current) => !current)}
        aria-expanded={expanded}
        aria-controls={panelId}
        className="flex w-full items-center justify-between rounded-md px-1 py-1 text-left font-data text-xs uppercase tracking-wider text-ops-300 hover:text-ops-100 focus-visible:text-ops-100"
      >
        <span>Why this command briefing?</span>
        <span aria-hidden="true">{expanded ? "−" : "+"}</span>
      </button>

      {expanded && (
        <div id={panelId} className="mt-3 space-y-3">
          {data.evidence.length === 0 ? (
            <p className="text-sm text-ops-300">
              No specific operational findings were behind this briefing - it reflects the current venue state.
            </p>
          ) : (
            <ul className="space-y-2">
              {data.evidence.map((item) => (
                <li key={item.id} className="rounded-md border border-ops-600 bg-ops-900 px-3 py-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-data text-[11px] uppercase tracking-wider text-signal-amber">
                      {item.category}
                    </span>
                    <span className="font-data text-[11px] uppercase tracking-wider text-ops-300">
                      {item.severity}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-ops-100">{item.title}</p>
                  <p className="mt-0.5 text-sm text-ops-300">{item.summary}</p>
                </li>
              ))}
            </ul>
          )}

          {data.risks.length > 0 && (
            <div className="rounded-md border border-signal-amber/40 bg-signal-amber/10 px-3 py-2">
              <p className="font-data text-[11px] uppercase tracking-wider text-signal-amber">Risks</p>
              <ul className="mt-1 list-inside list-disc space-y-1 text-sm text-ops-100">
                {data.risks.map((risk) => (
                  <li key={risk}>{risk}</li>
                ))}
              </ul>
            </div>
          )}

          <p className="font-data text-[11px] uppercase tracking-wider text-ops-300">
            Answered by deterministic simulation + {data.audit.deterministicFallback ? "no AI provider (fallback)" : "AI briefing"}
            {" · "}
            {CONFIDENCE_LABELS[data.confidence]}
          </p>
        </div>
      )}
    </div>
  );
}

export default function CommandCenter() {
  const [entries, setEntries] = useState<readonly ChatEntry[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const nextId = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);

  function makeId(prefix: string): string {
    nextId.current += 1;
    return `${prefix}-${nextId.current}`;
  }

  async function submitQuestion(question?: string): Promise<void> {
    const trimmed = question?.trim();
    if (trimmed !== undefined && trimmed.length === 0) {
      return;
    }
    if (isLoading) {
      return;
    }

    const timestamp = Date.now();
    if (trimmed) {
      setEntries((current) => [...current, { kind: "user", id: makeId("user"), question: trimmed, timestamp }]);
    }
    setInputValue("");
    setIsLoading(true);

    const result = await askCommandCenter(trimmed);

    setIsLoading(false);
    if (result.ok) {
      setEntries((current) => [
        ...current,
        { kind: "assistant", id: makeId("assistant"), timestamp: Date.now(), data: result.data },
      ]);
    } else {
      setEntries((current) => [
        ...current,
        {
          kind: "error",
          id: makeId("error"),
          timestamp: Date.now(),
          message: result.error.message,
          retryQuestion: trimmed,
        },
      ]);
    }

    inputRef.current?.focus();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    void submitQuestion(inputValue);
  }

  return (
    <>
      <section aria-labelledby="command-hero-heading" className="mx-auto max-w-3xl px-6 py-12 sm:py-16">
        <p className="font-data text-xs uppercase tracking-[0.2em] text-signal-amber">Command Center</p>
        <h1
          id="command-hero-heading"
          className="mt-3 font-display text-3xl font-medium tracking-tight text-ops-100 sm:text-4xl"
        >
          Ask for a command briefing built on deterministic venue intelligence.
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-ops-300">
          The Command Center surface summarizes venue risk, priority actions, and emergent escalation points using the same deterministic operational data that underpins StadiumOS AI. Generative AI is used only to explain and communicate the facts; it does not make decisions.
        </p>
      </section>

      <section aria-labelledby="command-chat-heading" className="border-t border-ops-600">
        <div className="mx-auto max-w-3xl px-6 py-10">
          <h2 id="command-chat-heading" className="sr-only">
            Command Center briefing chat
          </h2>

          <div className="flex flex-wrap gap-2" role="group" aria-label="Suggested command questions">
            {SUGGESTED_COMMANDS.map((question) => (
              <button
                key={question}
                type="button"
                onClick={() => void submitQuestion(question)}
                disabled={isLoading}
                className="rounded-full border border-ops-600 bg-ops-800 px-3 py-1.5 text-sm text-ops-200 transition hover:border-signal-amber/60 hover:text-ops-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {question}
              </button>
            ))}
          </div>

          <div
            role="log"
            aria-live="polite"
            aria-relevant="additions"
            aria-label="Conversation with the Command Center"
            className="mt-6 max-h-[32rem] space-y-4 overflow-y-auto rounded-lg border border-ops-600 bg-ops-900 p-4"
          >
            {entries.length === 0 ? (
              <p className="text-sm text-ops-300">
                No briefings yet. Try a suggested command prompt or ask your own question below.
              </p>
            ) : (
              entries.map((entry) => {
                if (entry.kind === "user") {
                  return (
                    <div key={entry.id} className="ml-auto max-w-[85%] rounded-lg bg-ops-700 px-4 py-2.5">
                      <p className="text-sm text-ops-100">{entry.question}</p>
                      <p className="mt-1 font-data text-[11px] text-ops-300">{formatTimestamp(entry.timestamp)}</p>
                    </div>
                  );
                }

                if (entry.kind === "error") {
                  return (
                    <div
                      key={entry.id}
                      role="alert"
                      className="max-w-[90%] rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3"
                    >
                      <p className="text-sm text-ops-100">{entry.message}</p>
                      <button
                        type="button"
                        onClick={() => void submitQuestion(entry.retryQuestion)}
                        className="mt-2 rounded-md border border-ops-600 px-3 py-1 text-sm font-medium text-ops-100 hover:border-signal-amber/60"
                      >
                        Retry
                      </button>
                    </div>
                  );
                }

                return (
                  <div key={entry.id} className="max-w-[90%] rounded-lg border border-ops-600 bg-ops-800 px-4 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-display text-base font-medium text-ops-100">{entry.data.headline}</p>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-data text-[11px] uppercase tracking-wider ${CONFIDENCE_STYLES[entry.data.confidence]}`}
                      >
                        {CONFIDENCE_LABELS[entry.data.confidence]}
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-ops-200">{entry.data.operationalOverview}</p>

                    {entry.data.commandPriorities.length > 0 && (
                      <ul className="mt-3 space-y-1 text-sm text-ops-200">
                        {entry.data.commandPriorities.map((point) => (
                          <li key={point} className="rounded-md border border-ops-700 bg-ops-900 px-3 py-2">
                            {point}
                          </li>
                        ))}
                      </ul>
                    )}

                    <EvidenceSection entryId={entry.id} data={entry.data} />
                  </div>
                );
              })
            )}
          </div>

          <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-3 sm:flex-row">
            <label htmlFor="command-question" className="sr-only">
              Command Center question
            </label>
            <input
              id="command-question"
              ref={inputRef}
              type="text"
              value={inputValue}
              onChange={(event) => setInputValue(event.currentTarget.value)}
              placeholder="Ask the Command Center what needs priority attention…"
              className="min-w-0 flex-1 rounded-lg border border-ops-600 bg-ops-900 px-4 py-3 text-sm text-ops-100 placeholder:text-ops-500 focus:border-signal-amber focus:outline-none focus:ring-2 focus:ring-signal-amber/20"
              disabled={isLoading}
            />
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex items-center justify-center rounded-lg border border-ops-600 bg-ops-800 px-5 py-3 text-sm font-medium text-ops-100 transition hover:border-signal-amber/60 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isLoading ? "Preparing briefing…" : "Request briefing"}
            </button>
          </form>
        </div>
      </section>
    </>
  );
}
