-- Production migration 20261126211432 (012_lesson_completion_system)
-- Exported read-only from supabase_migrations.schema_migrations on 2026-12-14.
-- ALREADY APPLIED on production. Do not re-run.

create table public.user_section_reviews (
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  section_id uuid not null references public.lesson_sections(id) on delete cascade,
  content_version integer not null check (content_version > 0),
  reviewed_at timestamptz not null default now(),
  primary key (user_id, section_id)
);
create index idx_user_section_reviews_user_lesson on public.user_section_reviews (user_id, lesson_id);
alter table public.user_section_reviews enable row level security;
create policy "users read own section reviews" on public.user_section_reviews for select to authenticated using (user_id = auth.uid());
revoke all on public.user_section_reviews from public, anon, authenticated;
grant select on public.user_section_reviews to authenticated;

create unique index user_task_instances_one_per_template
  on public.user_task_instances (user_id, task_template_id)
  where task_template_id is not null and is_personal_task = false;

drop policy "users create own task instances" on public.user_task_instances;
drop policy "users update own task instances" on public.user_task_instances;
create policy "users create own personal tasks" on public.user_task_instances for insert to authenticated
  with check (user_id = auth.uid() and is_personal_task = true and task_template_id is null and lesson_id is null and module_id is null);
create policy "users update own personal tasks" on public.user_task_instances for update to authenticated
  using (user_id = auth.uid() and is_personal_task = true and task_template_id is null and lesson_id is null and module_id is null)
  with check (user_id = auth.uid() and is_personal_task = true and task_template_id is null and lesson_id is null and module_id is null);

revoke select on public.assessment_items from authenticated;
grant select (id, assessment_id, item_type, prompt, options, points, display_order, created_at) on public.assessment_items to authenticated;

create or replace function public.lesson_is_published(p_lesson_id uuid)
returns boolean language sql stable security definer set search_path = pg_catalog, public as $fn$
  select exists (
    select 1 from public.lessons l
    join public.modules m on m.id = l.module_id
    join public.pillars p on p.id = m.pillar_id
    where l.id = p_lesson_id and l.status = 'published' and m.status = 'published' and p.status = 'published'
  );
$fn$;

create or replace function public.lesson_requirements_status(p_user_id uuid, p_lesson_id uuid)
returns jsonb language plpgsql stable security definer set search_path = pg_catalog, public as $fn$
declare
  v_rule jsonb; v_req jsonb; v_idx int := 0; v_type text; v_met boolean; v_reason text; v_detail jsonb;
  v_results jsonb := '[]'::jsonb; v_all_met boolean := true; v_total int; v_done int;
  v_group text; v_code text; v_threshold numeric; v_a public.assessments; v_best numeric;
begin
  select completion_rule into v_rule from public.lessons where id = p_lesson_id;
  if not found then raise exception 'Lesson not found' using errcode = 'P0002'; end if;

  for v_req in select value from jsonb_array_elements(coalesce(v_rule->'requirements', '[]'::jsonb)) loop
    if coalesce((v_req->>'required')::boolean, true) = false then continue; end if;
    v_idx := v_idx + 1;
    v_type := v_req->>'type'; v_met := false; v_reason := null; v_detail := null;

    if v_type = 'content_review' then
      select count(*) into v_total from public.lesson_sections s where s.lesson_id = p_lesson_id and s.is_required;
      select count(*) into v_done from public.lesson_sections s
        join public.user_section_reviews r on r.section_id = s.id and r.user_id = p_user_id
        where s.lesson_id = p_lesson_id and s.is_required;
      v_detail := jsonb_build_object('required_sections', v_total, 'reviewed_sections', v_done);
      if v_total = 0 then v_reason := 'no_required_sections';
      elsif v_done >= v_total then v_met := true;
      else v_reason := 'sections_not_reviewed'; end if;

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
end $fn$;

