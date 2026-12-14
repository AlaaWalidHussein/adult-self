-- Adult Self 009: never record more focus time than was planned.
-- Before: if a session was left running past its planned length (tab closed,
-- device asleep), pause/finish added the whole wall-clock gap, so one forgotten
-- 25-minute session could count as hours of focus.
-- After: pause and finish cap elapsed_seconds at planned_duration_seconds.
-- Same signatures, owners and grants. Backward compatible. Safe to re-run.
begin;

create or replace function public.pause_focus_session(p_session_id uuid)
 returns public.user_focus_sessions
 language plpgsql
 security definer
 set search_path to 'pg_catalog', 'public'
as $function$
declare v_user_id uuid := auth.uid(); v_row public.user_focus_sessions;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  select * into v_row from public.user_focus_sessions
   where id=p_session_id and user_id=v_user_id for update;
  if not found then raise exception 'Session not found'; end if;
  if v_row.status <> 'active' then raise exception 'Only active sessions can be paused'; end if;

  update public.user_focus_sessions
     set elapsed_seconds = least(planned_duration_seconds,
           elapsed_seconds + greatest(0,floor(extract(epoch from (clock_timestamp()-segment_started_at)))::integer)),
         status='paused', segment_started_at=null, paused_at=clock_timestamp(), updated_at=clock_timestamp()
   where id=p_session_id returning * into v_row;
  insert into public.user_focus_session_events(session_id,user_id,event_type)
  values (p_session_id,v_user_id,'paused');
  return v_row;
end;
$function$;

create or replace function public.finish_focus_session(p_session_id uuid, p_cancelled boolean default false)
 returns public.user_focus_sessions
 language plpgsql
 security definer
 set search_path to 'pg_catalog', 'public'
as $function$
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
  v_row.elapsed_seconds := least(v_row.planned_duration_seconds, v_row.elapsed_seconds);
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
$function$;

commit;
