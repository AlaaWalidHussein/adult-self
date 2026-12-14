-- Production migration 20261127012628 (007_profiles_and_task_subtasks)
-- Exported read-only from supabase_migrations.schema_migrations on 2026-12-14.
-- ALREADY APPLIED on production. Do not re-run.

begin;
create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (display_name is null or char_length(display_name) <= 40),
  birth_date date check (birth_date is null or birth_date <= current_date),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.user_profiles enable row level security;
drop policy if exists user_profiles_select_own on public.user_profiles;
create policy user_profiles_select_own on public.user_profiles for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists user_profiles_insert_own on public.user_profiles;
create policy user_profiles_insert_own on public.user_profiles for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists user_profiles_update_own on public.user_profiles;
create policy user_profiles_update_own on public.user_profiles for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create table if not exists public.user_task_subtasks (
  id uuid primary key default gen_random_uuid(),
  task_instance_id uuid not null references public.user_task_instances(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 180),
  is_completed boolean not null default false,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
alter table public.user_task_subtasks enable row level security;
drop policy if exists user_task_subtasks_select_own on public.user_task_subtasks;
create policy user_task_subtasks_select_own on public.user_task_subtasks for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists user_task_subtasks_insert_own on public.user_task_subtasks;
create policy user_task_subtasks_insert_own on public.user_task_subtasks for insert to authenticated with check (user_id = (select auth.uid()) and exists(select 1 from public.user_task_instances t where t.id=task_instance_id and t.user_id=(select auth.uid()) and t.is_personal_task));
drop policy if exists user_task_subtasks_update_own on public.user_task_subtasks;
create policy user_task_subtasks_update_own on public.user_task_subtasks for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and exists(select 1 from public.user_task_instances t where t.id=task_instance_id and t.user_id=(select auth.uid()) and t.is_personal_task));
drop policy if exists user_task_subtasks_delete_own on public.user_task_subtasks;
create policy user_task_subtasks_delete_own on public.user_task_subtasks for delete to authenticated using (user_id = (select auth.uid()));
create index if not exists user_task_subtasks_task_order_idx on public.user_task_subtasks(task_instance_id,display_order);
commit;
