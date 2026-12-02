import Link from "next/link";
import { APP_NAME } from "@/lib/config";

// Starting-point text. Have it checked before a real public launch and fill
// in the operator name and contact address.
export default function Privacy() {
  return (
    <main className="mx-auto max-w-2xl space-y-4 px-5 py-10 text-sm leading-relaxed text-muted">
      <Link href="/" className="text-text underline">← Back</Link>
      <h1 className="poster text-4xl text-text">Privacy</h1>
      <p><b className="text-text">Who runs this:</b> {APP_NAME} is run by [YOUR NAME], contact [YOUR EMAIL].</p>
      <p><b className="text-text">What we store:</b> your email (for sign-in), birth year and star sign (we check your full birth date once to confirm you&apos;re 18+ and don&apos;t keep it), your city rounded to about 1 km, optionally the month you joined your streaming app and when you usually listen, the twin details you enter, your chosen artists and songs, the handles you add, and your requests, matches, blocks and reports.</p>
      <p><b className="text-text">Screenshots:</b> read on your device. They are never uploaded or stored.</p>
      <p><b className="text-text">Who sees what:</b> other users only see an anonymous card: age range, star sign, nearest city, and the artists and songs you have in common. Your handles are shown only to people you have both accepted. Your email is never shown.</p>
      <p><b className="text-text">Why:</b> to run the matching you signed up for (performance of the service). We don&apos;t sell data, show ads or use it for anything else.</p>
      <p><b className="text-text">Where:</b> data is stored with our database provider, Supabase. City search uses Open-Meteo and music search uses MusicBrainz; only the text you type is sent to them.</p>
      <p><b className="text-text">Your rights:</b> you can edit everything in the app and delete your account and all its data at any time under Me → Delete. For anything else, email us.</p>
      <p><b className="text-text">Age:</b> the service is for people 18 and over only.</p>
    </main>
  );
}
