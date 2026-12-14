-- Adult Self 034: site admin role + admin dashboard RPCs (privacy-first).
--
-- Who is an admin: an email listed in public.app_admins, whose account has a VERIFIED email
-- (user_profiles.email_verified_at, set only by mark_my_email_verified(); see 033).
-- auth.users.email_confirmed_at is NOT used: with "Confirm email" off it is set at sign-up and
-- proves nothing, so a stranger could otherwise sign up first with the admin address.
--
-- What an admin can read (only through the SECURITY DEFINER functions below):
--   * site-wide totals and trends (aggregates)
--   * per user: display name, user code, email, full name, gender, country, joined, last sign-in,
--     last activity time, verified or not, number of lessons completed, community space/status
-- What an admin can NEVER read: journal entries, notes to self, module outputs, reflections,
-- task/habit titles or content, assessment answers, per-person prayer/adhkar/Quran companionship,
-- per-person points, birth date, bio, personal goal. No table grant or policy is added for admins,
-- so these stay owner-only under the existing RLS.
-- An admin can: mute/unmute and ban/unban community members (and is a community moderator in
-- both spaces, which already gives the report queue). No impersonation, no password changes,
-- no account deletion.
begin;

create table if not exists public.app_admins (
  email    text primary key check (email = lower(email)),
  added_at timestamptz not null default now()
);
alter table public.app_admins enable row level security;
revoke all on public.app_admins from public, anon, authenticated;
-- No policy: only SECURITY DEFINER functions read it.

insert into public.app_admins (email) values ('adultself.app@gmail.com') on conflict do nothing;

create or replace function public._is_app_admin(p_uid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u
    join public.app_admins a on a.email = lower(u.email)
    join public.user_profiles p on p.user_id = u.id and p.email_verified_at is not null
    where u.id = p_uid)
$$;
revoke all on function public._is_app_admin(uuid) from public, anon, authenticated;

create or replace function public.admin_am_i()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(public._is_app_admin(auth.uid()), false)
$$;
revoke all on function public.admin_am_i() from public, anon;
grant execute on function public.admin_am_i() to authenticated;

-- An admin is also a community moderator (both spaces). Added once the email is verified.
create or replace function public.app_admin_sync_moderator()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.email_verified_at is not null and public._is_app_admin(new.user_id) then
    insert into public.community_moderators (user_id) values (new.user_id) on conflict do nothing;
  end if;
  return new;
end $$;
revoke all on function public.app_admin_sync_moderator() from public, anon, authenticated;
drop trigger if exists app_admin_sync_moderator on public.user_profiles;
create trigger app_admin_sync_moderator after insert or update of email_verified_at on public.user_profiles
  for each row execute function public.app_admin_sync_moderator();
insert into public.community_moderators (user_id)
select p.user_id from public.user_profiles p where public._is_app_admin(p.user_id)
on conflict do nothing;

