-- Adult Self 033: let people use the site before confirming their email, and confirm later.
-- When Supabase "Confirm email" is OFF, auth.users.email_confirmed_at is set at sign-up and
-- proves nothing, so we keep our own flag: user_profiles.email_verified_at.
-- It is set only by mark_my_email_verified(), and only when the current session came from an
-- email link (magic link / OTP / recovery / invite), or a real confirmation email was confirmed.
-- Clients can read the column but never write it (no column grant).
begin;
alter table public.user_profiles add column if not exists email_verified_at timestamptz;

-- Everyone who exists today confirmed under the old "Confirm email = ON" flow.
insert into public.user_profiles (user_id, email_verified_at)
select u.id, u.email_confirmed_at from auth.users u
where u.email_confirmed_at is not null
on conflict (user_id) do update set email_verified_at = coalesce(public.user_profiles.email_verified_at, excluded.email_verified_at);

create or replace function public.mark_my_email_verified()
returns timestamptz
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_ok boolean := false;
  v_at timestamptz;
begin
  if v_uid is null then
    return null;
  end if;
  select email_verified_at into v_at from public.user_profiles where user_id = v_uid;
  if v_at is not null then
    return v_at;
  end if;
  -- Session opened from an email link proves the person controls the inbox.
  select exists (
    select 1 from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) a
    where a ->> 'method' in ('otp', 'magiclink', 'recovery', 'invite', 'email/signup')
  ) into v_ok;
  -- Or a confirmation email was really sent and then confirmed.
  if not v_ok then
    select (u.confirmation_sent_at is not null and u.email_confirmed_at is not null)
      into v_ok from auth.users u where u.id = v_uid;
  end if;
  if not coalesce(v_ok, false) then
    return null;
  end if;
  insert into public.user_profiles (user_id, email_verified_at) values (v_uid, now())
  on conflict (user_id) do update set email_verified_at = now()
  returning email_verified_at into v_at;
  return v_at;
end;
$$;
revoke all on function public.mark_my_email_verified() from public, anon;
grant execute on function public.mark_my_email_verified() to authenticated;
commit;
