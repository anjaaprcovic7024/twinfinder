# Twinfinder

Your year-in-music recap told you that you have a "twin" somewhere. Twinfinder helps the two of you actually find each other, and matches you with people of similar taste in the meantime.

- **Twin matching.** You upload your twin slide (read on-device with OCR, never uploaded) and enter your own details. When someone's twin slide describes you, or yours describes them, you both get a card. If both slides also show the same shared song or the same number of shared artists, it's marked as almost certain.
- **Taste matching.** Upload screenshots of your top songs list and the app reads titles, artists and play counts on-device, works out your top artists and asks you to confirm. Or search (MusicBrainz) and add anything missing as typed. Rank-weighted similarity suggests people like you even if your twin never signs up.
- **No chat, mutual consent.** Everyone appears as an anonymous card (age range, star sign, nearest city, what you have in common). You send a request; if the other person accepts, you both see the handles you chose to share. Declined requests look "pending" and then "expired" to the sender.
- **Safety.** 18+ only (birth date checked once, only the year is stored; under-18 accounts are blocked from retrying), 10 requests a day, block, report, and an "underage" report hides the profile until reviewed.
- **Privacy enforced in the database.** Other users' rows are never readable directly. Everything about other people comes from `SECURITY DEFINER` functions that return anonymous cards, and an RLS policy only lets you read someone's handles when you're matched.

Independent fan project, not affiliated with Spotify or any streaming service, and it doesn't use their API or data.

- **Launch day.** Until `app_config.reveal_at` (Sunday 6 December 2026, 20:00 Belgrade time) matching is locked in the database. People sign up, see their member number and a countdown, and finish their profile. At the reveal everyone gets their matches at once and an email. After that the app works normally, and a new possible twin triggers an email to the person it fits.

## Stack

Next.js 15 (App Router) · Supabase (Postgres, Auth, RLS) · Tailwind CSS 4 · tesseract.js (in-browser OCR) · Open-Meteo geocoding · MusicBrainz search

## Run it

### 1. Supabase
1. Create a free project at supabase.com.
2. SQL Editor → New query → paste all of `supabase/schema.sql` → Run.
3. Authentication → URL Configuration:
   - **Site URL**: your app URL (e.g. `https://twinfinder.vercel.app`, or `http://localhost:3000` while developing)
   - **Redirect URLs**: add `http://localhost:3000/auth/callback` and `https://YOUR-DOMAIN/auth/callback`
4. Project Settings → API: copy the Project URL and the `anon` public key.

Supabase's built-in email sender is heavily rate limited (a few emails per hour). Before sharing the link widely, set up custom SMTP (Authentication → Emails → SMTP, e.g. Resend's free tier), or enable Google sign-in (Authentication → Providers → Google) and set `NEXT_PUBLIC_ENABLE_GOOGLE=true`.

### Emails (launch + "possible twin joined")
1. Create a free account at resend.com, verify a domain you own, create an API key. Check their sending limits for your plan: the reveal emails go to everyone within minutes, and free plans cap emails per day.
2. Install the Supabase CLI, then from the project folder:
   ```bash
   supabase login
   supabase link --project-ref YOUR-PROJECT-REF
   supabase secrets set RESEND_API_KEY=re_xxx NOTIFY_FROM="Twinfinder <hello@yourdomain.com>" APP_URL=https://your-app.vercel.app CRON_SECRET=some-long-random-string
   supabase functions deploy notify --no-verify-jwt
   ```
3. Supabase dashboard → Database → Extensions: enable `pg_cron` and `pg_net`. Then in the SQL Editor:
   ```sql
   select cron.schedule('twinfinder-notify', '*/10 * * * *', $$
     select net.http_post(
       url := 'https://YOUR-PROJECT-REF.supabase.co/functions/v1/notify',
       headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', 'some-long-random-string'),
       body := '{}'::jsonb
     );
   $$);
   ```
   Each run sends up to 50 emails, so after the reveal everyone is covered within a few runs. Before the reveal it does nothing.

To move the launch: `update public.app_config set reveal_at = '2026-12-13 19:00:00+00';`

### 2. Local
```bash
cp .env.example .env.local   # fill in the values
npm install
npm run dev
```

### 3. Deploy (Vercel)
Import the repo on vercel.com, add the same environment variables, deploy. Then put the production URL into Supabase's Site URL and Redirect URLs.

## Tests

`supabase/tests/scenario.sql` runs the whole flow against a plain Postgres with a tiny stand-in for Supabase auth (`stub.sql`): twin detection, taste scoring, visibility rules, RLS (no reading other people's rows, handles only after a match), request limits, silent declines, reports, unmatch and account deletion.

```bash
createdb twintest
psql -d twintest -f supabase/tests/stub.sql
psql -d twintest -f supabase/schema.sql
psql -d twintest -f supabase/tests/scenario.sql
```

The screenshot parsers can be checked on OCR text: `npm run test:parser -- twin-slide.txt` and `npm run test:toplist -- top-songs-1.txt top-songs-2.txt`.

Artists and songs are matched on normalised names (`lib/normalize.ts`: lowercase, accents and brackets removed, Japanese spacing fixed), not catalogue ids, so a name from a screenshot, a search or typed by hand all match each other.

## Moderation

Reports land in the `reports` table. An `underage` report sets `profiles.hidden_for_review = true`. After checking, either set it back to `false` or delete the user under Authentication → Users.

## Known limits / next steps

- Suggestions are computed on the fly against every profile. Fine for thousands of users; past that, precompute scores in a background job.
- MusicBrainz allows about 1 request per second. Results are cached for a day, but under heavy load switch the search to Last.fm or Deezer.
- Emails go out for the reveal and for new possible twins. Requests and accepted matches only show in the app (badge on Requests); emailing those too would be the next step.
- `pending_notifications()` recomputes everyone's suggestions on each run. Fine for a few thousand users; past that, track changes instead.
- The privacy and terms pages are a starting point; fill in the operator name and contact before launch.
