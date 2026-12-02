"use client";

import { useEffect, useRef, useState } from "react";
import { searchPlaces } from "@/lib/geo";
import type { Place } from "@/lib/types";

// Text box with place suggestions. `value` is the chosen place (with
// coordinates); typing clears it until a suggestion is picked.
export function CityPicker({
  value,
  onChange,
  initialQuery = "",
  placeholder = "Start typing a city",
}: {
  value: Place | null;
  onChange: (p: Place | null) => void;
  initialQuery?: string;
  placeholder?: string;
}) {
  const label = (p: Place) => [p.name, p.country].filter(Boolean).join(", ");
  const [query, setQuery] = useState(value ? label(value) : initialQuery);
  const [results, setResults] = useState<Place[]>([]);
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Keep the text in sync when the parent sets a place (e.g. loaded from the DB).
  useEffect(() => {
    if (value) setQuery(label(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value?.lat, value?.lon]);

  // When a parent pre-fills the query (e.g. from a screenshot), search it.
  useEffect(() => {
    if (initialQuery && !value) {
      setQuery(initialQuery);
      runSearch(initialQuery, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  async function runSearch(q: string, autoPickFirst = false) {
    const places = await searchPlaces(q);
    setResults(places);
    if (autoPickFirst && places[0]) {
      pick(places[0]);
    } else {
      setOpen(true);
    }
  }

  function pick(p: Place) {
    onChange(p);
    setQuery(label(p));
    setOpen(false);
  }

  return (
    <div className="relative">
      <input
        className="input"
        value={query}
        placeholder={placeholder}
        onChange={(e) => {
          const q = e.target.value;
          setQuery(q);
          onChange(null);
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => runSearch(q), 300);
        }}
        onFocus={() => results.length && setOpen(true)}
      />
      {value && <p className="mt-1 text-xs text-fern">✓ {[value.name, value.admin1, value.country].filter(Boolean).join(", ")}</p>}
      {open && results.length > 0 && (
        <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-xl border border-line bg-panel shadow-xl">
          {results.map((p) => (
            <li key={`${p.lat},${p.lon}`}>
              <button type="button" className="w-full px-3.5 py-2 text-left text-sm hover:bg-ink"
                onClick={() => pick(p)}>
                {p.name}
                <span className="text-muted">{p.admin1 ? `, ${p.admin1}` : ""}, {p.country}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
