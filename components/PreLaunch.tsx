"use client";

import Link from "next/link";
import { Countdown } from "./Countdown";
import { ShareButton } from "./ShareButton";
import { formatReveal, type LaunchStatus } from "@/lib/launch";

type Setup = { twin: boolean; taste: boolean; handles: boolean };

const STEPS: { key: keyof Setup; label: string; done: string; href: string }[] = [
  { key: "twin", label: "Add your twin slide", done: "Twin slide added", href: "/app/twin" },
  { key: "taste", label: "Add your top artists", done: "Top artists added", href: "/app/taste" },
  { key: "handles", label: "Add a handle to share after a match", done: "Handle added", href: "/app/settings" },
];

// Discover before launch: member number, countdown, and what to finish first.
export function PreLaunch({ status, memberNumber, setup }: { status: LaunchStatus; memberNumber: number | null; setup: Setup }) {
  const left = STEPS.filter((s) => !setup[s.key]).length;
  return (
    <div className="space-y-8">
      <section>
        {memberNumber !== null && (
          <h1 className="poster text-[clamp(4rem,22vw,8rem)] text-fern">#{memberNumber}</h1>
        )}
        <p className="mt-2 max-w-md">
          You&apos;re in early. Matches open for everyone at the same moment, on{" "}
          <span className="font-semibold">{formatReveal(status.reveal_at)}</span>, so the more people join before then, the better everyone&apos;s chances. We&apos;ll email you when it opens.
        </p>
        <div className="mt-6"><Countdown target={status.reveal_at} /></div>
      </section>

      <section className="panel space-y-3">
        <h2 className="font-semibold">{left === 0 ? "You're all set for launch" : `Finish ${left === 1 ? "one thing" : `${left} things`} before launch`}</h2>
        <ul className="space-y-2">
          {STEPS.map((s) => (
            <li key={s.key} className="flex items-center gap-3 text-sm">
              <span aria-hidden className={`flex h-5 w-5 items-center justify-center rounded-full border ${setup[s.key] ? "border-fern bg-fern text-ink" : "border-line"}`}>
                {setup[s.key] ? "✓" : ""}
              </span>
              {setup[s.key] ? (
                <span className="text-muted">{s.done}</span>
              ) : (
                <Link href={s.href} className="underline hover:text-fern">{s.label}</Link>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-2">
        <p className="text-sm text-muted">
          {status.members.toLocaleString("en-GB")} people have joined so far. Your twin might be one share away.
        </p>
        <ShareButton className="btn-primary" />
      </section>
    </div>
  );
}
