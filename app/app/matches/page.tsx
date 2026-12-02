"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { AnonCard } from "@/components/AnonCard";
import { SafetyMenu } from "@/components/SafetyMenu";
import { PLATFORMS } from "@/lib/config";
import type { Match } from "@/lib/types";

function profileUrl(platform: string, handle: string) {
  const h = handle.replace(/^@/, "");
  if (platform === "instagram") return `https://instagram.com/${h}`;
  if (platform === "tiktok") return `https://tiktok.com/@${h}`;
  if (platform === "x") return `https://x.com/${h}`;
  return null;
}

export default function Matches() {
  const [items, setItems] = useState<Match[] | null>(null);
  const [hasHandles, setHasHandles] = useState(true);

  const load = useCallback(async () => {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    const [m, h] = await Promise.all([
      supabase.rpc("my_matches"),
      supabase.from("contact_handles").select("platform", { count: "exact", head: true }).eq("user_id", user!.id),
    ]);
    setItems((m.data as Match[]) ?? []);
    setHasHandles((h.count ?? 0) > 0);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function unmatch(userKey: string) {
    if (!confirm("Unmatch? They lose access to your handles in the app. If they already saved them somewhere, we can't undo that.")) return;
    await createClient().rpc("unmatch", { p_other: userKey });
    load();
  }

  return (
    <div className="space-y-4">
      <h1 className="poster text-4xl">Matches</h1>
      {!hasHandles && (
        <div className="rounded-xl border border-alert/60 bg-alert/10 px-4 py-3 text-sm">
          You haven&apos;t added any handles, so your matches have no way to reach you.{" "}
          <Link href="/app/settings" className="underline">Add one</Link>
        </div>
      )}
      {items === null && <p className="text-sm text-muted">Loading...</p>}
      {items?.length === 0 && <p className="text-sm text-muted">No matches yet. When someone accepts, they show up here with their handles.</p>}
      {items?.map((m) => (
        <AnonCard key={m.connection_id} card={m.card} kind={m.kind}>
          <div className="w-full space-y-1.5">
            {Object.keys(m.handles).length === 0 && (
              <p className="text-sm text-muted">They haven&apos;t added a handle yet.</p>
            )}
            {PLATFORMS.filter((p) => m.handles[p.key]).map((p) => {
              const handle = m.handles[p.key];
              const url = profileUrl(p.key, handle);
              return (
                <p key={p.key} className="text-sm">
                  <span className="text-muted">{p.label}: </span>
                  {url ? <a href={url} target="_blank" rel="noopener noreferrer" className="font-semibold underline">{p.prefix}{handle.replace(/^@/, "")}</a>
                       : <span className="font-semibold">{handle}</span>}
                </p>
              );
            })}
          </div>
          <button className="text-xs text-muted underline" onClick={() => unmatch(m.user_key)}>Unmatch</button>
          <SafetyMenu userKey={m.user_key} onDone={load} />
        </AnonCard>
      ))}
    </div>
  );
}
