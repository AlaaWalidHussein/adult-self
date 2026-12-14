-- Read-only verification for migration 006.
-- Run after 006_server_managed_timestamps_and_output_retention.sql.

-- 1) Effective table privileges.
select
  role_name,
  table_name,
  has_table_privilege(role_name, table_name, 'SELECT') as can_select,
  has_table_privilege(role_name, table_name, 'INSERT') as can_insert_table,
  has_table_privilege(role_name, table_name, 'UPDATE') as can_update_table,
  has_table_privilege(role_name, table_name, 'DELETE') as can_delete,
  has_table_privilege(role_name, table_name, 'TRUNCATE') as can_truncate
from (
  values
    ('authenticated', 'public.user_assessment_attempts'),
    ('authenticated', 'public.user_lesson_progress'),
    ('authenticated', 'public.user_task_instances'),
    ('authenticated', 'public.user_task_events'),
    ('authenticated', 'public.user_outputs'),
    ('authenticated', 'public.assessment_item_keys')
) as t(role_name, table_name)
order by table_name;

-- 2) Sensitive client column writes. Expected: no rows for the protected
-- submitted_at/completed_at columns; user_outputs should have no DELETE grant.
select table_name, column_name, privilege_type, grantee
from information_schema.column_privileges
where table_schema = 'public'
  and grantee = 'authenticated'
  and (
    (table_name = 'user_assessment_attempts' and column_name = 'submitted_at')
    or (table_name = 'user_task_instances' and column_name = 'completed_at')
    or (table_name = 'user_outputs' and column_name = 'submitted_at')
  )
  and privilege_type in ('INSERT', 'UPDATE')
order by table_name, column_name, privilege_type;

-- 3) Output DELETE policy must be absent.
select policyname, cmd, roles, qual
from pg_policies
where schemaname = 'public'
  and tablename = 'user_outputs'
  and cmd = 'DELETE';
