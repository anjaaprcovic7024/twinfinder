"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { CityPicker } from "@/components/CityPicker";
import { MonthYearPicker } from "@/components/MonthYearPicker";
import { Logo } from "@/components/Logo";
import { LISTEN_TIMES } from "@/lib/config";
import type { Place } from "@/lib/types";

export default function Onboarding() {
  const router = useRouter();
  const [birthDate, setBirthDate] = useState("");
  const [place, setPlace] = useState<Place | null>(null);
  const [joined, setJoined] = useState("");
  const [listens, setListens] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<"" | "underage" | "blocked" | "error">("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!birthDate || !place) return;
    setBusy(true);
    const { data, error } = await createClient().rpc("complete_onboarding", {
      p_birth_date: birthDate,
      p_city: place.name,
      p_country: place.country,
      p_lat: place.lat,
      p_lon: place.lon,
      p_spotify_joined: joined ? `${joined}-01` : null,
      p_listens_at: listens || null,
    });
    setBusy(false);
    if (error) return setResult("error");
    if (data === "ok") return router.replace("/app/twin?welcome=1");
    setResult(data as "underage" | "blocked");
  }

  if (result === "underage" || result === "blocked") {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5">
        <div className="panel">
          <h1 className="poster mb-2 text-3xl">Sorry, this one is 18+ only</h1>
          <p className="text-sm text-muted">
            Because the app connects strangers, it&apos;s only open to adults. We haven&apos;t saved your birth date or any other details.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-md px-5 py-8">
      <div className="mb-8"><Logo href="/" /></div>
      <h1 className="poster text-4xl">About you</h1>
      <p className="mt-1 mb-6 text-sm text-muted">
        Your twin&apos;s screenshot shows your rough location, age, star sign and when you joined. These details are how they find you. Nobody sees them as-is: others only get an age range and a city.
      </p>

      <form onSubmit={submit} className="space-y-5">
        <div>
          <label className="label" htmlFor="dob">Birth date</label>
          <input id="dob" type="date" required className="input" value={birthDate}
            max={new Date().toISOString().slice(0, 10)} min="1920-01-01"
            onChange={(e) => setBirthDate(e.target.value)} />
          <p className="mt-1 text-xs text-muted">Used to check you&apos;re 18+ and to work out your star sign. We keep only the year.</p>
        </div>

        <div>
          <label className="label">Where you live</label>
          <CityPicker value={place} onChange={setPlace} />
          <p className="mt-1 text-xs text-muted">Pick the nearest town. We round the location to about 1 km.</p>
        </div>

        <div>
          <label className="label">When you joined your streaming app (optional)</label>
          <MonthYearPicker value={joined} onChange={setJoined} />
          <p className="mt-1 text-xs text-muted">Check your recap or account page. Makes twin matches much more precise.</p>
        </div>

        <div>
          <label className="label">When you usually listen (optional)</label>
          <select className="input" value={listens} onChange={(e) => setListens(e.target.value)}>
            <option value="">Not sure</option>
            {LISTEN_TIMES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </div>

        <button className="btn-primary w-full" disabled={busy || !birthDate || !place}>
          {busy ? "Saving..." : "Continue"}
        </button>
        {result === "error" && <p className="text-sm text-alert">Something went wrong. Try again.</p>}
      </form>
    </main>
  );
}
