-- ============================================================
-- AgriSpray hardware-as-a-service platform
-- Farmers, operators, installation centres, main service admin, and the bots.
-- Everything lives in its own schema so it never touches the QuickForge Labs
-- website tables. Add "agrispray" to Settings > API > Exposed schemas after
-- applying, so the web app and bot RPCs can reach it.
-- ============================================================

create schema if not exists agrispray;
grant usage on schema agrispray to anon, authenticated, service_role;

-- ---------- reference data ----------
create table agrispray.app_settings (
  key text primary key,
  value jsonb not null
);
insert into agrispray.app_settings values
  ('supplier', '{"name":"QuickForge Labs","state":"Karnataka","gstin":null}'),
  ('gst_rate', '0.18'),
  ('video_cloud_days', '30'),
  ('heartbeat_stale_s', '120');

create table agrispray.centres (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  district text not null,
  state text not null,
  address text,
  phone text,
  gstin text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table agrispray.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'farmer' check (role in ('farmer','operator','centre','admin')),
  full_name text,
  phone text,
  language text not null default 'en' check (language in ('en','mr','kn','hi')),
  village text,
  district text,
  state text,
  centre_id uuid references agrispray.centres(id),
  consent_at timestamptz,            -- location and video recording consent (DPDP)
  created_at timestamptz not null default now()
);

create table agrispray.plans (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  kind text not null check (kind in ('per_acre','subscription','lease','sale')),
  price_inr numeric(10,2) not null,          -- per acre for per_acre, per month otherwise
  overage_per_acre_inr numeric(10,2),
  acre_cap_per_month int,
  term_months int,
  active boolean not null default true,
  notes text
);
insert into agrispray.plans (code,name,kind,price_inr,overage_per_acre_inr,acre_cap_per_month,term_months,notes) values
  ('PER_ACRE','Per-acre service','per_acre',349,null,null,null,'Rs 299 above 20 acres in a season'),
  ('SEASON','Seasonal subscription','subscription',9999,349,80,10,'Bot and dock stay on the farm'),
  ('LEASE24','Lease to own','lease',11999,349,80,24,'Then Rs 999 a month cloud and AMC'),
  ('CLOUD_AMC','Cloud and AMC for owned bots','sale',999,null,null,null,'For bought or leased-out bots');

create table agrispray.chemicals (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  target text not null,
  mode text not null check (mode in ('crop_band','crop_canopy','blanket')),
  dose_per_ha numeric(10,3) not null,
  unit text not null check (unit in ('kg','L','g','mL')),
  water_l_ha numeric(8,1) not null,
  dap_min int not null default 0,          -- crop age window, days after planting
  dap_max int not null default 365,
  phi_days int not null default 0,         -- pre-harvest interval
  label_note text,
  source text,
  active boolean not null default true
);
insert into agrispray.chemicals (name,target,mode,dose_per_ha,unit,water_l_ha,dap_min,dap_max,phi_days,label_note,source) values
  ('Chlorantraniliprole 18.5 SC','Early shoot borer','crop_band',0.405,'L',500,0,100,0,
   '75 g a.i./ha along the cane row','Douressamy et al. 2018, J. Sugarcane Res. 8(2):185-194'),
  ('Atrazine 50 WP','Pre-emergence weeds','blanket',2.0,'kg',600,0,5,0,
   '2 kg/ha on the 3rd day after planting','TNAU Agritech, weed management in sugarcane'),
  ('2,4-D sodium salt 80 WP','Broadleaf weeds, directed','crop_band',2.5,'kg',500,21,60,0,
   'Directed post-emergence; avoid drift to cotton or bhendi','TNAU Agritech, weed management in sugarcane');

-- ---------- farms and bots ----------
create table agrispray.farms (
  id uuid primary key default gen_random_uuid(),
  farmer_id uuid not null references agrispray.profiles(id),
  centre_id uuid references agrispray.centres(id),
  name text not null,
  village text,
  boundary jsonb not null,                 -- GeoJSON Polygon, [lon, lat]
  area_acres numeric(8,3) not null check (area_acres > 0),
  crop text not null default 'sugarcane',
  variety text,
  planted_on date,
  row_spacing_m numeric(4,2) not null default 1.83,
  row_heading_deg numeric(5,1),
  charger jsonb,                           -- {"lat":..,"lon":..,"heading_deg":..}
  water_point jsonb,                       -- {"lat":..,"lon":..,"fill_lpm":20}
  created_at timestamptz not null default now()
);
create index on agrispray.farms (farmer_id);
create index on agrispray.farms (centre_id);

create table agrispray.operator_assignments (
  operator_id uuid references agrispray.profiles(id) on delete cascade,
  farm_id uuid references agrispray.farms(id) on delete cascade,
  primary key (operator_id, farm_id)
);

create table agrispray.bots (
  id uuid primary key default gen_random_uuid(),
  serial text unique not null,
  device_key_hash text not null,           -- sha256 hex of the device key; the key itself is never stored
  hw_rev text not null default 'A1',
  status text not null default 'in_stock'
    check (status in ('in_stock','allocated','installed','active','maintenance','returned','retired')),
  centre_id uuid references agrispray.centres(id),
  farm_id uuid references agrispray.farms(id),
  firmware_pi text,
  firmware_mcu text,
  commissioned_at timestamptz,
  last_seen_at timestamptz,
  last_state jsonb,
  key_revoked boolean not null default false,
  created_at timestamptz not null default now()
);
create index on agrispray.bots (centre_id);
create index on agrispray.bots (farm_id);

create table agrispray.bot_status_history (
  id bigint generated always as identity primary key,
  bot_id uuid not null references agrispray.bots(id) on delete cascade,
  from_status text, to_status text not null,
  changed_by uuid, at timestamptz not null default now(), note text
);

create table agrispray.bot_heartbeats (
  id bigint generated always as identity primary key,
  bot_id uuid not null references agrispray.bots(id) on delete cascade,
  at timestamptz not null default now(),
  state text,
  battery_pct numeric(5,1),
  tank_l numeric(5,2),
  lat double precision, lon double precision,
  pi_temp_c numeric(5,1),
  faults jsonb not null default '[]'
);
create index on agrispray.bot_heartbeats (bot_id, at desc);

-- ---------- commercial ----------
create table agrispray.subscriptions (
  id uuid primary key default gen_random_uuid(),
  farmer_id uuid not null references agrispray.profiles(id),
  plan_id uuid not null references agrispray.plans(id),
  bot_id uuid references agrispray.bots(id),
  status text not null default 'active' check (status in ('trialing','active','past_due','paused','cancelled')),
  start_date date not null default current_date,
  end_date date,
  razorpay_subscription_id text unique,
  created_at timestamptz not null default now()
);
create index on agrispray.subscriptions (farmer_id);

-- ---------- jobs and missions ----------
create table agrispray.jobs (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references agrispray.farms(id),
  bot_id uuid references agrispray.bots(id),
  chemical_id uuid not null references agrispray.chemicals(id),
  created_by uuid not null default auth.uid() references agrispray.profiles(id),
  scheduled_date date not null,
  window_start time not null default '08:30',
  window_end time not null default '11:00',
  repeat_every_days int check (repeat_every_days is null or repeat_every_days between 3 and 120),
  repeat_until date,
  pause_rules jsonb not null default '{"wind_kmh_max":15,"rain":true,"delta_t_max":8}',
  status text not null default 'scheduled'
    check (status in ('scheduled','dispatched','running','paused','done','failed','cancelled')),
  plan_rate_inr numeric(10,2),             -- per-acre price agreed when booking
  estimate jsonb,                          -- acres, litres, product, per-tank mix, price
  spec jsonb,                              -- frozen job sent to the bot
  approved_at timestamptz,                 -- farmer's approval of the charge
  created_at timestamptz not null default now(),
  check (window_end > window_start)
);
create index on agrispray.jobs (farm_id, scheduled_date);
create index on agrispray.jobs (bot_id, status, scheduled_date);

