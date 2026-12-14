-- Production migration 20261126215533 (allow_completion_date_adjustment_events)
-- Exported read-only from supabase_migrations.schema_migrations on 2026-12-14.
-- ALREADY APPLIED on production. Do not re-run.

alter table public.user_task_events
  drop constraint if exists user_task_events_event_type_check;
alter table public.user_task_events
  add constraint user_task_events_event_type_check
  check (event_type = any (array[
    'created','started','completed','rescheduled','unscheduled',
    'skipped','reopened','edited','completion_date_adjusted'
  ]));
