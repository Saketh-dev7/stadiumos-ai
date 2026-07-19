"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { askStaffCopilot, type StaffChatResponseData, type StaffConfidence } from "./staffApiClient";

const SUGGESTED_QUESTIONS: readonly string[] = [
  "What should operations prioritize right now?",
  "Are there any immediate staffing or gate issues?",
  "Which zones need attention before kickoff?",
  "Do any incidents require a response team deployment?",
];

const CONFIDENCE_LABELS: Readonly<Record<StaffConfidence, string>> = {
  high: "High confidence",
  medium: "Medium confidence",
  low: "Limited confidence",
};

const CONFIDENCE_STYLES: Readonly<Record<StaffConfidence, string>> = {
  high: "border-signal-green/40 bg-signal-green/10 text-signal-green",
  medium: "border-signal-amber/40 bg-signal-amber/10 text-signal-amber",
  low: "border-ops-600 bg-ops-800 text-ops-300",
};

type ChatEntry =
  | { readonly kind: "user"; readonly id: string; readonly question?: string; readonly timestamp: number }
  | { readonly kind: "assistant"; readonly id: string; readonly timestamp: number; readonly data: StaffChatResponseData }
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
  readonly data: StaffChatResponseData;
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
        <span>Why this briefing?</span>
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

export default function StaffCopilot() {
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

    const result = await askStaffCopilot(trimmed);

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
      <section aria-labelledby="staff-hero-heading" className="mx-auto max-w-3xl px-6 py-12 sm:py-16">
        <p className="font-data text-xs uppercase tracking-[0.2em] text-signal-amber">Staff Copilot</p>
        <h1
          id="staff-hero-heading"
          className="mt-3 font-display text-3xl font-medium tracking-tight text-ops-100 sm:text-4xl"
        >
          Ask for the operational briefing staff need to act now.
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-ops-300">
          The Staff Copilot explains the same deterministic venue state used by StadiumOS AI’s operational engines. It delivers a concise briefing, prioritized actions, and risks so on-site staff can maintain situational awareness without the model making decisions.
        </p>
      </section>

      <section aria-labelledby="staff-chat-heading" className="border-t border-ops-600">
        <div className="mx-auto max-w-3xl px-6 py-10">
          <h2 id="staff-chat-heading" className="sr-only">
            Staff Copilot chat
          </h2>

          <div className="flex flex-wrap gap-2" role="group" aria-label="Suggested questions">
            {SUGGESTED_QUESTIONS.map((question) => (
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
            aria-label="Conversation with the Staff Copilot"
            className="mt-6 max-h-[32rem] space-y-4 overflow-y-auto rounded-lg border border-ops-600 bg-ops-900 p-4"
          >
            {entries.length === 0 ? (
              <p className="text-sm text-ops-300">
                No briefings yet. Try a suggested question, or type a request below.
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
                    <p className="mt-2 text-sm leading-relaxed text-ops-200">{entry.data.operationalBriefing}</p>

                    {entry.data.prioritizedActions.length > 0 && (
                      <ul className="mt-3 space-y-1">
                        {entry.data.prioritizedActions.map((point) => (
                          <li key={point} className="flex gap-2 text-sm text-ops-200">
                            <span aria-hidden="true" className="text-signal-amber">
                              •
                            </span>
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    <p className="mt-3 font-data text-[11px] text-ops-300">{formatTimestamp(entry.timestamp)}</p>

                    <EvidenceSection entryId={entry.id} data={entry.data} />
                  </div>
                );
              })
            )}

            {isLoading && (
              <div className="max-w-[90%] rounded-lg border border-ops-600 bg-ops-800 px-4 py-3" aria-hidden="true">
                <p className="text-sm text-ops-300">Preparing the latest operational briefing…</p>
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="mt-4 flex items-start gap-3">
            <div className="flex-1">
              <label htmlFor="staff-question-input" className="sr-only">
                Ask the Staff Copilot a question
              </label>
              <input
                ref={inputRef}
                id="staff-question-input"
                name="question"
                type="text"
                value={inputValue}
                onChange={(event: ChangeEvent<HTMLInputElement>) => setInputValue(event.target.value)}
                placeholder={"Ask the Staff Copilot for an operational briefing…"}
                maxLength={300}
                disabled={isLoading}
                className="w-full rounded-md border border-ops-600 bg-ops-900 px-4 py-2.5 text-sm text-ops-100 placeholder:text-ops-300 focus-visible:border-signal-amber"
              />
            </div>
            <button
              type="submit"
              disabled={isLoading || inputValue.trim().length === 0}
              className="rounded-md bg-signal-amber px-5 py-2.5 text-sm font-semibold text-ops-950 transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isLoading ? "Sending…" : "Send"}
            </button>
          </form>
          <p className="mt-2 text-xs text-ops-300">
            Simulated data only. The Staff Copilot is for operational awareness and does not replace official staff communication.
          </p>
        </div>
      </section>
    </>
  );
}
