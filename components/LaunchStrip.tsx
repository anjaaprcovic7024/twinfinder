"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Countdown } from "./Countdown";
import { formatReveal, type LaunchStatus } from "@/lib/launch";

// Landing page block: countdown to launch and how many people have joined.
export function LaunchStrip() {
  const [s, setS] = useState<LaunchStatus | null>(null);

  useEffect(() => {
    createClient().rpc("launch_status").then(({ data }) => data && setS(data as LaunchStatus));
  }, []);

  if (!s) return null;
  if (s.open) {
    return (
      <p className="text-sm text-muted">
        Matches are open. <span className="text-text">{s.members.toLocaleString("en-GB")}</span> people have joined so far.
      </p>
    );
  }
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">
        Everyone gets their matches at the same moment: <span className="text-text">{formatReveal(s.reveal_at)}</span>.
        {s.members > 0 && <> {s.members.toLocaleString("en-GB")} people have joined so far.</>}
      </p>
      <Countdown target={s.reveal_at} />
    </div>
  );
}
