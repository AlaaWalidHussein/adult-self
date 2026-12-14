-- Production migration 20261126215521 (harden_task_lifecycle_events)
-- Exported read-only from supabase_migrations.schema_migrations on 2026-12-14.
-- ALREADY APPLIED on production. Do not re-run.

create or replace function public.normalize_task_completion_timestamp()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if new.status = 'completed' then
    if tg_op = 'INSERT' then
      new.completed_at := coalesce(new.completed_at, pg_catalog.now());
    elsif old.status is distinct from new.status and new.status = 'completed' then
      new.completed_at := coalesce(new.completed_at, pg_catalog.now());
    elsif old.status = 'completed' and new.status = 'completed'
          and new.completed_at is null then
      new.completed_at := old.completed_at;
    end if;
  else
    new.completed_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists normalize_task_completion_timestamp on public.user_task_instances;
create trigger normalize_task_completion_timestamp
before insert or update of status, completed_at
on public.user_task_instances
for each row execute function public.normalize_task_completion_timestamp();

create or replace function public.log_user_task_event()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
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
        case new.status
          when 'completed' then 'completed'
          when 'in_progress' then 'started'
          when 'skipped' then 'skipped'
          when 'rescheduled' then 'rescheduled'
          when 'unscheduled' then 'unscheduled'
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
    return new;
  end if;

  return null;
end;
$$;

drop trigger if exists user_task_event_logger on public.user_task_instances;
create trigger user_task_event_logger
after insert or update of scheduled_date, status, completed_at
on public.user_task_instances
for each row execute function public.log_user_task_event();
