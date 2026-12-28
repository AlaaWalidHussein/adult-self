-- 1. The pillar no longer shares its name with the Quran & Sunnah page.
update public.pillars set title = '{"ar": "القرآن والسنة والسيرة", "en": "The Qur''an, Sunnah & Seerah"}'::jsonb
where code = 'P02';

-- 2. A focus session can be about a lesson (it could already be about a task).
alter table public.user_focus_sessions
  add column if not exists lesson_id uuid references public.lessons(id) on delete set null;
create index if not exists user_focus_sessions_lesson_idx on public.user_focus_sessions(lesson_id);

create or replace function public.start_lesson_focus_session(p_planned_duration_seconds integer, p_lesson_id uuid)
returns uuid language plpgsql security definer set search_path to 'pg_catalog', 'public' as $function$
declare
  v_session_id uuid;
begin
  if not exists (select 1 from public.lessons where id = p_lesson_id and status = 'published') then
    raise exception 'Lesson not found';
  end if;
  v_session_id := public.start_focus_session('focus', p_planned_duration_seconds, null);
  update public.user_focus_sessions set lesson_id = p_lesson_id where id = v_session_id and user_id = auth.uid();
  return v_session_id;
end;
$function$;
revoke all on function public.start_lesson_focus_session(integer, uuid) from public, anon;
grant execute on function public.start_lesson_focus_session(integer, uuid) to authenticated;

-- 3. Worship habits stay out of the report's habit count. Habits are free text, so they are recognised by
--    their name, after removing diacritics and unifying the alef forms.
create or replace function public.is_worship_habit(p_title jsonb)
returns boolean language sql immutable set search_path to 'pg_catalog' as $function$
  select translate(regexp_replace(coalesce(p_title->>'ar', '') || ' ' || coalesce(p_title->>'en', ''), '[ً-ْٰ]', '', 'g'), 'أإآٱ', 'اااا')
    ~* ('صلاة|صلاه|صلوات|الصلا|قران|اذكار|استغفار|تسبيح|تهجد|قيام الليل|بسم الله|تلاوة'
      || '|(^|\s)(ال|و|وال)?(ذكر|دعاء|ورد|وتر|ضحى|سنن|صدقة|صوم)(\s|$)|صيام(?! متقطع)'
      || '|\m(pray(er|ers|ing)?|salah|qur''?an|dhikr|adhkar|istighfar|seeking forgiveness|bismillah|tahajjud|witr|duha|sadaqah)\M');
$function$;
revoke all on function public.is_worship_habit(jsonb) from public, anon;
grant execute on function public.is_worship_habit(jsonb) to authenticated;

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
    'habits', (select count(*) from user_habit_logs g join user_habits h on h.id = g.habit_id
      where g.user_id = uid and g.status in ('completed', 'partial') and g.occurrence_date between p_from and p_to
        and not public.is_worship_habit(h.title)),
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
