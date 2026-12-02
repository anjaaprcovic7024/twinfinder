"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Logo } from "@/components/Logo";

const GOOGLE_ENABLED = process.env.NEXT_PUBLIC_ENABLE_GOOGLE === "true";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");

  const redirectTo = () => `${window.location.origin}/auth/callback`;

  async function sendLink(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    const { error } = await createClient().auth.signInWithOtp({
      email,
      options: { emailRedirectTo: redirectTo() },
    });
    if (error) {
      setError(error.message);
      setState("error");
    } else {
      setState("sent");
    }
  }

  async function google() {
    await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: redirectTo() },
    });
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5">
      <div className="mb-8"><Logo /></div>
      <div className="panel">
        {state === "sent" ? (
          <div>
            <h1 className="poster mb-2 text-3xl">Check your inbox</h1>
            <p className="text-sm text-muted">We sent a sign-in link to <b className="text-text">{email}</b>. Open it on this device.</p>
          </div>
        ) : (
          <form onSubmit={sendLink} className="space-y-4">
            <h1 className="poster text-3xl">Sign in or create an account</h1>
            <div>
              <label className="label" htmlFor="email">Email</label>
              <input id="email" type="email" required className="input" value={email}
                onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
            </div>
            <button className="btn-primary w-full" disabled={state === "sending"}>
              {state === "sending" ? "Sending..." : "Email me a sign-in link"}
            </button>
            {GOOGLE_ENABLED && (
              <button type="button" onClick={google} className="btn-ghost w-full">Continue with Google</button>
            )}
            {state === "error" && <p className="text-sm text-alert">{error}</p>}
            <p className="text-xs text-muted">No passwords. Your email is never shown to other users.</p>
          </form>
        )}
      </div>
    </main>
  );
}
