"use client";

import { useRef, useState } from "react";
import { artistKey, trackKey } from "@/lib/normalize";

export type ArtistHit = { id: string; name: string; detail?: string };
export type TrackHit = { id: string; title: string; artist: string };

export function MusicSearch<T extends ArtistHit | TrackHit>({
  type,
  placeholder,
  onPick,
  disabled,
}: {
  type: "artist" | "track";
  placeholder: string;
  onPick: (hit: T) => void;
  disabled?: boolean;
}) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<T[]>([]);
  const [state, setState] = useState<"" | "loading" | "error" | "done">("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function search(value: string) {
    setQ(value);
    if (timer.current) clearTimeout(timer.current);
    if (value.trim().length < 2) {
      setHits([]);
      setState("");
      return;
    }
    timer.current = setTimeout(async () => {
      setState("loading");
      try {
        const res = await fetch(`/api/music?type=${type}&q=${encodeURIComponent(value)}`);
        if (!res.ok) throw new Error();
        setHits(await res.json());
        setState("done");
      } catch {
        setState("error");
      }
    }, 450);
  }

  function pick(hit: T) {
    onPick(hit);
    setQ("");
    setHits([]);
    setState("");
  }

  // Anything the catalogue doesn't know can still be added as typed.
  const typed = q.trim();
  const [typedTitle, typedArtist] = typed.split(/\s+-\s+/);
  const manual: T | null =
    typed.length < 2 ? null
    : type === "artist" ? ({ id: artistKey(typed), name: typed } as T)
    : typedArtist ? ({ id: trackKey(typedTitle, typedArtist), title: typedTitle, artist: typedArtist } as T)
    : null;

  const open = state === "done" || state === "error";

  return (
    <div className="relative">
      <input className="input" placeholder={placeholder} value={q} disabled={disabled}
        onChange={(e) => search(e.target.value)} />
      {state === "loading" && <p className="mt-1 text-xs text-muted">Searching...</p>}
      {open && (
        <ul className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-md border border-line bg-panel shadow-xl">
          {hits.map((h) => (
            <li key={h.id}>
              <button type="button" className="w-full px-3.5 py-2 text-left text-sm hover:bg-ink" onClick={() => pick(h)}>
                {"name" in h ? (
                  <>{h.name}{h.detail && <span className="text-muted"> ({h.detail})</span>}</>
                ) : (
                  <>{h.title}<span className="text-muted"> by {h.artist}</span></>
                )}
              </button>
            </li>
          ))}
          {state === "error" && <li className="px-3.5 py-2 text-xs text-alert">Search is busy right now.</li>}
          {manual ? (
            <li className="border-t border-line">
              <button type="button" className="w-full px-3.5 py-2 text-left text-sm text-fern hover:bg-ink" onClick={() => pick(manual)}>
                Add &quot;{typed}&quot; as typed
              </button>
            </li>
          ) : type === "track" && (
            <li className="border-t border-line px-3.5 py-2 text-xs text-muted">Not listed? Type it as &quot;Title - Artist&quot; to add it as typed.</li>
          )}
        </ul>
      )}
    </div>
  );
}
