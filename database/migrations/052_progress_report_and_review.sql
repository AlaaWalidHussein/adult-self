-- Progress follow-up: figures for the monthly report, and the user's guided review every three months.
-- Everything here is the caller's own data (security invoker + RLS). No admin function reads the reviews.
-- Worship (prayer, adhkar, Quran path, and the challenges of those two domains) is left out on purpose:
-- it is never counted or compared.

create table if not exists public.user_progress_reviews (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  period_start date not null check (extract(day from period_start) = 1),
  answers      jsonb not null default '{}'::jsonb
               check (jsonb_typeof(answers) = 'object' and octet_length(answers::text) <= 60000),
  finished_at  timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (user_id, period_start)
);
comment on table public.user_progress_reviews is
  'Guided review of three calendar months starting at period_start. Private to its owner.';

alter table public.user_progress_reviews enable row level security;
revoke all on public.user_progress_reviews from public, anon, authenticated;
create policy user_progress_reviews_owner on public.user_progress_reviews for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, delete on public.user_progress_reviews to authenticated;
grant insert (period_start, answers, finished_at), update (period_start, answers, finished_at)
  on public.user_progress_reviews to authenticated;

create or replace function public.user_progress_reviews_touch()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
revoke all on function public.user_progress_reviews_touch() from public, anon, authenticated;
create trigger user_progress_reviews_touch before update on public.user_progress_reviews
  for each row execute function public.user_progress_reviews_touch();

-- Both dates are the user's own calendar days, inclusive.
create or replace function public.get_my_progress_report(p_from date, p_to date, p_timezone text default 'Africa/Cairo')
returns jsonb
language plpgsql
stable
set search_path to 'pg_catalog', 'public'
as $function$
declare
  uid uuid := auth.uid();
  t0 timestamptz;
  t1 timestamptz;
begin
  if uid is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if p_from is null or p_to is null or p_from > p_to or p_to - p_from > 366 then
    raise exception 'Invalid date range' using errcode = '22023';
  end if;
  t0 := p_from::timestamp at time zone p_timezone;
  t1 := (p_to + 1)::timestamp at time zone p_timezone;

  return jsonb_build_object(
    'lessons', (select count(*) from user_lesson_progress
      where user_id = uid and status = 'completed' and completed_at >= t0 and completed_at < t1),
    'lesson_list', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'title', s.title) order by s.completed_at), '[]'::jsonb)
      from (select l.id, l.title, lp.completed_at from user_lesson_progress lp join lessons l on l.id = lp.lesson_id
            where lp.user_id = uid and lp.status = 'completed' and lp.completed_at >= t0 and lp.completed_at < t1
            order by lp.completed_at desc limit 8) s),
    'tasks', (select count(*) from user_task_instances
      where user_id = uid and status = 'completed' and deleted_at is null and completed_at >= t0 and completed_at < t1),
    'focus_minutes', (select coalesce(round(sum(elapsed_seconds) / 60.0), 0) from user_focus_sessions
      where user_id = uid and session_type = 'focus' and status in ('completed', 'cancelled')
        and started_at >= t0 and started_at < t1),
    'habits', (select count(*) from user_habit_logs
      where user_id = uid and status in ('completed', 'partial') and occurrence_date between p_from and p_to),
    'journal', (select count(*) from user_journal_entries
      where user_id = uid and entry_date between p_from and p_to),
    'challenges', (select count(*) from user_daily_challenges u join daily_challenges c on c.id = u.challenge_id
      where u.user_id = uid and u.status = 'completed' and u.local_date between p_from and p_to
        and c.domain_code not in ('SPR', 'QRN')),
    'moods', (select coalesce(jsonb_object_agg(m.mood, m.n), '{}'::jsonb) from (
      select mood, count(*) n from user_journal_entries
      where user_id = uid and entry_date between p_from and p_to and mood is not null group by mood) m),
    'highlights', (select coalesce(jsonb_agg(jsonb_build_object('day', h.entry_date, 'text', h.txt) order by h.entry_date), '[]'::jsonb) from (
      select entry_date, left(btrim(highlights), 400) txt from user_journal_entries
      where user_id = uid and entry_date between p_from and p_to and btrim(coalesce(highlights, '')) <> ''
      order by is_favorite desc, entry_date desc limit 3) h)
  );
end;
$function$;
revoke all on function public.get_my_progress_report(date, date, text) from public, anon;
grant execute on function public.get_my_progress_report(date, date, text) to authenticated;

