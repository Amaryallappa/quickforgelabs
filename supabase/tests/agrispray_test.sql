-- End-to-end check of roles, row-level security and the bot API on a local Postgres.
-- Run: psql -v ON_ERROR_STOP=1 -f supabase_stub.sql -f ../migrations/20261228_agrispray.sql -f agrispray_test.sql
\set QUIET on
create temp table ids (k text primary key, v uuid);
create or replace function pg_temp.id(k text) returns uuid language sql as $$ select v from ids where ids.k = $1 $$;
create or replace function pg_temp.check(ok boolean, what text) returns void language plpgsql as $$
begin
  if not coalesce(ok, false) then raise exception 'FAIL: %', what; end if;
  raise notice 'ok  %', what;
end $$;
create or replace function pg_temp.fails(sql text) returns boolean language plpgsql as $$
begin execute sql; return false; exception when others then return true; end $$;
grant all on ids to authenticated, anon;
grant execute on all functions in schema pg_temp to authenticated, anon;

-- people (sign-up trigger makes farmer profiles)
insert into auth.users (id, phone) values
  ('00000000-0000-0000-0000-00000000000a', '+919000000001'),  -- admin
  ('00000000-0000-0000-0000-00000000000c', '+919000000002'),  -- centre X staff
  ('00000000-0000-0000-0000-0000000000c2', '+919000000003'),  -- centre Y staff
  ('00000000-0000-0000-0000-0000000000f1', '+919000000004'),  -- farmer 1
  ('00000000-0000-0000-0000-0000000000f2', '+919000000005');  -- farmer 2
select pg_temp.check((select count(*) = 0 from agrispray.profiles), 'a plain sign-up (e.g. a shop customer) gets no AgriSpray profile');
do $$ declare u uuid; begin
  for u in select id from auth.users loop
    perform set_config('request.jwt.claim.sub', u::text, false);
    perform agrispray.ensure_profile(null);
  end loop;
  perform set_config('request.jwt.claim.sub', '', false); end $$;
select pg_temp.check((select count(*) = 5 from agrispray.profiles where role = 'farmer'), 'opening the portal creates a farmer profile');
insert into agrispray.centres (id, name, district, state) values
  ('00000000-0000-0000-0000-0000000000a1', 'Kolhapur centre', 'Kolhapur', 'Maharashtra'),
  ('00000000-0000-0000-0000-0000000000a2', 'Belagavi centre', 'Belagavi', 'Karnataka');
update agrispray.profiles set role = 'admin' where id = '00000000-0000-0000-0000-00000000000a';
update agrispray.profiles set role = 'centre', centre_id = '00000000-0000-0000-0000-0000000000a1' where id = '00000000-0000-0000-0000-00000000000c';
update agrispray.profiles set role = 'centre', centre_id = '00000000-0000-0000-0000-0000000000a2' where id = '00000000-0000-0000-0000-0000000000c2';
update agrispray.profiles set centre_id = '00000000-0000-0000-0000-0000000000a1', state = 'Maharashtra' where id = '00000000-0000-0000-0000-0000000000f1';

-- ===== farmer 1 adds a farm =====
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f1', false); set role authenticated;
insert into agrispray.farms (farmer_id, name, village, boundary, area_acres, variety, planted_on, row_heading_deg, charger, water_point)
values (auth.uid(), 'Plot 3', 'Shirol',
  '{"type":"Polygon","coordinates":[[[74.24,16.70],[74.2406,16.70],[74.2406,16.7006],[74.24,16.7006],[74.24,16.70]]]}',
  1.0, 'Co 86032', current_date - 30, 90, '{"lat":16.70001,"lon":74.24001}', '{"lat":16.7003,"lon":74.24001,"fill_lpm":20}')
returning id as farm \gset
insert into ids values ('farm', :'farm');
select pg_temp.check((select centre_id = '00000000-0000-0000-0000-0000000000a1' from agrispray.farms where id = pg_temp.id('farm')), 'farm takes the farmer''s centre');
select pg_temp.check(pg_temp.fails($$update agrispray.profiles set role = 'admin' where id = auth.uid()$$), 'farmer cannot make themselves admin');
reset role;

