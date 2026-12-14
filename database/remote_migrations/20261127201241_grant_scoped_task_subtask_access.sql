-- Production migration 20261127201241 (grant_scoped_task_subtask_access)
-- Exported read-only from supabase_migrations.schema_migrations on 2026-12-14.
-- ALREADY APPLIED on production. Do not re-run.

grant select on table public.user_task_subtasks to authenticated;
grant insert (task_instance_id, user_id, title, display_order)
on table public.user_task_subtasks to authenticated;
grant update (is_completed, completed_at)
on table public.user_task_subtasks to authenticated;
grant delete on table public.user_task_subtasks to authenticated;
create index if not exists user_task_subtasks_user_id_idx
on public.user_task_subtasks(user_id);
