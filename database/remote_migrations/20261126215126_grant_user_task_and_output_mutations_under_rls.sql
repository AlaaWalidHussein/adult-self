-- Production migration 20261126215126 (grant_user_task_and_output_mutations_under_rls)
-- Exported read-only from supabase_migrations.schema_migrations on 2026-12-14.
-- ALREADY APPLIED on production. Do not re-run.

GRANT INSERT, UPDATE ON TABLE public.user_task_instances TO authenticated;
GRANT INSERT, UPDATE ON TABLE public.user_outputs TO authenticated;
