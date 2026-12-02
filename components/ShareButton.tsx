"use client";

import { useState } from "react";
import { APP_NAME } from "@/lib/config";

export function ShareButton({ className = "btn-ghost", label = "Share the link" }: { className?: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = window.location.origin;
    const text = `Your recap says you have a music twin. ${APP_NAME} helps you actually find them.`;
    if (navigator.share) {
      try {
        await navigator.share({ title: APP_NAME, text, url });
        return;
      } catch {
        // cancelled: fall through to copying
      }
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button type="button" className={className} onClick={share}>
      {copied ? "Link copied" : label}
    </button>
  );
}
