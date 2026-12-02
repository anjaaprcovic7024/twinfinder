// Supabase Edge Function: sends "matches are open" and "a possible twin just
// joined" emails through Resend. Called every few minutes by pg_cron (see
// README). Deploy with:  supabase functions deploy notify --no-verify-jwt
//
// Secrets (supabase secrets set ...):
//   RESEND_API_KEY  API key from resend.com
//   NOTIFY_FROM     e.g. "Twinfinder <hello@yourdomain.com>" (a domain verified in Resend)
//   APP_URL         e.g. https://twinfinder.vercel.app
//   CRON_SECRET     any long random string; the cron job sends it in a header
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided automatically.

import { createClient } from "jsr:@supabase/supabase-js@2";

type Pending = {
  user_id: string;
  email: string;
  kind: "reveal" | "twin";
  twin_count: number;
  taste_count: number;
  twin_ids: string[];
};

const APP_URL = Deno.env.get("APP_URL") ?? "";
const FROM = Deno.env.get("NOTIFY_FROM") ?? "";
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const CRON_SECRET = Deno.env.get("CRON_SECRET") ?? "";

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

function message(p: Pending): { subject: string; text: string } {
  const link = `${APP_URL}/app`;
  const footer = `\n\nYou're getting this because you signed up for Twinfinder. To stop all emails, delete your account under Me in the app.`;
  if (p.kind === "twin") {
    return {
      subject: "Someone who might be your twin just joined",
      text: `A new member fits the twin your recap showed you. Have a look and decide if you want to connect:\n${link}${footer}`,
    };
  }
  if (p.twin_count > 0) {
    return {
      subject: "Matches are open, and we may have found your twin",
      text: `Matches just opened. We found ${plural(p.twin_count, "possible twin", "possible twins")}` +
        (p.taste_count ? ` and ${plural(p.taste_count, "person", "people")} with similar taste` : "") +
        `.\n${link}${footer}`,
    };
  }
  if (p.taste_count > 0) {
    return {
      subject: "Matches are open",
      text: `Matches just opened. Your twin hasn't joined yet, but ${plural(p.taste_count, "person has", "people have")} similar taste to yours.\n${link}\n\nWe'll email you as soon as someone who fits your twin slide signs up.${footer}`,
    };
  }
  return {
    subject: "Matches are open",
    text: `Matches just opened. Nobody fits your twin slide or your taste yet, so we'll email you as soon as someone does. Sharing the link with friends speeds that up:\n${APP_URL}${footer}`,
  };
}

Deno.serve(async (req) => {
  if (!CRON_SECRET || req.headers.get("x-cron-secret") !== CRON_SECRET) {
    return new Response("forbidden", { status: 403 });
  }
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  const { data, error } = await supabase.rpc("pending_notifications", { p_limit: 50 });
  if (error) return Response.json({ error: error.message }, { status: 500 });

  let sent = 0;
  const failed: string[] = [];
  for (const p of (data ?? []) as Pending[]) {
    const { subject, text } = message(p);
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM, to: [p.email], subject, text }),
    });
    if (!res.ok) {
      failed.push(`${res.status}`);
      if (res.status === 429) break; // rate limited: try again next run
      continue;
    }
    await supabase.rpc("mark_notified", { p_user: p.user_id, p_kind: p.kind, p_twins: p.twin_ids });
    sent++;
    await new Promise((r) => setTimeout(r, 600)); // stay under the provider's per-second limit
  }
  return Response.json({ sent, failed });
});