create or replace function public.ensure_lesson_tasks_for_user(p_user_id uuid, p_lesson_id uuid)
returns void language plpgsql security definer set search_path = pg_catalog, public as $fn$
begin
  insert into public.user_task_instances (user_id, task_template_id, lesson_id, module_id, is_personal_task, estimated_minutes)
  select p_user_id, t.id, l.id, l.module_id, false, t.estimated_minutes
  from public.task_templates t join public.lessons l on l.id = t.lesson_id
  where t.lesson_id = p_lesson_id and t.status = 'published'
  on conflict (user_id, task_template_id) where task_template_id is not null and is_personal_task = false do nothing;
end $fn$;

create or replace function public.lesson_progress_report(p_user_id uuid, p_lesson_id uuid)
returns jsonb language plpgsql stable security definer set search_path = pg_catalog, public as $fn$
declare v_status jsonb; v_prog public.user_lesson_progress;
begin
  v_status := public.lesson_requirements_status(p_user_id, p_lesson_id);
  select * into v_prog from public.user_lesson_progress where user_id = p_user_id and lesson_id = p_lesson_id;
  return jsonb_build_object(
    'lesson_id', p_lesson_id, 'progress_status', v_prog.status,
    'content_reviewed_at', v_prog.content_reviewed_at, 'requirements_met_at', v_prog.requirements_met_at,
    'completed_at', v_prog.completed_at, 'all_requirements_met', (v_status->>'all_met')::boolean,
    'requirements', v_status->'requirements');
end $fn$;

create or replace function public.evaluate_lesson_completion(p_user_id uuid, p_lesson_id uuid)
returns public.user_lesson_progress language plpgsql security definer set search_path = pg_catalog, public as $fn$
declare v_prog public.user_lesson_progress; v_status jsonb; v_content_done boolean;
begin
  select * into v_prog from public.user_lesson_progress where user_id = p_user_id and lesson_id = p_lesson_id for update;
  if not found then raise exception 'Lesson has not been started' using errcode = 'P0002'; end if;
  if v_prog.status = 'completed' then return v_prog; end if;
  if v_prog.status = 'locked' then raise exception 'Lesson is locked' using errcode = '42501'; end if;

  v_status := public.lesson_requirements_status(p_user_id, p_lesson_id);
  v_content_done := exists (select 1 from jsonb_array_elements(v_status->'requirements') e
                            where e->>'type' = 'content_review' and (e->>'met')::boolean);

  if (v_status->>'all_met')::boolean then
    update public.user_lesson_progress
       set status = 'completed',
           content_reviewed_at = coalesce(content_reviewed_at, case when v_content_done then pg_catalog.now() end),
           requirements_met_at = coalesce(requirements_met_at, pg_catalog.now()),
           completed_at = pg_catalog.now()
     where id = v_prog.id returning * into v_prog;
  else
    update public.user_lesson_progress
       set content_reviewed_at = coalesce(content_reviewed_at, case when v_content_done then pg_catalog.now() end)
     where id = v_prog.id returning * into v_prog;
  end if;
  return v_prog;
end $fn$;

create or replace function public.get_lesson_requirements(p_lesson_id uuid)
returns jsonb language plpgsql stable security definer set search_path = pg_catalog, public as $fn$
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if not public.lesson_is_published(p_lesson_id) then raise exception 'Lesson is not currently available' using errcode = 'P0002'; end if;
  return public.lesson_progress_report(auth.uid(), p_lesson_id);
end $fn$;

create or replace function public.record_section_review(p_lesson_id uuid, p_section_key public.lesson_section_key)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $fn$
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
  on conflict (user_id, section_id) do nothing;

  perform public.ensure_lesson_tasks_for_user(v_user, p_lesson_id);
  perform public.evaluate_lesson_completion(v_user, p_lesson_id);
  return public.lesson_progress_report(v_user, p_lesson_id);
end $fn$;

create or replace function public.generate_lesson_tasks(p_lesson_id uuid)
returns setof public.user_task_instances language plpgsql security definer set search_path = pg_catalog, public as $fn$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if not public.lesson_is_published(p_lesson_id) then raise exception 'Lesson is not currently available' using errcode = 'P0002'; end if;
  if not exists (select 1 from public.user_lesson_progress where user_id = v_user and lesson_id = p_lesson_id) then
    raise exception 'Lesson has not been started' using errcode = 'P0002';
  end if;
  perform public.ensure_lesson_tasks_for_user(v_user, p_lesson_id);
  return query
    select i.* from public.user_task_instances i
    join public.task_templates t on t.id = i.task_template_id
    where i.user_id = v_user and t.lesson_id = p_lesson_id and i.is_personal_task = false
    order by t.display_order;
