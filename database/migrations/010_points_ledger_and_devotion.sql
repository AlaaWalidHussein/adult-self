-- Adult Self 010: shared points ledger + prayer & adhkar check-ins + devotion settings
-- Points are optional motivation only. They never measure faith or worth, and
-- missing a day removes nothing. No streaks are stored or computed here.
-- Tested on the dev project (adult-self-dev) first (recorded there as 009_points_ledger_and_devotion). Safe to re-run.
begin;

-- 1) Shared points ledger (used by devotion widget and daily challenges) -----
create table if not exists public.user_points_ledger (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  source      text not null check (source ~ '^[a-z][a-z0-9_]{1,39}$'),
  source_key  text not null check (char_length(source_key) between 1 and 80),
  local_date  date not null,
  points      integer not null check (points between 1 and 100),
  created_at  timestamptz not null default now(),
  constraint user_points_ledger_once unique (user_id, source, source_key, local_date)
);
create index if not exists user_points_ledger_user_date_idx on public.user_points_ledger(user_id, local_date);

alter table public.user_points_ledger enable row level security;
drop policy if exists user_points_ledger_select_own on public.user_points_ledger;
create policy user_points_ledger_select_own on public.user_points_ledger
  for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.user_points_ledger from public, anon, authenticated;
grant select on public.user_points_ledger to authenticated;

-- Internal helper: only callable from other SECURITY DEFINER functions.
-- Returns true when points were newly awarded, false when already awarded.
create or replace function public._award_points(
  p_user uuid, p_source text, p_source_key text, p_local_date date, p_points integer)
returns boolean language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  insert into public.user_points_ledger(user_id, source, source_key, local_date, points)
  values (p_user, p_source, p_source_key, p_local_date, p_points)
  on conflict on constraint user_points_ledger_once do nothing;
  get diagnostics n = row_count;
  return n > 0;
end $$;
revoke all on function public._award_points(uuid, text, text, date, integer) from public, anon, authenticated;

create or replace function public._revoke_points(
  p_user uuid, p_source text, p_source_key text, p_local_date date)
returns void language sql security definer set search_path = '' as $$
  delete from public.user_points_ledger
   where user_id = p_user and source = p_source and source_key = p_source_key and local_date = p_local_date;
$$;
revoke all on function public._revoke_points(uuid, text, text, date) from public, anon, authenticated;

create or replace function public.get_my_points_summary(p_local_date date)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'today', coalesce(sum(points) filter (where local_date = p_local_date), 0),
    'week',  coalesce(sum(points) filter (where local_date > p_local_date - 7 and local_date <= p_local_date), 0),
    'total', coalesce(sum(points), 0))
  from public.user_points_ledger where user_id = (select auth.uid());
$$;
revoke all on function public.get_my_points_summary(date) from public, anon;
grant execute on function public.get_my_points_summary(date) to authenticated;

-- 2) Prayer & adhkar check-ins --------------------------------------------
create table if not exists public.user_devotion_checkins (
  user_id      uuid not null references auth.users(id) on delete cascade,
  local_date   date not null,
  item_key     text not null check (item_key in ('fajr','dhuhr','asr','maghrib','isha','adhkar_morning','adhkar_evening')),
  completed_at timestamptz not null default now(),
  primary key (user_id, local_date, item_key)
);
alter table public.user_devotion_checkins enable row level security;
drop policy if exists user_devotion_checkins_select_own on public.user_devotion_checkins;
create policy user_devotion_checkins_select_own on public.user_devotion_checkins
  for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.user_devotion_checkins from public, anon, authenticated;
grant select on public.user_devotion_checkins to authenticated;

-- Toggle a check-in. 10 points at most once per item per local day:
-- re-ticking never adds more, un-ticking removes the same 10 points.
-- p_local_date is the user's local calendar day; only today ±1 is accepted
-- (covers timezones and marking Isha after midnight).
create or replace function public.set_devotion_checkin(p_item text, p_local_date date, p_done boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); awarded boolean := false;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  if p_item not in ('fajr','dhuhr','asr','maghrib','isha','adhkar_morning','adhkar_evening') then
    raise exception 'invalid item' using errcode = '22023';
  end if;
  if p_local_date is null or p_local_date < (now() at time zone 'utc')::date - 1
     or p_local_date > (now() at time zone 'utc')::date + 1 then
    raise exception 'date out of range' using errcode = '22023';
  end if;
  if p_done then
    insert into public.user_devotion_checkins(user_id, local_date, item_key)
    values (uid, p_local_date, p_item) on conflict do nothing;
    awarded := public._award_points(uid, 'devotion', p_item, p_local_date, 10);
  else
    delete from public.user_devotion_checkins where user_id = uid and local_date = p_local_date and item_key = p_item;
    perform public._revoke_points(uid, 'devotion', p_item, p_local_date);
  end if;
  return jsonb_build_object('item', p_item, 'done', p_done, 'awarded', awarded);
end $$;
revoke all on function public.set_devotion_checkin(text, date, boolean) from public, anon;
grant execute on function public.set_devotion_checkin(text, date, boolean) to authenticated;

-- 3) Per-user settings (location, method, reminders, show points) ----------
create table if not exists public.user_devotion_settings (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  settings    jsonb not null default '{}'::jsonb check (jsonb_typeof(settings) = 'object' and pg_column_size(settings) < 8000),
  updated_at  timestamptz not null default now()
);
alter table public.user_devotion_settings enable row level security;
drop policy if exists user_devotion_settings_own on public.user_devotion_settings;
create policy user_devotion_settings_own on public.user_devotion_settings
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.user_devotion_settings from public, anon, authenticated;
grant select, insert, update, delete on public.user_devotion_settings to authenticated;

create or replace function public.user_devotion_settings_touch()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
revoke all on function public.user_devotion_settings_touch() from public, anon, authenticated;
drop trigger if exists user_devotion_settings_touch on public.user_devotion_settings;
create trigger user_devotion_settings_touch before insert or update on public.user_devotion_settings
  for each row execute function public.user_devotion_settings_touch();

commit;