-- Last activity per user: the latest timestamp of any action. Only the time, never the content.
create or replace function public._admin_last_activity()
returns table (user_id uuid, last_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select x.user_id, max(x.at) from (
    select id as user_id, last_sign_in_at as at from auth.users
    union all select user_id, max(updated_at) from public.user_lesson_progress group by 1
    union all select user_id, max(updated_at) from public.user_task_instances group by 1
    union all select user_id, max(updated_at) from public.user_journal_entries group by 1
    union all select user_id, max(updated_at) from public.user_daily_challenges group by 1
    union all select user_id, max(updated_at) from public.user_focus_sessions group by 1
    union all select user_id, max(updated_at) from public.user_self_notes group by 1
    union all select user_id, max(created_at) from public.user_points_ledger group by 1
    union all select user_id, max(created_at) from public.community_messages group by 1
  ) x where x.at is not null group by x.user_id
$$;
revoke all on function public._admin_last_activity() from public, anon, authenticated;

create or replace function public.admin_overview()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v jsonb;
begin
  if not public._is_app_admin(auth.uid()) then raise exception 'not_allowed' using errcode = '42501'; end if;
  with act as (select * from public._admin_last_activity())
  select jsonb_build_object(
    'users_total',     (select count(*) from auth.users),
    'users_verified',  (select count(*) from public.user_profiles where email_verified_at is not null),
    'new_7d',          (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'new_30d',         (select count(*) from auth.users where created_at > now() - interval '30 days'),
    'active_1d',       (select count(*) from act where last_at > now() - interval '1 day'),
    'active_7d',       (select count(*) from act where last_at > now() - interval '7 days'),
    'active_30d',      (select count(*) from act where last_at > now() - interval '30 days'),
    'gender',          (select coalesce(jsonb_object_agg(g, n), '{}'::jsonb) from (
                          select coalesce(p.gender, 'unset') g, count(*) n from auth.users u
                          left join public.user_profiles p on p.user_id = u.id group by 1) s),
    'countries',       (select coalesce(jsonb_agg(jsonb_build_object('code', c, 'n', n) order by n desc), '[]'::jsonb) from (
                          select country_code c, count(*) n from public.user_profiles
                          where country_code is not null group by 1 order by 2 desc limit 8) s),
    'lessons_completed',      (select count(*) from public.user_lesson_progress where completed_at is not null),
    'learners',               (select count(distinct user_id) from public.user_lesson_progress where completed_at is not null),
    'lessons_published',      (select count(*) from public.lessons where status::text = 'published'),
    'challenges_done_30d',    (select count(*) from public.user_daily_challenges
                                where completed_at is not null and local_date > current_date - 30),
    'challenge_users_30d',    (select count(distinct user_id) from public.user_daily_challenges
                                where completed_at is not null and local_date > current_date - 30),
    'community_members',      (select coalesce(jsonb_object_agg(space, n), '{}'::jsonb) from (
                                select space, count(*) n from public.community_members group by 1) s),
    'community_banned',       (select count(*) from public.community_members where status = 'banned'),
    'community_msgs_7d',      (select count(*) from public.community_messages
                                where created_at > now() - interval '7 days' and deleted_at is null),
    'open_reports',           (select count(distinct message_id) from public.community_reports where resolved_at is null),
    'signups_weekly',  (select coalesce(jsonb_agg(jsonb_build_object('week', w, 'n', n) order by w), '[]'::jsonb) from (
                          select gs::date w, (select count(*) from auth.users u
                             where u.created_at >= gs and u.created_at < gs + interval '7 days') n
                          from generate_series(date_trunc('week', now()) - interval '11 weeks',
                                               date_trunc('week', now()), interval '1 week') gs) s),
    'top_lessons',     (select coalesce(jsonb_agg(jsonb_build_object('title', l.title, 'code', l.code, 'n', s.n) order by s.n desc), '[]'::jsonb)
                          from (select lesson_id, count(*) n from public.user_lesson_progress
                                where completed_at is not null group by 1 order by 2 desc limit 5) s
                          join public.lessons l on l.id = s.lesson_id)
  ) into v;
  return v;
end $$;
revoke all on function public.admin_overview() from public, anon;
grant execute on function public.admin_overview() to authenticated;

create or replace function public.admin_list_users(p_search text default null, p_limit integer default 50, p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v jsonb; q text := nullif(trim(coalesce(p_search, '')), '');
begin
  if not public._is_app_admin(auth.uid()) then raise exception 'not_allowed' using errcode = '42501'; end if;
  with act as (select * from public._admin_last_activity()),
  base as (
    select u.id, u.email, u.created_at, u.last_sign_in_at,
           p.display_name, p.full_name, p.user_code, p.gender, p.country_code, p.email_verified_at,
           a.last_at,
           (select count(*) from public.user_lesson_progress lp where lp.user_id = u.id and lp.completed_at is not null) lessons_done,
           m.space, m.status as community_status, m.muted_until, m.role as community_role,
           public._is_app_admin(u.id) as is_admin
    from auth.users u
    left join public.user_profiles p on p.user_id = u.id
    left join act a on a.user_id = u.id
    left join public.community_members m on m.user_id = u.id
    where q is null or u.email ilike '%' || q || '%' or p.display_name ilike '%' || q || '%'
       or p.full_name ilike '%' || q || '%' or p.user_code ilike '%' || q || '%')
  select jsonb_build_object(
    'total', (select count(*) from base),
    'rows',  coalesce((select jsonb_agg(to_jsonb(b) order by b.created_at desc) from (
               select * from base order by created_at desc
               limit least(greatest(coalesce(p_limit, 50), 1), 200) offset greatest(coalesce(p_offset, 0), 0)) b), '[]'::jsonb)
  ) into v;
  return v;
end $$;
revoke all on function public.admin_list_users(text, integer, integer) from public, anon;
grant execute on function public.admin_list_users(text, integer, integer) to authenticated;

-- p_action: 'mute' (p_hours, max 30 days), 'unmute', 'ban', 'unban'. Admins and moderators can't be banned.
create or replace function public.admin_set_member(p_user_id uuid, p_action text, p_hours integer default 24)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public._is_app_admin(auth.uid()) then raise exception 'not_allowed' using errcode = '42501'; end if;
  if p_action not in ('mute','unmute','ban','unban') then raise exception 'bad_action' using errcode = '22023'; end if;
  if not exists (select 1 from public.community_members where user_id = p_user_id) then
    raise exception 'not_member' using errcode = '22023';
  end if;
  if p_action in ('mute','ban') and exists (select 1 from public.community_moderators where user_id = p_user_id) then
    raise exception 'is_moderator' using errcode = '22023';
  end if;
  update public.community_members set
    muted_until = case p_action when 'mute' then now() + make_interval(hours => least(greatest(coalesce(p_hours, 24), 1), 24 * 30))
                                when 'unmute' then null else muted_until end,
    status = case p_action when 'ban' then 'banned' when 'unban' then 'active' else status end
  where user_id = p_user_id;
end $$;
revoke all on function public.admin_set_member(uuid, text, integer) from public, anon;
grant execute on function public.admin_set_member(uuid, text, integer) to authenticated;

commit;
