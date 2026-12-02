"use client";

import { useEffect, useState } from "react";

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [
    { v: Math.floor(s / 86400), l: "days" },
    { v: Math.floor((s % 86400) / 3600), l: "hours" },
    { v: Math.floor((s % 3600) / 60), l: "min" },
    { v: s % 60, l: "sec" },
  ];
}

// Ticks down to `target`; reloads the page when it hits zero so the app
// switches to open mode by itself.
export function Countdown({ target }: { target: string }) {
  const end = new Date(target).getTime();
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (n >= end) {
        clearInterval(t);
        window.location.reload();
      }
    }, 1000);
    return () => clearInterval(t);
  }, [end]);

  const p = parts(now === null ? end - end : end - now);
  return (
    <div className="flex gap-5" role="timer" aria-live="off">
      {p.map((x) => (
        <div key={x.l}>
          <div className="poster text-5xl tabular-nums">{now === null ? "--" : String(x.v).padStart(2, "0")}</div>
          <div className="text-xs text-muted">{x.l}</div>
        </div>
      ))}
    </div>
  );
}
