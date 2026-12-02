-- Twinfinder database schema for Supabase (Postgres 15+)
-- Run this whole file once in Supabase: SQL Editor -> New query -> paste -> Run.
--
-- Privacy model in one sentence: nobody can read another user's rows directly.
-- Everything about other people comes out of SECURITY DEFINER functions that
-- return anonymous cards, and contact handles are only returned once both
-- sides have accepted a connection.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id              uuid primary key references auth.users(id) on delete cascade,
  created_at      timestamptz not null default now(),
  birth_year      int  not null check (birth_year between 1900 and 2100),
  star_sign       text not null,
  city_name       text not null,
  country         text,
  lat             double precision not null,
  lon             double precision not null,
  spotify_joined  date,               -- always the 1st of the month
  listens_at      text,
  visibility      text not null default 'twin_and_suggestions'
                  check (visibility in ('twin_only', 'twin_and_suggestions', 'hidden')),
  hidden_for_review boolean not null default false
);

-- People who said they are under 18. We keep only the user id so the same
-- account cannot simply retry with a different date.
create table if not exists public.age_blocks (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- What Spotify told this user about their twin.
create table if not exists public.twin_descriptions (
  owner               uuid primary key references public.profiles(id) on delete cascade,
  updated_at          timestamptz not null default now(),
  age                 int  not null check (age between 18 and 100),
  star_sign           text not null,
  city_name           text not null,
  lat                 double precision not null,
  lon                 double precision not null,
  listens_at          text,
  spotify_joined      date,
  shared_artist_count int check (shared_artist_count between 0 and 200),
  shared_song_title   text,
  shared_song_artist  text,
  bridge_artist_a     text,
  bridge_artist_b     text
);

-- Keys are normalised names (lowercase, no accents or brackets), so the
-- same artist matches whether it was searched, read from a screenshot or typed.
create table if not exists public.taste_artists (
  user_id    uuid not null references public.profiles(id) on delete cascade,
  artist_key text not null,
  name       text not null,
  rank       int  not null check (rank between 1 and 10),
  primary key (user_id, artist_key)
);

create table if not exists public.taste_tracks (
  user_id     uuid not null references public.profiles(id) on delete cascade,
  track_key   text not null,        -- "title|artist", normalised
  title       text not null,
  artist_name text not null,
  primary key (user_id, track_key)
);

create table if not exists public.contact_handles (
  user_id  uuid not null references public.profiles(id) on delete cascade,
  platform text not null check (platform in ('instagram', 'tiktok', 'discord', 'x', 'other')),
  handle   text not null check (char_length(handle) between 1 and 60),
  primary key (user_id, platform)
);

create table if not exists public.connections (
  id           uuid primary key default gen_random_uuid(),
  from_user    uuid not null references public.profiles(id) on delete cascade,
  to_user      uuid not null references public.profiles(id) on delete cascade,
  kind         text not null check (kind in ('twin', 'taste')),
  status       text not null default 'pending'
               check (status in ('pending', 'accepted', 'declined', 'unmatched')),
  created_at   timestamptz not null default now(),
  responded_at timestamptz,
  expires_at   timestamptz not null default now() + interval '7 days',
  check (from_user <> to_user)
);

-- Only one live (pending or accepted) connection per pair, in either direction.
create unique index if not exists connections_one_live_per_pair
  on public.connections (least(from_user, to_user), greatest(from_user, to_user))
  where status in ('pending', 'accepted');

create index if not exists connections_to_user_idx   on public.connections (to_user, status);
create index if not exists connections_from_user_idx on public.connections (from_user, created_at);

create table if not exists public.blocks (
  blocker    uuid not null references public.profiles(id) on delete cascade,
  blocked    uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked)
);

create table if not exists public.reports (
  id         uuid primary key default gen_random_uuid(),
  reporter   uuid not null references public.profiles(id) on delete cascade,
  reported   uuid not null references public.profiles(id) on delete cascade,
  reason     text not null check (reason in ('underage', 'harassment', 'fake', 'other')),
  note       text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  reviewed   boolean not null default false
);

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.profiles          enable row level security;
alter table public.age_blocks        enable row level security;
alter table public.twin_descriptions enable row level security;
alter table public.taste_artists     enable row level security;
alter table public.taste_tracks      enable row level security;
alter table public.contact_handles   enable row level security;
alter table public.connections       enable row level security;
alter table public.blocks            enable row level security;
alter table public.reports           enable row level security;

