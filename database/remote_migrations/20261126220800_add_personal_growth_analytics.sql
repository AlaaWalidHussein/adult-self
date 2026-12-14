-- Production migration 20261126220800 (add_personal_growth_analytics)
-- Exported read-only from supabase_migrations.schema_migrations on 2026-12-14.
-- ALREADY APPLIED on production. Do not re-run.

create or replace function public.get_growth_overview(
  p_from_date date default (current_date - 29),
  p_to_date date default current_date
) returns jsonb
language plpgsql
stable
security invoker
set search_path=pg_catalog,public
as $$
declare
  v_user_id uuid:=auth.uid();
  v_result jsonb;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if p_from_date is null or p_to_date is null or p_from_date>p_to_date then
    raise exception 'Invalid date range';
  end if;
  if p_to_date-p_from_date>366 then
    raise exception 'Date range cannot exceed 367 days';
  end if;

  select jsonb_build_object(
    'period',jsonb_build_object('from',p_from_date,'to',p_to_date),
    'learning',(
      select jsonb_build_object(
        'lessons_completed',count(*) filter(where lp.status='completed'),
        'lessons_in_progress',count(*) filter(where lp.status='in_progress'),
        'requirements_met',count(*) filter(where lp.status='requirements_met'),
        'outputs_submitted',(
          select count(*) from public.user_outputs uo
          where uo.user_id=v_user_id
            and uo.submitted_at::date between p_from_date and p_to_date
            and uo.status in ('submitted','reviewed')
        ),
        'assessments_attempted',(
          select count(*) from public.user_assessment_attempts aa
          where aa.user_id=v_user_id
            and aa.submitted_at::date between p_from_date and p_to_date
        ),
        'assessment_average_percent',(
          select round(avg(100.0*aa.score/nullif(aa.max_score,0)),1)
          from public.user_assessment_attempts aa
          where aa.user_id=v_user_id
            and aa.submitted_at::date between p_from_date and p_to_date
            and aa.score is not null and aa.max_score>0
        )
      )
      from public.user_lesson_progress lp
      where lp.user_id=v_user_id
        and coalesce(lp.completed_at,lp.last_accessed_at,lp.updated_at)::date
          between p_from_date and p_to_date
    ),
    'tasks',(
      select jsonb_build_object(
        'curriculum_completed',count(*) filter(where not t.is_personal_task and t.status='completed'),
        'personal_completed',count(*) filter(where t.is_personal_task and t.status='completed'),
        'curriculum_in_progress',count(*) filter(where not t.is_personal_task and t.status='in_progress'),
        'personal_in_progress',count(*) filter(where t.is_personal_task and t.status='in_progress'),
        'rescheduled',count(*) filter(where t.status='rescheduled'),
        'skipped',count(*) filter(where t.status='skipped'),
        'unscheduled',count(*) filter(where t.status='unscheduled')
      )
      from public.user_task_instances t
      where t.user_id=v_user_id
        and coalesce(t.completed_at::date,t.scheduled_date,t.updated_at::date)
          between p_from_date and p_to_date
    ),
    'focus',(
      select jsonb_build_object(
        'focus_sessions',count(*) filter(where fs.session_type='focus' and fs.status='completed'),
        'focus_minutes',coalesce(round(sum(fs.elapsed_seconds) filter(where fs.session_type='focus')/60.0),0),
        'curriculum_minutes',coalesce(round(sum(fs.elapsed_seconds) filter(
          where fs.session_type='focus' and t.is_personal_task=false
        )/60.0),0),
        'personal_minutes',coalesce(round(sum(fs.elapsed_seconds) filter(
          where fs.session_type='focus' and t.is_personal_task=true
        )/60.0),0),
        'unlinked_minutes',coalesce(round(sum(fs.elapsed_seconds) filter(
          where fs.session_type='focus' and fs.task_instance_id is null
        )/60.0),0),
        'break_minutes',coalesce(round(sum(fs.elapsed_seconds) filter(where fs.session_type in ('short_break','long_break'))/60.0),0)
      )
      from public.user_focus_sessions fs
      left join public.user_task_instances t on t.id=fs.task_instance_id and t.user_id=v_user_id
      where fs.user_id=v_user_id
        and fs.started_at::date between p_from_date and p_to_date
        and fs.status in ('completed','cancelled')
    ),
    'habits',(
      select jsonb_build_object(
        'logged_days',count(*),
        'completed',count(*) filter(where hl.status='completed'),
        'partial',count(*) filter(where hl.status='partial'),
        'skipped',count(*) filter(where hl.status='skipped'),
        'completion_rate_percent',case when count(*)=0 then null
          else round(100.0*count(*) filter(where hl.status='completed')/count(*),1) end
      )
      from public.user_habit_logs hl
      where hl.user_id=v_user_id
        and hl.occurrence_date between p_from_date and p_to_date
    ),
    'journal',(
      select jsonb_build_object(
        'entries',count(*),
        'favorite_entries',count(*) filter(where je.is_favorite),
        'mood_distribution',coalesce(jsonb_object_agg(mood_counts.mood,mood_counts.count)
          filter(where mood_counts.mood is not null),'{}'::jsonb)
      )
      from public.user_journal_entries je
      left join lateral (
        select je.mood as mood,count(*) as count
      ) mood_counts on true
      where je.user_id=v_user_id
        and je.entry_date between p_from_date and p_to_date
    )
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.get_growth_overview(date,date) from public,anon;
grant execute on function public.get_growth_overview(date,date) to authenticated;

create or replace function public.get_growth_timeline(
  p_from_date date default (current_date - 29),
  p_to_date date default current_date
) returns table(
  day date,
  lessons_completed bigint,
  personal_tasks_completed bigint,
  curriculum_tasks_completed bigint,
  focus_minutes numeric,
  habit_completions bigint,
  journal_entries bigint
)
language plpgsql
stable
security invoker
set search_path=pg_catalog,public
as $$
declare v_user_id uuid:=auth.uid();
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if p_from_date is null or p_to_date is null or p_from_date>p_to_date or p_to_date-p_from_date>366 then
    raise exception 'Invalid date range';
  end if;

  return query
  with days as (
    select generate_series(p_from_date,p_to_date,interval '1 day')::date as d
  ), lessons as (
    select lp.completed_at::date as d,count(*) as n
    from public.user_lesson_progress lp
    where lp.user_id=v_user_id and lp.status='completed'
      and lp.completed_at::date between p_from_date and p_to_date
    group by 1
  ), tasks as (
    select t.completed_at::date as d,
      count(*) filter(where t.is_personal_task) as personal_n,
      count(*) filter(where not t.is_personal_task) as curriculum_n
    from public.user_task_instances t
    where t.user_id=v_user_id and t.status='completed'
      and t.completed_at::date between p_from_date and p_to_date
    group by 1
  ), focus as (
    select fs.started_at::date as d,round(sum(fs.elapsed_seconds)/60.0) as minutes
    from public.user_focus_sessions fs
    where fs.user_id=v_user_id and fs.session_type='focus'
      and fs.status in ('completed','cancelled')
      and fs.started_at::date between p_from_date and p_to_date
    group by 1
  ), habits as (
    select hl.occurrence_date as d,count(*) filter(where hl.status='completed') as n
    from public.user_habit_logs hl
    where hl.user_id=v_user_id and hl.occurrence_date between p_from_date and p_to_date
    group by 1
  ), journal as (
    select je.entry_date as d,count(*) as n
    from public.user_journal_entries je
    where je.user_id=v_user_id and je.entry_date between p_from_date and p_to_date
    group by 1
  )
  select days.d,coalesce(lessons.n,0),coalesce(tasks.personal_n,0),
    coalesce(tasks.curriculum_n,0),coalesce(focus.minutes,0),
    coalesce(habits.n,0),coalesce(journal.n,0)
  from days
  left join lessons on lessons.d=days.d
  left join tasks on tasks.d=days.d
  left join focus on focus.d=days.d
  left join habits on habits.d=days.d
  left join journal on journal.d=days.d
  order by days.d;
end;
$$;

revoke all on function public.get_growth_timeline(date,date) from public,anon;
grant execute on function public.get_growth_timeline(date,date) to authenticated;
