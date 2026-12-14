-- Adult Self 008: richer profile, permanent user code, avatars, account deletion, task reschedule
-- Tested on the dev project first. Safe to re-run.
begin;

-- 1) Profile fields --------------------------------------------------------
alter table public.user_profiles
  add column if not exists full_name text,
  add column if not exists bio text,
  add column if not exists country_code text,
  add column if not exists gender text,
  add column if not exists personal_goal text,
  add column if not exists avatar_path text,
  add column if not exists user_code text;

alter table public.user_profiles drop constraint if exists user_profiles_full_name_len;
alter table public.user_profiles add constraint user_profiles_full_name_len check (full_name is null or char_length(full_name) <= 80);
alter table public.user_profiles drop constraint if exists user_profiles_bio_len;
alter table public.user_profiles add constraint user_profiles_bio_len check (bio is null or char_length(bio) <= 300);
alter table public.user_profiles drop constraint if exists user_profiles_country_code_fmt;
alter table public.user_profiles add constraint user_profiles_country_code_fmt check (country_code is null or country_code ~ '^[A-Z]{2}$');
alter table public.user_profiles drop constraint if exists user_profiles_gender_val;
alter table public.user_profiles add constraint user_profiles_gender_val check (gender is null or gender in ('female','male','prefer_not_to_say'));
alter table public.user_profiles drop constraint if exists user_profiles_goal_len;
alter table public.user_profiles add constraint user_profiles_goal_len check (personal_goal is null or char_length(personal_goal) <= 200);
alter table public.user_profiles drop constraint if exists user_profiles_avatar_path_own;
alter table public.user_profiles add constraint user_profiles_avatar_path_own check (avatar_path is null or (char_length(avatar_path) <= 300 and avatar_path like user_id::text || '/%'));
create unique index if not exists user_profiles_user_code_key on public.user_profiles(user_code);

-- 2) Permanent user code (server-generated, never editable) -----------------
create or replace function public.generate_user_code()
returns text language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  b bytea; code text; i int;
begin
  loop
    b := extensions.gen_random_bytes(8);
    code := 'AS-';
    for i in 0..7 loop
      code := code || substr(alphabet, (get_byte(b, i) % 32) + 1, 1);
    end loop;
    exit when not exists (select 1 from public.user_profiles where user_code = code);
  end loop;
  return code;
end $$;
revoke all on function public.generate_user_code() from public, anon, authenticated;

create or replace function public.user_profiles_protect_code()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.user_code := public.generate_user_code();
    new.created_at := now();
  else
    new.user_code := coalesce(old.user_code, public.generate_user_code());
    new.user_id := old.user_id;
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end $$;
revoke all on function public.user_profiles_protect_code() from public, anon, authenticated;

drop trigger if exists user_profiles_protect_code on public.user_profiles;
create trigger user_profiles_protect_code before insert or update on public.user_profiles
  for each row execute function public.user_profiles_protect_code();

update public.user_profiles set user_code = public.generate_user_code() where user_code is null;
alter table public.user_profiles alter column user_code set not null;

-- Column-level grants: users can never write user_code or created_at.
-- user_id and updated_at stay writable so the v0.8.6 client upsert keeps working;
-- the trigger above ignores both values (user_id is pinned, updated_at = now()).
revoke insert, update on public.user_profiles from authenticated;
grant insert (user_id, display_name, birth_date, full_name, bio, country_code, gender, personal_goal, avatar_path, updated_at)
  on public.user_profiles to authenticated;
grant update (user_id, display_name, birth_date, full_name, bio, country_code, gender, personal_goal, avatar_path, updated_at)
  on public.user_profiles to authenticated;
grant select on public.user_profiles to authenticated;

-- Make sure the signed-in user has a profile row (and therefore a code)
create or replace function public.ensure_my_profile()
returns public.user_profiles language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); r public.user_profiles;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  insert into public.user_profiles(user_id) values (uid) on conflict (user_id) do nothing;
  select * into r from public.user_profiles where user_id = uid;
  return r;
end $$;
revoke all on function public.ensure_my_profile() from public, anon;
grant execute on function public.ensure_my_profile() to authenticated;

-- 3) Avatars bucket: private, one folder per user ---------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists avatars_select_own on storage.objects;
create policy avatars_select_own on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists avatars_insert_own on storage.objects;
create policy avatars_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists avatars_update_own on storage.objects;
create policy avatars_update_own on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists avatars_delete_own on storage.objects;
create policy avatars_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- 4) Reschedule any own task (personal or curriculum) ----------------------
create or replace function public.reschedule_my_task(p_task_id uuid, p_date date)
returns public.user_task_instances language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); r public.user_task_instances;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  if p_date is not null and p_date < current_date - 1 then
    raise exception 'date in the past' using errcode = '22023';
  end if;
  update public.user_task_instances
     set scheduled_date = p_date,
         status = case when p_date is null then 'unscheduled'::public.task_status else 'rescheduled'::public.task_status end
   where id = p_task_id and user_id = uid and deleted_at is null and status <> 'completed'
  returning * into r;
  if r.id is null then raise exception 'task not found' using errcode = 'P0002'; end if;
  return r;
end $$;
revoke all on function public.reschedule_my_task(uuid, date) from public, anon;
grant execute on function public.reschedule_my_task(uuid, date) to authenticated;

-- 5) Delete my account (client removes avatar files via Storage API first) --
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  delete from auth.users where id = uid;  -- all user_* rows cascade
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

commit;
