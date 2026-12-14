-- Adult Self 018: community chat (companions on the journey)
--
-- Product decisions (2026-12-14):
--   * Spaces are separated: women talk with women, men with men. The space is taken from
--     profile gender ('female' / 'male') when the user joins and is then LOCKED: changing the
--     profile later does not move the user. Only a moderator can change it.
--   * Moderators (the site owner) are present in BOTH spaces: they can read and post in every
--     room, and their messages carry a visible "moderator" badge (role column).
--   * Rooms per space: general "companions", today's challenge, and one room per pillar.
--   * No direct messages (phase 2 at the earliest). No leaderboards, no visible reaction
--     counters. Worship is never shared or compared (community rules, shown before joining).
--   * Only display name + user code are shown. Journal, tasks, points, worship, email,
--     gender and every other profile field stay private.
--   * Safety: rules accepted before the first message, report, block, auto-hide after 3
--     reports pending review, rate limit, emails/phone numbers rejected, moderator queue,
--     mute/ban.
--   * Users never write tables directly: every write goes through a SECURITY DEFINER RPC.
--     Reads are protected by RLS (Realtime uses the same RLS).
-- Tested on the dev project (adult-self-dev) first. Safe to re-run.
begin;

-- 1) Tables ------------------------------------------------------------------
create table if not exists public.community_rooms (
  id            uuid primary key default gen_random_uuid(),
  space         text not null check (space in ('women','men')),
  slug          text not null check (slug ~ '^[a-z0-9-]{2,40}$'),
  kind          text not null check (kind in ('general','challenge','pillar')),
  pillar_id     uuid references public.pillars(id) on delete set null,
  title         jsonb not null check (jsonb_typeof(title) = 'object' and title ? 'ar' and title ? 'en'),
  description   jsonb check (description is null or jsonb_typeof(description) = 'object'),
  display_order integer not null,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  unique (space, slug)
);

create table if not exists public.community_members (
  user_id           uuid primary key references auth.users(id) on delete cascade,
  space             text not null check (space in ('women','men')),
  display_name      text not null check (char_length(display_name) between 1 and 80),
  user_code         text not null,
  rules_accepted_at timestamptz not null default now(),
  role              text not null default 'member' check (role in ('member','moderator')),
  status            text not null default 'active' check (status in ('active','banned')),
  muted_until       timestamptz,
  joined_at         timestamptz not null default now()
);
create index if not exists community_members_space_idx on public.community_members(space);
alter table public.community_members add column if not exists role text not null default 'member'
  check (role in ('member','moderator'));

create table if not exists public.community_moderators (
  user_id  uuid primary key references auth.users(id) on delete cascade,
  added_at timestamptz not null default now()
);

create table if not exists public.community_messages (
  id            uuid primary key default gen_random_uuid(),
  room_id       uuid not null references public.community_rooms(id) on delete cascade,
  user_id       uuid not null references public.community_members(user_id) on delete cascade,
  body          text not null,
  reply_to      uuid references public.community_messages(id) on delete set null,
  created_at    timestamptz not null default now(),
  deleted_at    timestamptz,
  hidden_at     timestamptz,
  hidden_reason text check (hidden_reason is null or hidden_reason in ('auto_reports','moderator')),
  constraint community_messages_body_len check (
    (deleted_at is not null and body = '') or char_length(body) between 1 and 1000)
);
create index if not exists community_messages_room_idx on public.community_messages(room_id, created_at desc);
create index if not exists community_messages_user_idx on public.community_messages(user_id, created_at desc);
create index if not exists community_messages_reply_idx on public.community_messages(reply_to);

create table if not exists public.community_reactions (
  message_id uuid not null references public.community_messages(id) on delete cascade,
  user_id    uuid not null references public.community_members(user_id) on delete cascade,
  kind       text not null check (kind in ('dua','support')),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, kind)
);
create index if not exists community_reactions_user_idx on public.community_reactions(user_id);

