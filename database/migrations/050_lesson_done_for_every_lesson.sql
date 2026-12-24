-- The button is a personal mark, so it works on every published lesson.
-- P01-M01-L01 carries completion requirements (quiz, task group) that no page lets a user meet,
-- and 048 refused it.
create or replace function public.set_my_lesson_done(p_lesson_id uuid, p_done boolean)
returns public.user_lesson_progress
language plpgsql
security definer
set search_path to 'pg_catalog', 'public'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_version int;
  v_row public.user_lesson_progress;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_done is null then
    raise exception 'p_done is required' using errcode = '22023';
  end if;
  select l.content_version into v_version
  from public.lessons l
  join public.modules m on m.id = l.module_id
  join public.pillars p on p.id = m.pillar_id
  where l.id = p_lesson_id and l.status = 'published' and m.status = 'published' and p.status = 'published';
  if not found then
    raise exception 'Lesson is not currently available' using errcode = 'P0002';
  end if;
  insert into public.user_lesson_progress as up (user_id, lesson_id, content_version_seen, status, completed_at, last_accessed_at)
  values (v_user_id, p_lesson_id, v_version,
          case when p_done then 'completed' else 'available' end::public.progress_status,
          case when p_done then now() end, now())
  on conflict (user_id, lesson_id) do update set
    content_version_seen = excluded.content_version_seen,
    status = excluded.status,
    completed_at = case when p_done then coalesce(up.completed_at, now()) end,
    last_accessed_at = now()
  returning * into v_row;
  return v_row;
end;
$function$;
revoke all on function public.set_my_lesson_done(uuid, boolean) from public, anon;
grant execute on function public.set_my_lesson_done(uuid, boolean) to authenticated;