end $fn$;

create or replace function public.complete_curriculum_task(p_task_id uuid)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $fn$
declare v_user uuid := auth.uid(); v_task public.user_task_instances; v_type public.task_type;
begin
  if v_user is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  select * into v_task from public.user_task_instances
   where id = p_task_id and user_id = v_user and is_personal_task = false and task_template_id is not null for update;
  if not found then raise exception 'Task not found' using errcode = 'P0002'; end if;
  select t.task_type into v_type from public.task_templates t where t.id = v_task.task_template_id;
  if v_type = 'assessment' then
    raise exception 'Assessment tasks are completed automatically when the assessment is passed' using errcode = '42501';
  end if;
  if not public.lesson_is_published(v_task.lesson_id) then raise exception 'Lesson is not currently available' using errcode = 'P0002'; end if;
  if v_task.status <> 'completed' then
    update public.user_task_instances set status = 'completed', completed_at = pg_catalog.now() where id = v_task.id;
  end if;
  perform public.evaluate_lesson_completion(v_user, v_task.lesson_id);
  return public.lesson_progress_report(v_user, v_task.lesson_id);
end $fn$;

create or replace function public.submit_assessment(p_assessment_id uuid, p_answers jsonb)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $fn$
declare
  v_user uuid := auth.uid(); v_a public.assessments; v_item record; v_ans jsonb; v_ok boolean;
  v_score numeric := 0; v_max numeric := 0; v_percent numeric; v_pass numeric; v_passed boolean;
  v_results jsonb := '[]'::jsonb; v_attempt_id uuid; v_n int; v_lesson jsonb := null;