-- ===== admin registers and allocates a bot, puts farmer 1 on the per-acre plan =====
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false); set role authenticated;
select agrispray.admin_register_bot('as-0001', encode(sha256(convert_to('secret-key-1', 'UTF8')), 'hex')) as bot \gset
insert into ids values ('bot', :'bot');
select agrispray.admin_set_bot(:'bot', 'allocated', '00000000-0000-0000-0000-0000000000a1', false);
insert into agrispray.subscriptions (farmer_id, plan_id) select '00000000-0000-0000-0000-0000000000f1', id from agrispray.plans where code = 'PER_ACRE';
reset role;
-- device key hash is not readable by people
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false); set role authenticated;
select pg_temp.check(pg_temp.fails('select device_key_hash from agrispray.bots'), 'nobody signed in can read a device key hash');
reset role;

-- ===== centre X installs and commissions it; centre Y sees nothing =====
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', false); set role authenticated;
select agrispray.install_bot(pg_temp.id('bot'), pg_temp.id('farm'), true);
select pg_temp.check((select status = 'active' and farm_id = pg_temp.id('farm') from agrispray.bots where id = pg_temp.id('bot')), 'centre commissions the bot');
select pg_temp.check((select count(*) = 1 from agrispray.farms), 'centre sees its farmer''s farm');
select pg_temp.check(pg_temp.fails($$update agrispray.bots set centre_id = null where serial = 'AS-0001'$$), 'centre cannot move a bot to another centre');
reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c2', false); set role authenticated;
select pg_temp.check((select count(*) = 0 from agrispray.bots) and (select count(*) = 0 from agrispray.farms), 'other centre sees no bot and no farm');
select pg_temp.check(pg_temp.fails(format($$select agrispray.install_bot(%L, %L, true)$$, pg_temp.id('bot'), pg_temp.id('farm'))), 'other centre cannot install it');
reset role;

-- ===== farmer 1 books a job; label window is checked =====
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f1', false); set role authenticated;
select pg_temp.check(pg_temp.fails(format($$insert into agrispray.jobs (farm_id, chemical_id, scheduled_date)
  select %L, id, current_date from agrispray.chemicals where name like 'Atrazine%%'$$, pg_temp.id('farm'))),
  'atrazine refused at 30 days after planting (label: days 0 to 5)');
insert into agrispray.jobs (farm_id, chemical_id, scheduled_date, window_start, window_end, approved_at)
select pg_temp.id('farm'), id, current_date, '00:00', '23:59', now() from agrispray.chemicals where name like 'Chlorantraniliprole%'
returning id as job \gset
insert into ids values ('job', :'job');
select pg_temp.check((select bot_id = pg_temp.id('bot') and plan_rate_inr = 349 and (estimate->>'price_inr')::numeric = 349
  and spec->'task'->>'mode' = 'crop_band' from agrispray.jobs where id = pg_temp.id('job')), 'job gets the bot, the per-acre rate, estimate and spec');
select estimate from agrispray.jobs where id = pg_temp.id('job');
reset role;

-- ===== farmer 2 sees none of it =====
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f2', false); set role authenticated;
select pg_temp.check((select count(*) from agrispray.farms) + (select count(*) from agrispray.jobs) + (select count(*) from agrispray.bots) = 0,
  'farmer 2 sees no farm, job or bot of farmer 1');
select pg_temp.check(pg_temp.fails(format($$insert into agrispray.jobs (farm_id, chemical_id, scheduled_date)
  select %L, id, current_date from agrispray.chemicals limit 1$$, pg_temp.id('farm'))), 'farmer 2 cannot book on farmer 1''s farm');
reset role;

