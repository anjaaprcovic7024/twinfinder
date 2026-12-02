import Link from "next/link";
import { APP_NAME } from "@/lib/config";

export default function Terms() {
  return (
    <main className="mx-auto max-w-2xl space-y-4 px-5 py-10 text-sm leading-relaxed text-muted">
      <Link href="/" className="text-text underline">← Back</Link>
      <h1 className="poster text-4xl text-text">Terms</h1>
      <p>You must be 18 or older to use {APP_NAME}.</p>
      <p>Only enter details that are true and only about yourself, except for the twin details shown to you in your own recap.</p>
      <p>Be decent. Harassment, spam, fake profiles or contacting minors gets you removed.</p>
      <p>Once you share a handle with a match, they may save it. Unmatching removes it from the app but can&apos;t erase what they already copied.</p>
      <p>{APP_NAME} is an independent fan project. It is not affiliated with, endorsed by or connected to Spotify or any other streaming service, and it doesn&apos;t use their services or data.</p>
      <p>The service is provided as is, without guarantees that you will find your twin.</p>
    </main>
  );
}
