"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { AnonCard } from "@/components/AnonCard";
import { SafetyMenu } from "@/components/SafetyMenu";
import { PreLaunch } from "@/components/PreLaunch";
import { ShareButton } from "@/components/ShareButton";
import type { Suggestion } from "@/lib/types";
import type { LaunchStatus } from "@/lib/launch";

const MESSAGES: Record<string, string> = {
  sent: "Request sent. If they say yes, you'll see their handle under Matches.",
  already_exists: "You already have a request with this person.",
  daily_limit: "That's 10 requests today. Try again tomorrow.",
  not_available: "This person isn't available anymore.",
  no_profile: "Finish your profile first.",
  not_open_yet: "Matches aren't open yet.",
};

export default function Discover() {
  const [items, setItems] = useState<Suggestion[] | null>(null);
  const [setup, setSetup] = useState({ twin: true, taste: true, handles: true });
  const [launch, setLaunch] = useState<LaunchStatus | null>(null);
  const [memberNumber, setMemberNumber] = useState<number | null>(null);
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    const [{ data }, twin, taste, handles, status, member] = await Promise.all([
      supabase.rpc("get_suggestions"),
      supabase.from("twin_descriptions").select("owner", { count: "exact", head: true }),
      supabase.from("taste_artists").select("artist_key", { count: "exact", head: true }),
      supabase.from("contact_handles").select("platform", { count: "exact", head: true }).eq("user_id", user!.id),
      supabase.rpc("launch_status"),
      supabase.rpc("my_member_number"),
    ]);
    setItems((data as Suggestion[]) ?? []);
    setSetup({ twin: (twin.count ?? 0) > 0, taste: (taste.count ?? 0) > 0, handles: (handles.count ?? 0) > 0 });
    setLaunch(status.data as LaunchStatus);
    setMemberNumber(member.data as number);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function connect(s: Suggestion) {
    const { data } = await createClient().rpc("send_request", { p_to: s.user_key, p_kind: s.kind });
    setNotice(MESSAGES[data as string] ?? "Something went wrong.");
    if (data === "sent" || data === "already_exists" || data === "not_available") {
      setItems((prev) => prev?.filter((x) => x.user_key !== s.user_key) ?? null);
    }
  }

  if (launch && !launch.open) {
    return <PreLaunch status={launch} memberNumber={memberNumber} setup={setup} />;
  }

  const twins = items?.filter((s) => s.kind === "twin") ?? [];
  const taste = items?.filter((s) => s.kind === "taste") ?? [];

  return (
    <div className="space-y-6">
      {(!setup.twin || !setup.taste) && (
        <div className="panel space-y-3">
          <p className="font-semibold">Finish setting up to get better matches</p>
          <div className="flex flex-wrap gap-2">
            {!setup.twin && <Link href="/app/twin" className="btn-primary">Add your twin slide</Link>}
            {!setup.taste && <Link href="/app/taste" className="btn-ghost">Pick your top artists</Link>}
          </div>
        </div>
      )}

      {notice && (
        <div className="rounded-xl border border-fern/50 bg-fern/10 px-4 py-3 text-sm">{notice}</div>
      )}

      {items === null && <p className="text-sm text-muted">Looking for your people...</p>}

      {twins.length > 0 && (
        <section className="space-y-3">
          <h2 className="poster text-3xl">Possible twins</h2>
          {twins.map((s) => (
            <AnonCard key={s.user_key} card={s.card} kind="twin">
              <button className="btn-primary" onClick={() => connect(s)}>That&apos;s my twin, connect</button>
              <SafetyMenu userKey={s.user_key} onDone={load} />
            </AnonCard>
          ))}
        </section>
      )}

      {items !== null && twins.length === 0 && setup.twin && (
        <div className="panel">
          <p className="font-semibold">Your twin hasn&apos;t joined yet</p>
          <p className="mt-1 text-sm text-muted">
            We check every new person against your twin slide and email you the moment someone fits. Sharing the link helps them find it.
          </p>
          <div className="mt-3"><ShareButton /></div>
        </div>
      )}

      {taste.length > 0 && (
        <section className="space-y-3">
          <h2 className="poster text-3xl">Similar taste</h2>
          {taste.map((s) => (
            <AnonCard key={s.user_key} card={s.card} kind="taste">
              <button className="btn-ghost" onClick={() => connect(s)}>Connect</button>
              <SafetyMenu userKey={s.user_key} onDone={load} />
            </AnonCard>
          ))}
        </section>
      )}

      {items !== null && items.length === 0 && setup.taste && (
        <p className="text-sm text-muted">No suggestions right now. New people join all the time, so check back later.</p>
      )}
    </div>
  );
}
