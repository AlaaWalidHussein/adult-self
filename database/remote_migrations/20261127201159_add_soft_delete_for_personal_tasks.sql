-- Production migration 20261127201159 (add_soft_delete_for_personal_tasks)
-- Exported read-only from supabase_migrations.schema_migrations on 2026-12-14.
-- ALREADY APPLIED on production. Do not re-run.

alter table public.user_task_instances
  add column if not exists deleted_at timestamptz;

drop policy if exists "users read own task instances" on public.user_task_instances;
create policy "users read active own task instances"
on public.user_task_instances for select to authenticated
using (user_id = auth.uid() and deleted_at is null);

grant update (deleted_at)
on table public.user_task_instances to authenticated;
