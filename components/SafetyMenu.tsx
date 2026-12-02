"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

const REASONS = [
  { key: "underage", label: "Seems under 18" },
  { key: "harassment", label: "Harassment or creepy behaviour" },
  { key: "fake", label: "Fake or spam" },
  { key: "other", label: "Something else" },
] as const;

// Block / report for one anonymous user. Reporting also blocks.
export function SafetyMenu({ userKey, onDone }: { userKey: string; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string>("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function block() {
    if (!confirm("Block this person? You won't see each other again.")) return;
    setBusy(true);
    await createClient().rpc("block_user", { p_other: userKey });
    onDone();
  }

  async function report() {
    if (!reason) return;
    setBusy(true);
    await createClient().rpc("report_user", { p_other: userKey, p_reason: reason, p_note: note || null });
    onDone();
  }

  if (!open) {
    return (
      <button type="button" className="text-xs text-muted underline" onClick={() => setOpen(true)}>
        Block or report
      </button>
    );
  }

  return (
    <div className="mt-2 w-full space-y-2 rounded-xl border border-line p-3">
      <select className="input" value={reason} onChange={(e) => setReason(e.target.value)}>
        <option value="">Report reason...</option>
        {REASONS.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
      </select>
      <input className="input" placeholder="Optional note" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-ghost" disabled={!reason || busy} onClick={report}>Report and block</button>
        <button type="button" className="btn-ghost" disabled={busy} onClick={block}>Just block</button>
        <button type="button" className="text-xs text-muted underline" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </div>
  );
}
