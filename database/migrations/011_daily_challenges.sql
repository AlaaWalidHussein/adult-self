-- Adult Self 011: daily challenges library + per-user daily challenge
-- Depends on 010 (public.user_points_ledger, public._award_points).
--
-- Rules (from the product decisions):
--   * One challenge per user per local day, picked from the library (by domain/goal,
--     avoiding recent repeats) or chosen manually / swapped for an alternative.
--   * Skipping is allowed and costs nothing. No streaks are stored or computed.
--   * Completing awards 5 points once per local day, never more (ledger unique key).
--   * Only published challenges are visible to users; the library ships as draft.
--   * p_local_date is the user's local calendar day; only UTC today ±1 is accepted.
-- Tested on the dev project (adult-self-dev) first. Safe to re-run.
begin;

-- 1) Library ---------------------------------------------------------------
create table if not exists public.challenge_domains (
  code          text primary key check (code ~ '^[A-Z]{3}$'),
  title         jsonb not null check (jsonb_typeof(title) = 'object'),
  display_order integer not null check (display_order > 0)
);

create table if not exists public.daily_challenges (
  id                   uuid primary key default gen_random_uuid(),
  code                 text not null unique check (code ~ '^DC-[A-Z]{3}-[0-9]{3}$'),
  domain_code          text not null references public.challenge_domains(code) on delete restrict,
  title                jsonb not null check (jsonb_typeof(title) = 'object' and title ? 'ar' and title ? 'en'),
  instructions         jsonb not null check (jsonb_typeof(instructions) = 'object' and instructions ? 'ar' and instructions ? 'en'),
  reflection_prompt    jsonb not null check (jsonb_typeof(reflection_prompt) = 'object' and reflection_prompt ? 'ar' and reflection_prompt ? 'en'),
  goal                 text not null check (goal in ('awareness','connection','character','relationships','health','calm',
                                                     'learning','focus','responsibility','service','gratitude','skill')),
  difficulty           smallint not null check (difficulty between 1 and 3),
  duration_minutes     integer not null check (duration_minutes between 1 and 240),
  tags                 text[] not null default '{}',
  pillar_id            uuid references public.pillars(id) on delete set null,
  module_id            uuid references public.modules(id) on delete set null,
  lesson_id            uuid references public.lessons(id) on delete set null,
  needs_islamic_review boolean not null default false,
  status               public.publication_status not null default 'draft',
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index if not exists daily_challenges_domain_idx on public.daily_challenges(domain_code) where status = 'published';
create index if not exists daily_challenges_lesson_idx on public.daily_challenges(lesson_id);
create index if not exists daily_challenges_module_idx on public.daily_challenges(module_id);
create index if not exists daily_challenges_pillar_idx on public.daily_challenges(pillar_id);

alter table public.challenge_domains enable row level security;
alter table public.daily_challenges enable row level security;
drop policy if exists challenge_domains_read on public.challenge_domains;
create policy challenge_domains_read on public.challenge_domains for select to authenticated using (true);
drop policy if exists daily_challenges_read_published on public.daily_challenges;
create policy daily_challenges_read_published on public.daily_challenges
  for select to authenticated using (status = 'published');
revoke all on public.challenge_domains, public.daily_challenges from public, anon, authenticated;
grant select on public.challenge_domains, public.daily_challenges to authenticated;

create or replace function public.daily_challenges_touch()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
revoke all on function public.daily_challenges_touch() from public, anon, authenticated;
drop trigger if exists daily_challenges_touch on public.daily_challenges;
create trigger daily_challenges_touch before update on public.daily_challenges
  for each row execute function public.daily_challenges_touch();

-- 2) Per-user day record ---------------------------------------------------
create table if not exists public.user_daily_challenges (
  user_id          uuid not null references auth.users(id) on delete cascade,
  local_date       date not null,
  challenge_id     uuid not null references public.daily_challenges(id) on delete cascade,
  selection_source text not null check (selection_source in ('auto','manual','swap')),
  status           text not null default 'assigned' check (status in ('assigned','completed','skipped')),
  reflection       text check (reflection is null or char_length(reflection) <= 2000),
  swaps            smallint not null default 0 check (swaps >= 0),
  completed_at     timestamptz,
  updated_at       timestamptz not null default now(),
  created_at       timestamptz not null default now(),
  primary key (user_id, local_date),
  check ((status = 'completed') = (completed_at is not null))
);
create index if not exists user_daily_challenges_challenge_idx on public.user_daily_challenges(challenge_id);

-- Every challenge a user has been shown (for "avoid repeats"), including swapped-out ones.
create table if not exists public.user_challenge_history (
  user_id      uuid not null references auth.users(id) on delete cascade,
  challenge_id uuid not null references public.daily_challenges(id) on delete cascade,
  local_date   date not null,
  primary key (user_id, challenge_id, local_date)
);
create index if not exists user_challenge_history_challenge_idx on public.user_challenge_history(challenge_id);