create table if not exists public.community_reports (
  id          uuid primary key default gen_random_uuid(),
  message_id  uuid not null references public.community_messages(id) on delete cascade,
  reporter_id uuid not null references public.community_members(user_id) on delete cascade,
  reason      text not null check (reason in ('inappropriate','harassment','shaming','private_info','spam','fatwa','other')),
  note        text check (note is null or char_length(note) <= 300),
  created_at  timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references auth.users(id) on delete set null,
  resolution  text check (resolution is null or resolution in ('dismissed','removed','restored')),
  unique (message_id, reporter_id)
);
create index if not exists community_reports_open_idx on public.community_reports(message_id) where resolved_at is null;
create index if not exists community_reports_reporter_idx on public.community_reports(reporter_id, created_at desc);

create table if not exists public.community_blocks (
  blocker_id uuid not null references public.community_members(user_id) on delete cascade,
  blocked_id uuid not null references public.community_members(user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index if not exists community_blocks_blocked_idx on public.community_blocks(blocked_id);

-- 2) Helpers (used by RLS; SECURITY DEFINER so they can read members without recursion)
create or replace function public.community_my_space()
returns text language sql stable security definer set search_path = '' as $$
  select m.space from public.community_members m
  where m.user_id = auth.uid() and m.status = 'active'
$$;
revoke all on function public.community_my_space() from public, anon;
grant execute on function public.community_my_space() to authenticated;

-- A moderator who has joined the community (active) sees and posts in both spaces.
create or replace function public.community_is_moderator()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.community_moderators mo
                 join public.community_members m on m.user_id = mo.user_id and m.status = 'active'
                 where mo.user_id = auth.uid())
$$;
revoke all on function public.community_is_moderator() from public, anon;
grant execute on function public.community_is_moderator() to authenticated;

-- 3) RLS -----------------------------------------------------------------------
alter table public.community_rooms      enable row level security;
alter table public.community_members    enable row level security;
alter table public.community_moderators enable row level security;
alter table public.community_messages   enable row level security;
alter table public.community_reactions  enable row level security;
alter table public.community_reports    enable row level security;
alter table public.community_blocks     enable row level security;

revoke all on public.community_rooms, public.community_members, public.community_moderators,
  public.community_messages, public.community_reactions, public.community_reports,
  public.community_blocks from public, anon, authenticated;

-- Rooms: only the rooms of my own space.
drop policy if exists community_rooms_read on public.community_rooms;
create policy community_rooms_read on public.community_rooms for select to authenticated
  using (is_active and (space = (select public.community_my_space()) or (select public.community_is_moderator())));
grant select on public.community_rooms to authenticated;

-- Members: people in my space (public card only, see column grant) and myself.
drop policy if exists community_members_read on public.community_members;
create policy community_members_read on public.community_members for select to authenticated
  using (user_id = (select auth.uid()) or space = (select public.community_my_space())
         or (select public.community_is_moderator())
         or (role = 'moderator' and (select public.community_my_space()) is not null));
grant select (user_id, display_name, user_code, space, role) on public.community_members to authenticated;

-- Messages: rooms of my space; hidden ones only for their author; never from people I blocked.
drop policy if exists community_messages_read on public.community_messages;
create policy community_messages_read on public.community_messages for select to authenticated
  using (
    exists (select 1 from public.community_rooms r
            where r.id = room_id and r.is_active
              and (r.space = (select public.community_my_space()) or (select public.community_is_moderator())))
    and (hidden_at is null or user_id = (select auth.uid()))
    and not exists (select 1 from public.community_blocks b
                    where b.blocker_id = (select auth.uid()) and b.blocked_id = user_id)
  );
grant select on public.community_messages to authenticated;

-- Reactions: mine, and the ones on my own messages (so only the author sees who encouraged them).
drop policy if exists community_reactions_read on public.community_reactions;
create policy community_reactions_read on public.community_reactions for select to authenticated
  using (user_id = (select auth.uid())
         or exists (select 1 from public.community_messages m
                    where m.id = message_id and m.user_id = (select auth.uid())));
grant select on public.community_reactions to authenticated;

-- Reports and blocks: only my own.
drop policy if exists community_reports_read_own on public.community_reports;
create policy community_reports_read_own on public.community_reports for select to authenticated
  using (reporter_id = (select auth.uid()));
