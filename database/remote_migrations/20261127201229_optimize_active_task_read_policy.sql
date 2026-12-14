-- Production migration 20261127201229 (optimize_active_task_read_policy)
-- Exported read-only from supabase_migrations.schema_migrations on 2026-12-14.
-- ALREADY APPLIED on production. Do not re-run.

drop policy if exists "users read active own task instances" on public.user_task_instances;
create policy "users read active own task instances"
on public.user_task_instances for select to authenticated
using (user_id = (select auth.uid()) and deleted_at is null);
