-- Adult Self 037: users suggest a video/book/link for a lesson; the admin reviews it.
-- Nothing a user sends is shown to anyone else until the admin accepts it. On accept the link
-- becomes a verified resource attached to that lesson (as "optional enrichment" by default).
-- Spam guard: published lessons only, https links only, 10 suggestions a day, 3 pending per lesson,
-- the same link once per lesson, and links already in the lesson are refused.
begin;

create table if not exists public.resource_suggestions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  lesson_id    uuid not null references public.lessons(id) on delete cascade,
  kind         text not null check (kind in ('video','book','article','audio','other')),
  url          text not null check (url ~* '^https://[^\s]+$' and char_length(url) <= 500),
  title        text not null check (char_length(title) between 2 and 200),
  author       text check (author is null or char_length(author) <= 120),
  note         text check (note is null or char_length(note) <= 600),
  status       text not null default 'pending' check (status in ('pending','accepted','rejected')),
  admin_note   text check (admin_note is null or char_length(admin_note) <= 300),
  resource_id  uuid references public.resources(id) on delete set null,
  created_at   timestamptz not null default now(),
  reviewed_at  timestamptz,
  reviewed_by  uuid references auth.users(id) on delete set null
);
create unique index if not exists resource_suggestions_once on public.resource_suggestions (user_id, lesson_id, lower(url));
create index if not exists resource_suggestions_status_idx on public.resource_suggestions (status, created_at desc);
create index if not exists resource_suggestions_lesson_idx on public.resource_suggestions (lesson_id);
create index if not exists resource_suggestions_resource_idx on public.resource_suggestions (resource_id);
create index if not exists resource_suggestions_reviewer_idx on public.resource_suggestions (reviewed_by);

alter table public.resource_suggestions enable row level security;
revoke all on public.resource_suggestions from public, anon, authenticated;
grant select on public.resource_suggestions to authenticated;
drop policy if exists resource_suggestions_own_read on public.resource_suggestions;
create policy resource_suggestions_own_read on public.resource_suggestions
  for select to authenticated using (user_id = (select auth.uid()));
-- Writes only through the functions below.

create or replace function public._youtube_id(p_url text)
returns text language sql immutable set search_path = '' as $$
  select substring(p_url from '(?:youtu\.be/|[?&]v=|/shorts/|/embed/|/live/)([A-Za-z0-9_-]{11})')
$$;

create or replace function public.suggest_lesson_resource(p_lesson_id uuid, p_kind text, p_url text,
                                                          p_title text, p_author text default null, p_note text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); v_url text := trim(coalesce(p_url, '')); v_yt text; v_id uuid;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if not exists (select 1 from public.lessons l join public.modules m on m.id = l.module_id
                 where l.id = p_lesson_id and l.status = 'published' and m.status = 'published') then
    raise exception 'lesson_not_found' using errcode = '22023';
  end if;
  if v_url !~* '^https://[^\s]+$' or char_length(v_url) > 500 then raise exception 'bad_url' using errcode = '22023'; end if;
  if char_length(trim(coalesce(p_title, ''))) < 2 then raise exception 'title_required' using errcode = '22023'; end if;
  if (select count(*) from public.resource_suggestions where user_id = uid and created_at > now() - interval '1 day') >= 10 then
    raise exception 'daily_limit' using errcode = '22023';
  end if;
  if (select count(*) from public.resource_suggestions where user_id = uid and lesson_id = p_lesson_id and status = 'pending') >= 3 then
    raise exception 'lesson_limit' using errcode = '22023';
  end if;
  if exists (select 1 from public.resource_suggestions where user_id = uid and lesson_id = p_lesson_id and lower(url) = lower(v_url)) then
    raise exception 'already_suggested' using errcode = '22023';
  end if;
  v_yt := public._youtube_id(v_url);
  if exists (select 1 from public.lesson_resources lr join public.resources r on r.id = lr.resource_id
             where lr.lesson_id = p_lesson_id and (lower(r.direct_url) = lower(v_url) or (v_yt is not null and r.youtube_video_id = v_yt))) then
    raise exception 'already_in_lesson' using errcode = '22023';
  end if;
  insert into public.resource_suggestions (user_id, lesson_id, kind, url, title, author, note)
  values (uid, p_lesson_id, case when p_kind in ('video','book','article','audio','other') then p_kind else 'other' end,
          v_url, left(trim(p_title), 200), nullif(left(trim(coalesce(p_author, '')), 120), ''),
          nullif(left(trim(coalesce(p_note, '')), 600), ''))
  returning id into v_id;
  return v_id;
end $$;
revoke all on function public.suggest_lesson_resource(uuid, text, text, text, text, text) from public, anon;
grant execute on function public.suggest_lesson_resource(uuid, text, text, text, text, text) to authenticated;