create table agrispray.missions (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references agrispray.jobs(id),
  bot_id uuid not null references agrispray.bots(id),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  status text not null default 'running' check (status in ('running','done','aborted')),
  area_ha numeric(8,4), litres_used numeric(8,2), product_used numeric(8,3),
  coverage_pct numeric(5,1), crop_hit_pct numeric(5,1), energy_wh numeric(8,1),
  refills int, charges int, duration_s int,
  abort_reason text,
  summary jsonb
);
create index on agrispray.missions (job_id);
create index on agrispray.missions (bot_id, started_at desc);

create table agrispray.mission_events (
  id bigint generated always as identity primary key,
  mission_id uuid not null references agrispray.missions(id) on delete cascade,
  at timestamptz not null,
  type text not null check (type in ('lane_done','refill','charge','weather_pause','weather_resume',
    'obstacle_stop','obstacle_clear','fault','fault_clear','headland','dock','note')),
  data jsonb not null default '{}'
);
create index on agrispray.mission_events (mission_id, at);

create table agrispray.mission_track (
  id bigint generated always as identity primary key,
  mission_id uuid not null references agrispray.missions(id) on delete cascade,
  at timestamptz not null,
  lat double precision, lon double precision,
  x_m real, y_m real, heading_deg real, speed_mps real,
  nozzle_mask smallint, flow_lpm real
);
create index on agrispray.mission_track (mission_id, at);

create table agrispray.mission_videos (
  id uuid primary key default gen_random_uuid(),
  mission_id uuid not null references agrispray.missions(id) on delete cascade,
  bot_id uuid not null references agrispray.bots(id),
  segment_no int not null,
  started_at timestamptz not null,
  duration_s int not null,
  bytes bigint,
  sha256 text,
  status text not null default 'on_bot'
    check (status in ('on_bot','requested','uploading','uploaded','expired','lost')),
  storage_path text,
  requested_by uuid references agrispray.profiles(id),
  requested_at timestamptz,
  uploaded_at timestamptz,
  expires_at timestamptz,
  unique (mission_id, segment_no)
);

create table agrispray.bot_commands (
  id uuid primary key default gen_random_uuid(),
  bot_id uuid not null references agrispray.bots(id),
  type text not null check (type in ('start_job','pause','resume','return_to_dock','upload_video',
    'upload_logs','update_firmware','reboot')),
  payload jsonb not null default '{}',
  status text not null default 'queued' check (status in ('queued','sent','done','failed','expired')),
  created_by uuid references agrispray.profiles(id),
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  acked_at timestamptz,
  detail text
);
create index on agrispray.bot_commands (bot_id, status);

create table agrispray.usage_records (
  id uuid primary key default gen_random_uuid(),
  farmer_id uuid not null references agrispray.profiles(id),
  mission_id uuid unique references agrispray.missions(id),
  subscription_id uuid references agrispray.subscriptions(id),
  acres numeric(8,3) not null,
  rate_inr numeric(10,2) not null,
  amount_inr numeric(10,2) not null,
  invoice_id uuid,
  created_at timestamptz not null default now()
);

create sequence agrispray.invoice_seq;
create table agrispray.invoices (
  id uuid primary key default gen_random_uuid(),
  number text unique not null,
  farmer_id uuid not null references agrispray.profiles(id),
  subscription_id uuid references agrispray.subscriptions(id),
  period_start date not null,
  period_end date not null,
  lines jsonb not null,
  subtotal_inr numeric(12,2) not null,
  cgst_inr numeric(12,2) not null default 0,
  sgst_inr numeric(12,2) not null default 0,
  igst_inr numeric(12,2) not null default 0,
  total_inr numeric(12,2) not null,
  status text not null default 'issued' check (status in ('draft','issued','paid','void')),
  razorpay_payment_link text,
  razorpay_payment_id text,
  issued_at timestamptz not null default now(),
  paid_at timestamptz,
  unique (farmer_id, period_start)
);
alter table agrispray.usage_records add foreign key (invoice_id) references agrispray.invoices(id);

