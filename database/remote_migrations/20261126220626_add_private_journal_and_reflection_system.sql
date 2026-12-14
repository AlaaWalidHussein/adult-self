-- Production migration 20261126220626 (add_private_journal_and_reflection_system)
-- Exported read-only from supabase_migrations.schema_migrations on 2026-12-14.
-- ALREADY APPLIED on production. Do not re-run.

create table public.journal_prompts (
  id uuid primary key default gen_random_uuid(),
  prompt_text jsonb not null check (jsonb_typeof(prompt_text)='object'),
  category text not null default 'reflection'
    check (category in ('self_awareness','gratitude','emotions','growth','relationships','weekly_review','general')),
  cadence text not null default 'anytime'
    check (cadence in ('daily','weekly','anytime')),
  display_order integer not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_date date not null default current_date,
  entry_type text not null default 'free'
    check (entry_type in ('free','daily_reflection','weekly_reflection','prompt_response')),
  title text null check (title is null or length(title)<=200),
  content text not null default '',
  prompt_id uuid null references public.journal_prompts(id) on delete set null,
  prompt_snapshot jsonb null check (prompt_snapshot is null or jsonb_typeof(prompt_snapshot)='object'),
  mood text null check (mood is null or mood in ('very_low','low','neutral','good','very_good','mixed')),
  energy_level smallint null check (energy_level is null or energy_level between 1 and 5),
  stress_level smallint null check (stress_level is null or stress_level between 1 and 5),
  gratitude text null check (gratitude is null or length(gratitude)<=3000),
  highlights text null check (highlights is null or length(highlights)<=3000),
  challenges text null check (challenges is null or length(challenges)<=3000),
  next_step text null check (next_step is null or length(next_step)<=3000),
  tags text[] not null default '{}',
  is_favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint journal_entry_content_size_check check (length(content)<=30000)
);

create index user_journal_entries_user_date_idx
  on public.user_journal_entries(user_id,entry_date desc,created_at desc);
create index user_journal_entries_user_favorites_idx
  on public.user_journal_entries(user_id,entry_date desc)
  where is_favorite=true;
create index journal_prompts_published_order_idx
  on public.journal_prompts(category,cadence,display_order)
  where is_published=true;

alter table public.journal_prompts enable row level security;
alter table public.user_journal_entries enable row level security;

create policy "users read published journal prompts"
  on public.journal_prompts for select to authenticated
  using (is_published=true);
create policy "users manage own journal entries"
  on public.user_journal_entries for all to authenticated
  using (user_id=(select auth.uid()))
  with check (user_id=(select auth.uid()));

grant select on public.journal_prompts to authenticated;
grant select,insert,update,delete on public.user_journal_entries to authenticated;
revoke all on public.journal_prompts,public.user_journal_entries from anon;

create trigger set_journal_prompts_updated_at
before update on public.journal_prompts
for each row execute function public.set_updated_at();
create trigger set_user_journal_entries_updated_at
before update on public.user_journal_entries
for each row execute function public.set_updated_at();

create or replace function public.get_journal_streak(p_as_of date default current_date)
returns integer
language plpgsql
stable
security invoker
set search_path=pg_catalog,public
as $$
declare
  v_user_id uuid:=auth.uid();
  v_streak integer:=0;
  v_day date;
  v_expected date:=p_as_of;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;

  select max(entry_date) into v_day
  from public.user_journal_entries
  where user_id=v_user_id and entry_date<=p_as_of;

  if v_day is null or v_day < p_as_of-1 then return 0; end if;
  v_expected:=v_day;

  with distinct_days as (
    select distinct entry_date
    from public.user_journal_entries
    where user_id=v_user_id and entry_date<=p_as_of
  ), ranked as (
    select entry_date,
      row_number() over(order by entry_date desc) as rn
    from distinct_days
  )
  select count(*)::integer into v_streak
  from ranked
  where entry_date = v_day-(rn::integer-1);

  return coalesce(v_streak,0);
end;
$$;

revoke all on function public.get_journal_streak(date) from public,anon;
grant execute on function public.get_journal_streak(date) to authenticated;
