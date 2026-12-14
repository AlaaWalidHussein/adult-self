-- Read-only verification for migration 005.
-- Run in Supabase SQL Editor after 005_client_privileges.sql.

select
  role_name,
  table_name,
  has_table_privilege(role_name, table_name, 'SELECT') as can_select_table,
  has_table_privilege(role_name, table_name, 'INSERT') as can_insert_table,
  has_table_privilege(role_name, table_name, 'UPDATE') as can_update_table,
  has_table_privilege(role_name, table_name, 'DELETE') as can_delete_table,
  has_any_column_privilege(role_name, table_name, 'INSERT') as can_insert_any_column,
  has_any_column_privilege(role_name, table_name, 'UPDATE') as can_update_any_column,
  has_table_privilege(role_name, table_name, 'TRUNCATE') as can_truncate,
  has_table_privilege(role_name, table_name, 'TRIGGER') as can_create_trigger
from (
  values
    ('anon', 'public.assessment_item_keys'),
    ('authenticated', 'public.assessment_item_keys'),
    ('anon', 'public.user_assessment_attempts'),
    ('authenticated', 'public.user_assessment_attempts'),
    ('anon', 'public.user_lesson_progress'),
    ('authenticated', 'public.user_lesson_progress'),
    ('anon', 'public.user_task_instances'),
    ('authenticated', 'public.user_task_instances'),
    ('anon', 'public.user_task_events'),
    ('authenticated', 'public.user_task_events'),
    ('anon', 'public.user_outputs'),
    ('authenticated', 'public.user_outputs')
) as privileges(role_name, table_name)
order by table_name, role_name;

-- Column-level write grants: inspect which individual columns are writable.
select
  table_name,
  column_name,
  privilege_type,
  grantee
from information_schema.column_privileges
where table_schema = 'public'
  and grantee in ('anon', 'authenticated')
  and table_name in (
    'assessment_item_keys',
    'user_assessment_attempts',
    'user_lesson_progress',
    'user_task_instances',
    'user_task_events',
    'user_outputs'
  )
  and privilege_type in ('INSERT', 'UPDATE', 'SELECT', 'DELETE', 'REFERENCES')
order by table_name, grantee, privilege_type, column_name;

-- Policy inventory for the same tables.
select
  tablename,
  policyname,
  cmd,
  roles,
  qual,
  with_check
from pg_policies
where schemaname = 'public'
  and tablename in (
    'assessment_item_keys',
    'user_assessment_attempts',
    'user_lesson_progress',
    'user_task_instances',
    'user_task_events',
    'user_outputs'
  )
order by tablename, policyname;
