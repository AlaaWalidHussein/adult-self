-- Production migration 20261126215103 (invalidate_stale_lesson_reviews_on_content_version)
-- Exported read-only from supabase_migrations.schema_migrations on 2026-12-14.
-- ALREADY APPLIED on production. Do not re-run.

CREATE OR REPLACE FUNCTION public.lesson_requirements_status(p_user_id uuid, p_lesson_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  v_rule jsonb; v_req jsonb; v_idx int := 0; v_type text; v_met boolean; v_reason text; v_detail jsonb;
  v_results jsonb := '[]'::jsonb; v_all_met boolean := true; v_total int; v_done int;
  v_group text; v_code text; v_threshold numeric; v_a public.assessments; v_best numeric;
  v_version int;
begin
  select completion_rule, content_version into v_rule, v_version
  from public.lessons where id = p_lesson_id;
  if not found then raise exception 'Lesson not found' using errcode = 'P0002'; end if;

  for v_req in select value from jsonb_array_elements(coalesce(v_rule->'requirements', '[]'::jsonb)) loop
    if coalesce((v_req->>'required')::boolean, true) = false then continue; end if;
    v_idx := v_idx + 1;
    v_type := v_req->>'type'; v_met := false; v_reason := null; v_detail := null;

    if v_type = 'content_review' then
      select count(*) into v_total from public.lesson_sections s where s.lesson_id = p_lesson_id and s.is_required;
      select count(*) into v_done from public.lesson_sections s
        join public.user_section_reviews r on r.section_id = s.id
          and r.user_id = p_user_id and r.content_version = v_version
        where s.lesson_id = p_lesson_id and s.is_required;
      v_detail := jsonb_build_object('required_sections', v_total, 'reviewed_sections_current_version', v_done, 'current_content_version', v_version);
      if v_total = 0 then v_reason := 'no_required_sections';
      elsif v_done >= v_total then v_met := true;
      else v_reason := 'sections_not_reviewed_for_current_version'; end if;

    elsif v_type = 'task_group' then
      v_group := v_req->>'group';
      select count(*) into v_total from public.task_templates t
        where t.lesson_id = p_lesson_id and t.task_group = v_group and t.is_required and t.status = 'published';
      select count(*) into v_done from public.task_templates t
        join public.user_task_instances i on i.task_template_id = t.id and i.user_id = p_user_id
          and i.is_personal_task = false and i.status = 'completed'
        where t.lesson_id = p_lesson_id and t.task_group = v_group and t.is_required and t.status = 'published';
      v_detail := jsonb_build_object('group', v_group, 'required_tasks', v_total, 'completed_tasks', v_done);
      if v_total = 0 then v_reason := 'no_published_tasks';
      elsif v_done >= v_total then v_met := true;
      else v_reason := 'tasks_not_completed'; end if;

    elsif v_type = 'assessment' then
      v_code := v_req->>'code';
      select * into v_a from public.assessments a where a.code = v_code and a.lesson_id = p_lesson_id and a.status = 'published';
      if not found then
        v_reason := 'assessment_not_published';
      else
        v_threshold := coalesce((v_req->>'passing_score')::numeric, v_a.passing_score, 100);
        select max(case when x.max_score > 0 then x.score / x.max_score * 100 end) into v_best
          from public.user_assessment_attempts x
          where x.user_id = p_user_id and x.assessment_id = v_a.id and x.graded_at is not null;
        v_detail := jsonb_build_object('code', v_code, 'passing_score', v_threshold, 'best_percent', v_best);
        if v_best is null then v_reason := 'not_attempted';
        elsif v_best >= v_threshold then v_met := true;
        else v_reason := 'score_below_passing'; end if;
      end if;

    else
      v_reason := 'unsupported_requirement_type';
    end if;

    if not v_met then v_all_met := false; end if;
    v_results := v_results || jsonb_build_array(jsonb_build_object(
      'index', v_idx, 'type', v_type, 'met', v_met, 'reason', v_reason, 'detail', v_detail));
  end loop;

  if v_idx = 0 then
    v_all_met := false;
    v_results := jsonb_build_array(jsonb_build_object('index', 0, 'type', 'none', 'met', false, 'reason', 'no_requirements_configured', 'detail', null));
  end if;

  return jsonb_build_object('lesson_id', p_lesson_id, 'all_met', v_all_met, 'requirements', v_results);
end $function$;

CREATE OR REPLACE FUNCTION public.record_section_review(p_lesson_id uuid, p_section_key public.lesson_section_key)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
declare v_user uuid := auth.uid(); v_section_id uuid; v_version int;
begin
  if v_user is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if not public.lesson_is_published(p_lesson_id) then raise exception 'Lesson is not currently available' using errcode = 'P0002'; end if;
  if not exists (select 1 from public.user_lesson_progress where user_id = v_user and lesson_id = p_lesson_id) then
    raise exception 'Lesson has not been started' using errcode = 'P0002';
  end if;
  select s.id, l.content_version into v_section_id, v_version
    from public.lesson_sections s join public.lessons l on l.id = s.lesson_id
   where s.lesson_id = p_lesson_id and s.section_key = p_section_key;
  if v_section_id is null then raise exception 'Section not found' using errcode = 'P0002'; end if;

  insert into public.user_section_reviews (user_id, lesson_id, section_id, content_version)
  values (v_user, p_lesson_id, v_section_id, v_version)
  on conflict (user_id, section_id) do update
    set lesson_id = excluded.lesson_id,
        content_version = excluded.content_version,
        reviewed_at = pg_catalog.now();

  perform public.ensure_lesson_tasks_for_user(v_user, p_lesson_id);
  perform public.evaluate_lesson_completion(v_user, p_lesson_id);
  return public.lesson_progress_report(v_user, p_lesson_id);
end $function$;

CREATE OR REPLACE FUNCTION public.start_lesson(p_lesson_id uuid)
RETURNS public.user_lesson_progress
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'auth'
AS $function$
declare
  v_user_id uuid;
  v_progress public.user_lesson_progress;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if not exists (
    select 1
    from public.lessons l
    join public.modules m on m.id = l.module_id
    join public.pillars p on p.id = m.pillar_id
    where l.id = p_lesson_id
      and l.status = 'published'::public.publication_status
      and m.status = 'published'::public.publication_status
      and p.status = 'published'::public.publication_status
  ) then
    raise exception 'Lesson is not currently available' using errcode = 'P0002';
  end if;

  insert into public.user_lesson_progress as current_progress (
    user_id, lesson_id, content_version_seen, status, last_accessed_at
  )
  select v_user_id, l.id, l.content_version, 'in_progress'::public.progress_status, pg_catalog.now()
  from public.lessons l
  where l.id = p_lesson_id
  on conflict (user_id, lesson_id)
  do update set
    content_version_seen = excluded.content_version_seen,
    status = case
      when current_progress.content_version_seen < excluded.content_version_seen
        then 'in_progress'::public.progress_status
      when current_progress.status in ('requirements_met'::public.progress_status, 'completed'::public.progress_status)
        then current_progress.status
      else 'in_progress'::public.progress_status
    end,
    content_reviewed_at = case
      when current_progress.content_version_seen < excluded.content_version_seen then null
      else current_progress.content_reviewed_at
    end,
    requirements_met_at = case
      when current_progress.content_version_seen < excluded.content_version_seen then null
      else current_progress.requirements_met_at
    end,
    completed_at = case
      when current_progress.content_version_seen < excluded.content_version_seen then null
      else current_progress.completed_at
    end,
    last_accessed_at = pg_catalog.now()
  returning * into v_progress;

  return v_progress;
end;
$function$;