grant select (id, message_id, reason, created_at) on public.community_reports to authenticated;

drop policy if exists community_blocks_read_own on public.community_blocks;
create policy community_blocks_read_own on public.community_blocks for select to authenticated
  using (blocker_id = (select auth.uid()));
grant select on public.community_blocks to authenticated;
-- community_moderators: no policy, no grant (only SECURITY DEFINER functions read it).

-- 4) Keep the shown name in sync with the profile (the space never follows the profile)
create or replace function public.community_sync_member_name()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.display_name is distinct from old.display_name and coalesce(btrim(new.display_name), '') <> '' then
    update public.community_members set display_name = left(btrim(new.display_name), 80)
    where user_id = new.user_id;
  end if;
  return new;
end $$;
revoke all on function public.community_sync_member_name() from public, anon, authenticated;
drop trigger if exists community_sync_member_name on public.user_profiles;
create trigger community_sync_member_name after update of display_name on public.user_profiles
  for each row execute function public.community_sync_member_name();

-- 5) RPCs ----------------------------------------------------------------------
-- My community status. eligible_space says which space joining would put me in.
create or replace function public.community_me()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid(); m public.community_members; p public.user_profiles;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  select * into m from public.community_members where user_id = uid;
  select * into p from public.user_profiles where user_id = uid;
  return jsonb_build_object(
    'joined', m.user_id is not null,
    'space', m.space,
    'status', m.status,
    'muted_until', case when m.muted_until > now() then m.muted_until end,
    'display_name', m.display_name,
    'user_code', m.user_code,
    'is_moderator', exists (select 1 from public.community_moderators where user_id = uid),
    'eligible_space', case p.gender when 'female' then 'women' when 'male' then 'men' end,
    'has_name', coalesce(btrim(p.display_name), '') <> ''
  );
end $$;
revoke all on function public.community_me() from public, anon;
grant execute on function public.community_me() to authenticated;

create or replace function public.community_join(p_accept_rules boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); p public.user_profiles; v_space text;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  if p_accept_rules is not true then raise exception 'rules_not_accepted' using errcode = '22023'; end if;
  select * into p from public.user_profiles where user_id = uid;
  v_space := case p.gender when 'female' then 'women' when 'male' then 'men' end;
  if v_space is null then raise exception 'gender_required' using errcode = '22023'; end if;
  if coalesce(btrim(p.display_name), '') = '' then raise exception 'name_required' using errcode = '22023'; end if;
  insert into public.community_members (user_id, space, display_name, user_code, role)
  values (uid, v_space, left(btrim(p.display_name), 80), p.user_code,
          case when exists (select 1 from public.community_moderators where user_id = uid) then 'moderator' else 'member' end)
  on conflict (user_id) do update
    set rules_accepted_at = now(), display_name = excluded.display_name, role = excluded.role;  -- space stays locked
  return public.community_me();
end $$;
revoke all on function public.community_join(boolean) from public, anon;
grant execute on function public.community_join(boolean) to authenticated;

create or replace function public.community_post(p_room_id uuid, p_body text, p_reply_to uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); m public.community_members; v_body text; v_id uuid; v_last timestamptz;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  select * into m from public.community_members where user_id = uid;
  if m.user_id is null then raise exception 'not_member' using errcode = '42501'; end if;
  if m.status <> 'active' then raise exception 'banned' using errcode = '42501'; end if;
  if m.muted_until > now() then raise exception 'muted' using errcode = '42501'; end if;
  if not exists (select 1 from public.community_rooms where id = p_room_id and is_active
                 and (space = m.space or exists (select 1 from public.community_moderators where user_id = uid))) then
    raise exception 'room_not_found' using errcode = '42501';
  end if;
  v_body := btrim(coalesce(p_body, ''));
  if char_length(v_body) not between 1 and 1000 then raise exception 'body_length' using errcode = '22023'; end if;
  -- privacy: no emails or phone numbers in public rooms
  if v_body ~* '[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}'
     or regexp_replace(translate(v_body, '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789'), '[\s\-().]', '', 'g') ~ '\+?[0-9]{9,}' then
    raise exception 'private_info' using errcode = '22023';
  end if;
  -- rate limit: 3 seconds between messages, at most 8 per minute
  select max(created_at) into v_last from public.community_messages where user_id = uid;
  if v_last > now() - interval '3 seconds'
     or (select count(*) from public.community_messages where user_id = uid and created_at > now() - interval '1 minute') >= 8 then
    raise exception 'rate_limited' using errcode = '22023';
  end if;
  if p_reply_to is not null and not exists (
      select 1 from public.community_messages where id = p_reply_to and room_id = p_room_id
        and deleted_at is null and hidden_at is null) then
    p_reply_to := null;
  end if;
  insert into public.community_messages (room_id, user_id, body, reply_to)
  values (p_room_id, uid, v_body, p_reply_to) returning id into v_id;
  return v_id;