-- ---------- support ----------
create sequence agrispray.ticket_seq start 1001;
create table agrispray.tickets (
  id uuid primary key default gen_random_uuid(),
  number int not null unique default nextval('agrispray.ticket_seq'),
  farmer_id uuid references agrispray.profiles(id),
  farm_id uuid references agrispray.farms(id),
  bot_id uuid references agrispray.bots(id),
  mission_id uuid references agrispray.missions(id),
  centre_id uuid references agrispray.centres(id),
  category text not null check (category in ('hardware','navigation','spray','charging','app','billing','other')),
  priority text not null default 'P3' check (priority in ('P1','P2','P3','P4')),
  status text not null default 'open'
    check (status in ('open','assigned','in_progress','waiting_customer','resolved','closed')),
  source text not null default 'farmer' check (source in ('farmer','bot','centre','admin')),
  fault_code text,
  title text not null,
  description text,
  assigned_to uuid references agrispray.profiles(id),
  sla_due_at timestamptz,
  resolved_at timestamptz,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index on agrispray.tickets (centre_id, status);
create index on agrispray.tickets (farmer_id);

create table agrispray.ticket_messages (
  id bigint generated always as identity primary key,
  ticket_id uuid not null references agrispray.tickets(id) on delete cascade,
  author_id uuid default auth.uid(),
  body text not null,
  internal boolean not null default false,  -- staff-only notes
  created_at timestamptz not null default now()
);

create table agrispray.service_visits (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid references agrispray.tickets(id),
  bot_id uuid not null references agrispray.bots(id),
  technician_id uuid not null default auth.uid() references agrispray.profiles(id),
  kind text not null default 'repair' check (kind in ('install','commission','repair','preventive','swap','pickup')),
  visited_at timestamptz not null default now(),
  work_done text not null,
  parts jsonb not null default '[]',
  hours numeric(4,1)
);

create table agrispray.audit_log (
  id bigint generated always as identity primary key,
  actor uuid, action text not null, entity text not null, entity_id text, data jsonb,
  at timestamptz not null default now()
);

-- ============================================================
-- Helpers (security definer so policies can call them without recursion)
-- ============================================================
create or replace function agrispray.my_role() returns text
language sql stable security definer set search_path = agrispray, pg_temp as
$$ select role from agrispray.profiles where id = auth.uid() $$;

create or replace function agrispray.my_centre() returns uuid
language sql stable security definer set search_path = agrispray, pg_temp as
$$ select centre_id from agrispray.profiles where id = auth.uid() $$;

create or replace function agrispray.is_admin() returns boolean
language sql stable security definer set search_path = agrispray, pg_temp as
$$ select coalesce((select role = 'admin' from agrispray.profiles where id = auth.uid()), false) $$;

create or replace function agrispray.can_see_farm(f uuid) returns boolean
language sql stable security definer set search_path = agrispray, pg_temp as $$
  select exists (
    select 1 from agrispray.farms fa
    join agrispray.profiles me on me.id = auth.uid()
    where fa.id = f and (
      me.role = 'admin'
      or fa.farmer_id = me.id
      or (me.role = 'centre' and fa.centre_id = me.centre_id)
      or (me.role = 'operator' and exists (select 1 from agrispray.operator_assignments oa
                                           where oa.operator_id = me.id and oa.farm_id = fa.id))))
$$;

create or replace function agrispray.can_see_bot(b uuid) returns boolean
language sql stable security definer set search_path = agrispray, pg_temp as $$
  select exists (
    select 1 from agrispray.bots bo
    join agrispray.profiles me on me.id = auth.uid()
    where bo.id = b and (
      me.role = 'admin'
      or (me.role = 'centre' and bo.centre_id = me.centre_id)
      or (bo.farm_id is not null and agrispray.can_see_farm(bo.farm_id))))
$$;

create or replace function agrispray.can_see_mission(m uuid) returns boolean
language sql stable security definer set search_path = agrispray, pg_temp as $$
  select exists (select 1 from agrispray.missions mi join agrispray.jobs j on j.id = mi.job_id
                 where mi.id = m and agrispray.can_see_farm(j.farm_id))
$$;

create or replace function agrispray.audit(p_action text, p_entity text, p_id text, p_data jsonb)
returns void language sql security definer set search_path = agrispray, pg_temp as
$$ insert into agrispray.audit_log (actor, action, entity, entity_id, data) values (auth.uid(), p_action, p_entity, p_id, p_data) $$;

create or replace function agrispray.setting(k text) returns jsonb
language sql stable security definer set search_path = agrispray, pg_temp as
$$ select value from agrispray.app_settings where key = k $$;

-- ============================================================
-- Triggers
-- ============================================================

-- A person gets an AgriSpray profile the first time they open the portal, not on every sign-up,
-- so customers of the QuickForge Labs shop who share this Supabase project are not made farmers.
create or replace function agrispray.ensure_profile(p_full_name text default null) returns agrispray.profiles
language plpgsql security definer set search_path = agrispray, pg_temp as $$
declare me agrispray.profiles; u record;
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  select * into me from agrispray.profiles where id = auth.uid();
  if me.id is not null then return me; end if;
  select id, phone, raw_user_meta_data into u from auth.users where id = auth.uid();
  insert into agrispray.profiles (id, phone, full_name)
  values (u.id, u.phone, coalesce(nullif(p_full_name, ''), nullif(u.raw_user_meta_data->>'full_name', '')))
  on conflict (id) do nothing returning * into me;
  return me;
end $$;

-- Only admin may change role or centre.
create or replace function agrispray.guard_profile() returns trigger
language plpgsql security definer set search_path = agrispray, pg_temp as $$
begin
  if (new.role is distinct from old.role or new.centre_id is distinct from old.centre_id)
     and auth.uid() is not null and not agrispray.is_admin() then
    raise exception 'only admin can change role or centre';
  end if;
  if new.role is distinct from old.role or new.centre_id is distinct from old.centre_id then
    perform agrispray.audit('role_change', 'profile', new.id::text,
      jsonb_build_object('from', old.role, 'to', new.role, 'centre', new.centre_id));
  end if;
  return new;
end $$;
create trigger guard_profile before update on agrispray.profiles
  for each row execute function agrispray.guard_profile();

-- Bot lifecycle history.
create or replace function agrispray.track_bot_status() returns trigger
language plpgsql security definer set search_path = agrispray, pg_temp as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into agrispray.bot_status_history (bot_id, from_status, to_status, changed_by)
    values (new.id, case when tg_op = 'UPDATE' then old.status end, new.status, auth.uid());
  end if;
  return new;
end $$;
create trigger track_bot_status after insert or update on agrispray.bots
  for each row execute function agrispray.track_bot_status();

-- Centre staff may only change install fields.
create or replace function agrispray.guard_bot() returns trigger
language plpgsql security definer set search_path = agrispray, pg_temp as $$
begin
  if auth.uid() is not null and not agrispray.is_admin() then
    if new.serial <> old.serial or new.device_key_hash <> old.device_key_hash
       or new.centre_id is distinct from old.centre_id or new.key_revoked <> old.key_revoked then
      raise exception 'only admin can change serial, key or centre';
    end if;
  end if;
  return new;
end $$;
create trigger guard_bot before update on agrispray.bots
  for each row execute function agrispray.guard_bot();

-- Farm centre defaults to the farmer's centre.
create or replace function agrispray.farm_defaults() returns trigger
language plpgsql security definer set search_path = agrispray, pg_temp as $$
begin
  if new.centre_id is null then
    select centre_id into new.centre_id from agrispray.profiles where id = new.farmer_id;
  end if;
  if jsonb_typeof(new.boundary->'coordinates') is distinct from 'array' then
    raise exception 'boundary must be a GeoJSON polygon';
  end if;
  return new;
end $$;
create trigger farm_defaults before insert or update on agrispray.farms
  for each row execute function agrispray.farm_defaults();

-- Job checks: label crop-age window, bot on the farm, estimate and frozen spec.
create or replace function agrispray.mode_factor(m text) returns numeric
language sql immutable as $$
  -- share of the full-area label volume a mode applies: band over the cane row only,
  -- canopy scaled by height, blanket everything. Estimates, replaced by measured litres after each mission.
  select case m when 'crop_band' then 0.45 when 'crop_canopy' then 0.60 else 1.0 end
$$;

create or replace function agrispray.prepare_job() returns trigger
language plpgsql security definer set search_path = agrispray, pg_temp as $$
declare
  fa agrispray.farms; ch agrispray.chemicals; dap int; ha numeric; f numeric; rate numeric;
  sub record; tank_l numeric := 14;
begin
  select * into fa from agrispray.farms where id = new.farm_id;
  select * into ch from agrispray.chemicals where id = new.chemical_id;
  if not ch.active then raise exception 'chemical is not in the active library'; end if;
  if fa.planted_on is not null then
    dap := new.scheduled_date - fa.planted_on;
    if dap < ch.dap_min or dap > ch.dap_max then
      raise exception 'crop is % days old on that date; % is labelled for days % to %',
        dap, ch.name, ch.dap_min, ch.dap_max;
    end if;
  end if;
  if new.bot_id is null then
    select id into new.bot_id from agrispray.bots
      where farm_id = new.farm_id and status in ('installed','active') order by commissioned_at nulls last limit 1;
  elsif not exists (select 1 from agrispray.bots where id = new.bot_id and farm_id = new.farm_id) then
    raise exception 'that bot is not installed on this farm';
  end if;

  select p.kind, p.price_inr into sub from agrispray.subscriptions s join agrispray.plans p on p.id = s.plan_id
    where s.farmer_id = fa.farmer_id and s.status in ('active','trialing') order by s.start_date desc limit 1;
  rate := case when sub.kind is null or sub.kind = 'per_acre'
               then coalesce(sub.price_inr, (select price_inr from agrispray.plans where code = 'PER_ACRE')) else 0 end;
  if tg_op = 'INSERT' then new.plan_rate_inr := rate; end if;

  ha := fa.area_acres * 0.404686;
  f := agrispray.mode_factor(ch.mode);
  new.estimate := jsonb_build_object(
    'acres', fa.area_acres, 'ha', round(ha, 3), 'mode', ch.mode,
    'spray_litres', round(ch.water_l_ha * ha * f, 1),
    'product', round(ch.dose_per_ha * ha * f, 3), 'unit', ch.unit,
    'product_per_tank', round(ch.dose_per_ha / ch.water_l_ha * tank_l, 4),
    'tank_l', tank_l,
    'tank_fills', ceil(ch.water_l_ha * ha * f / tank_l),
    'price_inr', round(new.plan_rate_inr * fa.area_acres, 2),
    'crop_age_days', dap);

  new.spec := jsonb_build_object(
    'job_id', new.id,
    'farm', jsonb_build_object('id', fa.id, 'name', fa.name, 'crop', fa.crop, 'variety', fa.variety,
      'planted_on', fa.planted_on, 'row_spacing_m', fa.row_spacing_m, 'row_heading_deg', fa.row_heading_deg,
      'boundary_geojson', fa.boundary, 'area_ha', round(ha, 3)),
    'stations', jsonb_build_object('charger', fa.charger, 'water_point', fa.water_point),
    'task', jsonb_build_object('chemical', ch.name, 'mode', ch.mode, 'dose_per_ha', ch.dose_per_ha,
      'unit', ch.unit, 'water_L_ha', ch.water_l_ha, 'label_note', ch.label_note,
      'schedule', jsonb_build_object('date', new.scheduled_date, 'start', to_char(new.window_start, 'HH24:MI'),
        'must_finish_by', to_char(new.window_end, 'HH24:MI'),
        'repeat', case when new.repeat_every_days is null then 'once' else 'every_'||new.repeat_every_days||'_days' end,
        'pause_if', new.pause_rules)),
    'safety', jsonb_build_object('stop_for_people', true, 'stop_for_animals', true, 'geofence', true,
      'max_speed_mps', 1.0));
  return new;
end $$;
create trigger prepare_job before insert or update of farm_id, chemical_id, scheduled_date, window_start,
  window_end, repeat_every_days, pause_rules, bot_id on agrispray.jobs
  for each row execute function agrispray.prepare_job();

-- Ticket defaults: centre from farm or bot, farmer from farm, SLA from priority.
create or replace function agrispray.ticket_defaults() returns trigger
language plpgsql security definer set search_path = agrispray, pg_temp as $$
begin
  if new.farm_id is null and new.bot_id is not null then
    select farm_id into new.farm_id from agrispray.bots where id = new.bot_id;
  end if;
  if new.farmer_id is null and new.farm_id is not null then
    select farmer_id into new.farmer_id from agrispray.farms where id = new.farm_id;
  end if;
  if new.farmer_id is null and agrispray.my_role() = 'farmer' then
    new.farmer_id := auth.uid();
  end if;
  if new.centre_id is null then
    select coalesce((select centre_id from agrispray.farms where id = new.farm_id),
                    (select centre_id from agrispray.profiles where id = new.farmer_id),
                    (select centre_id from agrispray.bots where id = new.bot_id)) into new.centre_id;
  end if;
  if tg_op = 'INSERT' or new.priority is distinct from old.priority then
    new.sla_due_at := coalesce(case when tg_op = 'INSERT' then now() else old.created_at end, now()) +
      case new.priority when 'P1' then interval '8 hours' when 'P2' then interval '1 day'
                        when 'P3' then interval '3 days' else interval '3 days' end;
  end if;
  if new.status in ('resolved','closed') and new.resolved_at is null then new.resolved_at := now(); end if;
  if new.assigned_to is not null and new.status = 'open' then new.status := 'assigned'; end if;
  return new;
end $$;
create trigger ticket_defaults before insert or update on agrispray.tickets
  for each row execute function agrispray.ticket_defaults();

-- Usage row when a mission finishes on a per-acre plan (or counted at zero on a subscription).
create or replace function agrispray.record_usage() returns trigger
language plpgsql security definer set search_path = agrispray, pg_temp as $$
declare j agrispray.jobs; fa agrispray.farms; sub_id uuid; acres numeric;
begin
  if new.status = 'done' and old.status is distinct from 'done' then
    select * into j from agrispray.jobs where id = new.job_id;
    select * into fa from agrispray.farms where id = j.farm_id;
    select s.id into sub_id from agrispray.subscriptions s where s.farmer_id = fa.farmer_id
      and s.status in ('active','trialing') order by s.start_date desc limit 1;
    acres := least(fa.area_acres, coalesce(new.area_ha / 0.404686, fa.area_acres));
    insert into agrispray.usage_records (farmer_id, mission_id, subscription_id, acres, rate_inr, amount_inr)
    values (fa.farmer_id, new.id, sub_id, round(acres, 3), coalesce(j.plan_rate_inr, 0),
            round(acres * coalesce(j.plan_rate_inr, 0), 2))
    on conflict (mission_id) do nothing;
  end if;
  return new;
end $$;
create trigger record_usage after update on agrispray.missions
  for each row execute function agrispray.record_usage();

-- ============================================================
-- Row-level security
-- ============================================================
alter table agrispray.app_settings enable row level security;
alter table agrispray.centres enable row level security;
alter table agrispray.profiles enable row level security;
alter table agrispray.plans enable row level security;
alter table agrispray.chemicals enable row level security;
alter table agrispray.farms enable row level security;
alter table agrispray.operator_assignments enable row level security;
alter table agrispray.bots enable row level security;
alter table agrispray.bot_status_history enable row level security;
alter table agrispray.bot_heartbeats enable row level security;
alter table agrispray.subscriptions enable row level security;
alter table agrispray.jobs enable row level security;
alter table agrispray.missions enable row level security;
alter table agrispray.mission_events enable row level security;
alter table agrispray.mission_track enable row level security;
alter table agrispray.mission_videos enable row level security;
alter table agrispray.bot_commands enable row level security;
alter table agrispray.usage_records enable row level security;
alter table agrispray.invoices enable row level security;
alter table agrispray.tickets enable row level security;
alter table agrispray.ticket_messages enable row level security;
alter table agrispray.service_visits enable row level security;
alter table agrispray.audit_log enable row level security;

grant select, insert, update, delete on all tables in schema agrispray to authenticated;
grant all on all tables in schema agrispray to service_role;
grant usage, select on all sequences in schema agrispray to authenticated, service_role;
revoke all on agrispray.bots from authenticated;
grant select (id, serial, hw_rev, status, centre_id, farm_id, firmware_pi, firmware_mcu, commissioned_at,
  last_seen_at, last_state, key_revoked, created_at) on agrispray.bots to authenticated;
grant update (status, farm_id, commissioned_at) on agrispray.bots to authenticated;

-- settings, reference
create policy settings_read on agrispray.app_settings for select to authenticated using (true);
create policy settings_admin on agrispray.app_settings for all to authenticated using (agrispray.is_admin()) with check (agrispray.is_admin());
create policy centres_read on agrispray.centres for select to authenticated using (true);
create policy centres_admin on agrispray.centres for all to authenticated using (agrispray.is_admin()) with check (agrispray.is_admin());
create policy plans_read on agrispray.plans for select to authenticated using (active or agrispray.is_admin());
create policy plans_admin on agrispray.plans for all to authenticated using (agrispray.is_admin()) with check (agrispray.is_admin());
create policy chem_read on agrispray.chemicals for select to authenticated using (active or agrispray.is_admin());
create policy chem_admin on agrispray.chemicals for all to authenticated using (agrispray.is_admin()) with check (agrispray.is_admin());

-- profiles
create policy prof_self on agrispray.profiles for select to authenticated using (
  id = auth.uid() or agrispray.is_admin()
  or (agrispray.my_role() = 'centre' and (centre_id = agrispray.my_centre()
      or exists (select 1 from agrispray.farms f where f.farmer_id = profiles.id and f.centre_id = agrispray.my_centre()))));
create policy prof_update on agrispray.profiles for update to authenticated
  using (id = auth.uid() or agrispray.is_admin()) with check (id = auth.uid() or agrispray.is_admin());

-- farms
create policy farm_read on agrispray.farms for select to authenticated using (
  farmer_id = auth.uid() or agrispray.is_admin()
  or (agrispray.my_role() = 'centre' and centre_id = agrispray.my_centre())
  or agrispray.can_see_farm(id));
create policy farm_insert on agrispray.farms for insert to authenticated with check (
  farmer_id = auth.uid() or agrispray.is_admin()
  or (agrispray.my_role() = 'centre' and coalesce(centre_id, agrispray.my_centre()) = agrispray.my_centre()));
create policy farm_update on agrispray.farms for update to authenticated
  using (agrispray.can_see_farm(id) and agrispray.my_role() <> 'operator')
  with check (agrispray.can_see_farm(id) and agrispray.my_role() <> 'operator');
create policy farm_delete on agrispray.farms for delete to authenticated using (farmer_id = auth.uid() or agrispray.is_admin());

create policy opas_read on agrispray.operator_assignments for select to authenticated
  using (operator_id = auth.uid() or agrispray.can_see_farm(farm_id));
create policy opas_write on agrispray.operator_assignments for all to authenticated
  using (agrispray.is_admin() or (agrispray.my_role() = 'centre' and agrispray.can_see_farm(farm_id)))
  with check (agrispray.is_admin() or (agrispray.my_role() = 'centre' and agrispray.can_see_farm(farm_id)));

-- bots (inserts only through admin_register_bot)
create policy bot_read on agrispray.bots for select to authenticated using (agrispray.can_see_bot(id));
create policy bot_update on agrispray.bots for update to authenticated
  using (agrispray.is_admin() or (agrispray.my_role() = 'centre' and centre_id = agrispray.my_centre()))
  with check (agrispray.is_admin() or (agrispray.my_role() = 'centre' and centre_id = agrispray.my_centre()
    and (farm_id is null or agrispray.can_see_farm(farm_id))));
create policy bsh_read on agrispray.bot_status_history for select to authenticated using (agrispray.can_see_bot(bot_id));
create policy hb_read on agrispray.bot_heartbeats for select to authenticated using (
  agrispray.is_admin() or (agrispray.my_role() = 'centre' and agrispray.can_see_bot(bot_id)));

-- subscriptions and billing (written by admin, billing functions and the payment webhook)
create policy sub_read on agrispray.subscriptions for select to authenticated using (farmer_id = auth.uid() or agrispray.is_admin()
  or (agrispray.my_role() = 'centre' and exists (select 1 from agrispray.profiles p where p.id = farmer_id and p.centre_id = agrispray.my_centre())));
create policy sub_admin on agrispray.subscriptions for all to authenticated using (agrispray.is_admin()) with check (agrispray.is_admin());
create policy use_read on agrispray.usage_records for select to authenticated using (farmer_id = auth.uid() or agrispray.is_admin());
create policy inv_read on agrispray.invoices for select to authenticated using (farmer_id = auth.uid() or agrispray.is_admin());
create policy inv_admin on agrispray.invoices for update to authenticated using (agrispray.is_admin()) with check (agrispray.is_admin());

-- jobs
create policy job_read on agrispray.jobs for select to authenticated using (agrispray.can_see_farm(farm_id));
create policy job_insert on agrispray.jobs for insert to authenticated with check (agrispray.can_see_farm(farm_id) and created_by = auth.uid());
create policy job_update on agrispray.jobs for update to authenticated using (agrispray.can_see_farm(farm_id))
  with check (agrispray.can_see_farm(farm_id));

-- missions and their data are written only by the bot RPCs
create policy mis_read on agrispray.missions for select to authenticated using (agrispray.can_see_mission(id));
create policy mev_read on agrispray.mission_events for select to authenticated using (agrispray.can_see_mission(mission_id));
create policy mtr_read on agrispray.mission_track for select to authenticated using (agrispray.can_see_mission(mission_id));
create policy mvid_read on agrispray.mission_videos for select to authenticated using (agrispray.can_see_mission(mission_id));
create policy cmd_read on agrispray.bot_commands for select to authenticated using (agrispray.can_see_bot(bot_id));

-- tickets
create policy tk_read on agrispray.tickets for select to authenticated using (
  farmer_id = auth.uid() or agrispray.is_admin()
  or (agrispray.my_role() = 'centre' and centre_id = agrispray.my_centre())
  or (farm_id is not null and agrispray.my_role() = 'operator' and agrispray.can_see_farm(farm_id)));
create policy tk_insert on agrispray.tickets for insert to authenticated with check (
  (farm_id is null or agrispray.can_see_farm(farm_id)) and (bot_id is null or agrispray.can_see_bot(bot_id))
  and (agrispray.my_role() in ('centre','admin') or source = 'farmer'));
create policy tk_update on agrispray.tickets for update to authenticated using (
  agrispray.is_admin() or (agrispray.my_role() = 'centre' and centre_id = agrispray.my_centre()) or farmer_id = auth.uid())
  with check (agrispray.is_admin() or (agrispray.my_role() = 'centre' and centre_id = agrispray.my_centre())
    or (farmer_id = auth.uid() and status in ('open','resolved','closed','waiting_customer')));
create policy tm_read on agrispray.ticket_messages for select to authenticated using (
  exists (select 1 from agrispray.tickets t where t.id = ticket_id)
  and (not internal or agrispray.my_role() in ('centre','admin')));
create policy tm_insert on agrispray.ticket_messages for insert to authenticated with check (
  author_id = auth.uid() and exists (select 1 from agrispray.tickets t where t.id = ticket_id)
  and (not internal or agrispray.my_role() in ('centre','admin')));
create policy sv_read on agrispray.service_visits for select to authenticated using (agrispray.can_see_bot(bot_id));
create policy sv_write on agrispray.service_visits for insert to authenticated with check (
  technician_id = auth.uid() and agrispray.my_role() in ('centre','admin') and agrispray.can_see_bot(bot_id));
create policy audit_read on agrispray.audit_log for select to authenticated using (agrispray.is_admin());

-- ============================================================
-- People-facing RPCs
-- ============================================================

-- Farmer, centre or admin asks for a mission video segment; queues the upload for the bot.
create or replace function agrispray.request_mission_video(p_video_id uuid) returns agrispray.mission_videos
language plpgsql security definer set search_path = agrispray, pg_temp as $$
declare v agrispray.mission_videos;
begin
  select * into v from agrispray.mission_videos where id = p_video_id for update;
  if v.id is null or not agrispray.can_see_mission(v.mission_id) then raise exception 'video not found'; end if;
  if v.status in ('on_bot') then
    update agrispray.mission_videos set status = 'requested', requested_by = auth.uid(), requested_at = now()
      where id = v.id returning * into v;
    insert into agrispray.bot_commands (bot_id, type, payload, created_by)
      values (v.bot_id, 'upload_video', jsonb_build_object('video_id', v.id, 'mission_id', v.mission_id,
        'segment_no', v.segment_no), auth.uid());
  end if;
  perform agrispray.audit('video_request', 'mission_video', v.id::text, jsonb_build_object('status', v.status));
  return v;
end $$;

-- Log each view of an uploaded video (the app calls this before asking storage for a signed link).
create or replace function agrispray.log_video_view(p_video_id uuid) returns text
language plpgsql security definer set search_path = agrispray, pg_temp as $$
declare v agrispray.mission_videos;
begin
  select * into v from agrispray.mission_videos where id = p_video_id;
  if v.id is null or not agrispray.can_see_mission(v.mission_id) then raise exception 'video not found'; end if;
  if v.status <> 'uploaded' then raise exception 'video is not in the cloud yet'; end if;
  perform agrispray.audit('video_view', 'mission_video', v.id::text, null);
  return v.storage_path;
end $$;

-- Commands from people. Farmers and operators: pause, resume, return to dock. Centre: all but firmware. Admin: all.
create or replace function agrispray.send_bot_command(p_bot_id uuid, p_type text, p_payload jsonb default '{}')
returns agrispray.bot_commands
language plpgsql security definer set search_path = agrispray, pg_temp as $$
declare r text := agrispray.my_role(); c agrispray.bot_commands; b agrispray.bots;
begin
  select * into b from agrispray.bots where id = p_bot_id;
  if b.id is null or not agrispray.can_see_bot(p_bot_id) then raise exception 'bot not found'; end if;
  if r in ('farmer','operator') and p_type not in ('pause','resume','return_to_dock') then
    raise exception 'farmers can pause, resume or send the bot home';
  end if;
  if r = 'centre' and p_type = 'update_firmware' then raise exception 'firmware updates are pushed by admin'; end if;
  if r = 'centre' and b.centre_id is distinct from agrispray.my_centre() then raise exception 'bot belongs to another centre'; end if;
  insert into agrispray.bot_commands (bot_id, type, payload, created_by) values (p_bot_id, p_type, coalesce(p_payload, '{}'), auth.uid())
    returning * into c;
  perform agrispray.audit('bot_command', 'bot', p_bot_id::text, jsonb_build_object('type', p_type));
  return c;
end $$;

-- Admin registers a bot. The browser makes the key and sends only its SHA-256.
create or replace function agrispray.admin_register_bot(p_serial text, p_key_sha256 text, p_hw_rev text default 'A1')
returns uuid language plpgsql security definer set search_path = agrispray, pg_temp as $$
declare new_id uuid;
begin
  if not agrispray.is_admin() then raise exception 'admin only'; end if;
  if p_key_sha256 !~ '^[0-9a-f]{64}$' then raise exception 'key hash must be 64 hex characters'; end if;
  insert into agrispray.bots (serial, device_key_hash, hw_rev) values (upper(trim(p_serial)), p_key_sha256, p_hw_rev)
    returning id into new_id;
  perform agrispray.audit('bot_register', 'bot', new_id::text, jsonb_build_object('serial', p_serial));
  return new_id;
end $$;

create or replace function agrispray.admin_rotate_bot_key(p_bot_id uuid, p_key_sha256 text) returns void
language plpgsql security definer set search_path = agrispray, pg_temp as $$
begin
  if not agrispray.is_admin() then raise exception 'admin only'; end if;
  if p_key_sha256 !~ '^[0-9a-f]{64}$' then raise exception 'key hash must be 64 hex characters'; end if;
  update agrispray.bots set device_key_hash = p_key_sha256, key_revoked = false where id = p_bot_id;
  perform agrispray.audit('bot_key_rotate', 'bot', p_bot_id::text, null);
end $$;

create or replace function agrispray.admin_set_bot(p_bot_id uuid, p_status text, p_centre uuid, p_revoked boolean)
returns void language plpgsql security definer set search_path = agrispray, pg_temp as $$
begin
  if not agrispray.is_admin() then raise exception 'admin only'; end if;
  update agrispray.bots set status = coalesce(p_status, status), centre_id = p_centre,
    key_revoked = coalesce(p_revoked, key_revoked) where id = p_bot_id;
end $$;

-- Centre installs a bot on a farm and commissions it.
create or replace function agrispray.install_bot(p_bot_id uuid, p_farm_id uuid, p_commission boolean default false,
  p_notes text default null) returns void
language plpgsql security definer set search_path = agrispray, pg_temp as $$
declare b agrispray.bots;
begin
  select * into b from agrispray.bots where id = p_bot_id;
  if not (agrispray.is_admin() or (agrispray.my_role() = 'centre' and b.centre_id = agrispray.my_centre())) then
    raise exception 'bot is not allocated to your centre';
  end if;
  if not agrispray.can_see_farm(p_farm_id) then raise exception 'farm not found'; end if;
  update agrispray.bots set farm_id = p_farm_id,
    status = case when p_commission then 'active' else 'installed' end,
    commissioned_at = case when p_commission then now() else commissioned_at end
    where id = p_bot_id;
  insert into agrispray.service_visits (bot_id, technician_id, kind, work_done)
    values (p_bot_id, auth.uid(), case when p_commission then 'commission' else 'install' end,
            coalesce(p_notes, case when p_commission then 'Commissioned: test lane, nozzle calibration, map upload'
                                   else 'Installed: dock and water point placed' end));
end $$;

create or replace function agrispray.admin_set_role(p_user uuid, p_role text, p_centre uuid default null)
returns void language plpgsql security definer set search_path = agrispray, pg_temp as $$
begin
  if not agrispray.is_admin() then raise exception 'admin only'; end if;
  if p_role = 'centre' and p_centre is null then raise exception 'centre staff need a centre'; end if;
  update agrispray.profiles set role = p_role, centre_id = p_centre where id = p_user;
end $$;

-- Monthly invoices with GST, from usage and plan fees. Admin runs it, or a monthly cron job.
create or replace function agrispray.generate_monthly_invoices(p_month date) returns int
language plpgsql security definer set search_path = agrispray, pg_temp as $$
declare
  m0 date := date_trunc('month', p_month)::date; m1 date := (date_trunc('month', p_month) + interval '1 month - 1 day')::date;
  supplier_state text := agrispray.setting('supplier')->>'state';
  gst numeric := (agrispray.setting('gst_rate'))::text::numeric;
  f record; lines jsonb; sub record; usage_acres numeric; usage_amt numeric; overage numeric; subtotal numeric;
  n int := 0; inv_id uuid; tax numeric;
begin
  if auth.uid() is not null and not agrispray.is_admin() then raise exception 'admin only'; end if;
  for f in
    select distinct p.id, p.state from agrispray.profiles p
    where exists (select 1 from agrispray.usage_records u where u.farmer_id = p.id and u.invoice_id is null
                  and u.created_at::date between m0 and m1)
       or exists (select 1 from agrispray.subscriptions s join agrispray.plans pl on pl.id = s.plan_id
                  where s.farmer_id = p.id and s.status in ('active','past_due') and pl.kind <> 'per_acre'
                  and s.start_date <= m1 and (s.end_date is null or s.end_date >= m0))
  loop
    if exists (select 1 from agrispray.invoices where farmer_id = f.id and period_start = m0) then continue; end if;
    lines := '[]'; subtotal := 0;
    select coalesce(sum(acres), 0), coalesce(sum(amount_inr), 0) into usage_acres, usage_amt
      from agrispray.usage_records where farmer_id = f.id and invoice_id is null and created_at::date between m0 and m1;
    select s.id, pl.name, pl.kind, pl.price_inr, pl.acre_cap_per_month, pl.overage_per_acre_inr into sub
      from agrispray.subscriptions s join agrispray.plans pl on pl.id = s.plan_id
      where s.farmer_id = f.id and s.status in ('active','past_due') and s.start_date <= m1
      order by s.start_date desc limit 1;
    if sub.kind is not null and sub.kind <> 'per_acre' then
      lines := lines || jsonb_build_object('item', sub.name || ' fee', 'qty', 1, 'rate', sub.price_inr, 'amount', sub.price_inr);
      subtotal := subtotal + sub.price_inr;
      overage := greatest(usage_acres - coalesce(sub.acre_cap_per_month, 1e9), 0);
      if overage > 0 then
        lines := lines || jsonb_build_object('item', 'Acre-sprays above plan cap', 'qty', overage,
          'rate', sub.overage_per_acre_inr, 'amount', round(overage * sub.overage_per_acre_inr, 2));
        subtotal := subtotal + round(overage * sub.overage_per_acre_inr, 2);
      end if;
    elsif usage_acres > 0 then
      lines := lines || jsonb_build_object('item', 'Spraying, per acre', 'qty', usage_acres,
        'rate', round(usage_amt / usage_acres, 2), 'amount', usage_amt);
      subtotal := subtotal + usage_amt;
    end if;
    if subtotal <= 0 then continue; end if;
    tax := round(subtotal * gst, 2);
    insert into agrispray.invoices (number, farmer_id, subscription_id, period_start, period_end, lines, subtotal_inr,
      cgst_inr, sgst_inr, igst_inr, total_inr)
    values ('AGS/' || to_char(m0, 'YYMM') || '/' || lpad(nextval('agrispray.invoice_seq')::text, 5, '0'),
      f.id, sub.id, m0, m1, lines, subtotal,
      case when coalesce(f.state, supplier_state) = supplier_state then round(tax / 2, 2) else 0 end,
      case when coalesce(f.state, supplier_state) = supplier_state then tax - round(tax / 2, 2) else 0 end,
      case when coalesce(f.state, supplier_state) = supplier_state then 0 else tax end,
      subtotal + tax)
    returning id into inv_id;
    update agrispray.usage_records set invoice_id = inv_id
      where farmer_id = f.id and invoice_id is null and created_at::date between m0 and m1;
    n := n + 1;
  end loop;
  return n;
end $$;

-- Admin dashboard figures.
create or replace function agrispray.admin_kpis() returns jsonb
language plpgsql stable security definer set search_path = agrispray, pg_temp as $$
declare stale int := (agrispray.setting('heartbeat_stale_s'))::text::int;
begin
  if not agrispray.is_admin() then raise exception 'admin only'; end if;
  return jsonb_build_object(
    'bots_by_status', (select coalesce(jsonb_object_agg(status, n), '{}') from (select status, count(*) n from agrispray.bots group by status) s),
    'bots_online', (select count(*) from agrispray.bots where last_seen_at > now() - make_interval(secs => stale)),
    'acres_7d', (select coalesce(sum(acres), 0) from agrispray.usage_records where created_at > now() - interval '7 days'),
    'litres_7d', (select coalesce(sum(litres_used), 0) from agrispray.missions where ended_at > now() - interval '7 days'),
    'missions_7d', (select count(*) from agrispray.missions where started_at > now() - interval '7 days'),
    'revenue_month', (select coalesce(sum(total_inr), 0) from agrispray.invoices where period_start = date_trunc('month', now())::date),
    'unpaid_inr', (select coalesce(sum(total_inr), 0) from agrispray.invoices where status = 'issued'),
    'open_tickets', (select coalesce(jsonb_object_agg(priority, n), '{}') from (select priority, count(*) n from agrispray.tickets
                     where status not in ('resolved','closed') group by priority) t),
    'overdue_tickets', (select count(*) from agrispray.tickets where status not in ('resolved','closed') and sla_due_at < now()),
    'farmers', (select count(*) from agrispray.profiles where role = 'farmer'),
    'farms', (select count(*) from agrispray.farms));
end $$;

-- ============================================================
-- Bot API (called by the bot-api edge function, or directly over PostgREST with the anon key).
-- Every call proves the bot with its serial and device key.
-- ============================================================
create or replace function agrispray._bot(p_serial text, p_key text) returns agrispray.bots
language plpgsql security definer set search_path = agrispray, pg_temp as $$
declare b agrispray.bots;
begin
  select * into b from agrispray.bots where serial = upper(p_serial);
  if b.id is null or b.key_revoked or b.status = 'retired'
     or b.device_key_hash <> encode(sha256(convert_to(coalesce(p_key, ''), 'UTF8')), 'hex') then
    raise exception 'bot_auth_failed' using errcode = '28000';
  end if;
  return b;
end $$;
revoke all on function agrispray._bot(text, text) from public, anon, authenticated;

create or replace function agrispray.bot_heartbeat(p_serial text, p_key text, p jsonb) returns jsonb
language plpgsql security definer set search_path = agrispray, pg_temp as $$
declare b agrispray.bots := agrispray._bot(p_serial, p_key); cmds jsonb; fault jsonb; due boolean;
begin
  update agrispray.bots set last_seen_at = now(), last_state = p,
    firmware_pi = coalesce(p->>'firmware_pi', firmware_pi), firmware_mcu = coalesce(p->>'firmware_mcu', firmware_mcu)
    where id = b.id;
  insert into agrispray.bot_heartbeats (bot_id, state, battery_pct, tank_l, lat, lon, pi_temp_c, faults)
  values (b.id, p->>'state', (p->>'battery_pct')::numeric, (p->>'tank_l')::numeric, (p->>'lat')::float8,
          (p->>'lon')::float8, (p->>'pi_temp_c')::numeric, coalesce(p->'faults', '[]'));

  -- a new fault opens a ticket for the centre, once per code per day
  for fault in select * from jsonb_array_elements(coalesce(p->'faults', '[]')) loop
    if not exists (select 1 from agrispray.tickets t where t.bot_id = b.id and t.fault_code = fault->>'code'
                   and t.status not in ('resolved','closed') and t.created_at > now() - interval '1 day') then
      insert into agrispray.tickets (bot_id, category, priority, source, fault_code, title, description, created_by)
      values (b.id,
        case when fault->>'code' like 'NAV%' then 'navigation' when fault->>'code' like 'SPR%' then 'spray'
             when fault->>'code' like 'CHG%' or fault->>'code' like 'BAT%' then 'charging' else 'hardware' end,
        case when p->>'state' in ('stuck','estop') or coalesce((fault->>'blocking')::boolean, false) then 'P1' else 'P2' end,
        'bot', fault->>'code', 'Bot ' || b.serial || ': ' || coalesce(fault->>'message', fault->>'code'),
        'Opened by the bot. Last state: ' || coalesce(p->>'state', '?') || ', battery ' || coalesce(p->>'battery_pct', '?') || '%.',
        null);
    end if;
  end loop;

  -- hand over queued commands, oldest first; expire ones older than a day
  update agrispray.bot_commands set status = 'expired' where bot_id = b.id and status in ('queued','sent')
    and created_at < now() - interval '1 day';
  with c as (
    update agrispray.bot_commands set status = 'sent', sent_at = now()
    where id in (select id from agrispray.bot_commands where bot_id = b.id and status = 'queued' order by created_at limit 20)
    returning id, type, payload, created_at)
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'type', type, 'payload', payload) order by created_at), '[]') into cmds from c;

  select exists (select 1 from agrispray.jobs where bot_id = b.id and status in ('scheduled','dispatched')
                 and scheduled_date <= (now() at time zone 'Asia/Kolkata')::date) into due;
  return jsonb_build_object('server_time', now(), 'commands', cmds, 'job_due', due,
    'poll_s', case when due or p->>'state' in ('spraying','driving','refilling') then 30 else 600 end);
