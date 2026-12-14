-- Production migration 20261126220031 (index_focus_session_event_user_history)
-- Exported read-only from supabase_migrations.schema_migrations on 2026-12-14.
-- ALREADY APPLIED on production. Do not re-run.

create index user_focus_session_events_user_occurred_idx on public.user_focus_session_events(user_id, occurred_at desc);