-- ===== the bot works the job (as the anonymous API role, proving itself with its key) =====
set role anon;
select pg_temp.check(pg_temp.fails($$select agrispray.bot_heartbeat('AS-0001', 'wrong-key', '{}')$$), 'wrong device key refused');
select pg_temp.check((agrispray.bot_heartbeat('AS-0001', 'secret-key-1',
  '{"state":"docked","battery_pct":98,"tank_l":14,"lat":16.7,"lon":74.24,"firmware_pi":"0.3.0","faults":[]}')->>'job_due')::boolean, 'heartbeat says a job is due');
select agrispray.bot_next_job('AS-0001', 'secret-key-1')->>'job_id' = pg_temp.id('job')::text as got_job \gset
select pg_temp.check(:'got_job'::boolean, 'bot fetches the job spec');
select agrispray.bot_mission_start('AS-0001', 'secret-key-1', jsonb_build_object('job_id', pg_temp.id('job'))) as mission \gset
insert into ids values ('mission', :'mission');
select pg_temp.check(agrispray.bot_mission_start('AS-0001', 'secret-key-1', jsonb_build_object('job_id', pg_temp.id('job'))) = :'mission', 'a resent start returns the same mission');
select pg_temp.check(agrispray.bot_mission_events('AS-0001', 'secret-key-1', :'mission',
  jsonb_build_array(jsonb_build_object('at', now(), 'type', 'lane_done', 'data', '{"lane":1}'),
                    jsonb_build_object('at', now(), 'type', 'refill', 'data', '{"litres":14}'))) = 2, 'events stored');
select pg_temp.check(agrispray.bot_mission_track('AS-0001', 'secret-key-1', :'mission',
  jsonb_build_array(jsonb_build_object('at', now(), 'lat', 16.7, 'lon', 74.24, 'x', 1, 'y', 2, 'heading', 90, 'speed', 0.99, 'nozzle_mask', 6, 'flow_lpm', 1.1))) = 1, 'track stored');
select agrispray.bot_mission_finish('AS-0001', 'secret-key-1', :'mission', jsonb_build_object(
  'status', 'done', 'area_ha', 0.4, 'litres_used', 92.5, 'coverage_pct', 99.1, 'crop_hit_pct', 96.4, 'energy_wh', 210,
  'refills', 6, 'duration_s', 3420,
  'video_segments', jsonb_build_array(
    jsonb_build_object('segment_no', 1, 'started_at', now() - interval '57 min', 'duration_s', 300, 'bytes', 37000000, 'sha256', repeat('a', 64)),
    jsonb_build_object('segment_no', 2, 'started_at', now() - interval '52 min', 'duration_s', 300, 'bytes', 37100000, 'sha256', repeat('b', 64)))));
reset role;
select pg_temp.check((select status = 'done' from agrispray.jobs where id = pg_temp.id('job')), 'job marked done');
select pg_temp.check((select amount_inr = round(0.4 / 0.404686 * 349, 2) from agrispray.usage_records where mission_id = pg_temp.id('mission')),
  'per-acre usage billed from area actually sprayed');

-- ===== farmer 1 asks to see video segment 2 =====
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f1', false); set role authenticated;
select id as video from agrispray.mission_videos where mission_id = pg_temp.id('mission') and segment_no = 2 \gset
insert into ids values ('video', :'video');
select pg_temp.check((agrispray.request_mission_video(:'video')).status = 'requested', 'farmer requests a video segment');
select pg_temp.check(pg_temp.fails(format($$select agrispray.send_bot_command(%L, 'reboot')$$, pg_temp.id('bot'))), 'farmer cannot reboot the bot');
select pg_temp.check((agrispray.send_bot_command(pg_temp.id('bot'), 'return_to_dock')).status = 'queued', 'farmer can send the bot home');
reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f2', false); set role authenticated;
select pg_temp.check(pg_temp.fails(format($$select agrispray.request_mission_video(%L)$$, pg_temp.id('video'))), 'farmer 2 cannot request farmer 1''s video');
reset role;