end $$;

create or replace function agrispray.bot_next_job(p_serial text, p_key text) returns jsonb
language plpgsql security definer set search_path = agrispray, pg_temp as $$
declare b agrispray.bots := agrispray._bot(p_serial, p_key); j agrispray.jobs;
begin
  select * into j from agrispray.jobs where bot_id = b.id and status in ('scheduled','dispatched')
    and scheduled_date <= (now() at time zone 'Asia/Kolkata')::date
    and (approved_at is not null or coalesce(plan_rate_inr, 0) = 0)
    order by scheduled_date, window_start limit 1 for update skip locked;
  if j.id is null then return null; end if;
  update agrispray.jobs set status = 'dispatched' where id = j.id;
  return j.spec;
end $$;

create or replace function agrispray.bot_mission_start(p_serial text, p_key text, p jsonb) returns uuid
language plpgsql security definer set search_path = agrispray, pg_temp as $$
declare b agrispray.bots := agrispray._bot(p_serial, p_key); mid uuid; jid uuid := (p->>'job_id')::uuid;
begin
  if not exists (select 1 from agrispray.jobs where id = jid and bot_id = b.id and status in ('dispatched','scheduled','paused','running')) then
    raise exception 'job not dispatched to this bot';
  end if;
  -- the bot may resend after a lost reply: return the open mission instead of a second one
  select id into mid from agrispray.missions where job_id = jid and bot_id = b.id and status = 'running';
  if mid is null then
    insert into agrispray.missions (job_id, bot_id, started_at)
    values (jid, b.id, coalesce((p->>'started_at')::timestamptz, now())) returning id into mid;
  end if;
  update agrispray.jobs set status = 'running' where id = jid;
  update agrispray.bots set status = 'active' where id = b.id and status = 'installed';
  return mid;
