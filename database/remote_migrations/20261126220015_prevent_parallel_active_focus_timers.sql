-- Production migration 20261126220015 (prevent_parallel_active_focus_timers)
-- Exported read-only from supabase_migrations.schema_migrations on 2026-12-14.
-- ALREADY APPLIED on production. Do not re-run.

create unique index user_focus_sessions_one_active_per_user_idx
  on public.user_focus_sessions(user_id)
  where status = 'active';
