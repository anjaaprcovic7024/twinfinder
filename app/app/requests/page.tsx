"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { AnonCard } from "@/components/AnonCard";
import type { InboxItem, OutgoingItem } from "@/lib/types";

const STATUS: Record<OutgoingItem["status"], string> = {
  pending: "Waiting",
  accepted: "Accepted, see Matches",
  expired: "Expired",
};

function daysLeft(iso: string) {
  const d = Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000);
  return d <= 1 ? "expires today" : `${d} days left`;
}

export default function Requests() {
  const [inbox, setInbox] = useState<InboxItem[] | null>(null);
  const [outgoing, setOutgoing] = useState<OutgoingItem[]>([]);

  const load = useCallback(async () => {
    const supabase = createClient();
    const [a, b] = await Promise.all([supabase.rpc("my_inbox"), supabase.rpc("my_outgoing")]);
    setInbox((a.data as InboxItem[]) ?? []);
    setOutgoing((b.data as OutgoingItem[]) ?? []);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function respond(id: string, accept: boolean) {
    await createClient().rpc("respond_request", { p_id: id, p_accept: accept });
    load();
  }

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h1 className="poster text-4xl">Someone wants to connect</h1>
        <p className="text-sm text-muted">
          If you accept, you both see the handles you chose to share. If you don&apos;t, the request quietly expires; they&apos;re never told you said no.
        </p>
        {inbox === null && <p className="text-sm text-muted">Loading...</p>}
        {inbox?.length === 0 && <p className="text-sm text-muted">Nothing new right now.</p>}
        {inbox?.map((r) => (
          <AnonCard key={r.id} card={r.card} kind={r.kind}>
            <button className="btn-primary" onClick={() => respond(r.id, true)}>Accept</button>
            <button className="btn-ghost" onClick={() => respond(r.id, false)}>No thanks</button>
            <span className="text-xs text-muted">{daysLeft(r.expires_at)}</span>
          </AnonCard>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="poster text-3xl">You sent</h2>
        {outgoing.length === 0 && <p className="text-sm text-muted">No requests sent in the last 30 days.</p>}
        {outgoing.map((r) => (
          <div key={r.id} className="panel flex items-center justify-between gap-3 py-3">
            <div className="text-sm">
              <p className="font-semibold">
                {r.kind === "twin" ? "Possible twin" : `${r.card.score}% taste match`}
              </p>
              <p className="text-muted">{r.card.age_range.replace("-", "–")}, near {r.card.area}</p>
            </div>
            <span className={`chip ${r.status === "accepted" ? "border-fern text-fern" : ""}`}>{STATUS[r.status]}</span>
          </div>
        ))}
      </section>
    </div>
  );
}