-- profiles: read your own row, update only the harmless columns.
-- Birth year and star sign are set once by complete_onboarding().
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated using (id = auth.uid());
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
revoke insert, update, delete on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (city_name, country, lat, lon, spotify_joined, listens_at, visibility)
  on public.profiles to authenticated;

-- age_blocks: never readable or writable from the client.
revoke all on public.age_blocks from anon, authenticated;

-- Your own twin description, taste and handles: full control over your rows.
drop policy if exists twin_own on public.twin_descriptions;
create policy twin_own on public.twin_descriptions
  for all to authenticated using (owner = auth.uid()) with check (owner = auth.uid());

drop policy if exists artists_own on public.taste_artists;
create policy artists_own on public.taste_artists
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists tracks_own on public.taste_tracks;
create policy tracks_own on public.taste_tracks
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Handles: you manage your own; you can READ someone else's only when you
-- two have an accepted connection. This is the core privacy rule.
drop policy if exists handles_own on public.contact_handles;
create policy handles_own on public.contact_handles
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
-- (The policy needs to look at connections, which the client can't read, so
-- it goes through a small SECURITY DEFINER check that only ever answers
-- "am I matched with this person?".)
create or replace function public.is_matched_with(p_other uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.connections c
    where c.status = 'accepted'
      and ((c.from_user = auth.uid() and c.to_user = p_other)
        or (c.to_user = auth.uid() and c.from_user = p_other))
  )
$$;
revoke execute on function public.is_matched_with(uuid) from public, anon;
grant execute on function public.is_matched_with(uuid) to authenticated;

drop policy if exists handles_matched on public.contact_handles;
create policy handles_matched on public.contact_handles
  for select to authenticated using (public.is_matched_with(user_id));

-- connections, blocks, reports: no direct client access at all, only via the
-- functions below (so a sender can never see that they were declined).
revoke all on public.connections from anon, authenticated;
revoke all on public.blocks      from anon, authenticated;
revoke all on public.reports     from anon, authenticated;

grant select, insert, update, delete on public.twin_descriptions to authenticated;
grant select, insert, update, delete on public.taste_artists     to authenticated;
grant select, insert, update, delete on public.taste_tracks      to authenticated;
grant select, insert, update, delete on public.contact_handles   to authenticated;

-- ---------------------------------------------------------------------------
-- Helper functions (internal, not callable from the client)
-- ---------------------------------------------------------------------------

create or replace function public._star_sign(d date) returns text
language sql immutable set search_path = public as $$
  select case
    when (m = 3 and dd >= 21) or (m = 4 and dd <= 19)  then 'Aries'
    when (m = 4 and dd >= 20) or (m = 5 and dd <= 20)  then 'Taurus'
    when (m = 5 and dd >= 21) or (m = 6 and dd <= 20)  then 'Gemini'
    when (m = 6 and dd >= 21) or (m = 7 and dd <= 22)  then 'Cancer'
    when (m = 7 and dd >= 23) or (m = 8 and dd <= 22)  then 'Leo'
    when (m = 8 and dd >= 23) or (m = 9 and dd <= 22)  then 'Virgo'
    when (m = 9 and dd >= 23) or (m = 10 and dd <= 22) then 'Libra'
    when (m = 10 and dd >= 23) or (m = 11 and dd <= 21) then 'Scorpio'
    when (m = 11 and dd >= 22) or (m = 12 and dd <= 21) then 'Sagittarius'
    when (m = 12 and dd >= 22) or (m = 1 and dd <= 19)  then 'Capricorn'
    when (m = 1 and dd >= 20) or (m = 2 and dd <= 18)  then 'Aquarius'
    else 'Pisces'
  end
  from (select extract(month from d)::int as m, extract(day from d)::int as dd) x
$$;