-- Optional preferences for automatic picks.
create table if not exists public.user_challenge_preferences (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  domains    text[] not null default '{}' check (cardinality(domains) <= 12),
  goals      text[] not null default '{}' check (cardinality(goals) <= 12),
  updated_at timestamptz not null default now()
);

alter table public.user_daily_challenges enable row level security;
alter table public.user_challenge_history enable row level security;
alter table public.user_challenge_preferences enable row level security;
drop policy if exists user_daily_challenges_select_own on public.user_daily_challenges;
create policy user_daily_challenges_select_own on public.user_daily_challenges
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists user_challenge_history_select_own on public.user_challenge_history;
create policy user_challenge_history_select_own on public.user_challenge_history
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists user_challenge_preferences_own on public.user_challenge_preferences;
create policy user_challenge_preferences_own on public.user_challenge_preferences
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.user_daily_challenges, public.user_challenge_history, public.user_challenge_preferences
  from public, anon, authenticated;
grant select on public.user_daily_challenges, public.user_challenge_history to authenticated;
grant select, insert, update, delete on public.user_challenge_preferences to authenticated;

-- 3) Internal helpers ------------------------------------------------------
create or replace function public._challenge_guard(p_local_date date)
returns uuid language plpgsql stable set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  if p_local_date is null or p_local_date < (now() at time zone 'utc')::date - 1
     or p_local_date > (now() at time zone 'utc')::date + 1 then
    raise exception 'date out of range' using errcode = '22023';
  end if;
  return uid;
end $$;
revoke all on function public._challenge_guard(date) from public, anon, authenticated;

-- Pick a published challenge: optional domain/goal filter (else user preferences),
-- skip anything seen in the last 120 days, prefer a different domain than yesterday.
-- Falls back step by step so a user is never left without a challenge.
create or replace function public._pick_challenge(p_user uuid, p_local_date date, p_domain text, p_goal text, p_exclude uuid)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  pref_domains text[]; pref_goals text[]; last_domain text; picked uuid; pass integer;
begin
  select domains, goals into pref_domains, pref_goals from public.user_challenge_preferences where user_id = p_user;
  select c.domain_code into last_domain
    from public.user_daily_challenges u join public.daily_challenges c on c.id = u.challenge_id
   where u.user_id = p_user and u.local_date < p_local_date order by u.local_date desc limit 1;

  for pass in 1..4 loop
    select c.id into picked
      from public.daily_challenges c
     where c.status = 'published'
       and c.id is distinct from p_exclude
       -- pass 1-2 honour explicit filters or preferences; pass 3-4 only explicit filters
       and (p_domain is null or c.domain_code = p_domain)
       and (p_goal is null or c.goal = p_goal)
       and (pass > 2 or p_domain is not null or coalesce(cardinality(pref_domains), 0) = 0 or c.domain_code = any(pref_domains))
       and (pass > 2 or p_goal is not null or coalesce(cardinality(pref_goals), 0) = 0 or c.goal = any(pref_goals))
       -- pass 1 and 3 avoid repeats
       and (pass % 2 = 0 or not exists (
             select 1 from public.user_challenge_history h
              where h.user_id = p_user and h.challenge_id = c.id and h.local_date > p_local_date - 120))
     order by (c.domain_code = last_domain) nulls first, random()
     limit 1;
    exit when picked is not null;
  end loop;
  return picked;
end $$;
revoke all on function public._pick_challenge(uuid, date, text, text, uuid) from public, anon, authenticated;

create or replace function public._challenge_day_json(p_user uuid, p_local_date date)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'local_date', u.local_date, 'status', u.status, 'selection_source', u.selection_source,
    'reflection', u.reflection, 'completed_at', u.completed_at, 'swaps', u.swaps,
    'points_awarded', exists (select 1 from public.user_points_ledger l
                               where l.user_id = p_user and l.source = 'daily_challenge'
                                 and l.source_key = 'day' and l.local_date = p_local_date),
    'challenge', jsonb_build_object(
      'id', c.id, 'code', c.code, 'domain_code', c.domain_code, 'domain_title', d.title,
      'title', c.title, 'instructions', c.instructions, 'reflection_prompt', c.reflection_prompt,
      'goal', c.goal, 'difficulty', c.difficulty, 'duration_minutes', c.duration_minutes, 'tags', c.tags,
      'lesson', case when l.id is null then null else jsonb_build_object('id', l.id, 'code', l.code, 'title', l.title, 'status', l.status) end))
  from public.user_daily_challenges u
  join public.daily_challenges c on c.id = u.challenge_id
  join public.challenge_domains d on d.code = c.domain_code
  left join public.lessons l on l.id = c.lesson_id
  where u.user_id = p_user and u.local_date = p_local_date;
$$;
revoke all on function public._challenge_day_json(uuid, date) from public, anon, authenticated;

