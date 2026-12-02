"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { CityPicker } from "@/components/CityPicker";
import { MonthYearPicker } from "@/components/MonthYearPicker";
import { readWrappedScreenshots } from "@/lib/ocr";
import { STAR_SIGNS } from "@/lib/parseWrapped";
import { LISTEN_TIMES } from "@/lib/config";
import type { Place } from "@/lib/types";

type Form = {
  age: string;
  starSign: string;
  listensAt: string;
  joined: string; // YYYY-MM
  sharedArtistCount: string;
  sharedSongTitle: string;
  sharedSongArtist: string;
  bridgeArtistA: string;
  bridgeArtistB: string;
};

const EMPTY: Form = {
  age: "", starSign: "", listensAt: "", joined: "", sharedArtistCount: "",
  sharedSongTitle: "", sharedSongArtist: "", bridgeArtistA: "", bridgeArtistB: "",
};

function TwinForm() {
  const router = useRouter();
  const welcome = useSearchParams().get("welcome");
  const [form, setForm] = useState<Form>(EMPTY);
  const [place, setPlace] = useState<Place | null>(null);
  const [cityQuery, setCityQuery] = useState("");
  const [ocrMsg, setOcrMsg] = useState("");
  const [exists, setExists] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const set = (k: keyof Form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    createClient().from("twin_descriptions").select("*").maybeSingle().then(({ data }) => {
      if (!data) return;
      setExists(true);
      setPlace({ name: data.city_name, country: "", lat: data.lat, lon: data.lon });
      setForm({
        age: String(data.age),
        starSign: data.star_sign,
        listensAt: data.listens_at ?? "",
        joined: data.spotify_joined ? data.spotify_joined.slice(0, 7) : "",
        sharedArtistCount: data.shared_artist_count?.toString() ?? "",
        sharedSongTitle: data.shared_song_title ?? "",
        sharedSongArtist: data.shared_song_artist ?? "",
        bridgeArtistA: data.bridge_artist_a ?? "",
        bridgeArtistB: data.bridge_artist_b ?? "",
      });
    });
  }, []);

  async function onScreenshots(files: FileList | null) {
    if (!files?.length) return;
    setError("");
    try {
      const p = await readWrappedScreenshots(Array.from(files), setOcrMsg);
      setForm((f) => ({
        ...f,
        age: p.age?.toString() ?? f.age,
        starSign: p.starSign ?? f.starSign,
        listensAt: p.listensAt ?? f.listensAt,
        joined: p.joinedYear && p.joinedMonth ? `${p.joinedYear}-${String(p.joinedMonth).padStart(2, "0")}` : f.joined,
        sharedArtistCount: p.sharedArtistCount?.toString() ?? f.sharedArtistCount,
        sharedSongTitle: p.sharedSongTitle ?? f.sharedSongTitle,
        sharedSongArtist: p.sharedSongArtist ?? f.sharedSongArtist,
        bridgeArtistA: p.bridgeArtistA ?? f.bridgeArtistA,
        bridgeArtistB: p.bridgeArtistB ?? f.bridgeArtistB,
      }));
      if (p.city) {
        setPlace(null);
        setCityQuery(p.city);
      }
      const found = Object.keys(p).length;
      setOcrMsg(found ? `Filled in ${found} field${found > 1 ? "s" : ""}. Check them below.` : "Couldn't read that one. Try the slide with the city, age and star sign, or fill it in by hand.");
    } catch {
      setOcrMsg("Couldn't read the screenshot. You can fill the form in by hand.");
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const age = Number(form.age);
    if (!place) return setError("Pick the city from the list.");
    if (age < 18) return setError("This app is 18+, so we can't search for a twin under 18.");
    setBusy(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await supabase.from("twin_descriptions").upsert({
      owner: user!.id,
      updated_at: new Date().toISOString(),
      age,
      star_sign: form.starSign,
      city_name: place.name,
      lat: place.lat,
      lon: place.lon,
      listens_at: form.listensAt || null,
      spotify_joined: form.joined ? `${form.joined}-01` : null,
      shared_artist_count: form.sharedArtistCount ? Number(form.sharedArtistCount) : null,
      shared_song_title: form.sharedSongTitle || null,
      shared_song_artist: form.sharedSongArtist || null,
      bridge_artist_a: form.bridgeArtistA || null,
      bridge_artist_b: form.bridgeArtistB || null,
    });
    setBusy(false);
    if (error) return setError("Couldn't save. Check the fields and try again.");
    router.push(welcome ? "/app/taste?welcome=1" : "/app");
  }

  async function remove() {
    if (!confirm("Remove your twin details?")) return;
    await createClient().from("twin_descriptions").delete().neq("owner", "00000000-0000-0000-0000-000000000000");
    setExists(false);
    setForm(EMPTY);
    setPlace(null);
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="poster text-4xl">Your twin, according to your recap</h1>
        <p className="mt-1 text-sm text-muted">
          Upload the twin screenshots (the one with the city, age and star sign, and the &quot;how you&apos;re connected&quot; one). They&apos;re read on your device and never uploaded.
        </p>
      </div>

      <label className="panel flex cursor-pointer flex-col items-center gap-2 border-dashed text-center hover:border-fern">
        <span className="font-semibold">Choose screenshots</span>
        <span className="text-xs text-muted">You can select several at once</span>
        <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => onScreenshots(e.target.files)} />
      </label>
      {ocrMsg && <p className="text-sm text-fern">{ocrMsg}</p>}

      <form onSubmit={save} className="panel space-y-4">
        <div>
          <label className="label">Your twin is close to</label>
          <CityPicker value={place} onChange={setPlace} initialQuery={cityQuery} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Age</label>
            <input className="input" type="number" min={18} max={100} required value={form.age} onChange={(e) => set("age")(e.target.value)} />
          </div>
          <div>
            <label className="label">Star sign</label>
            <select className="input" required value={form.starSign} onChange={(e) => set("starSign")(e.target.value)}>
              <option value="">Pick</option>
              {STAR_SIGNS.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label className="label">Usually listens</label>
          <select className="input" value={form.listensAt} onChange={(e) => set("listensAt")(e.target.value)}>
            <option value="">Not shown</option>
            {[...new Set([...LISTEN_TIMES, form.listensAt].filter(Boolean))].map((t) => <option key={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Joined</label>
          <MonthYearPicker value={form.joined} onChange={set("joined")} />
        </div>

        <details className="rounded-xl border border-line p-3" open={!!form.sharedSongTitle}>
          <summary className="cursor-pointer text-sm font-semibold">&quot;How you&apos;re connected&quot; slide (makes the match certain)</summary>
          <div className="mt-3 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">From artist</label>
                <input className="input" value={form.bridgeArtistA} onChange={(e) => set("bridgeArtistA")(e.target.value)} />
              </div>
              <div>
                <label className="label">To artist</label>
                <input className="input" value={form.bridgeArtistB} onChange={(e) => set("bridgeArtistB")(e.target.value)} />
              </div>
            </div>
            <div>
              <label className="label">Top artists in common</label>
              <input className="input" type="number" min={0} max={200} value={form.sharedArtistCount} onChange={(e) => set("sharedArtistCount")(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Song you both played</label>
                <input className="input" value={form.sharedSongTitle} onChange={(e) => set("sharedSongTitle")(e.target.value)} />
              </div>
              <div>
                <label className="label">By</label>
                <input className="input" value={form.sharedSongArtist} onChange={(e) => set("sharedSongArtist")(e.target.value)} />
              </div>
            </div>
          </div>
        </details>

        {error && <p className="text-sm text-alert">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <button className="btn-primary" disabled={busy}>{busy ? "Saving..." : "Save and look for my twin"}</button>
          {welcome && <button type="button" className="btn-ghost" onClick={() => router.push("/app/taste?welcome=1")}>Skip for now</button>}
          {exists && <button type="button" className="text-xs text-muted underline" onClick={remove}>Remove</button>}
        </div>
      </form>
    </div>
  );
}

export default function TwinPage() {
  return (
    <Suspense>
      <TwinForm />
    </Suspense>
  );
}
