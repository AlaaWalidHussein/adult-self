-- Production migration 20261126220008 (add_focus_sessions_and_lifecycle_rpcs)
-- Exported read-only from supabase_migrations.schema_migrations on 2026-12-14.
-- ALREADY APPLIED on production. Do not re-run.

create table public.user_focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  task_instance_id uuid null references public.user_task_instances(id) on delete set null,
  session_type text not null check (session_type in ('focus','short_break','long_break')),
  status text not null default 'active' check (status in ('active','paused','completed','cancelled')),
  planned_duration_seconds integer not null check (planned_duration_seconds between 60 and 14400),
  elapsed_seconds integer not null default 0 check (elapsed_seconds >= 0),
  started_at timestamptz not null default now(),
  segment_started_at timestamptz null default now(),
  paused_at timestamptz null,
  ended_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint focus_session_task_type_check check (session_type = 'focus' or task_instance_id is null),
  constraint focus_session_state_timestamps_check check (
    (status = 'active' and segment_started_at is not null and paused_at is null and ended_at is null)
    or (status = 'paused' and segment_started_at is null and paused_at is not null and ended_at is null)
    or (status in ('completed','cancelled') and segment_started_at is null and paused_at is null and ended_at is not null)
  )
);

create index user_focus_sessions_user_started_idx
  on public.user_focus_sessions(user_id, started_at desc);
create index user_focus_sessions_task_started_idx
  on public.user_focus_sessions(task_instance_id, started_at desc)
  where task_instance_id is not null;

create table public.user_focus_session_events (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.user_focus_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null check (event_type in ('started','paused','resumed','completed','cancelled','distraction_logged')),
  event_data jsonb not null default '{}'::jsonb check (jsonb_typeof(event_data) = 'object'),
  occurred_at timestamptz not null default now()
);

create index user_focus_session_events_session_idx
  on public.user_focus_session_events(session_id, occurred_at);

alter table public.user_focus_sessions enable row level security;
alter table public.user_focus_session_events enable row level security;

create policy "users read own focus sessions"
  on public.user_focus_sessions for select to authenticated
  using (user_id = (select auth.uid()));
create policy "users read own focus session events"
  on public.user_focus_session_events for select to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.user_focus_sessions from anon, authenticated;
revoke all on public.user_focus_session_events from anon, authenticated;
grant select on public.user_focus_sessions to authenticated;
grant select on public.user_focus_session_events to authenticated;

create or replace function public.start_focus_session(
  p_session_type text,
  p_planned_duration_seconds integer,
  p_task_instance_id uuid default null
) returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_user_id uuid := auth.uid();
  v_session_id uuid;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if p_session_type not in ('focus','short_break','long_break') then
    raise exception 'Invalid session type';
  end if;
  if p_planned_duration_seconds not between 60 and 14400 then
    raise exception 'Duration must be between 60 and 14400 seconds';
  end if;
  if p_session_type <> 'focus' and p_task_instance_id is not null then
    raise exception 'Break sessions cannot be linked to tasks';
  end if;
  if p_task_instance_id is not null and not exists (
    select 1 from public.user_task_instances t
    where t.id = p_task_instance_id and t.user_id = v_user_id
  ) then raise exception 'Task not found or not owned by user'; end if;

  insert into public.user_focus_sessions(
    user_id, task_instance_id, session_type, planned_duration_seconds
  ) values (
    v_user_id, p_task_instance_id, p_session_type, p_planned_duration_seconds
  ) returning id into v_session_id;

  insert into public.user_focus_session_events(session_id,user_id,event_type,event_data)
  values (v_session_id,v_user_id,'started',jsonb_build_object(
    'session_type',p_session_type,'planned_duration_seconds',p_planned_duration_seconds
  ));
  return v_session_id;
end;
$$;