-- 4) Client RPCs -----------------------------------------------------------
-- Returns today's challenge, assigning one automatically on first call of the day.
-- Returns null when no published challenge exists.
create or replace function public.get_my_daily_challenge(p_local_date date)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public._challenge_guard(p_local_date); cid uuid;
begin
  if not exists (select 1 from public.user_daily_challenges where user_id = uid and local_date = p_local_date) then
    cid := public._pick_challenge(uid, p_local_date, null, null, null);
    if cid is null then return null; end if;
    insert into public.user_daily_challenges(user_id, local_date, challenge_id, selection_source)
    values (uid, p_local_date, cid, 'auto') on conflict do nothing;
    insert into public.user_challenge_history(user_id, challenge_id, local_date)
    select uid, challenge_id, local_date from public.user_daily_challenges
     where user_id = uid and local_date = p_local_date
    on conflict do nothing;
  end if;
  return public._challenge_day_json(uid, p_local_date);
end $$;

-- Swap for another challenge: a specific one (p_code, manual pick) or a random
-- alternative, optionally within a domain/goal. Not allowed after completion.
create or replace function public.swap_my_daily_challenge(p_local_date date, p_code text default null,
                                                          p_domain text default null, p_goal text default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public._challenge_guard(p_local_date); cur public.user_daily_challenges; cid uuid;
begin
  select * into cur from public.user_daily_challenges where user_id = uid and local_date = p_local_date for update;
  if found and cur.status = 'completed' then
    raise exception 'already completed today' using errcode = '22023';
  end if;
  if found and cur.swaps >= 20 then
    raise exception 'too many swaps today' using errcode = '22023';
  end if;
  if p_code is not null then
    select id into cid from public.daily_challenges where code = p_code and status = 'published';
    if cid is null then raise exception 'challenge not found' using errcode = '22023'; end if;
  else
    cid := public._pick_challenge(uid, p_local_date, p_domain, p_goal, cur.challenge_id);
    if cid is null then raise exception 'no alternative available' using errcode = '22023'; end if;
  end if;
  insert into public.user_daily_challenges(user_id, local_date, challenge_id, selection_source)
  values (uid, p_local_date, cid, case when p_code is not null then 'manual' else 'swap' end)
  on conflict (user_id, local_date) do update set
    challenge_id = excluded.challenge_id, selection_source = excluded.selection_source,
    status = 'assigned', reflection = null, swaps = public.user_daily_challenges.swaps + 1, updated_at = now();
  insert into public.user_challenge_history(user_id, challenge_id, local_date)
  values (uid, cid, p_local_date) on conflict do nothing;
  return public._challenge_day_json(uid, p_local_date);
end $$;

-- Complete today's challenge. 5 points once per local day; calling again changes nothing.
create or replace function public.complete_my_daily_challenge(p_local_date date, p_reflection text default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public._challenge_guard(p_local_date); awarded boolean;
begin
  if p_reflection is not null and char_length(p_reflection) > 2000 then
    raise exception 'reflection too long' using errcode = '22023';
  end if;
  update public.user_daily_challenges
     set status = 'completed', completed_at = coalesce(completed_at, now()),
         reflection = coalesce(nullif(btrim(p_reflection), ''), reflection), updated_at = now()
   where user_id = uid and local_date = p_local_date;
  if not found then raise exception 'no challenge for this day' using errcode = '22023'; end if;
  awarded := public._award_points(uid, 'daily_challenge', 'day', p_local_date, 5);
  return public._challenge_day_json(uid, p_local_date) || jsonb_build_object('newly_awarded', awarded);
end $$;

-- Save or edit the reflection after completing.
create or replace function public.save_my_challenge_reflection(p_local_date date, p_reflection text)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public._challenge_guard(p_local_date);
begin
  if p_reflection is not null and char_length(p_reflection) > 2000 then
    raise exception 'reflection too long' using errcode = '22023';
  end if;
  update public.user_daily_challenges set reflection = nullif(btrim(p_reflection), ''), updated_at = now()
   where user_id = uid and local_date = p_local_date and status = 'completed';
  if not found then raise exception 'complete the challenge first' using errcode = '22023'; end if;
  return public._challenge_day_json(uid, p_local_date);
end $$;

-- Skip today: no penalty, nothing is removed. The user may still swap and do another one.
create or replace function public.skip_my_daily_challenge(p_local_date date)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public._challenge_guard(p_local_date);
begin
  update public.user_daily_challenges set status = 'skipped', updated_at = now()
   where user_id = uid and local_date = p_local_date and status = 'assigned';
  return public._challenge_day_json(uid, p_local_date);
end $$;

revoke all on function public.get_my_daily_challenge(date) from public, anon;
revoke all on function public.swap_my_daily_challenge(date, text, text, text) from public, anon;
revoke all on function public.complete_my_daily_challenge(date, text) from public, anon;
revoke all on function public.save_my_challenge_reflection(date, text) from public, anon;
revoke all on function public.skip_my_daily_challenge(date) from public, anon;
grant execute on function public.get_my_daily_challenge(date) to authenticated;
grant execute on function public.swap_my_daily_challenge(date, text, text, text) to authenticated;
grant execute on function public.complete_my_daily_challenge(date, text) to authenticated;
grant execute on function public.save_my_challenge_reflection(date, text) to authenticated;
grant execute on function public.skip_my_daily_challenge(date) to authenticated;

commit;