end $$;

create or replace function agrispray._bot_mission(b agrispray.bots, p_mission uuid) returns agrispray.missions
language plpgsql security definer set search_path = agrispray, pg_temp as $$
declare m agrispray.missions;
begin
  select * into m from agrispray.missions where id = p_mission and bot_id = b.id;
  if m.id is null then raise exception 'mission not found for this bot'; end if;
  return m;
end $$;
revoke all on function agrispray._bot_mission(agrispray.bots, uuid) from public, anon, authenticated;

create or replace function agrispray.bot_mission_events(p_serial text, p_key text, p_mission uuid, p_events jsonb) returns int
language plpgsql security definer set search_path = agrispray, pg_temp as $$
declare b agrispray.bots := agrispray._bot(p_serial, p_key); m agrispray.missions := agrispray._bot_mission(b, p_mission); n int;
begin
  insert into agrispray.mission_events (mission_id, at, type, data)
  select m.id, (e->>'at')::timestamptz, e->>'type', coalesce(e->'data', '{}') from jsonb_array_elements(p_events) e;
  get diagnostics n = row_count;
  if exists (select 1 from jsonb_array_elements(p_events) e where e->>'type' = 'weather_pause') then
    update agrispray.jobs set status = 'paused' where id = m.job_id and status = 'running';
  end if;
  if exists (select 1 from jsonb_array_elements(p_events) e where e->>'type' = 'weather_resume') then
    update agrispray.jobs set status = 'running' where id = m.job_id and status = 'paused';
  end if;
  return n;
