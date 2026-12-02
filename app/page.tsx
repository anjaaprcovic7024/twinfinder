import Link from "next/link";
import { Logo } from "@/components/Logo";
import { AnonCard } from "@/components/AnonCard";
import { APP_NAME } from "@/lib/config";
import { LaunchStrip } from "@/components/LaunchStrip";

const steps = [
  {
    title: "Upload your twin slide",
    body: "The text is read on your phone. The screenshot itself never leaves it.",
  },
  {
    title: "Add yourself",
    body: "Your city, birth date and a few favourite artists, so your twin's slide can point to you, and so we can suggest people with similar taste.",
  },
  {
    title: "Both say yes",
    body: "Everyone stays anonymous. Only when you both accept do you see each other's Instagram or TikTok.",
  },
];

const example = {
  age_range: "22-25",
  area: "Ljubljana, Slovenia",
  star_sign: "Leo",
  twin_level: 2 as const,
  score: 64,
  shared_artists: ["Phoebe Bridgers", "Gibonni", "Japanese Breakfast", "Beach House", "Darko Rundek", "Wet Leg"],
  shared_tracks: ["Motion Sickness - Phoebe Bridgers"],
};

export default function Home() {
  return (
    <main className="mx-auto max-w-5xl px-5 pb-16">
      <header className="flex items-center justify-between py-5">
        <Logo />
        <Link href="/login" className="btn-ghost">Sign in</Link>
      </header>

      <section className="grid items-end gap-10 pt-10 pb-16 md:grid-cols-[1.4fr_1fr] md:pt-20">
        <div>
          <h1 className="poster text-[clamp(3.25rem,10vw,6.5rem)]">
            Your recap said you have a twin. Now meet them.
          </h1>
          <p className="mt-6 max-w-md text-lg text-muted">
            Upload your twin slide and add a few favourite artists. We look for the person it describes, and for anyone whose taste overlaps with yours.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link href="/login" className="btn-primary px-6 py-3 text-base">Find my twin</Link>
            <span className="text-sm text-muted">Free, 18+ only</span>
          </div>
          <div className="mt-10"><LaunchStrip /></div>
        </div>

        <div className="md:pb-2">
          <AnonCard card={example} kind="twin" />
          <p className="mt-2 text-xs text-muted">An example of what a match looks like. Names and socials stay hidden until you both accept.</p>
        </div>
      </section>

      <section className="border-t border-line pt-10">
        <h2 className="poster mb-6 text-4xl">How it works</h2>
        <ol className="grid gap-8 md:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.title} className="flex gap-4">
              <span className="poster text-5xl text-fern">{i + 1}</span>
              <div>
                <h3 className="font-semibold">{s.title}</h3>
                <p className="mt-1 text-sm text-muted">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <footer className="mt-20 border-t border-line pt-6 text-sm text-muted">
        <p className="max-w-2xl">
          {APP_NAME} is an independent fan project. It isn&apos;t affiliated with Spotify or any streaming service and never connects to your account. Artist and song search uses{" "}
          <a href="https://musicbrainz.org" className="underline hover:text-text">MusicBrainz</a>, the open music encyclopedia.
        </p>
        <p className="mt-3 flex gap-4">
          <Link href="/privacy" className="underline hover:text-text">Privacy</Link>
          <Link href="/terms" className="underline hover:text-text">Terms</Link>
        </p>
      </footer>
    </main>
  );
}
