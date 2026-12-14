-- Production migration 20261126215645 (log_task_metadata_edits)
-- Exported read-only from supabase_migrations.schema_migrations on 2026-12-14.
-- ALREADY APPLIED on production. Do not re-run.

create or replace function public.log_user_task_event()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_changed_fields text[] := array[]::text[];
begin
  if tg_op = 'INSERT' then
    insert into public.user_task_events (
      task_instance_id, user_id, event_type,
      new_scheduled_date, new_status, occurred_at
    ) values (
      new.id, new.user_id, 'created',
      new.scheduled_date, new.status, pg_catalog.now()
    );
    if new.status = 'completed' then
      insert into public.user_task_events (
        task_instance_id, user_id, event_type,
        new_scheduled_date, new_status, event_notes, occurred_at
      ) values (
        new.id, new.user_id, 'completed',
        new.scheduled_date, new.status,
        'Task was created in completed state', pg_catalog.now()
      );
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if old.scheduled_date is distinct from new.scheduled_date then
      insert into public.user_task_events (
        task_instance_id, user_id, event_type,
        previous_scheduled_date, new_scheduled_date,
        previous_status, new_status, occurred_at
      ) values (
        new.id, new.user_id,
        case when new.scheduled_date is null then 'unscheduled' else 'rescheduled' end,
        old.scheduled_date, new.scheduled_date,
        old.status, new.status, pg_catalog.now()
      );
    end if;

    if old.status is distinct from new.status then
      insert into public.user_task_events (
        task_instance_id, user_id, event_type,
        previous_scheduled_date, new_scheduled_date,
        previous_status, new_status, occurred_at
      ) values (
        new.id, new.user_id,
        case
          when new.status = 'completed' then 'completed'
          when old.status = 'completed' and new.status = 'in_progress' then 'reopened'
          when new.status = 'in_progress' then 'started'
          when new.status = 'skipped' then 'skipped'
          when new.status = 'rescheduled' then 'rescheduled'
          when new.status = 'unscheduled' then 'unscheduled'
          else 'edited'
        end,
        old.scheduled_date, new.scheduled_date,
        old.status, new.status, pg_catalog.now()
      );
    elsif old.completed_at is distinct from new.completed_at
          and new.status = 'completed' then
      insert into public.user_task_events (
        task_instance_id, user_id, event_type,
        previous_scheduled_date, new_scheduled_date,
        previous_status, new_status, event_notes, occurred_at
      ) values (
        new.id, new.user_id, 'completion_date_adjusted',
        old.scheduled_date, new.scheduled_date,
        old.status, new.status,
        'Completion timestamp was adjusted', pg_catalog.now()
      );
    end if;

    if old.title_override is distinct from new.title_override then
      v_changed_fields := pg_catalog.array_append(v_changed_fields, 'title');
    end if;
    if old.description_override is distinct from new.description_override then
      v_changed_fields := pg_catalog.array_append(v_changed_fields, 'description');
    end if;
    if old.priority is distinct from new.priority then
      v_changed_fields := pg_catalog.array_append(v_changed_fields, 'priority');
    end if;
    if old.estimated_minutes is distinct from new.estimated_minutes then
      v_changed_fields := pg_catalog.array_append(v_changed_fields, 'estimated_minutes');
    end if;
    if old.notes is distinct from new.notes then
      v_changed_fields := pg_catalog.array_append(v_changed_fields, 'notes');
    end if;
    if old.recurrence_rule is distinct from new.recurrence_rule then
      v_changed_fields := pg_catalog.array_append(v_changed_fields, 'recurrence_rule');
    end if;
    if old.parent_task_id is distinct from new.parent_task_id then
      v_changed_fields := pg_catalog.array_append(v_changed_fields, 'parent_task');
    end if;

    if pg_catalog.cardinality(v_changed_fields) > 0 then
      insert into public.user_task_events (
        task_instance_id, user_id, event_type,
        previous_scheduled_date, new_scheduled_date,
        previous_status, new_status, event_notes, occurred_at
      ) values (
        new.id, new.user_id, 'edited',
        old.scheduled_date, new.scheduled_date,
        old.status, new.status,
        'Updated fields: ' || pg_catalog.array_to_string(v_changed_fields, ', '),
        pg_catalog.now()
      );
    end if;

    return new;
  end if;

  return null;
end;
$$;

drop trigger if exists user_task_event_logger on public.user_task_instances;
create trigger user_task_event_logger
after insert or update of
  scheduled_date, status, completed_at, title_override,
  description_override, priority, estimated_minutes, notes,
  recurrence_rule, parent_task_id
on public.user_task_instances
for each row execute function public.log_user_task_event();