-- Review list for the admin. Suggester is shown by display name + user code only.
create or replace function public.admin_list_suggestions(p_status text default 'pending')
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public._is_app_admin(auth.uid()) then raise exception 'not_allowed' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(x order by x.created_at desc) from (
    select s.id, s.kind, s.url, s.title, s.author, s.note, s.status, s.admin_note, s.created_at, s.reviewed_at,
           public._youtube_id(s.url) as youtube_id,
           l.id as lesson_id, l.code as lesson_code, l.title as lesson_title, m.title as module_title,
           p.display_name as by_name, p.user_code as by_code,
           (select count(*) from public.resource_suggestions o where lower(o.url) = lower(s.url) and o.lesson_id = s.lesson_id) as same_link_count,
           (select r.id from public.resources r where lower(r.direct_url) = lower(s.url)
              or (public._youtube_id(s.url) is not null and r.youtube_video_id = public._youtube_id(s.url)) limit 1) as existing_resource_id
    from public.resource_suggestions s
    join public.lessons l on l.id = s.lesson_id
    join public.modules m on m.id = l.module_id
    left join public.user_profiles p on p.user_id = s.user_id
    where p_status is null or p_status = 'all' or s.status = p_status
    limit 300) x), '[]'::jsonb);
end $$;
revoke all on function public.admin_list_suggestions(text) from public, anon;
grant execute on function public.admin_list_suggestions(text) to authenticated;

-- p_action 'accept' adds the link to the lesson (reusing a resource with the same link/video),
-- 'reject' just closes it. Admin may correct the title/author/type and write the lesson note.
create or replace function public.admin_review_suggestion(p_id uuid, p_action text,
    p_title text default null, p_author text default null, p_kind text default null,
    p_domain text default 'general', p_language text default 'ar', p_importance text default 'enrichment',
    p_lesson_note text default null, p_admin_note text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); s public.resource_suggestions; v_res uuid; v_yt text; v_kind text; v_order int;
begin
  if not public._is_app_admin(uid) then raise exception 'not_allowed' using errcode = '42501'; end if;
  if p_action not in ('accept','reject') then raise exception 'bad_action' using errcode = '22023'; end if;
  select * into s from public.resource_suggestions where id = p_id for update;
  if s.id is null then raise exception 'not_found' using errcode = '22023'; end if;
  if s.status <> 'pending' then raise exception 'already_reviewed' using errcode = '22023'; end if;
  if p_action = 'reject' then
    update public.resource_suggestions set status = 'rejected', reviewed_at = now(), reviewed_by = uid,
           admin_note = nullif(left(trim(coalesce(p_admin_note, '')), 300), '') where id = p_id;
    return null;
  end if;
  if p_importance not in ('core','supplementary','enrichment') then raise exception 'bad_importance' using errcode = '22023'; end if;
  if p_domain not in ('islamic','psychological','scientific','general') then raise exception 'bad_domain' using errcode = '22023'; end if;
  v_kind := coalesce(nullif(p_kind, ''), s.kind);
  v_yt := public._youtube_id(s.url);
  select id into v_res from public.resources
   where lower(direct_url) = lower(s.url) or (v_yt is not null and youtube_video_id = v_yt) limit 1;
  if v_res is null then
    insert into public.resources (title, author, resource_type, domain, language, access_type, direct_url,
                                  youtube_video_id, verification_status, last_verified_at, reliability_notes)
    values (jsonb_build_object('ar', coalesce(nullif(trim(p_title), ''), s.title), 'en', coalesce(nullif(trim(p_title), ''), s.title)),
            coalesce(nullif(trim(p_author), ''), s.author),
            (case v_kind when 'video' then 'video' when 'book' then 'book' when 'article' then 'article'
                         when 'audio' then 'audio' else 'website' end)::public.resource_type,
            p_domain::public.content_domain, coalesce(nullif(p_language, ''), 'ar'),
            (case when v_yt is not null then 'free' else 'unknown' end)::public.resource_access,
            s.url, v_yt, 'verified', now(),
            jsonb_build_object('ar', 'اقتراح من مستخدم، راجعته الإدارة وقبلته.', 'en', 'Suggested by a user; reviewed and accepted by the admin.'))
    returning id into v_res;
  else
    update public.resources set verification_status = 'verified', last_verified_at = now()
     where id = v_res and verification_status <> 'verified';
  end if;
  select coalesce(max(display_order), 0) + 1 into v_order from public.lesson_resources where lesson_id = s.lesson_id;
  insert into public.lesson_resources (lesson_id, resource_id, resource_role, importance, display_order, lesson_notes, why_selected)
  values (s.lesson_id, v_res, (case when p_importance = 'core' then 'core' else 'supplementary' end)::public.resource_role,
          p_importance, v_order,
          case when nullif(trim(coalesce(p_lesson_note, '')), '') is null then '{}'::jsonb
               else jsonb_build_object('ar', trim(p_lesson_note), 'en', trim(p_lesson_note)) end,
          jsonb_build_object('ar', 'اقترحه أحد المستخدمين وراجعته الإدارة.', 'en', 'Suggested by a user and reviewed by the admin.'))
  on conflict (lesson_id, resource_id) do nothing;
  update public.resource_suggestions set status = 'accepted', reviewed_at = now(), reviewed_by = uid, resource_id = v_res,
         admin_note = nullif(left(trim(coalesce(p_admin_note, '')), 300), '') where id = p_id;
  -- Same link suggested by others for this lesson: close them as accepted too.
  update public.resource_suggestions set status = 'accepted', reviewed_at = now(), reviewed_by = uid, resource_id = v_res
   where lesson_id = s.lesson_id and status = 'pending' and lower(url) = lower(s.url);
  return v_res;
end $$;
revoke all on function public.admin_review_suggestion(uuid, text, text, text, text, text, text, text, text, text) from public, anon;
grant execute on function public.admin_review_suggestion(uuid, text, text, text, text, text, text, text, text, text) to authenticated;

commit;