create or replace function public._km(lat1 float8, lon1 float8, lat2 float8, lon2 float8)
returns float8 language sql immutable set search_path = public as $$
  select 2 * 6371 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lon2 - lon1) / 2), 2)
  ))
$$;

create or replace function public._norm(t text) returns text
language sql immutable set search_path = public as $$ select nullif(lower(btrim(regexp_replace(coalesce(t, ''), '\s+', ' ', 'g'))), '') $$;

create or replace function public._age_range(birth_year int) returns text
language sql stable set search_path = public as $$
  select case
    when a <= 21 then '18-21'
    when a <= 25 then '22-25'
    when a <= 30 then '26-30'
    when a <= 40 then '31-40'
    else '40+'
  end
  from (select extract(year from now())::int - birth_year as a) x
$$;

-- Does description D (written by someone about their twin) fit person P?
-- Required: star sign, age (birth year allows +-1), within 100 km, and
-- the Spotify join month when both sides gave it.
create or replace function public._twin_fits(d public.twin_descriptions, p public.profiles)
returns boolean language sql stable set search_path = public as $$
  select d.star_sign = p.star_sign
     and d.age between extract(year from now())::int - p.birth_year - 1
                   and extract(year from now())::int - p.birth_year
     and public._km(d.lat, d.lon, p.lat, p.lon) <= 100
     and (d.spotify_joined is null or p.spotify_joined is null
          or d.spotify_joined = p.spotify_joined)
$$;

-- Twin relation between a and b: 0 = none, 1 = one side's description fits,
-- 2 = confirmed (fits AND both saw the same song or same shared-artist count).
create or replace function public._twin_level(a uuid, b uuid)
returns int language plpgsql stable security definer set search_path = public as $$
declare
  pa profiles; pb profiles; da twin_descriptions; db twin_descriptions;
  fits boolean := false;
begin
  select * into pa from profiles where id = a;
  select * into pb from profiles where id = b;
  if pa.id is null or pb.id is null then return 0; end if;
  select * into da from twin_descriptions where owner = a;
  select * into db from twin_descriptions where owner = b;
  if da.owner is not null and _twin_fits(da, pb) then fits := true; end if;
  if db.owner is not null and _twin_fits(db, pa) then fits := true; end if;
  if not fits then return 0; end if;
  if da.owner is not null and db.owner is not null and (
       (_norm(da.shared_song_title) is not null
        and _norm(da.shared_song_title) = _norm(db.shared_song_title))
    or (da.shared_artist_count is not null
        and da.shared_artist_count = db.shared_artist_count)
  ) then
    return 2;
  end if;
  return 1;
end $$;

-- Taste similarity 0..1: rank-weighted Jaccard on artists (75%) plus plain
-- Jaccard on tracks (25%, only when both added tracks).
create or replace function public._taste_score(a uuid, b uuid)
returns float8 language sql stable security definer set search_path = public as $$
  with wa as (select artist_key as k, 11 - rank as w from taste_artists where user_id = a),
       wb as (select artist_key as k, 11 - rank as w from taste_artists where user_id = b),
       art as (
         select sum(least(coalesce(wa.w, 0), coalesce(wb.w, 0)))::float8    as inter,
                sum(greatest(coalesce(wa.w, 0), coalesce(wb.w, 0)))::float8 as uni
         from wa full join wb using (k)
       ),
       ta as (select track_key as k from taste_tracks where user_id = a),
       tb as (select track_key as k from taste_tracks where user_id = b),
       trk as (
         select (select count(*) from ta join tb using (k))::float8 as inter,
                (select count(*) from (select k from ta union select k from tb) u)::float8 as uni
       )
  select case
    when coalesce(art.uni, 0) = 0 then 0
    when trk.inter is null or (select count(*) from ta) = 0 or (select count(*) from tb) = 0
      then art.inter / art.uni
    else 0.75 * (art.inter / art.uni) + 0.25 * (trk.inter / nullif(trk.uni, 0))
  end
  from art, trk
$$;

create or replace function public._is_blocked(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from blocks
                 where (blocker = a and blocked = b) or (blocker = b and blocked = a))
$$;

