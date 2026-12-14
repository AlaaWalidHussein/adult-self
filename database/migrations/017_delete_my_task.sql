-- Adult Self 017: permanently delete one of my own personal tasks
-- Subtasks, task events and task reminders are removed by existing ON DELETE CASCADE.
-- Focus sessions keep their history (task link is set to null).
-- Curriculum tasks are excluded: they belong to lesson progress.
begin;
create or replace function public.delete_my_task(p_task_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  delete from public.user_task_instances
   where id = p_task_id and user_id = uid and is_personal_task = true
     and task_template_id is null and lesson_id is null and module_id is null;
  if not found then raise exception 'task not found' using errcode = 'P0002'; end if;
end $$;
revoke all on function public.delete_my_task(uuid) from public, anon;
grant execute on function public.delete_my_task(uuid) to authenticated;
commit;
