-- Production migration 20261207160817 (add_secure_personal_task_soft_delete_rpc)
-- Exported read-only from supabase_migrations.schema_migrations on 2026-12-14.
-- ALREADY APPLIED on production. Do not re-run.

create or replace function public.soft_delete_personal_task(p_task_id uuid)
returns boolean
language plpgsql
security definer
set search_path to 'pg_catalog', 'public'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_rows integer := 0;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  update public.user_task_instances
     set deleted_at = pg_catalog.clock_timestamp()
   where id = p_task_id
     and user_id = v_user_id
     and is_personal_task = true
     and task_template_id is null
     and lesson_id is null
     and module_id is null
     and deleted_at is null;

  get diagnostics v_rows = row_count;
  return v_rows = 1;
end;
$function$;

revoke all on function public.soft_delete_personal_task(uuid) from public, anon;
grant execute on function public.soft_delete_personal_task(uuid) to authenticated;