-- The anonymous card one user sees about another. Never contains ids of
-- third parties, exact age, coordinates, or handles.
create or replace function public._card(viewer uuid, other uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'age_range',      _age_range(p.birth_year),
    'area',           p.city_name || coalesce(', ' || p.country, ''),
    'star_sign',      p.star_sign,
    'twin_level',     _twin_level(viewer, other),
    'score',          round((_taste_score(viewer, other) * 100)::numeric),
    'shared_artists', coalesce((select jsonb_agg(x.name order by x.rank)
                                from taste_artists x
                                join taste_artists y on y.artist_key = x.artist_key and y.user_id = viewer
                                where x.user_id = other), '[]'::jsonb),
    'shared_tracks',  coalesce((select jsonb_agg(x.title || ' - ' || x.artist_name)
                                from taste_tracks x
                                join taste_tracks y on y.track_key = x.track_key and y.user_id = viewer
                                where x.user_id = other), '[]'::jsonb)
  )
  from profiles p where p.id = other
$$;

-- Lock the internal helpers away from the client.
revoke execute on function public._twin_level(uuid, uuid)  from public, anon, authenticated;
revoke execute on function public._taste_score(uuid, uuid) from public, anon, authenticated;
revoke execute on function public._is_blocked(uuid, uuid)  from public, anon, authenticated;
revoke execute on function public._card(uuid, uuid)        from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Launch day: matches stay locked until reveal_at, so everyone who signs up
-- in the first days gets their results at the same moment.
-- Change the date with:  update public.app_config set reveal_at = '...';
-- ---------------------------------------------------------------------------

create table if not exists public.app_config (
  id        boolean primary key default true check (id),
  reveal_at timestamptz not null
);
-- Sunday 6 December 2026, 20:00 Belgrade time (19:00 UTC).
insert into public.app_config (reveal_at) values ('2026-12-06 19:00:00+00')
on conflict (id) do nothing;
alter table public.app_config enable row level security;
revoke all on public.app_config from anon, authenticated;

create or replace function public._is_open()
returns boolean language sql stable security definer set search_path = public as $$
  select now() >= (select reveal_at from app_config)
$$;

-- Public: countdown target and how many people have joined (landing page).
create or replace function public.launch_status()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'reveal_at', (select reveal_at from app_config),
    'open',      _is_open(),
    'members',   (select count(*) from profiles)
  )
$$;

-- "You're member #87": position by sign-up time.
create or replace function public.my_member_number()
returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from profiles
  where created_at <= (select created_at from profiles where id = auth.uid())
$$;

-- ---------------------------------------------------------------------------
-- Client-callable functions (supabase.rpc(...))
-- ---------------------------------------------------------------------------

-- Returns 'ok', 'underage' or 'blocked'. The full birth date is used only to
-- check age and derive the star sign; only the year is stored.
create or replace function public.complete_onboarding(
  p_birth_date date, p_city text, p_country text, p_lat float8, p_lon float8,
  p_spotify_joined date, p_listens_at text
) returns text language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  yrs int;
begin
  if uid is null then raise exception 'not signed in'; end if;
  if exists (select 1 from age_blocks where user_id = uid) then return 'blocked'; end if;
  if exists (select 1 from profiles where id = uid) then return 'ok'; end if;

  yrs := extract(year from age(current_date, p_birth_date))::int;
  if yrs < 18 then
    insert into age_blocks (user_id) values (uid) on conflict do nothing;
    return 'underage';
  end if;
  if yrs > 100 or p_city is null or p_lat is null or p_lon is null then
    raise exception 'invalid onboarding data';
  end if;

  insert into profiles (id, birth_year, star_sign, city_name, country, lat, lon,
                        spotify_joined, listens_at)
  values (uid, extract(year from p_birth_date)::int, _star_sign(p_birth_date),
          btrim(p_city), nullif(btrim(p_country), ''),
          round(p_lat::numeric, 2)::float8, round(p_lon::numeric, 2)::float8,
          date_trunc('month', p_spotify_joined)::date, nullif(btrim(p_listens_at), ''));
  return 'ok';
end $$;

