-- Adult Self 051: personal plan. One row per user: their answers, the chosen lessons in order,
-- and the sittings they ticked. Private: only the owner can read or write it (no admin policy).
-- Lesson choice itself is fixed rules in src/plan/planRules.js; nothing here gives points.
begin;
create table if not exists public.user_personal_plans (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  answers      jsonb not null check (jsonb_typeof(answers) = 'object' and pg_column_size(answers) < 4000),
  lesson_codes text[] not null default '{}' check (cardinality(lesson_codes) <= 40),
  sittings     jsonb not null default '[]' check (jsonb_typeof(sittings) = 'array' and pg_column_size(sittings) < 60000),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
alter table public.user_personal_plans enable row level security;
drop policy if exists "own personal plan" on public.user_personal_plans;
create policy "own personal plan" on public.user_personal_plans for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.user_personal_plans from public, anon, authenticated;
grant select, delete on public.user_personal_plans to authenticated;
grant insert (user_id, answers, lesson_codes, sittings), update (user_id, answers, lesson_codes, sittings)
  on public.user_personal_plans to authenticated;
drop trigger if exists user_personal_plans_updated on public.user_personal_plans;
create trigger user_personal_plans_updated before update on public.user_personal_plans
  for each row execute function public.set_updated_at();
commit;
