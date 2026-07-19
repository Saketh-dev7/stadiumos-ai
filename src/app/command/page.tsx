import type { Metadata } from "next";
import Link from "next/link";
import CommandCenter from "./CommandCenter";

export const metadata: Metadata = {
  title: "Command Center · StadiumOS AI",
  description:
    "Ask the StadiumOS AI Command Center for a command briefing grounded entirely in simulated deterministic venue data.",
};

export default function CommandPage() {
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
        <CommandCenter />
      </main>
    </>
  );
}