-- Up to 30 suggestions: twins first, then by taste score.
create or replace function public._suggestions_for(uid uuid)
returns table (user_key uuid, kind text, card jsonb)
language plpgsql stable security definer set search_path = public as $$
declare
  me profiles;
begin
  select * into me from profiles where id = uid;
  if me.id is null or me.visibility = 'hidden' or me.hidden_for_review then return; end if;

  return query
  with candidates as (
    select p.id, p.visibility,
           _twin_level(uid, p.id)  as tl,
           _taste_score(uid, p.id) as ts
    from profiles p
    where p.id <> uid
      and p.visibility <> 'hidden'
      and not p.hidden_for_review
      and not _is_blocked(uid, p.id)
      and not exists (
        select 1 from connections c
        where ((c.from_user = uid and c.to_user = p.id) or (c.from_user = p.id and c.to_user = uid))
          and (c.status in ('pending', 'accepted', 'declined')
               or c.created_at > now() - interval '30 days')
      )
  )
  select c.id,
         case when c.tl > 0 then 'twin' else 'taste' end,
         _card(uid, c.id)
  from candidates c
  where c.tl > 0
     or (c.ts > 0 and me.visibility = 'twin_and_suggestions'
                  and c.visibility = 'twin_and_suggestions')
  order by c.tl desc, c.ts desc
  limit 30;
end $$;

create or replace function public.get_suggestions()
returns table (user_key uuid, kind text, card jsonb)
language sql stable security definer set search_path = public as $$
  select * from _suggestions_for(auth.uid()) where _is_open()
$$;

-- Send a request. Returns 'sent', or an error code string the UI can show.
create or replace function public.send_request(p_to uuid, p_kind text)
returns text language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  me profiles; them profiles;
begin
  select * into me   from profiles where id = uid;
  select * into them from profiles where id = p_to;
  if me.id is null then return 'no_profile'; end if;
  if not _is_open() then return 'not_open_yet'; end if;
  if them.id is null or them.id = uid or them.visibility = 'hidden' or them.hidden_for_review
     or me.visibility = 'hidden' or me.hidden_for_review or _is_blocked(uid, p_to) then
    return 'not_available';
  end if;

  if p_kind = 'twin' then
    if _twin_level(uid, p_to) = 0 then return 'not_available'; end if;
  elsif p_kind = 'taste' then
    if me.visibility <> 'twin_and_suggestions' or them.visibility <> 'twin_and_suggestions'
       or _taste_score(uid, p_to) = 0 then
      return 'not_available';
    end if;
  else
    return 'not_available';
  end if;

  if exists (
    select 1 from connections c
    where ((c.from_user = uid and c.to_user = p_to) or (c.from_user = p_to and c.to_user = uid))
      and (c.status in ('pending', 'accepted', 'declined')
           or c.created_at > now() - interval '30 days')
  ) then
    return 'already_exists';
  end if;

  if (select count(*) from connections
      where from_user = uid and created_at > now() - interval '24 hours') >= 10 then
    return 'daily_limit';
  end if;

  insert into connections (from_user, to_user, kind) values (uid, p_to, p_kind);
  return 'sent';
end $$;

-- Incoming requests that are still open.
create or replace function public.my_inbox()
returns table (id uuid, kind text, created_at timestamptz, expires_at timestamptz, card jsonb)
language sql stable security definer set search_path = public as $$
  select c.id, c.kind, c.created_at, c.expires_at, _card(auth.uid(), c.from_user)
  from connections c
  where c.to_user = auth.uid() and c.status = 'pending' and c.expires_at > now()
    and not _is_blocked(auth.uid(), c.from_user)
  order by c.created_at desc
$$;

-- Requests I sent. A decline is shown as 'pending' until it expires and then
-- as 'expired', so the sender never learns they were turned down.
create or replace function public.my_outgoing()
returns table (id uuid, kind text, created_at timestamptz, status text, card jsonb)
language sql stable security definer set search_path = public as $$
  select c.id, c.kind, c.created_at,
         case
           when c.status = 'accepted' then 'accepted'
           when c.status in ('pending', 'declined') and c.expires_at > now() then 'pending'
           else 'expired'
         end,
         _card(auth.uid(), c.to_user)
  from connections c
  where c.from_user = auth.uid() and c.status <> 'unmatched'
    and c.created_at > now() - interval '30 days'
  order by c.created_at desc