end $$;
revoke all on function public.community_post(uuid, text, uuid) from public, anon;
grant execute on function public.community_post(uuid, text, uuid) to authenticated;

-- Delete my own message (moderators can delete any). Soft delete: the text is erased.
create or replace function public.community_delete_message(p_message_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  update public.community_messages set body = '', deleted_at = now()
  where id = p_message_id and deleted_at is null
    and (user_id = uid or exists (select 1 from public.community_moderators where user_id = uid));
  if not found then raise exception 'not_allowed' using errcode = '42501'; end if;
end $$;
revoke all on function public.community_delete_message(uuid) from public, anon;
grant execute on function public.community_delete_message(uuid) to authenticated;

-- Internal: can the caller see this message (same space, visible, not own when p_not_own)?
create or replace function public._community_visible_message(p_message_id uuid, p_uid uuid)
returns public.community_messages language sql stable security definer set search_path = '' as $$
  select msg.* from public.community_messages msg
  join public.community_rooms r on r.id = msg.room_id
  join public.community_members me on me.user_id = p_uid and me.status = 'active'
   and (me.space = r.space or exists (select 1 from public.community_moderators mo where mo.user_id = p_uid))
  where msg.id = p_message_id and msg.deleted_at is null and msg.hidden_at is null
$$;
revoke all on function public._community_visible_message(uuid, uuid) from public, anon, authenticated;

-- Encourage a message ("dua" = بارك الله فيك / "support" = معاكِ). Toggles. Returns the new state.
create or replace function public.community_toggle_reaction(p_message_id uuid, p_kind text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); msg public.community_messages;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  if p_kind not in ('dua','support') then raise exception 'bad_kind' using errcode = '22023'; end if;
  msg := public._community_visible_message(p_message_id, uid);
  if msg.id is null then raise exception 'not_found' using errcode = '42501'; end if;
  if msg.user_id = uid then raise exception 'own_message' using errcode = '22023'; end if;
  delete from public.community_reactions where message_id = p_message_id and user_id = uid and kind = p_kind;
  if found then return false; end if;
  insert into public.community_reactions (message_id, user_id, kind) values (p_message_id, uid, p_kind);
  return true;
end $$;
revoke all on function public.community_toggle_reaction(uuid, text) from public, anon;
grant execute on function public.community_toggle_reaction(uuid, text) to authenticated;

-- Report a message. 3 open reports from different people hide it until a moderator reviews it.
create or replace function public.community_report(p_message_id uuid, p_reason text, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); msg public.community_messages;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  msg := public._community_visible_message(p_message_id, uid);
  if msg.id is null then raise exception 'not_found' using errcode = '42501'; end if;
  if msg.user_id = uid then raise exception 'own_message' using errcode = '22023'; end if;
  if (select count(*) from public.community_reports where reporter_id = uid and created_at > now() - interval '1 day') >= 20 then
    raise exception 'rate_limited' using errcode = '22023';
  end if;
  insert into public.community_reports (message_id, reporter_id, reason, note)
  values (p_message_id, uid, p_reason, nullif(left(btrim(coalesce(p_note, '')), 300), ''))
  on conflict (message_id, reporter_id) do nothing;
  if (select count(*) from public.community_reports where message_id = p_message_id and resolved_at is null) >= 3 then
    update public.community_messages set hidden_at = now(), hidden_reason = 'auto_reports'
    where id = p_message_id and hidden_at is null;
  end if;
end $$;
revoke all on function public.community_report(uuid, text, text) from public, anon;
grant execute on function public.community_report(uuid, text, text) to authenticated;

create or replace function public.community_block(p_user_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  if p_user_id = uid then raise exception 'self' using errcode = '22023'; end if;
  if not exists (select 1 from public.community_members a join public.community_members b
                   on a.space = b.space or b.role = 'moderator'
                   or exists (select 1 from public.community_moderators mo where mo.user_id = uid)
                 where a.user_id = uid and b.user_id = p_user_id) then
    raise exception 'not_found' using errcode = '42501';
  end if;
  insert into public.community_blocks (blocker_id, blocked_id) values (uid, p_user_id) on conflict do nothing;
end $$;
revoke all on function public.community_block(uuid) from public, anon;
grant execute on function public.community_block(uuid) to authenticated;

create or replace function public.community_unblock(p_user_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  delete from public.community_blocks where blocker_id = auth.uid() and blocked_id = p_user_id;
end $$;
revoke all on function public.community_unblock(uuid) from public, anon;
grant execute on function public.community_unblock(uuid) to authenticated;

-- 6) Moderation -----------------------------------------------------------------
-- Queue: messages with open reports or auto-hidden, from every space (the moderator reviews
-- reported content only; she does not browse the other space's rooms).
create or replace function public.community_mod_queue()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.community_moderators where user_id = auth.uid()) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(q order by q.last_report desc) from (
      select msg.id, msg.body, msg.created_at, msg.hidden_at, msg.hidden_reason, msg.deleted_at,
             r.space, r.title as room_title,
             a.user_id as author_id, a.display_name as author_name, a.user_code as author_code,
             a.muted_until as author_muted_until, a.status as author_status,
             count(rep.id) as report_count,
             jsonb_agg(jsonb_build_object('reason', rep.reason, 'note', rep.note, 'at', rep.created_at)
                       order by rep.created_at) as reports,
             max(rep.created_at) as last_report
      from public.community_reports rep
      join public.community_messages msg on msg.id = rep.message_id
      join public.community_rooms r on r.id = msg.room_id
      join public.community_members a on a.user_id = msg.user_id
      where rep.resolved_at is null
      group by msg.id, r.space, r.title, a.user_id
    ) q), '[]'::jsonb);
