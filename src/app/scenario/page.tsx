import type { Metadata } from "next";
import Link from "next/link";
import ScenarioSimulator from "./ScenarioSimulator";

export const metadata: Metadata = {
  title: "Scenario Simulator · StadiumOS AI",
  description:
    "Run deterministic operational scenarios and get an AI-grounded summary of the venue impact, recommended actions, and audit information.",
};

export default function ScenarioPage() {
  return (
    <>
      <header className="border-b border-ops-600">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
          <Link
            href="/"
            className="font-display text-lg font-medium tracking-tight text-ops-100 focus-visible:outline-none"
          >
            StadiumOS<span className="text-signal-amber">AI</span>
          </Link>
          <span className="rounded-full border border-ops-600 px-3 py-1 font-data text-xs uppercase tracking-wider text-ops-300">
            Simulated data only
          </span>
        </div>
      </header>

      <main id="main-content">
        <ScenarioSimulator />
      </main>
    </>
  );
}
