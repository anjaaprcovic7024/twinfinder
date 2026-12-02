\set ON_ERROR_STOP 0
\pset pager off
\pset format unaligned
\pset tuples_only on
insert into auth.users values
 ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002'),
 ('00000000-0000-0000-0000-000000000003'),('00000000-0000-0000-0000-000000000004'),
 ('00000000-0000-0000-0000-000000000005'),('00000000-0000-0000-0000-000000000006');
insert into auth.users select ('00000000-0000-0000-0000-0000000001' || lpad(g::text,2,'0'))::uuid from generate_series(1,12) g;

create or replace function as_user(u text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', u, false); end $$;
grant execute on function as_user(text) to authenticated;

set role authenticated;

-- U1 Anja (Belgrade). Her twin per Spotify: 18, Pisces, near Ingolstadt.
select as_user('00000000-0000-0000-0000-000000000001');
select 'U1 onboard: ' || complete_onboarding('2000-07-19','Belgrade','Serbia',44.79,20.45,'2019-05-10','Late night');
insert into twin_descriptions(owner,age,star_sign,city_name,lat,lon,listens_at,spotify_joined,shared_artist_count,shared_song_title,shared_song_artist,bridge_artist_a,bridge_artist_b)
 values (auth.uid(),18,'Pisces','Ingolstadt',48.76,11.42,'Early evening','2020-12-01',14,'Harvey','Her''s','Mitski','Jelena Rozga');
insert into taste_artists values (auth.uid(),'mitski','Mitski',1),(auth.uid(),'rozga','Jelena Rozga',2),(auth.uid(),'hers','Her''s',3),(auth.uid(),'beabadoobee','beabadoobee',4);
insert into taste_tracks values (auth.uid(),'harvey','Harvey','Her''s');
insert into contact_handles values (auth.uid(),'instagram','anja.ig');

-- U2 the twin: Pisces, born 2008, village near Ingolstadt, joined Dec 2020.
select as_user('00000000-0000-0000-0000-000000000002');
select 'U2 onboard: ' || complete_onboarding('2008-03-05','Gaimersheim','Germany',48.81,11.37,'2020-12-17','Early evening');
insert into twin_descriptions(owner,age,star_sign,city_name,lat,lon,spotify_joined,shared_artist_count,shared_song_title)
 values (auth.uid(),26,'Cancer','Belgrade',44.8,20.46,'2019-05-01',14,'harvey ');
insert into taste_artists values (auth.uid(),'rozga','Jelena Rozga',1),(auth.uid(),'mitski','Mitski',2);
insert into contact_handles values (auth.uid(),'tiktok','twin.tt');

-- U3 taste-similar, open to suggestions
select as_user('00000000-0000-0000-0000-000000000003');
select 'U3 onboard: ' || complete_onboarding('1999-01-02','Zagreb','Croatia',45.81,15.98,null,null);
insert into taste_artists values (auth.uid(),'mitski','Mitski',1),(auth.uid(),'hers','Her''s',2),(auth.uid(),'other','Other',3);
insert into taste_tracks values (auth.uid(),'harvey','Harvey','Her''s');

-- U4 shares artists but is twin_only -> must NOT appear as a taste suggestion
select as_user('00000000-0000-0000-0000-000000000004');
select 'U4 onboard: ' || complete_onboarding('1998-06-06','Split','Croatia',43.5,16.44,null,null);
update profiles set visibility = 'twin_only' where id = auth.uid();
insert into taste_artists values (auth.uid(),'mitski','Mitski',1);

-- U5 minor: blocked, and retry with an adult date stays blocked
select as_user('00000000-0000-0000-0000-000000000005');
select 'U5 minor: ' || complete_onboarding('2011-01-01','Kotor','Montenegro',42.42,18.77,null,null);
select 'U5 retry: ' || complete_onboarding('1990-01-01','Kotor','Montenegro',42.42,18.77,null,null);

-- U6 hidden
select as_user('00000000-0000-0000-0000-000000000006');
select 'U6 onboard: ' || complete_onboarding('2000-01-01','Novi Sad','Serbia',45.26,19.83,null,null);
update profiles set visibility = 'hidden' where id = auth.uid();
insert into taste_artists values (auth.uid(),'mitski','Mitski',1);

\echo '--- before launch: matching is locked'
reset role;
update app_config set reveal_at = now() + interval '1 day';
update auth.users set email = 'u' || right(id::text, 2) || '@test.dev';
set role anon;
select 'anon launch_status members: ' || (launch_status()->>'members') || ', open: ' || (launch_status()->>'open');
set role authenticated;
select as_user('00000000-0000-0000-0000-000000000002');
select 'U2 member number: ' || my_member_number();
select as_user('00000000-0000-0000-0000-000000000001');
select 'U1 suggestions before launch: ' || count(*) from get_suggestions();
select 'U1->U2 before launch: ' || send_request('00000000-0000-0000-0000-000000000002','twin');
reset role;
select 'pending emails before launch: ' || count(*) from pending_notifications();
update app_config set reveal_at = now() - interval '1 minute';
\echo '--- launch: reveal emails'
select 'reveal email: ' || right(user_id::text,1) || ' ' || kind || ' twins=' || twin_count || ' taste=' || taste_count from pending_notifications() order by user_id;
select mark_notified(user_id, kind, twin_ids) from pending_notifications();
select 'pending after marking: ' || count(*) from pending_notifications();
set role authenticated;
select as_user('00000000-0000-0000-0000-000000000001');

\echo '--- U1 suggestions (expect U2 twin level 2 first, then U3; no U4/U6)'
select as_user('00000000-0000-0000-0000-000000000001');
select right(user_key::text,1) || ' ' || kind || ' ' || card::text from get_suggestions();

\echo '--- privacy checks as U1'
select 'profiles visible: ' || count(*) from profiles;
select 'other twin descs visible: ' || count(*) from twin_descriptions where owner <> auth.uid();
select 'connections direct read:'; select count(*) from connections;
select 'U2 handles before match: ' || count(*) from contact_handles where user_id = '00000000-0000-0000-0000-000000000002';
select 'internal fn call:'; select _twin_level(auth.uid(), '00000000-0000-0000-0000-000000000002');
select 'change birth year:'; update profiles set birth_year = 1990 where id = auth.uid();
select 'minor twin desc:'; update twin_descriptions set age = 15 where owner = auth.uid();

\echo '--- requests'
select 'U1->U2 twin: ' || send_request('00000000-0000-0000-0000-000000000002','twin');
select 'U1->U2 again: ' || send_request('00000000-0000-0000-0000-000000000002','twin');
select 'U1->U4 taste (twin_only): ' || send_request('00000000-0000-0000-0000-000000000004','taste');
select 'U1->U6 hidden: ' || send_request('00000000-0000-0000-0000-000000000006','taste');
select 'U1->U3 taste: ' || send_request('00000000-0000-0000-0000-000000000003','taste');

select as_user('00000000-0000-0000-0000-000000000002');
select 'U2 inbox count: ' || inbox_count();
select 'U2 inbox: ' || kind || ' ' || card::text from my_inbox();
select 'U2 accepts: ' || respond_request((select id from my_inbox() limit 1), true);
select 'U2 sees U1 handles: ' || string_agg(handle, ',') from contact_handles where user_id = '00000000-0000-0000-0000-000000000001';

select as_user('00000000-0000-0000-0000-000000000003');
select 'U3 declines: ' || respond_request((select id from my_inbox() limit 1), false);

select as_user('00000000-0000-0000-0000-000000000001');
select 'U1 matches: ' || kind || ' ' || handles::text from my_matches();
select 'U1 outgoing: ' || kind || ' ' || status from my_outgoing() order by kind;
select 'U1 suggestions now: ' || count(*) from get_suggestions();
reset role;
update connections set expires_at = now() - interval '1 minute' where to_user = '00000000-0000-0000-0000-000000000003';
set role authenticated;
select 'U1 outgoing after expiry: ' || kind || ' ' || status from my_outgoing() order by kind;

\echo '--- a new twin joins after launch -> one twin email'
reset role;
insert into auth.users values ('00000000-0000-0000-0000-000000000007', 'u07@test.dev');
set role authenticated;
select as_user('00000000-0000-0000-0000-000000000007');
select 'U7 onboard: ' || complete_onboarding('2008-03-10','Ingolstadt','Germany',48.76,11.42,'2020-12-01',null);
reset role;
select 'emails now: ' || right(user_id::text,1) || ' ' || kind || ' twins=' || twin_count from pending_notifications() order by user_id;
select mark_notified(user_id, kind, twin_ids) from pending_notifications();
select 'pending after marking: ' || count(*) from pending_notifications();
set role authenticated;
select as_user('00000000-0000-0000-0000-000000000001');

\echo '--- daily limit: 12 dummy users sharing Mitski, U3-like'
reset role;
insert into profiles (id,birth_year,star_sign,city_name,lat,lon)
  select id, 1995, 'Leo', 'Vienna', 48.2, 16.37 from auth.users where id::text like '%0000000001__';
insert into taste_artists select id,'mitski','Mitski',1 from auth.users where id::text like '%0000000001__';
set role authenticated;
select as_user('00000000-0000-0000-0000-000000000001');
select string_agg(r, ',') from (select send_request(id, 'taste') r from (select ('00000000-0000-0000-0000-0000000001' || lpad(g::text,2,'0'))::uuid id from generate_series(1,12) g) x) y;

\echo '--- report underage'
select as_user('00000000-0000-0000-0000-000000000004');
select report_user('00000000-0000-0000-0000-000000000003','underage','looks 15');
reset role;
select 'U3 hidden_for_review: ' || hidden_for_review from profiles where id = '00000000-0000-0000-0000-000000000003';
set role authenticated;

\echo '--- unmatch removes handle access'
select as_user('00000000-0000-0000-0000-000000000002');
select unmatch('00000000-0000-0000-0000-000000000001');
select 'U2 sees U1 handles after unmatch: ' || count(*) from contact_handles where user_id = '00000000-0000-0000-0000-000000000001';

\echo '--- delete account cascades'
select as_user('00000000-0000-0000-0000-000000000002');
select delete_my_account();
reset role;
select 'U2 rows left: ' || (select count(*) from profiles where id='00000000-0000-0000-0000-000000000002') + (select count(*) from connections where from_user='00000000-0000-0000-0000-000000000002' or to_user='00000000-0000-0000-0000-000000000002');

\echo '--- anon cannot call'
set role anon;
select get_suggestions();