end $$;
revoke all on function public.community_mod_queue() from public, anon;
grant execute on function public.community_mod_queue() to authenticated;

-- p_action: 'dismiss' (keep the message visible), 'remove' (erase it), 'restore' (unhide).
-- p_mute_hours > 0 mutes the author; p_ban bans the author from the community.
create or replace function public.community_mod_action(p_message_id uuid, p_action text,
                                                       p_mute_hours integer default null, p_ban boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); v_author uuid;
begin
  if not exists (select 1 from public.community_moderators where user_id = uid) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if p_action not in ('dismiss','remove','restore') then raise exception 'bad_action' using errcode = '22023'; end if;
  select user_id into v_author from public.community_messages where id = p_message_id;
  if v_author is null then raise exception 'not_found' using errcode = '22023'; end if;
  if p_action = 'remove' then
    update public.community_messages set body = '', deleted_at = coalesce(deleted_at, now()),
           hidden_at = coalesce(hidden_at, now()), hidden_reason = 'moderator' where id = p_message_id;
  else
    update public.community_messages set hidden_at = null, hidden_reason = null where id = p_message_id;
  end if;
  update public.community_reports set resolved_at = now(), resolved_by = uid,
         resolution = case p_action when 'remove' then 'removed' when 'restore' then 'restored' else 'dismissed' end
  where message_id = p_message_id and resolved_at is null;
  if coalesce(p_mute_hours, 0) > 0 then
    update public.community_members set muted_until = now() + make_interval(hours => least(p_mute_hours, 24 * 30))
    where user_id = v_author;
  end if;
  if p_ban then
    update public.community_members set status = 'banned' where user_id = v_author
      and not exists (select 1 from public.community_moderators where user_id = v_author);
  end if;
