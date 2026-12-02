"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { CityPicker } from "@/components/CityPicker";
import { MonthYearPicker } from "@/components/MonthYearPicker";
import { LISTEN_TIMES, PLATFORMS } from "@/lib/config";
import type { Place } from "@/lib/types";

const VISIBILITY = [
  { key: "twin_and_suggestions", label: "Twin + similar taste", body: "Your twin can find you, and people with similar taste see you as a suggestion." },
  { key: "twin_only", label: "Only my twin", body: "You only show up for people whose twin slide describes you (and the other way round)." },
  { key: "hidden", label: "Hidden", body: "Nobody sees you. Existing matches stay." },
] as const;

export default function Settings() {
  const router = useRouter();
  const [visibility, setVisibility] = useState("twin_and_suggestions");
  const [handles, setHandles] = useState<Record<string, string>>({});
  const [place, setPlace] = useState<Place | null>(null);
  const [joined, setJoined] = useState("");
  const [listens, setListens] = useState("");
  const [saved, setSaved] = useState("");

  useEffect(() => {
    const supabase = createClient();
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      const { data: p } = await supabase.from("profiles").select("*").eq("id", user!.id).single();
      if (p) {
        setVisibility(p.visibility);
        setPlace({ name: p.city_name, country: p.country ?? "", lat: p.lat, lon: p.lon });
        setJoined(p.spotify_joined ? p.spotify_joined.slice(0, 7) : "");
        setListens(p.listens_at ?? "");
      }
      const { data: h } = await supabase.from("contact_handles").select("platform,handle").eq("user_id", user!.id);
      setHandles(Object.fromEntries((h ?? []).map((r) => [r.platform, r.handle])));
    })();
  }, []);

  function flash(msg: string) {
    setSaved(msg);
    setTimeout(() => setSaved(""), 2500);
  }

  async function saveVisibility(v: string) {
    setVisibility(v);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    await supabase.from("profiles").update({ visibility: v }).eq("id", user!.id);
    flash("Visibility saved");
  }

  async function saveHandles() {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    const uid = user!.id;
    const keep = Object.entries(handles).filter(([, h]) => h.trim());
    const drop = PLATFORMS.map((p) => p.key).filter((k) => !handles[k]?.trim());
    if (keep.length) {
      await supabase.from("contact_handles").upsert(keep.map(([platform, handle]) => ({ user_id: uid, platform, handle: handle.trim() })));
    }
    if (drop.length) await supabase.from("contact_handles").delete().eq("user_id", uid).in("platform", drop);
    flash("Handles saved");
  }

  async function saveDetails() {
    if (!place) return;
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    await supabase.from("profiles").update({
      city_name: place.name,
      country: place.country || null,
      lat: Math.round(place.lat * 100) / 100,
      lon: Math.round(place.lon * 100) / 100,
      spotify_joined: joined ? `${joined}-01` : null,
      listens_at: listens || null,
    }).eq("id", user!.id);
    flash("Details saved");
  }

  async function signOut() {
    await createClient().auth.signOut();
    router.replace("/");
  }

  async function deleteAccount() {
    if (!confirm("Delete your account and everything in it? This can't be undone.")) return;
    const supabase = createClient();
    await supabase.rpc("delete_my_account");
    await supabase.auth.signOut();
    router.replace("/");
  }

  return (
    <div className="space-y-6">
      <h1 className="poster text-4xl">Me</h1>
      {saved && <div className="fixed top-4 left-1/2 z-40 -translate-x-1/2 rounded-full bg-fern px-4 py-1.5 text-sm font-semibold text-ink">{saved}</div>}

      <div className="grid grid-cols-2 gap-2">
        <Link href="/app/twin" className="btn-ghost">Edit twin slide</Link>
        <Link href="/app/taste" className="btn-ghost">Edit taste</Link>
      </div>

      <section className="panel space-y-3">
        <h2 className="font-semibold">Handles you share after a match</h2>
        <p className="text-sm text-muted">Only people you both said yes to can see these. Add at least one.</p>
        {PLATFORMS.map((p) => (
          <div key={p.key}>
            <label className="label">{p.label}</label>
            <input className="input" maxLength={60} placeholder={p.key === "other" ? "e.g. Snapchat: name" : `${p.prefix}yourname`}
              value={handles[p.key] ?? ""} onChange={(e) => setHandles((h) => ({ ...h, [p.key]: e.target.value }))} />
          </div>
        ))}
        <button className="btn-primary" onClick={saveHandles}>Save handles</button>
      </section>

      <section className="panel space-y-3">
        <h2 className="font-semibold">Who can see me</h2>
        {VISIBILITY.map((v) => (
          <label key={v.key} className={`flex cursor-pointer gap-3 rounded-xl border p-3 ${visibility === v.key ? "border-fern" : "border-line"}`}>
            <input type="radio" name="vis" className="mt-1 accent-fern" checked={visibility === v.key} onChange={() => saveVisibility(v.key)} />
            <span>
              <span className="block text-sm font-semibold">{v.label}</span>
              <span className="block text-xs text-muted">{v.body}</span>
            </span>
          </label>
        ))}
      </section>

      <section className="panel space-y-3">
        <h2 className="font-semibold">Your details</h2>
        <div>
          <label className="label">Where you live</label>
          <CityPicker value={place} onChange={setPlace} />
        </div>
        <div>
          <label className="label">Joined your streaming app</label>
          <MonthYearPicker value={joined} onChange={setJoined} />
        </div>
        <div>
          <label className="label">Usually listen</label>
          <select className="input" value={listens} onChange={(e) => setListens(e.target.value)}>
            <option value="">Not sure</option>
            {LISTEN_TIMES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </div>
        <p className="text-xs text-muted">Birth date can&apos;t be changed. Delete the account and start over if it&apos;s wrong.</p>
        <button className="btn-primary" onClick={saveDetails} disabled={!place}>Save details</button>
      </section>

      <section className="space-y-2">
        <button className="btn-ghost w-full" onClick={signOut}>Sign out</button>
        <button className="btn w-full text-alert" onClick={deleteAccount}>Delete my account and all data</button>
        <p className="text-center text-xs text-muted">
          <Link href="/privacy" className="underline">Privacy</Link> <span className="mx-2" /> <Link href="/terms" className="underline">Terms</Link>
        </p>
      </section>
    </div>
  );
}
