"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { MusicSearch, type ArtistHit, type TrackHit } from "@/components/MusicSearch";
import { readTopSongScreenshots } from "@/lib/ocr";
import { topArtistsFromSongs } from "@/lib/parseTopList";
import { artistKey, normName, trackKey } from "@/lib/normalize";

type Artist = { artist_key: string; name: string };
type Track = { track_key: string; title: string; artist_name: string };
type FoundArtist = { name: string; listens: number; unsure: boolean; keep: boolean };
type FoundSong = { title: string; artist: string; listens: number; keep: boolean };

const MAX = 10;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// A name cut off on screen ("POLKADOT STIN...") is looked up in the catalogue
// and replaced by the first artist whose name starts the same way.
async function completeName(prefix: string): Promise<string | null> {
  try {
    const res = await fetch(`/api/music?type=artist&q=${encodeURIComponent(prefix)}`);
    if (!res.ok) return null;
    const hits: ArtistHit[] = await res.json();
    const p = normName(prefix);
    return hits.find((h) => normName(h.name).startsWith(p))?.name ?? null;
  } catch {
    return null;
  }
}

function ScreenshotImport({ onAdd }: { onAdd: (artists: string[], songs: { title: string; artist: string }[]) => void }) {
  const [msg, setMsg] = useState("");
  const [artists, setArtists] = useState<FoundArtist[] | null>(null);
  const [songs, setSongs] = useState<FoundSong[]>([]);

  async function read(files: FileList | null) {
    if (!files?.length) return;
    setArtists(null);
    try {
      const parsed = await readTopSongScreenshots(Array.from(files), setMsg);
      if (!parsed.length) {
        setMsg("Couldn't find any songs. Use screenshots of your top songs list, where each song shows how many times you played it.");
        return;
      }
      const top = topArtistsFromSongs(parsed);
      const found: FoundArtist[] = [];
      for (const a of top) {
        let name = a.name;
        let unsure = false;
        if (a.truncated) {
          setMsg(`Completing "${a.name}..."`);
          const full = await completeName(a.name);
          if (full) name = full;
          else unsure = true;
          await wait(1100); // the catalogue allows about one search per second
        }
        found.push({ name, listens: a.listens, unsure, keep: true });
      }
      const fullNames = new Map(found.map((f) => [normName(f.name).slice(0, 6), f.name]));
      setArtists(found);
      setSongs(
        parsed
          .filter((s) => s.title)
          .sort((x, y) => y.listens - x.listens)
          .slice(0, MAX)
          .map((s) => ({
            title: s.title!,
            artist: s.truncated ? fullNames.get(normName(s.artist).slice(0, 6)) ?? s.artist : s.artist,
            listens: s.listens,
            keep: true,
          })),
      );
      setMsg(`Found ${parsed.length} songs. Check the names, untick anything wrong, then add.`);
    } catch {
      setMsg("Couldn't read the screenshots. You can still search below.");
    }
  }

  function add() {
    onAdd(
      (artists ?? []).filter((a) => a.keep && a.name.trim()).map((a) => a.name.trim()),
      songs.filter((s) => s.keep && s.title.trim()).map((s) => ({ title: s.title.trim(), artist: s.artist.trim() })),
    );
    setArtists(null);
    setSongs([]);
    setMsg("Added. Reorder if you like, then save.");
  }

  return (
    <section className="panel space-y-3">
      <h2 className="font-semibold">Fill it in from screenshots</h2>
      <p className="text-sm text-muted">
        Screenshot your top songs list (the one that shows how many times you played each song). Take as many as you like while scrolling. We work out your top artists from them, on your device.
      </p>
      <label className="btn-ghost cursor-pointer">
        Choose screenshots
        <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => read(e.target.files)} />
      </label>
      {msg && <p className="text-sm text-fern">{msg}</p>}

      {artists && (
        <div className="space-y-4">
          <div>
            <p className="label">Top artists, by plays</p>
            <ul className="space-y-1.5">
              {artists.map((a, i) => (
                <li key={i} className="flex items-center gap-2">
                  <input type="checkbox" className="accent-fern" checked={a.keep}
                    onChange={(e) => setArtists((xs) => xs!.map((x, k) => (k === i ? { ...x, keep: e.target.checked } : x)))} />
                  <input className="input py-1.5" value={a.name}
                    onChange={(e) => setArtists((xs) => xs!.map((x, k) => (k === i ? { ...x, name: e.target.value, unsure: false } : x)))} />
                  <span className="w-16 shrink-0 text-right text-xs text-muted">{a.listens} plays</span>
                </li>
              ))}
            </ul>
            {artists.some((a) => a.unsure) && (
              <p className="mt-1 text-xs text-alert">Some names were cut off on screen and we couldn&apos;t complete them. Finish typing them above.</p>
            )}
          </div>
          {songs.length > 0 && (
            <div>
              <p className="label">Songs</p>
              <ul className="space-y-1.5">
                {songs.map((s, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <input type="checkbox" className="accent-fern" checked={s.keep}
                      onChange={(e) => setSongs((xs) => xs.map((x, k) => (k === i ? { ...x, keep: e.target.checked } : x)))} />
                    <input className="input py-1.5" value={s.title}
                      onChange={(e) => setSongs((xs) => xs.map((x, k) => (k === i ? { ...x, title: e.target.value } : x)))} />
                    <span className="w-28 shrink-0 truncate text-xs text-muted">by {s.artist}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <button className="btn-primary" onClick={add}>Add to my lists</button>
        </div>
      )}
    </section>
  );
}

function TasteForm() {
  const router = useRouter();
  const welcome = useSearchParams().get("welcome");
  const [artists, setArtists] = useState<Artist[]>([]);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const supabase = createClient();
    supabase.from("taste_artists").select("artist_key,name,rank").order("rank").then(({ data }) => setArtists(data ?? []));
    supabase.from("taste_tracks").select("track_key,title,artist_name").then(({ data }) => setTracks(data ?? []));
  }, []);

  function addArtist(h: ArtistHit) {
    setArtists((a) => (a.some((x) => x.artist_key === h.id) || a.length >= MAX ? a : [...a, { artist_key: h.id, name: h.name }]));
  }
  function addTrack(h: TrackHit) {
    setTracks((t) => (t.some((x) => x.track_key === h.id) || t.length >= MAX ? t : [...t, { track_key: h.id, title: h.title, artist_name: h.artist }]));
  }
  function addImported(names: string[], songs: { title: string; artist: string }[]) {
    setArtists((cur) => {
      const out = [...cur];
      for (const n of names) {
        const key = artistKey(n);
        if (out.length < MAX && !out.some((x) => x.artist_key === key)) out.push({ artist_key: key, name: n });
      }
      return out;
    });
    setTracks((cur) => {
      const out = [...cur];
      for (const s of songs) {
        const key = trackKey(s.title, s.artist);
        if (out.length < MAX && !out.some((x) => x.track_key === key)) out.push({ track_key: key, title: s.title, artist_name: s.artist });
      }
      return out;
    });
  }
  function move(i: number, d: -1 | 1) {
    setArtists((a) => {
      const j = i + d;
      if (j < 0 || j >= a.length) return a;
      const copy = [...a];
      [copy[i], copy[j]] = [copy[j], copy[i]];
      return copy;
    });
  }

  async function save() {
    setBusy(true);
    setError("");
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    const uid = user!.id;
    const results = await Promise.all([
      supabase.from("taste_artists").delete().eq("user_id", uid),
      supabase.from("taste_tracks").delete().eq("user_id", uid),
    ]);
    let failed = results.some((r) => r.error);
    if (!failed && artists.length) {
      const { error } = await supabase.from("taste_artists").insert(
        artists.map((a, i) => ({ user_id: uid, artist_key: a.artist_key, name: a.name, rank: i + 1 })),
      );
      failed = !!error;
    }
    if (!failed && tracks.length) {
      const { error } = await supabase.from("taste_tracks").insert(tracks.map((t) => ({ user_id: uid, ...t })));
      failed = !!error;
    }
    setBusy(false);
    if (failed) return setError("Couldn't save. Try again.");
    router.push("/app");
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="poster text-4xl">Your taste</h1>
        <p className="mt-1 text-sm text-muted">
          Up to {MAX} artists, favourite first, and a few songs you had on repeat. This is how we find people like you even if your twin never shows up.
        </p>
      </div>

      <ScreenshotImport onAdd={addImported} />

      <section className="panel space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="font-semibold">Top artists</h2>
          <span className="text-xs text-muted">{artists.length}/{MAX}</span>
        </div>
        <MusicSearch<ArtistHit> type="artist" placeholder="Search an artist" onPick={addArtist} disabled={artists.length >= MAX} />
        <ol className="space-y-1.5">
          {artists.map((a, i) => (
            <li key={a.artist_key} className="flex items-center gap-2 rounded-md border border-line px-3 py-2 text-sm">
              <span className="w-5 text-muted">{i + 1}</span>
              <span className="flex-1">{a.name}</span>
              <button type="button" className="px-1 text-muted hover:text-text" onClick={() => move(i, -1)} aria-label="Move up">↑</button>
              <button type="button" className="px-1 text-muted hover:text-text" onClick={() => move(i, 1)} aria-label="Move down">↓</button>
              <button type="button" className="px-1 text-muted hover:text-alert" onClick={() => setArtists((x) => x.filter((_, k) => k !== i))} aria-label="Remove">✕</button>
            </li>
          ))}
        </ol>
      </section>

      <section className="panel space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="font-semibold">Songs on repeat</h2>
          <span className="text-xs text-muted">{tracks.length}/{MAX}</span>
        </div>
        <MusicSearch<TrackHit> type="track" placeholder='Song title, or "Title - Artist"' onPick={addTrack} disabled={tracks.length >= MAX} />
        <ul className="space-y-1.5">
          {tracks.map((t, i) => (
            <li key={t.track_key} className="flex items-center gap-2 rounded-md border border-line px-3 py-2 text-sm">
              <span className="flex-1">{t.title} <span className="text-muted">by {t.artist_name}</span></span>
              <button type="button" className="px-1 text-muted hover:text-alert" onClick={() => setTracks((x) => x.filter((_, k) => k !== i))} aria-label="Remove">✕</button>
            </li>
          ))}
        </ul>
      </section>

      <p className="text-xs text-muted">
        Search by <a href="https://musicbrainz.org" target="_blank" rel="noopener noreferrer" className="underline">MusicBrainz</a>, the open music encyclopedia.
      </p>
      {error && <p className="text-sm text-alert">{error}</p>}
      <div className="flex gap-2">
        <button className="btn-primary" onClick={save} disabled={busy}>{busy ? "Saving..." : "Save"}</button>
        {welcome && <button className="btn-ghost" onClick={() => router.push("/app")}>Skip for now</button>}
      </div>
    </div>
  );
}

export default function TastePage() {
  return (
    <Suspense>
      <TasteForm />
    </Suspense>
  );
}
