import { NextResponse } from "next/server";
import { artistKey, trackKey } from "@/lib/normalize";

// Small proxy to the MusicBrainz search API so we can send the User-Agent
// their rules ask for, and cache popular searches.
// Results carry normalised-name keys instead of MusicBrainz ids, so they match
// names read from screenshots or typed by hand (see lib/normalize.ts).

const UA = `Twinfinder/0.1 ( ${process.env.MUSICBRAINZ_CONTACT ?? "contact-not-set"} )`;

function escapeLucene(s: string) {
  return s.replace(/([+\-!(){}\[\]^"~*?:\\/]|&&|\|\|)/g, "\\$1");
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") === "track" ? "track" : "artist";
  const q = (searchParams.get("q") ?? "").trim().slice(0, 100);
  if (q.length < 2) return NextResponse.json([]);

  let url: string;
  if (type === "artist") {
    url = `https://musicbrainz.org/ws/2/artist?fmt=json&limit=8&query=${encodeURIComponent(escapeLucene(q))}`;
  } else {
    // "Harvey - Her's" searches title and artist; plain text searches titles.
    const [title, artist] = q.split(/\s+-\s+/);
    const query = artist
      ? `recording:(${escapeLucene(title)}) AND artist:(${escapeLucene(artist)})`
      : escapeLucene(q);
    url = `https://musicbrainz.org/ws/2/recording?fmt=json&limit=15&query=${encodeURIComponent(query)}`;
  }

  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "application/json" },
    next: { revalidate: 86400 },
  });
  if (!res.ok) return NextResponse.json({ error: "search_unavailable" }, { status: 503 });
  const data = await res.json();

  if (type === "artist") {
    return NextResponse.json(
      (data.artists ?? []).map((a: Record<string, string>) => ({
        id: artistKey(a.name),
        name: a.name,
        detail: [a.disambiguation, a.country].filter(Boolean).join(", "),
      })),
    );
  }

  const seen = new Set<string>();
  const out: { id: string; title: string; artist: string }[] = [];
  for (const r of data.recordings ?? []) {
    const artist = (r["artist-credit"] ?? []).map((c: { name: string; joinphrase?: string }) => c.name + (c.joinphrase ?? "")).join("").trim();
    const primary = r["artist-credit"]?.[0]?.name ?? artist;
    const key = trackKey(r.title, primary);
    if (!artist || seen.has(key)) continue;
    seen.add(key);
    out.push({ id: key, title: r.title, artist });
    if (out.length >= 8) break;
  }
  return NextResponse.json(out);
}
