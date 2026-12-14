-- Production migration 20261126215412 (validate_assessment_answer_payloads)
-- Exported read-only from supabase_migrations.schema_migrations on 2026-12-14.
-- ALREADY APPLIED on production. Do not re-run.

create or replace function public.validate_assessment_attempt_answers()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  v_key text;
  v_item public.assessment_items;
  v_answer jsonb;
  v_option_count integer;
begin
  if new.answers is null or jsonb_typeof(new.answers) <> 'object' then
    raise exception 'Answers must be a JSON object keyed by item id' using errcode = '22023';
  end if;

  for v_key in select jsonb_object_keys(new.answers)
  loop
    select i.* into v_item
    from public.assessment_items i
    where i.id::text = v_key
      and i.assessment_id = new.assessment_id;

    if not found then
      raise exception 'Answer contains an item that does not belong to this assessment'
        using errcode = '22023';
    end if;

    v_answer := new.answers -> v_key;

    if v_item.item_type = 'single_choice' then
      if jsonb_typeof(v_answer) <> 'string' then
        raise exception 'Single-choice answers must be option IDs' using errcode = '22023';
      end if;
      if not exists (
        select 1 from jsonb_array_elements(coalesce(v_item.options, '[]'::jsonb)) o
        where o ->> 'id' = v_answer #>> '{}'
      ) then
        raise exception 'Single-choice answer is not a valid option' using errcode = '22023';
      end if;

    elsif v_item.item_type = 'multiple_choice' then
      if jsonb_typeof(v_answer) <> 'array' then
        raise exception 'Multiple-choice answers must be an array of option IDs' using errcode = '22023';
      end if;
      if exists (
        select 1 from jsonb_array_elements(v_answer) e
        where jsonb_typeof(e) <> 'string'
      ) then
        raise exception 'Multiple-choice answers must contain only option IDs' using errcode = '22023';
      end if;
      if exists (
        select 1
        from jsonb_array_elements_text(v_answer) chosen(value)
        where not exists (
          select 1 from jsonb_array_elements(coalesce(v_item.options, '[]'::jsonb)) o
          where o ->> 'id' = chosen.value
        )
      ) then
        raise exception 'Multiple-choice answer contains an invalid option' using errcode = '22023';
      end if;

    elsif v_item.item_type = 'true_false' then
      if jsonb_typeof(v_answer) <> 'boolean' then
        raise exception 'True/false answers must be boolean' using errcode = '22023';
      end if;
    end if;
  end loop;

  return new;
end;
$$;

drop trigger if exists validate_assessment_attempt_answers on public.user_assessment_attempts;
create trigger validate_assessment_attempt_answers
before insert or update of assessment_id, answers
on public.user_assessment_attempts
for each row execute function public.validate_assessment_attempt_answers();