$$;

create or replace function public.respond_request(p_id uuid, p_accept boolean)
returns text language plpgsql security definer set search_path = public as $$
declare
  n int;
begin
  update connections
     set status = case when p_accept then 'accepted' else 'declined' end,
         responded_at = now()
   where id = p_id and to_user = auth.uid() and status = 'pending' and expires_at > now();
  get diagnostics n = row_count;
  return case when n = 1 then 'ok' else 'not_found' end;
end $$;

-- Accepted connections, with the handles the other person chose to share.
create or replace function public.my_matches()
returns table (connection_id uuid, user_key uuid, kind text, matched_at timestamptz,
               card jsonb, handles jsonb)
language sql stable security definer set search_path = public as $$
  with m as (
    select c.id, c.kind, c.responded_at,
           case when c.from_user = auth.uid() then c.to_user else c.from_user end as other
    from connections c
    where c.status = 'accepted' and (c.from_user = auth.uid() or c.to_user = auth.uid())
  )
  select m.id, m.other, m.kind, m.responded_at, _card(auth.uid(), m.other),
         coalesce((select jsonb_object_agg(h.platform, h.handle)
                   from contact_handles h where h.user_id = m.other), '{}'::jsonb)
  from m
  where not _is_blocked(auth.uid(), m.other)
  order by m.responded_at desc
$$;

create or replace function public.unmatch(p_other uuid)
returns void language sql security definer set search_path = public as $$
  update connections set status = 'unmatched', responded_at = now()
  where status in ('pending', 'accepted')
    and ((from_user = auth.uid() and to_user = p_other)
      or (from_user = p_other and to_user = auth.uid()))
$$;