create or replace function public.pause_focus_session(p_session_id uuid)
returns public.user_focus_sessions
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare v_user_id uuid := auth.uid(); v_row public.user_focus_sessions;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  select * into v_row from public.user_focus_sessions
   where id=p_session_id and user_id=v_user_id for update;
  if not found then raise exception 'Session not found'; end if;
  if v_row.status <> 'active' then raise exception 'Only active sessions can be paused'; end if;

  update public.user_focus_sessions
     set elapsed_seconds = elapsed_seconds + greatest(0,floor(extract(epoch from (clock_timestamp()-segment_started_at)))::integer),
         status='paused', segment_started_at=null, paused_at=clock_timestamp(), updated_at=clock_timestamp()
   where id=p_session_id returning * into v_row;
  insert into public.user_focus_session_events(session_id,user_id,event_type)
  values (p_session_id,v_user_id,'paused');
  return v_row;
end;
$$;

create or replace function public.resume_focus_session(p_session_id uuid)
returns public.user_focus_sessions
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare v_user_id uuid := auth.uid(); v_row public.user_focus_sessions;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  select * into v_row from public.user_focus_sessions
   where id=p_session_id and user_id=v_user_id for update;
  if not found then raise exception 'Session not found'; end if;
  if v_row.status <> 'paused' then raise exception 'Only paused sessions can be resumed'; end if;

  update public.user_focus_sessions
     set status='active', segment_started_at=clock_timestamp(), paused_at=null, updated_at=clock_timestamp()
   where id=p_session_id returning * into v_row;
  insert into public.user_focus_session_events(session_id,user_id,event_type)
  values (p_session_id,v_user_id,'resumed');
  return v_row;
end;
$$;

create or replace function public.finish_focus_session(p_session_id uuid,p_cancelled boolean default false)
returns public.user_focus_sessions
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare v_user_id uuid := auth.uid(); v_row public.user_focus_sessions; v_event text;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  select * into v_row from public.user_focus_sessions
   where id=p_session_id and user_id=v_user_id for update;
  if not found then raise exception 'Session not found'; end if;
  if v_row.status not in ('active','paused') then raise exception 'Session is already closed'; end if;

  if v_row.status='active' then
    v_row.elapsed_seconds := v_row.elapsed_seconds + greatest(0,floor(extract(epoch from (clock_timestamp()-v_row.segment_started_at)))::integer);
  end if;
  v_event := case when p_cancelled then 'cancelled' else 'completed' end;
  update public.user_focus_sessions
     set elapsed_seconds=v_row.elapsed_seconds,
         status=case when p_cancelled then 'cancelled' else 'completed' end,
         segment_started_at=null, paused_at=null, ended_at=clock_timestamp(), updated_at=clock_timestamp()
   where id=p_session_id returning * into v_row;
  insert into public.user_focus_session_events(session_id,user_id,event_type)
  values (p_session_id,v_user_id,v_event);
  return v_row;
end;
$$;

create or replace function public.log_focus_distraction(p_session_id uuid,p_note text)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare v_user_id uuid := auth.uid(); v_event_id uuid;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if p_note is null or length(trim(p_note))=0 or length(p_note)>1000 then
    raise exception 'Distraction note must contain 1 to 1000 characters';
  end if;
  if not exists (
    select 1 from public.user_focus_sessions
    where id=p_session_id and user_id=v_user_id
  ) then raise exception 'Session not found'; end if;
  insert into public.user_focus_session_events(session_id,user_id,event_type,event_data)
  values (p_session_id,v_user_id,'distraction_logged',jsonb_build_object('note',trim(p_note)))
  returning id into v_event_id;
  return v_event_id;
end;
$$;

revoke all on function public.start_focus_session(text,integer,uuid) from public, anon;
revoke all on function public.pause_focus_session(uuid) from public, anon;
revoke all on function public.resume_focus_session(uuid) from public, anon;
revoke all on function public.finish_focus_session(uuid,boolean) from public, anon;
revoke all on function public.log_focus_distraction(uuid,text) from public, anon;
grant execute on function public.start_focus_session(text,integer,uuid) to authenticated;
grant execute on function public.pause_focus_session(uuid) to authenticated;
grant execute on function public.resume_focus_session(uuid) to authenticated;
grant execute on function public.finish_focus_session(uuid,boolean) to authenticated;
grant execute on function public.log_focus_distraction(uuid,text) to authenticated;
