-- Production migration 20261126221002 (add_personal_dashboard_snapshot)
-- Exported read-only from supabase_migrations.schema_migrations on 2026-12-14.
-- ALREADY APPLIED on production. Do not re-run.

create or replace function public.get_dashboard_snapshot(
  p_as_of date default null,
  p_timezone text default 'Africa/Cairo'
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = pg_catalog, public
as $$
declare
  v_user_id uuid := auth.uid();
  v_day date;
  v_result jsonb;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if p_timezone is null or length(trim(p_timezone)) = 0 then
    raise exception 'A valid timezone is required' using errcode = '22023';
  end if;

  v_day := coalesce(p_as_of, (now() at time zone p_timezone)::date);

  select jsonb_build_object(
    'as_of', v_day,
    'timezone', p_timezone,

    'tasks', jsonb_build_object(
      'due_today', (
        select count(*) from public.user_task_instances t
        where t.user_id = v_user_id and t.scheduled_date = v_day
          and t.status not in ('completed'::public.task_status, 'skipped'::public.task_status)
      ),
      'carryover', (
        select count(*) from public.user_task_instances t
        where t.user_id = v_user_id and t.scheduled_date < v_day
          and t.status not in ('completed'::public.task_status, 'skipped'::public.task_status)
      ),
      'unscheduled', (
        select count(*) from public.user_task_instances t
        where t.user_id = v_user_id and t.scheduled_date is null
          and t.status not in ('completed'::public.task_status, 'skipped'::public.task_status)
      ),
      'completed_today', (
        select count(*) from public.user_task_instances t
        where t.user_id = v_user_id and t.status = 'completed'::public.task_status
          and t.completed_at >= (v_day::timestamp at time zone p_timezone)
          and t.completed_at < ((v_day + 1)::timestamp at time zone p_timezone)
      ),
      'items', coalesce((
        select jsonb_agg(q.item order by q.scheduled_date nulls last, q.priority_rank, q.created_at)
        from (
          select
            coalesce(t.title_override, tt.title, jsonb_build_object('en','Untitled task','ar','مهمة بدون عنوان')) as item_title,
            t.id, t.scheduled_date, t.created_at,
            case t.priority::text when 'high' then 1 when 'urgent' then 0 else 2 end as priority_rank,
            jsonb_build_object(
              'id', t.id,
              'title', coalesce(t.title_override, tt.title, jsonb_build_object('en','Untitled task','ar','مهمة بدون عنوان')),
              'description', coalesce(t.description_override, tt.description),
              'status', t.status::text,
              'priority', t.priority::text,
              'scheduled_date', t.scheduled_date,
              'original_scheduled_date', t.original_scheduled_date,
              'estimated_minutes', coalesce(t.estimated_minutes, tt.estimated_minutes),
              'is_personal_task', t.is_personal_task,
              'lesson_id', t.lesson_id,
              'module_id', t.module_id
            ) as item
          from public.user_task_instances t
          left join public.task_templates tt on tt.id = t.task_template_id
          where t.user_id = v_user_id
            and t.scheduled_date <= v_day
            and t.status not in ('completed'::public.task_status, 'skipped'::public.task_status)
          order by t.scheduled_date nulls last, priority_rank, t.created_at
          limit 12
        ) q
      ), '[]'::jsonb)
    ),

    'curriculum', jsonb_build_object(
      'published_lessons', (
        select count(*) from public.lessons l
        join public.modules m on m.id = l.module_id
        join public.pillars p on p.id = m.pillar_id
        where l.status = 'published'::public.publication_status
          and m.status = 'published'::public.publication_status
          and p.status = 'published'::public.publication_status
      ),
      'completed_lessons', (
        select count(*) from public.user_lesson_progress ulp
        join public.lessons l on l.id = ulp.lesson_id
        join public.modules m on m.id = l.module_id
        join public.pillars p on p.id = m.pillar_id
        where ulp.user_id = v_user_id and ulp.status = 'completed'::public.progress_status
          and l.status = 'published'::public.publication_status
          and m.status = 'published'::public.publication_status
          and p.status = 'published'::public.publication_status
      ),
      'in_progress_lessons', (
        select count(*) from public.user_lesson_progress ulp
        join public.lessons l on l.id = ulp.lesson_id
        join public.modules m on m.id = l.module_id
        join public.pillars p on p.id = m.pillar_id
        where ulp.user_id = v_user_id and ulp.status = 'in_progress'::public.progress_status
          and l.status = 'published'::public.publication_status
          and m.status = 'published'::public.publication_status
          and p.status = 'published'::public.publication_status
      ),
      'next_lesson', (
        select jsonb_build_object(
          'id', l.id, 'code', l.code, 'title', l.title,
          'module_title', m.title, 'pillar_title', p.title,
          'status', coalesce(ulp.status::text, 'available')
        )
        from public.lessons l
        join public.modules m on m.id = l.module_id
        join public.pillars p on p.id = m.pillar_id
        left join public.user_lesson_progress ulp
          on ulp.lesson_id = l.id and ulp.user_id = v_user_id
        where l.status = 'published'::public.publication_status
          and m.status = 'published'::public.publication_status
          and p.status = 'published'::public.publication_status
          and coalesce(ulp.status::text, 'available') in ('available','in_progress')
        order by case when ulp.status = 'in_progress'::public.progress_status then 0 else 1 end,
          p.display_order, m.display_order, l.display_order
        limit 1
      )
    ),

    'focus', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', f.id, 'session_type', f.session_type, 'status', f.status,
        'planned_duration_seconds', f.planned_duration_seconds,
        'elapsed_seconds', f.elapsed_seconds, 'started_at', f.started_at,
        'task_instance_id', f.task_instance_id
      ) order by f.started_at desc), '[]'::jsonb)
      from public.user_focus_sessions f
      where f.user_id = v_user_id and f.status in ('active','paused')
    ),

    'habits', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', h.id, 'title', h.title, 'description', h.description,
        'frequency_type', h.frequency_type, 'schedule', h.schedule,
        'target_count', h.target_count, 'target_unit', h.target_unit,
        'today_status', hl.status, 'today_quantity', hl.quantity
      ) order by h.created_at)
      from public.user_habits h
      left join public.user_habit_logs hl
        on hl.habit_id = h.id and hl.user_id = v_user_id and hl.occurrence_date = v_day
      where h.user_id = v_user_id and h.is_active
        and h.start_date <= v_day and (h.end_date is null or h.end_date >= v_day)
    ), '[]'::jsonb),

    'reminders', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'title', r.title, 'message', r.message,
        'remind_at', r.remind_at, 'timezone', r.timezone,
        'status', r.status, 'gentle_mode', r.gentle_mode,
        'task_instance_id', r.task_instance_id, 'habit_id', r.habit_id
      ) order by r.remind_at)
      from (
        select * from public.user_reminders
        where user_id = v_user_id and status in ('pending','snoozed')
          and remind_at < ((v_day + 8)::timestamp at time zone p_timezone)
        order by remind_at
        limit 5
      ) r
    ), '[]'::jsonb),

    'week', jsonb_build_object(
      'focus_minutes', coalesce((
        select floor(sum(f.elapsed_seconds)::numeric / 60)::integer
        from public.user_focus_sessions f
        where f.user_id = v_user_id and f.session_type = 'focus'
          and f.status = 'completed'
          and f.ended_at >= ((v_day - 6)::timestamp at time zone p_timezone)
          and f.ended_at < ((v_day + 1)::timestamp at time zone p_timezone)
      ), 0),
      'journal_entries', (
        select count(*) from public.user_journal_entries j
        where j.user_id = v_user_id and j.entry_date between v_day - 6 and v_day
      ),
      'tasks_completed', (
        select count(*) from public.user_task_instances t
        where t.user_id = v_user_id and t.status = 'completed'
          and t.completed_at >= ((v_day - 6)::timestamp at time zone p_timezone)
          and t.completed_at < ((v_day + 1)::timestamp at time zone p_timezone)
      )
    )
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.get_dashboard_snapshot(date, text) from public, anon;
grant execute on function public.get_dashboard_snapshot(date, text) to authenticated;
comment on function public.get_dashboard_snapshot(date, text) is
'Returns a private, read-only dashboard snapshot for the authenticated user. Uses the supplied timezone for local-day boundaries and never exposes journal entry content.';
