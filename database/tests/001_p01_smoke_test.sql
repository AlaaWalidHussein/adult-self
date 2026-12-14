-- Run after migrations 001–004 in the Supabase SQL Editor.
-- Read-only smoke tests for the initial P01 seed. Raises an exception on failure.

do $$
declare
  v_pillars integer;
  v_modules integer;
  v_lessons integer;
  v_sections integer;
  v_objectives integer;
  v_tasks integer;
  v_assessments integer;
  v_items integer;
  v_keys integer;
  v_versions integer;
  v_evidence integer;
  v_resources integer;
begin
  select count(*) into v_pillars from public.pillars where code = 'P01';
  select count(*) into v_modules from public.modules where code like 'P01-M%';
  select count(*) into v_lessons from public.lessons where code like 'P01-M%';
  select count(*) into v_sections from public.lesson_sections s join public.lessons l on l.id = s.lesson_id where l.code = 'P01-M01-L01';
  select count(*) into v_objectives from public.learning_objectives o join public.lessons l on l.id = o.lesson_id where l.code = 'P01-M01-L01';
  select count(*) into v_tasks from public.task_templates t join public.lessons l on l.id = t.lesson_id where l.code = 'P01-M01-L01';
  select count(*) into v_assessments from public.assessments where code = 'P01-M01-L01-ASSESS-01';
  select count(*) into v_items from public.assessment_items i join public.assessments a on a.id = i.assessment_id where a.code = 'P01-M01-L01-ASSESS-01';
  select count(*) into v_keys from public.assessment_item_keys k join public.assessment_items i on i.id = k.assessment_item_id join public.assessments a on a.id = i.assessment_id where a.code = 'P01-M01-L01-ASSESS-01';
  select count(*) into v_versions from public.lesson_content_versions v join public.lessons l on l.id = v.lesson_id where l.code = 'P01-M01-L01';
  select count(*) into v_evidence from public.lesson_evidence le join public.lessons l on l.id = le.lesson_id where l.code = 'P01-M01-L01';
  select count(*) into v_resources from public.lesson_resources lr join public.lessons l on l.id = lr.lesson_id where l.code = 'P01-M01-L01';

  if v_pillars <> 1 then raise exception 'Expected 1 P01 pillar, found %', v_pillars; end if;
  if v_modules <> 4 then raise exception 'Expected 4 P01 modules, found %', v_modules; end if;
  if v_lessons <> 24 then raise exception 'Expected 24 P01 lessons, found %', v_lessons; end if;
  if v_sections <> 8 then raise exception 'Expected 8 sections for P01-M01-L01, found %', v_sections; end if;
  if v_objectives <> 3 then raise exception 'Expected 3 learning objectives for P01-M01-L01, found %', v_objectives; end if;
  if v_tasks <> 3 then raise exception 'Expected 3 task templates for P01-M01-L01, found %', v_tasks; end if;
  if v_assessments <> 1 then raise exception 'Expected 1 assessment for P01-M01-L01, found %', v_assessments; end if;
  if v_items <> 4 then raise exception 'Expected 4 assessment items, found %', v_items; end if;
  if v_keys <> 4 then raise exception 'Expected 4 protected answer keys, found %', v_keys; end if;
  if v_versions <> 1 then raise exception 'Expected 1 lesson content version, found %', v_versions; end if;
  if v_evidence <> 2 then raise exception 'Expected 2 linked evidence records, found %', v_evidence; end if;
  if v_resources <> 2 then raise exception 'Expected 2 linked resources, found %', v_resources; end if;

  if exists (select 1 from public.lessons where code like 'P01-M%' and status <> 'draft') then
    raise exception 'P01 lessons should remain draft until editorial review';
  end if;
  if exists (select 1 from public.islamic_evidence where surah_name in ('الذاريات','الملك') and verification_status <> 'unverified') then
    raise exception 'Seeded Qur’anic evidence should remain unverified pending source audit';
  end if;
end;
$$;

select
  (select count(*) from public.pillars where code = 'P01') as pillars,
  (select count(*) from public.modules where code like 'P01-M%') as modules,
  (select count(*) from public.lessons where code like 'P01-M%') as lessons,
  (select count(*) from public.lesson_sections s join public.lessons l on l.id = s.lesson_id where l.code = 'P01-M01-L01') as first_lesson_sections,
  (select count(*) from public.task_templates t join public.lessons l on l.id = t.lesson_id where l.code = 'P01-M01-L01') as first_lesson_task_templates;