end $$;
revoke all on function public.community_mod_action(uuid, text, integer, boolean) from public, anon;
grant execute on function public.community_mod_action(uuid, text, integer, boolean) to authenticated;

-- Keep community_members.role in step with community_moderators (add/remove a moderator).
create or replace function public.community_sync_moderator_role()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    update public.community_members set role = 'member' where user_id = old.user_id;
    return old;
  end if;
  update public.community_members set role = 'moderator' where user_id = new.user_id;
  return new;
end $$;
revoke all on function public.community_sync_moderator_role() from public, anon, authenticated;
drop trigger if exists community_sync_moderator_role on public.community_moderators;
create trigger community_sync_moderator_role after insert or delete on public.community_moderators
  for each row execute function public.community_sync_moderator_role();
update public.community_members m set role = 'moderator'
  where exists (select 1 from public.community_moderators mo where mo.user_id = m.user_id) and m.role <> 'moderator';

-- 7) Rooms seed (both spaces get the same rooms) -----------------------------------
insert into public.community_rooms (space, slug, kind, title, description, display_order)
select s.space, x.slug, x.kind, x.title::jsonb, x.description::jsonb, x.ord
from (values ('women'), ('men')) s(space)
cross join (values
  ('companions', 'general', '{"ar":"رفقاء الرحلة","en":"Companions on the journey"}',
   '{"ar":"مساحة عامة للتعارف والتشجيع ومشاركة الخطوات الصغيرة.","en":"A shared space to meet, encourage and share small steps."}', 1),
  ('daily-challenge', 'challenge', '{"ar":"تحدي اليوم","en":"Today''s challenge"}',
   '{"ar":"احكوا عن تحدي النهارده: إيه اللي ساعدكم وإيه اللي صعب عليكم.","en":"Talk about today''s challenge: what helped and what was hard."}', 2)
) x(slug, kind, title, description, ord)
on conflict (space, slug) do update set title = excluded.title, description = excluded.description,
  display_order = excluded.display_order, kind = excluded.kind;

insert into public.community_rooms (space, slug, kind, pillar_id, title, display_order)
select s.space, lower(p.code), 'pillar', p.id, p.title, 10 + p.display_order
from (values ('women'), ('men')) s(space)
cross join public.pillars p
on conflict (space, slug) do update set pillar_id = excluded.pillar_id, title = excluded.title,
  display_order = excluded.display_order;

-- 8) Realtime: new and changed messages are pushed to subscribers (RLS applies) -------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'community_messages') then
    alter publication supabase_realtime add table public.community_messages;
  end if;
end $$;

-- 9) Personal notes chat ("message yourself"). Strictly private: owner-only RLS, never
--    readable by anyone else, moderators included. Separate from the journal on purpose:
--    quick notes and links, not reflections.
create table if not exists public.user_self_notes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  body       text not null check (char_length(btrim(body)) between 1 and 4000),
  pinned     boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists user_self_notes_user_idx on public.user_self_notes(user_id, created_at desc);
alter table public.user_self_notes enable row level security;
revoke all on public.user_self_notes from public, anon, authenticated;
drop policy if exists user_self_notes_owner on public.user_self_notes;
create policy user_self_notes_owner on public.user_self_notes for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, delete on public.user_self_notes to authenticated;
grant insert (body, pinned), update (body, pinned) on public.user_self_notes to authenticated;

create or replace function public.user_self_notes_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if (select count(*) from public.user_self_notes where user_id = auth.uid()) >= 5000 then
      raise exception 'notes_limit' using errcode = '22023';
    end if;
    new.user_id := auth.uid(); new.created_at := now();
  else
    new.user_id := old.user_id; new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end $$;
revoke all on function public.user_self_notes_guard() from public, anon, authenticated;
drop trigger if exists user_self_notes_guard on public.user_self_notes;
create trigger user_self_notes_guard before insert or update on public.user_self_notes
  for each row execute function public.user_self_notes_guard();

commit;
