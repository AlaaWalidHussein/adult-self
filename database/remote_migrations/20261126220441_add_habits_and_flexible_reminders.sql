-- Production migration 20261126220441 (add_habits_and_flexible_reminders)
-- Exported read-only from supabase_migrations.schema_migrations on 2026-12-14.
-- ALREADY APPLIED on production. Do not re-run.

create table public.user_habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title jsonb not null check (jsonb_typeof(title)='object'),
  description jsonb null check (description is null or jsonb_typeof(description)='object'),
  frequency_type text not null default 'daily'
    check (frequency_type in ('daily','weekly','selected_days','flexible')),
  schedule jsonb not null default '{}'::jsonb check (jsonb_typeof(schedule)='object'),
  target_count integer not null default 1 check (target_count between 1 and 20),
  target_unit text null,
  reminder_enabled boolean not null default false,
  preferred_reminder_time time null,
  timezone text not null default 'Africa/Cairo',
  is_active boolean not null default true,
  start_date date not null default current_date,
  end_date date null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_habits_date_range_check check (end_date is null or end_date >= start_date)
);

create table public.user_habit_logs (
  id uuid primary key default gen_random_uuid(),
  habit_id uuid not null references public.user_habits(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  occurrence_date date not null,
  status text not null check (status in ('completed','skipped','partial')),
  quantity numeric(10,2) null check (quantity is null or quantity >= 0),
  note text null check (note is null or length(note)<=2000),
  logged_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (habit_id, occurrence_date)
);

create table public.user_reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  habit_id uuid null references public.user_habits(id) on delete cascade,
  task_instance_id uuid null references public.user_task_instances(id) on delete cascade,
  title jsonb not null check (jsonb_typeof(title)='object'),
  message jsonb null check (message is null or jsonb_typeof(message)='object'),
  remind_at timestamptz not null,
  timezone text not null default 'Africa/Cairo',
  status text not null default 'pending'
    check (status in ('pending','snoozed','dismissed','completed','cancelled')),
  snooze_count integer not null default 0 check (snooze_count>=0),
  snooze_minutes integer not null default 10 check (snooze_minutes between 1 and 1440),
  gentle_mode boolean not null default true,
  recurrence_rule jsonb null check (recurrence_rule is null or jsonb_typeof(recurrence_rule)='object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint reminder_single_target_check check (not (habit_id is not null and task_instance_id is not null))
);

create index user_habits_user_active_idx on public.user_habits(user_id,is_active);
create index user_habit_logs_user_date_idx on public.user_habit_logs(user_id,occurrence_date desc);
create index user_reminders_user_time_idx on public.user_reminders(user_id,remind_at) where status in ('pending','snoozed');
create index user_reminders_habit_idx on public.user_reminders(habit_id) where habit_id is not null;
create index user_reminders_task_idx on public.user_reminders(task_instance_id) where task_instance_id is not null;

alter table public.user_habits enable row level security;
alter table public.user_habit_logs enable row level security;
alter table public.user_reminders enable row level security;

create policy "users manage own habits" on public.user_habits
  for all to authenticated using (user_id=(select auth.uid()))
  with check (user_id=(select auth.uid()));
create policy "users read own habit logs" on public.user_habit_logs
  for select to authenticated using (user_id=(select auth.uid()));
create policy "users manage own reminders" on public.user_reminders
  for all to authenticated using (user_id=(select auth.uid()))
  with check (
    user_id=(select auth.uid())
    and (habit_id is null or exists(select 1 from public.user_habits h where h.id=habit_id and h.user_id=(select auth.uid())))
    and (task_instance_id is null or exists(select 1 from public.user_task_instances t where t.id=task_instance_id and t.user_id=(select auth.uid())))
  );

grant select,insert,update,delete on public.user_habits to authenticated;
grant select on public.user_habit_logs to authenticated;
grant select,insert,update,delete on public.user_reminders to authenticated;
revoke all on public.user_habits,public.user_habit_logs,public.user_reminders from anon;

create or replace function public.log_habit_occurrence(
  p_habit_id uuid,
  p_occurrence_date date,
  p_status text,
  p_quantity numeric default null,
  p_note text default null
) returns public.user_habit_logs
language plpgsql security definer
set search_path=pg_catalog,public
as $$
declare v_user_id uuid:=auth.uid(); v_row public.user_habit_logs;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if p_status not in ('completed','skipped','partial') then raise exception 'Invalid habit status'; end if;
  if p_note is not null and length(p_note)>2000 then raise exception 'Note is too long'; end if;
  if not exists(select 1 from public.user_habits where id=p_habit_id and user_id=v_user_id and is_active=true) then
    raise exception 'Habit not found or inactive';
  end if;
  insert into public.user_habit_logs(habit_id,user_id,occurrence_date,status,quantity,note)
  values(p_habit_id,v_user_id,p_occurrence_date,p_status,p_quantity,p_note)
  on conflict(habit_id,occurrence_date) do update
    set status=excluded.status,quantity=excluded.quantity,note=excluded.note,updated_at=now()
  where public.user_habit_logs.user_id=v_user_id
  returning * into v_row;
  if v_row.id is null then raise exception 'Unable to update habit log'; end if;
  return v_row;
end;
$$;

create or replace function public.snooze_reminder(p_reminder_id uuid)
returns public.user_reminders
language plpgsql security definer
set search_path=pg_catalog,public
as $$
declare v_user_id uuid:=auth.uid(); v_row public.user_reminders;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  select * into v_row from public.user_reminders where id=p_reminder_id and user_id=v_user_id for update;
  if not found then raise exception 'Reminder not found'; end if;
  if v_row.status not in ('pending','snoozed') then raise exception 'Reminder is not active'; end if;
  update public.user_reminders
    set status='snoozed',remind_at=greatest(remind_at,now()) + make_interval(mins=>snooze_minutes),
        snooze_count=snooze_count+1,updated_at=now()
    where id=p_reminder_id returning * into v_row;
  return v_row;
end;
$$;

create or replace function public.update_reminder_status(p_reminder_id uuid,p_status text)
returns public.user_reminders
language plpgsql security definer
set search_path=pg_catalog,public
as $$
declare v_user_id uuid:=auth.uid(); v_row public.user_reminders;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if p_status not in ('dismissed','completed','cancelled') then raise exception 'Invalid reminder status'; end if;
  update public.user_reminders set status=p_status,updated_at=now()
    where id=p_reminder_id and user_id=v_user_id and status in ('pending','snoozed')
    returning * into v_row;
  if not found then raise exception 'Active reminder not found'; end if;
  return v_row;
end;
$$;

revoke all on function public.log_habit_occurrence(uuid,date,text,numeric,text) from public,anon;
revoke all on function public.snooze_reminder(uuid) from public,anon;
revoke all on function public.update_reminder_status(uuid,text) from public,anon;
grant execute on function public.log_habit_occurrence(uuid,date,text,numeric,text) to authenticated;
grant execute on function public.snooze_reminder(uuid) to authenticated;
grant execute on function public.update_reminder_status(uuid,text) to authenticated;
