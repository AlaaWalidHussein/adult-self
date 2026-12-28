-- 080: site updates. The admin writes a short update, and every signed-in user sees it in the
-- bell at the top of the site, unread until they open the bell.
-- Drafts are visible to the admin only. In-site only: no email or push.
begin;

create table if not exists public.site_updates (
  id           uuid primary key default gen_random_uuid(),
  title_ar     text not null check (char_length(title_ar) between 2 and 120),
  body_ar      text not null check (char_length(body_ar) between 2 and 1500),
  title_en     text check (title_en is null or char_length(title_en) <= 120),
  body_en      text check (body_en is null or char_length(body_en) <= 1500),
  page         text check (page is null or page ~ '^[a-z]{2,20}$'),
  status       text not null default 'draft' check (status in ('draft','published','removed')),
  published_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (status <> 'published' or published_at is not null)
);
create index if not exists site_updates_live_idx on public.site_updates (published_at desc) where status = 'published';

-- One row per user: everything published up to seen_at has been seen.
create table if not exists public.site_update_seen (
  user_id uuid primary key references auth.users(id) on delete cascade,
  seen_at timestamptz not null default now()
);

-- Both tables are reached only through the functions below.
alter table public.site_updates enable row level security;
alter table public.site_update_seen enable row level security;
revoke all on public.site_updates from public, anon, authenticated;
revoke all on public.site_update_seen from public, anon, authenticated;

-- The latest 30 updates. Updates older than the account itself are never "unread".
create or replace function public.get_my_site_updates()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid(); v_since timestamptz;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  select greatest(u.created_at, s.seen_at) into v_since
    from auth.users u left join public.site_update_seen s on s.user_id = u.id where u.id = uid;
  return coalesce((select jsonb_agg(x order by x.published_at desc) from (
    select id, title_ar, body_ar, title_en, body_en, page, published_at,
           published_at > v_since as unread
      from public.site_updates where status = 'published'
     order by published_at desc limit 30) x), '[]'::jsonb);
end $$;
revoke all on function public.get_my_site_updates() from public, anon;
grant execute on function public.get_my_site_updates() to authenticated;

-- p_upto is the newest update the user was shown, so one published meanwhile stays unread.
create or replace function public.mark_site_updates_seen(p_upto timestamptz)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if p_upto is null then return; end if;
  insert into public.site_update_seen as s (user_id, seen_at) values (uid, least(p_upto, now()))
  on conflict (user_id) do update set seen_at = greatest(s.seen_at, excluded.seen_at);
end $$;
revoke all on function public.mark_site_updates_seen(timestamptz) from public, anon;
grant execute on function public.mark_site_updates_seen(timestamptz) to authenticated;

-- Admin side. seen_count is a total only; the admin never sees who opened an update.
create or replace function public.admin_list_site_updates()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public._is_app_admin(auth.uid()) then raise exception 'not_allowed' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(x order by (x.status = 'draft') desc, coalesce(x.published_at, x.updated_at) desc) from (
    select n.id, n.title_ar, n.body_ar, n.title_en, n.body_en, n.page, n.status, n.published_at, n.updated_at,
           case when n.status = 'published'
                then (select count(*) from public.site_update_seen s where s.seen_at >= n.published_at) end as seen_count
      from public.site_updates n where n.status <> 'removed'
     order by coalesce(n.published_at, n.updated_at) desc limit 200) x), '[]'::jsonb);
end $$;
revoke all on function public.admin_list_site_updates() from public, anon;
grant execute on function public.admin_list_site_updates() to authenticated;

-- Creates a draft (p_id null) or edits one. Editing a published update fixes its text
-- without making it unread again.
create or replace function public.admin_save_site_update(p_id uuid, p_title_ar text, p_body_ar text,
    p_title_en text default null, p_body_en text default null, p_page text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; t text := trim(coalesce(p_title_ar, '')); b text := trim(coalesce(p_body_ar, ''));
        te text := nullif(trim(coalesce(p_title_en, '')), ''); be text := nullif(trim(coalesce(p_body_en, '')), '');
        pg text := nullif(trim(coalesce(p_page, '')), '');
begin
  if not public._is_app_admin(auth.uid()) then raise exception 'not_allowed' using errcode = '42501'; end if;
  if char_length(t) < 2 or char_length(b) < 2 then raise exception 'text_required' using errcode = '22023'; end if;
  if p_id is null then
    insert into public.site_updates (title_ar, body_ar, title_en, body_en, page) values (t, b, te, be, pg) returning id into v_id;
  else
    update public.site_updates set title_ar = t, body_ar = b, title_en = te, body_en = be, page = pg, updated_at = now()
     where id = p_id and status <> 'removed' returning id into v_id;
    if v_id is null then raise exception 'not_found' using errcode = '22023'; end if;
  end if;
  return v_id;
end $$;
revoke all on function public.admin_save_site_update(uuid, text, text, text, text, text) from public, anon;
grant execute on function public.admin_save_site_update(uuid, text, text, text, text, text) to authenticated;

-- 'publish' sends a draft to everyone; 'remove' hides an update or drops a draft.
create or replace function public.admin_set_site_update(p_id uuid, p_action text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public._is_app_admin(auth.uid()) then raise exception 'not_allowed' using errcode = '42501'; end if;
  if p_action = 'publish' then
    update public.site_updates set status = 'published', published_at = now(), updated_at = now() where id = p_id and status = 'draft';
  elsif p_action = 'remove' then
    update public.site_updates set status = 'removed', updated_at = now() where id = p_id and status <> 'removed';
  else raise exception 'bad_action' using errcode = '22023'; end if;
  if not found then raise exception 'not_found' using errcode = '22023'; end if;
end $$;
revoke all on function public.admin_set_site_update(uuid, text) from public, anon;
grant execute on function public.admin_set_site_update(uuid, text) to authenticated;

commit;