set role anon;
select agrispray.bot_heartbeat('AS-0001', 'secret-key-1', '{"state":"docked","battery_pct":90,"faults":[]}') as hb \gset
select pg_temp.check((select count(*) = 2 from jsonb_array_elements((:'hb')::jsonb->'commands') c
  where c->>'type' in ('upload_video','return_to_dock')), 'bot receives the upload and return-to-dock commands');
select agrispray.bot_video_upload_slot('AS-0001', 'secret-key-1', pg_temp.id('video')) as path \gset
select pg_temp.check(:'path' = 'AS-0001/' || pg_temp.id('mission') || '/002.mp4', 'upload slot path');
select agrispray.bot_video_uploaded('AS-0001', 'secret-key-1', pg_temp.id('video'), 37100000, repeat('b', 64));
reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f1', false); set role authenticated;
select pg_temp.check(agrispray.log_video_view(pg_temp.id('video')) = :'path', 'farmer gets the stored path to play');
reset role;

-- ===== a fault opens a ticket for centre X only =====
set role anon;
select agrispray.bot_heartbeat('AS-0001', 'secret-key-1', '{"state":"stuck","battery_pct":61,"faults":[{"code":"NAV_LANE_LOST","message":"Lost the row at lane 14"}]}');
select agrispray.bot_heartbeat('AS-0001', 'secret-key-1', '{"state":"stuck","battery_pct":60,"faults":[{"code":"NAV_LANE_LOST","message":"Lost the row at lane 14"}]}');
reset role;
select pg_temp.check((select count(*) = 1 from agrispray.tickets where fault_code = 'NAV_LANE_LOST' and priority = 'P1'
  and category = 'navigation' and centre_id = '00000000-0000-0000-0000-0000000000a1'), 'one P1 ticket for a repeated fault, at the right centre');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', false); set role authenticated;
select pg_temp.check((select count(*) = 1 from agrispray.tickets), 'centre X sees the ticket');
insert into agrispray.ticket_messages (ticket_id, body, internal) select id, 'Checked video: cane lodged across lane 14', true from agrispray.tickets;
reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f1', false); set role authenticated;
select pg_temp.check((select count(*) = 1 from agrispray.tickets) and (select count(*) = 0 from agrispray.ticket_messages), 'farmer sees the ticket but not the internal note');
reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c2', false); set role authenticated;
select pg_temp.check((select count(*) = 0 from agrispray.tickets), 'centre Y does not');
reset role;

-- ===== month-end invoice with GST =====
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false); set role authenticated;
select pg_temp.check(agrispray.generate_monthly_invoices(current_date) = 1, 'one invoice generated');
select pg_temp.check((select igst_inr > 0 and cgst_inr = 0 and total_inr = subtotal_inr + igst_inr from agrispray.invoices),
  'Maharashtra farmer billed by a Karnataka supplier gets IGST');
select number, subtotal_inr, igst_inr, total_inr from agrispray.invoices;
select pg_temp.check(agrispray.generate_monthly_invoices(current_date) = 0, 'running it again makes no duplicate');
select pg_temp.check((agrispray.admin_kpis()->>'bots_online')::int = 1, 'admin dashboard figures');
reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f1', false); set role authenticated;
select pg_temp.check(pg_temp.fails('select agrispray.admin_kpis()'), 'farmer cannot read admin figures');
select pg_temp.check(pg_temp.fails('select agrispray.generate_monthly_invoices(current_date)'), 'farmer cannot run billing');
reset role;
\echo ALL CHECKS PASSED

-- ===== a farmer's general ticket (no bot, no farm) is theirs and goes to their centre =====
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f1', false); set role authenticated;
insert into agrispray.tickets (category, title, source, priority) values ('billing', 'Question about my bill', 'farmer', 'P4');
select pg_temp.check((select farmer_id = auth.uid() and centre_id = '00000000-0000-0000-0000-0000000000a1' from agrispray.tickets where title = 'Question about my bill'),
  'farmer''s own ticket reaches their centre');
reset role;
\echo ALL CHECKS PASSED (with ticket routing)
