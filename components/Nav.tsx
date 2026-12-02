"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const TABS = [
  { href: "/app", label: "Discover" },
  { href: "/app/requests", label: "Requests" },
  { href: "/app/matches", label: "Matches" },
  { href: "/app/settings", label: "Me" },
];

export function Nav() {
  const path = usePathname();
  const [inbox, setInbox] = useState(0);

  useEffect(() => {
    const supabase = createClient();
    const load = () => supabase.rpc("inbox_count").then(({ data }) => setInbox(data ?? 0));
    load();
    const t = setInterval(load, 30000);
    window.addEventListener("focus", load);
    return () => {
      clearInterval(t);
      window.removeEventListener("focus", load);
    };
  }, [path]);

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-ink">
      <ul className="mx-auto grid max-w-xl grid-cols-4">
        {TABS.map((t) => {
          const active = t.href === "/app" ? path === "/app" : path.startsWith(t.href);
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center justify-center gap-1.5 border-t-2 py-3.5 text-sm font-medium ${
                  active ? "border-fern text-text" : "border-transparent text-muted hover:text-text"
                }`}
              >
                {t.label}
                {t.href === "/app/requests" && inbox > 0 && (
                  <span className="rounded-full bg-alert px-1.5 text-[11px] font-bold text-ink">{inbox}</span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
