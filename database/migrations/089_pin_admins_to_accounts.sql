-- 089: tie each site admin to one account, not only to an e-mail address.
-- email_verified_at stays set when a user changes their e-mail, so an account that
-- took an admin address nobody uses could have counted as a verified admin.
-- Now the account id must match too. To add an admin later:
--   insert into public.app_admins (email, user_id) select lower(email), id from auth.users where email = '...';
alter table public.app_admins add column if not exists user_id uuid references auth.users(id) on delete set null;
update public.app_admins a set user_id = u.id from auth.users u where lower(u.email) = a.email and a.user_id is null;
create index if not exists app_admins_user_id_idx on public.app_admins (user_id);

create or replace function public._is_app_admin(p_uid uuid)
returns boolean language sql stable security definer set search_path to '' as $$
  select exists (
    select 1 from auth.users u
    join public.app_admins a on a.user_id = u.id and a.email = lower(u.email)
    join public.user_profiles p on p.user_id = u.id and p.email_verified_at is not null
    where u.id = p_uid)
$$;