create or replace function public.block_user(p_other uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_other = auth.uid() then return; end if;
  insert into blocks (blocker, blocked) values (auth.uid(), p_other) on conflict do nothing;
  perform unmatch(p_other);
end $$;

-- Reporting also blocks. An 'underage' report hides the reported profile
-- right away until someone reviews it in the Supabase dashboard.
create or replace function public.report_user(p_other uuid, p_reason text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_other = auth.uid() then return; end if;
  insert into reports (reporter, reported, reason, note)
  values (auth.uid(), p_other, p_reason, left(p_note, 500));
  if p_reason = 'underage' then
    update profiles set hidden_for_review = true where id = p_other;
  end if;
  perform block_user(p_other);
end $$;

create or replace function public.inbox_count()
returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from connections
  where to_user = auth.uid() and status = 'pending' and expires_at > now()
$$;

-- Deletes the auth user; every table cascades from it.
create or replace function public.delete_my_account()
returns void language sql security definer set search_path = public, auth as $$
  delete from auth.users where id = auth.uid()
$$;

revoke execute on function public.complete_onboarding(date, text, text, float8, float8, date, text) from public, anon;
revoke execute on function public.get_suggestions()                 from public, anon;
revoke execute on function public.my_member_number()                from public, anon;
revoke execute on function public.send_request(uuid, text)          from public, anon;
revoke execute on function public.my_inbox()                        from public, anon;
revoke execute on function public.my_outgoing()                     from public, anon;
revoke execute on function public.respond_request(uuid, boolean)    from public, anon;
revoke execute on function public.my_matches()                      from public, anon;
revoke execute on function public.unmatch(uuid)                     from public, anon;
revoke execute on function public.block_user(uuid)                  from public, anon;
revoke execute on function public.report_user(uuid, text, text)     from public, anon;
revoke execute on function public.inbox_count()                     from public, anon;
revoke execute on function public.delete_my_account()               from public, anon;

grant execute on function public.complete_onboarding(date, text, text, float8, float8, date, text) to authenticated;
grant execute on function public.get_suggestions()                 to authenticated;
grant execute on function public.my_member_number()                to authenticated;
grant execute on function public.launch_status()                   to anon, authenticated;
grant execute on function public.send_request(uuid, text)          to authenticated;
grant execute on function public.my_inbox()                        to authenticated;
grant execute on function public.my_outgoing()                     to authenticated;
grant execute on function public.respond_request(uuid, boolean)    to authenticated;
grant execute on function public.my_matches()                      to authenticated;
grant execute on function public.unmatch(uuid)                     to authenticated;
grant execute on function public.block_user(uuid)                  to authenticated;
grant execute on function public.report_user(uuid, text, text)     to authenticated;
grant execute on function public.inbox_count()                     to authenticated;
grant execute on function public.delete_my_account()               to authenticated;

-- ---------------------------------------------------------------------------
-- Email notifications. The "notify" Edge Function (supabase/functions/notify)
-- runs every few minutes, asks pending_notifications() who should get an
-- email, sends it, and records it with mark_notified(). Service role only.
-- ---------------------------------------------------------------------------

create table if not exists public.notifications_sent (
  user_id    uuid not null references public.profiles(id) on delete cascade,
  kind       text not null check (kind in ('reveal', 'twin')),
  other_user uuid,               -- for 'twin': which twin we told them about
  sent_at    timestamptz not null default now()
);
create unique index if not exists notifications_sent_once
  on public.notifications_sent (user_id, kind, coalesce(other_user, '00000000-0000-0000-0000-000000000000'));
alter table public.notifications_sent enable row level security;
revoke all on public.notifications_sent from anon, authenticated;

-- 'reveal': matches just opened (sent once to everyone).
-- 'twin':   a new possible twin appeared after the reveal.
create or replace function public.pending_notifications(p_limit int default 50)
returns table (user_id uuid, email text, kind text, twin_count int, taste_count int, twin_ids uuid[])
language plpgsql stable security definer set search_path = public, auth as $$
declare
  p record;
  n int := 0;
  twins uuid[];
  tastes int;
begin
  if not _is_open() then return; end if;
  for p in
    select pr.id, u.email from profiles pr join auth.users u on u.id = pr.id
    where pr.visibility <> 'hidden' and not pr.hidden_for_review and u.email is not null
    order by pr.created_at
  loop
    exit when n >= p_limit;
    select coalesce(array_agg(s.user_key) filter (where s.kind = 'twin'), '{}'),
           count(*) filter (where s.kind = 'taste')
      into twins, tastes
      from _suggestions_for(p.id) s;

    if not exists (select 1 from notifications_sent ns where ns.user_id = p.id and ns.kind = 'reveal') then
      user_id := p.id; email := p.email; kind := 'reveal';
      twin_count := coalesce(array_length(twins, 1), 0); taste_count := tastes; twin_ids := twins;
      return next; n := n + 1;
    else
      twins := array(select t from unnest(twins) t
                     where not exists (select 1 from notifications_sent ns
                                       where ns.user_id = p.id and ns.kind = 'twin' and ns.other_user = t));
      if coalesce(array_length(twins, 1), 0) > 0 then
        user_id := p.id; email := p.email; kind := 'twin';
        twin_count := array_length(twins, 1); taste_count := tastes; twin_ids := twins;
        return next; n := n + 1;
      end if;
    end if;
  end loop;
end $$;

-- Record a sent email. Twins mentioned in it are recorded too, so nobody
-- gets a second email about the same person.
create or replace function public.mark_notified(p_user uuid, p_kind text, p_twins uuid[])
returns void language sql security definer set search_path = public as $$
  insert into notifications_sent (user_id, kind, other_user)
  select p_user, p_kind, null where p_kind = 'reveal'
  on conflict do nothing;
  insert into notifications_sent (user_id, kind, other_user)
  select p_user, 'twin', t from unnest(coalesce(p_twins, '{}')) t
  on conflict do nothing;
$$;

revoke execute on function public.pending_notifications(int)          from public, anon, authenticated;
revoke execute on function public.mark_notified(uuid, text, uuid[])   from public, anon, authenticated;
revoke execute on function public._suggestions_for(uuid)              from public, anon, authenticated;
revoke execute on function public._is_open()                          from public, anon, authenticated;