begin
  if v_user is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' then
    raise exception 'Answers must be a JSON object keyed by item id' using errcode = '22023';
  end if;
  select * into v_a from public.assessments where id = p_assessment_id and status = 'published';
  if not found then raise exception 'Assessment is not currently available' using errcode = 'P0002'; end if;

  if v_a.lesson_id is not null then
    if not public.lesson_is_published(v_a.lesson_id) then raise exception 'Assessment is not currently available' using errcode = 'P0002'; end if;
    if not exists (select 1 from public.user_lesson_progress where user_id = v_user and lesson_id = v_a.lesson_id) then
      raise exception 'Lesson has not been started' using errcode = 'P0002';
    end if;
  elsif v_a.module_id is not null then
    if not exists (select 1 from public.modules m join public.pillars p on p.id = m.pillar_id
                   where m.id = v_a.module_id and m.status = 'published' and p.status = 'published') then
      raise exception 'Assessment is not currently available' using errcode = 'P0002';
    end if;
  else
    raise exception 'Assessment is not attached to a lesson or module' using errcode = 'P0002';
  end if;

  perform pg_advisory_xact_lock(hashtext(v_user::text || p_assessment_id::text));
  if v_a.attempts_allowed is not null then
    select count(*) into v_n from public.user_assessment_attempts
     where user_id = v_user and assessment_id = p_assessment_id and graded_at is not null;
    if v_n >= v_a.attempts_allowed then raise exception 'No attempts remaining' using errcode = 'P0001'; end if;
  end if;

  for v_item in
    select i.id, i.item_type, i.points, i.explanation, k.answer_key
      from public.assessment_items i
      left join public.assessment_item_keys k on k.assessment_item_id = i.id
     where i.assessment_id = p_assessment_id order by i.display_order
  loop
    if v_item.answer_key is null then raise exception 'Assessment item % has no answer key', v_item.id using errcode = 'P0001'; end if;
    if v_item.item_type not in ('single_choice', 'multiple_choice', 'true_false') then
      raise exception 'Assessment contains item types that cannot be graded automatically yet' using errcode = 'P0001';
    end if;
    v_ans := p_answers -> (v_item.id::text);
    if v_ans is null then
      v_ok := false;
    elsif v_item.item_type = 'multiple_choice' then
      if jsonb_typeof(v_ans) = 'array' and jsonb_typeof(v_item.answer_key) = 'array' then
        v_ok := (select coalesce(jsonb_agg(distinct e order by e), '[]'::jsonb) from jsonb_array_elements_text(v_ans) e)
              = (select coalesce(jsonb_agg(distinct e order by e), '[]'::jsonb) from jsonb_array_elements_text(v_item.answer_key) e);
      else
        v_ok := false;
      end if;
    else
      v_ok := (v_ans = v_item.answer_key);
    end if;
    v_max := v_max + v_item.points;
    if v_ok then v_score := v_score + v_item.points; end if;
    v_results := v_results || jsonb_build_array(jsonb_build_object(
      'item_id', v_item.id, 'correct', v_ok,
      'points_earned', case when v_ok then v_item.points else 0 end, 'explanation', v_item.explanation));
  end loop;

  if v_max = 0 then raise exception 'Assessment has no gradable items' using errcode = 'P0001'; end if;
  v_percent := round(v_score / v_max * 100, 2);
  v_pass := coalesce(v_a.passing_score, 100);
  v_passed := v_percent >= v_pass;

  insert into public.user_assessment_attempts (user_id, assessment_id, answers, score, max_score, passed, feedback, submitted_at, graded_at)
  values (v_user, p_assessment_id, p_answers, v_score, v_max, v_passed, jsonb_build_object('results', v_results), pg_catalog.now(), pg_catalog.now())
  returning id into v_attempt_id;

  if v_a.lesson_id is not null then
    perform public.ensure_lesson_tasks_for_user(v_user, v_a.lesson_id);
    if v_passed and not exists (
      select 1 from public.assessments a
       where a.lesson_id = v_a.lesson_id and a.is_required and a.status = 'published'
         and not exists (select 1 from public.user_assessment_attempts x
                          where x.user_id = v_user and x.assessment_id = a.id and x.passed is true and x.graded_at is not null)
    ) then
      update public.user_task_instances i
         set status = 'completed', completed_at = pg_catalog.now()
        from public.task_templates t
       where t.id = i.task_template_id and i.user_id = v_user and i.is_personal_task = false
         and t.lesson_id = v_a.lesson_id and t.task_type = 'assessment' and i.status <> 'completed';
    end if;
    perform public.evaluate_lesson_completion(v_user, v_a.lesson_id);
    v_lesson := public.lesson_progress_report(v_user, v_a.lesson_id);
  end if;

  return jsonb_build_object('attempt_id', v_attempt_id, 'score', v_score, 'max_score', v_max, 'percent', v_percent,
                            'passing_score', v_pass, 'passed', v_passed, 'results', v_results, 'lesson', v_lesson);
end $fn$;

revoke all on function public.lesson_is_published(uuid) from public, anon, authenticated;
revoke all on function public.lesson_requirements_status(uuid, uuid) from public, anon, authenticated;
revoke all on function public.ensure_lesson_tasks_for_user(uuid, uuid) from public, anon, authenticated;
revoke all on function public.lesson_progress_report(uuid, uuid) from public, anon, authenticated;
revoke all on function public.evaluate_lesson_completion(uuid, uuid) from public, anon, authenticated;
revoke all on function public.get_lesson_requirements(uuid) from public, anon, authenticated;
revoke all on function public.record_section_review(uuid, public.lesson_section_key) from public, anon, authenticated;
revoke all on function public.generate_lesson_tasks(uuid) from public, anon, authenticated;
revoke all on function public.complete_curriculum_task(uuid) from public, anon, authenticated;
revoke all on function public.submit_assessment(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.get_lesson_requirements(uuid) to authenticated;
grant execute on function public.record_section_review(uuid, public.lesson_section_key) to authenticated;
grant execute on function public.generate_lesson_tasks(uuid) to authenticated;
grant execute on function public.complete_curriculum_task(uuid) to authenticated;
grant execute on function public.submit_assessment(uuid, jsonb) to authenticated;