end $$;

create or replace function agrispray.bot_mission_track(p_serial text, p_key text, p_mission uuid, p_points jsonb) returns int
language plpgsql security definer set search_path = agrispray, pg_temp as $$
declare b agrispray.bots := agrispray._bot(p_serial, p_key); m agrispray.missions := agrispray._bot_mission(b, p_mission); n int;
begin
  if jsonb_array_length(p_points) > 2000 then raise exception 'send at most 2000 points per call'; end if;
  insert into agrispray.mission_track (mission_id, at, lat, lon, x_m, y_m, heading_deg, speed_mps, nozzle_mask, flow_lpm)
  select m.id, (t->>'at')::timestamptz, (t->>'lat')::float8, (t->>'lon')::float8, (t->>'x')::real, (t->>'y')::real,
         (t->>'heading')::real, (t->>'speed')::real, (t->>'nozzle_mask')::smallint, (t->>'flow_lpm')::real
  from jsonb_array_elements(p_points) t;
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function agrispray.bot_mission_finish(p_serial text, p_key text, p_mission uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = agrispray, pg_temp as $$
declare b agrispray.bots := agrispray._bot(p_serial, p_key); m agrispray.missions := agrispray._bot_mission(b, p_mission);
  j agrispray.jobs; s jsonb; ok boolean := coalesce(p->>'status', 'done') = 'done';
begin
  update agrispray.missions set
    ended_at = coalesce((p->>'ended_at')::timestamptz, now()),
    status = case when ok then 'done' else 'aborted' end,
    area_ha = (p->>'area_ha')::numeric, litres_used = (p->>'litres_used')::numeric,
    product_used = (p->>'product_used')::numeric, coverage_pct = (p->>'coverage_pct')::numeric,
    crop_hit_pct = (p->>'crop_hit_pct')::numeric, energy_wh = (p->>'energy_wh')::numeric,
    refills = (p->>'refills')::int, charges = (p->>'charges')::int, duration_s = (p->>'duration_s')::int,
    abort_reason = p->>'abort_reason', summary = p
  where id = m.id and status = 'running';

  for s in select * from jsonb_array_elements(coalesce(p->'video_segments', '[]')) loop
    insert into agrispray.mission_videos (mission_id, bot_id, segment_no, started_at, duration_s, bytes, sha256)
    values (m.id, b.id, (s->>'segment_no')::int, (s->>'started_at')::timestamptz, (s->>'duration_s')::int,
            (s->>'bytes')::bigint, s->>'sha256')
    on conflict (mission_id, segment_no) do nothing;
  end loop;

  select * into j from agrispray.jobs where id = m.job_id;
  update agrispray.jobs set status = case when ok then 'done' else 'failed' end where id = j.id;
  if not ok then
    insert into agrispray.tickets (bot_id, mission_id, category, priority, source, fault_code, title, description)
    values (b.id, m.id, 'navigation', 'P1', 'bot', 'MISSION_ABORT', 'Bot ' || b.serial || ' stopped a job before the end',
            coalesce(p->>'abort_reason', 'No reason given'));
  elsif j.repeat_every_days is not null and j.scheduled_date + j.repeat_every_days <= coalesce(j.repeat_until, j.scheduled_date + 365) then
    insert into agrispray.jobs (farm_id, bot_id, chemical_id, created_by, scheduled_date, window_start, window_end,
      repeat_every_days, repeat_until, pause_rules, plan_rate_inr, approved_at)
    values (j.farm_id, j.bot_id, j.chemical_id, j.created_by, j.scheduled_date + j.repeat_every_days, j.window_start,
      j.window_end, j.repeat_every_days, j.repeat_until, j.pause_rules, j.plan_rate_inr, j.approved_at);
  end if;
  return jsonb_build_object('mission_id', m.id, 'videos', (select count(*) from agrispray.mission_videos where mission_id = m.id));
end $$;

create or replace function agrispray.bot_command_ack(p_serial text, p_key text, p_command uuid, p_status text, p_detail text)
returns void language plpgsql security definer set search_path = agrispray, pg_temp as $$
declare b agrispray.bots := agrispray._bot(p_serial, p_key);
begin
  if p_status not in ('done','failed') then raise exception 'status must be done or failed'; end if;
  update agrispray.bot_commands set status = p_status, acked_at = now(), detail = left(p_detail, 500)
    where id = p_command and bot_id = b.id;
  if not found then raise exception 'command not found for this bot'; end if;
end $$;

-- Step 1 of an upload: reserve the storage path. The edge function then signs an upload URL for it.
create or replace function agrispray.bot_video_upload_slot(p_serial text, p_key text, p_video uuid) returns text
language plpgsql security definer set search_path = agrispray, pg_temp as $$
declare b agrispray.bots := agrispray._bot(p_serial, p_key); v agrispray.mission_videos; path text;
begin
  select * into v from agrispray.mission_videos where id = p_video and bot_id = b.id for update;
  if v.id is null then raise exception 'video not found for this bot'; end if;
  if v.status not in ('requested','uploading') then raise exception 'video was not requested'; end if;
  path := b.serial || '/' || v.mission_id || '/' || lpad(v.segment_no::text, 3, '0') || '.mp4';
  update agrispray.mission_videos set status = 'uploading', storage_path = path where id = v.id;
  return path;
end $$;

create or replace function agrispray.bot_video_uploaded(p_serial text, p_key text, p_video uuid, p_bytes bigint, p_sha256 text)
returns void language plpgsql security definer set search_path = agrispray, pg_temp as $$
declare b agrispray.bots := agrispray._bot(p_serial, p_key);
  days int := (agrispray.setting('video_cloud_days'))::text::int;
begin
  update agrispray.mission_videos set status = 'uploaded', uploaded_at = now(), bytes = coalesce(p_bytes, bytes),
    sha256 = coalesce(p_sha256, sha256), expires_at = now() + make_interval(days => days)
  where id = p_video and bot_id = b.id and status = 'uploading';
  if not found then raise exception 'no upload in progress for that video'; end if;
end $$;

-- Daily: returns storage paths whose cloud copy has expired and marks the rows.
create or replace function agrispray.expire_videos() returns setof text
language sql security definer set search_path = agrispray, pg_temp as $$
  with gone as (
    select id, storage_path from agrispray.mission_videos
    where status = 'uploaded' and expires_at < now() for update),
  upd as (
    update agrispray.mission_videos v set status = 'on_bot', storage_path = null, expires_at = null, uploaded_at = null
    from gone where v.id = gone.id returning v.id)
  select gone.storage_path from gone join upd on upd.id = gone.id
$$;

revoke all on all functions in schema agrispray from public;
grant execute on function agrispray.ensure_profile(text), agrispray.my_role(), agrispray.my_centre(), agrispray.is_admin(),
  agrispray.can_see_farm(uuid), agrispray.can_see_bot(uuid), agrispray.can_see_mission(uuid), agrispray.mode_factor(text),
  agrispray.request_mission_video(uuid), agrispray.log_video_view(uuid), agrispray.send_bot_command(uuid, text, jsonb),
  agrispray.admin_register_bot(text, text, text), agrispray.admin_rotate_bot_key(uuid, text),
  agrispray.admin_set_bot(uuid, text, uuid, boolean), agrispray.install_bot(uuid, uuid, boolean, text),
  agrispray.admin_set_role(uuid, text, uuid), agrispray.generate_monthly_invoices(date), agrispray.admin_kpis()
  to authenticated;
grant execute on function agrispray.bot_heartbeat(text, text, jsonb), agrispray.bot_next_job(text, text),
  agrispray.bot_mission_start(text, text, jsonb), agrispray.bot_mission_events(text, text, uuid, jsonb),
  agrispray.bot_mission_track(text, text, uuid, jsonb), agrispray.bot_mission_finish(text, text, uuid, jsonb),
  agrispray.bot_command_ack(text, text, uuid, text, text), agrispray.bot_video_upload_slot(text, text, uuid),
  agrispray.bot_video_uploaded(text, text, uuid, bigint, text)
  to anon, service_role;
grant execute on all functions in schema agrispray to service_role;

-- ============================================================
-- Storage: private bucket for mission videos. Readable by whoever can see the mission.
-- Uploads come only through signed upload URLs made by the bot-api function.
-- ============================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mission-videos', 'mission-videos', false, 104857600, array['video/mp4'])
on conflict (id) do nothing;

create policy "agrispray videos read" on storage.objects for select to authenticated using (
  bucket_id = 'mission-videos' and exists (
    select 1 from agrispray.mission_videos v where v.storage_path = storage.objects.name and v.status = 'uploaded'
    and agrispray.can_see_mission(v.mission_id)));

-- Live bot status in the portals
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table agrispray.bots, agrispray.missions, agrispray.mission_videos, agrispray.tickets;
  end if;
end $$;
