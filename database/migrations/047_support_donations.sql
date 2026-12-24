-- Adult Self 047: voluntary support "ادعم Adult Self" (any amount -> "داعم" badge).
-- Manual transfer (InstaPay / Vodafone Cash) that the site admin confirms. No AI, no subscription here;
-- those stay in draft PR 38, which builds on these same tables (all statements are idempotent).
begin;

create table if not exists public.billing_orders (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  kind         text not null check (kind in ('subscription','gift','support','pay_it_forward')),
  plan_code    text,
  amount_egp   integer not null check (amount_egp > 0),
  discount_pct integer not null default 0 check (discount_pct between 0 and 100),
  status       text not null default 'pending' check (status in ('pending','paid','cancelled')),
  provider     text not null default 'manual' check (provider in ('manual','paymob')),
  provider_ref text,
  payer_note   text check (char_length(payer_note) <= 300),
  created_at   timestamptz not null default now(),
  paid_at      timestamptz
);
alter table public.billing_orders add column if not exists payer_note text check (char_length(payer_note) <= 300);
create index if not exists billing_orders_user_idx on public.billing_orders(user_id, created_at desc);
create index if not exists billing_orders_status_idx on public.billing_orders(status, created_at desc);

create table if not exists public.supporters (
  user_id uuid primary key references auth.users(id) on delete cascade,
  since   timestamptz not null default now()
);

create table if not exists public.billing_settings (
  id            boolean primary key default true check (id),
  instapay      text check (char_length(instapay) <= 100),
  vodafone_cash text check (char_length(vodafone_cash) <= 30),
  note          text check (char_length(note) <= 500),
  updated_at    timestamptz not null default now()
);
insert into public.billing_settings(id) values (true) on conflict do nothing;

alter table public.billing_orders enable row level security;
alter table public.supporters enable row level security;
alter table public.billing_settings enable row level security;
revoke all on public.billing_orders, public.supporters, public.billing_settings from public, anon, authenticated;
grant select on public.supporters, public.billing_settings to authenticated;
drop policy if exists supporters_read on public.supporters;
create policy supporters_read on public.supporters for select to authenticated using (true);
drop policy if exists billing_settings_read on public.billing_settings;
create policy billing_settings_read on public.billing_settings for select to authenticated using (true);
-- billing_orders: no policy; owner and admin read it through the functions below.

create or replace function public.support_my_status()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'supporter', exists (select 1 from public.supporters where user_id = auth.uid()),
    'orders', coalesce((select jsonb_agg(x order by x.created_at desc) from (
      select id, amount_egp, status, payer_note, created_at, paid_at from public.billing_orders
      where user_id = auth.uid() and kind = 'support' order by created_at desc limit 10) x), '[]'::jsonb))
$$;

create or replace function public.support_create_order(p_amount integer)
returns uuid language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); oid uuid;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if p_amount is null or p_amount < 1 or p_amount > 100000 then raise exception 'bad_amount' using errcode = '22023'; end if;
  if not exists (select 1 from public.billing_settings where instapay is not null or vodafone_cash is not null) then
    raise exception 'not_open' using errcode = '22023';
  end if;
  if (select count(*) from public.billing_orders where user_id = uid and status = 'pending') >= 5 then
    raise exception 'too_many_pending' using errcode = '22023';
  end if;
  insert into public.billing_orders(user_id, kind, amount_egp) values (uid, 'support', p_amount) returning id into oid;
  return oid;
end $$;

create or replace function public.billing_cancel_order(p_order uuid)
returns void language sql security definer set search_path = '' as $$
  update public.billing_orders set status = 'cancelled' where id = p_order and user_id = auth.uid() and status = 'pending'
$$;

create or replace function public.billing_set_order_note(p_order uuid, p_note text)
returns void language sql security definer set search_path = '' as $$
  update public.billing_orders set payer_note = left(trim(p_note), 300)
  where id = p_order and user_id = auth.uid() and status = 'pending'
$$;

create or replace function public.admin_billing_orders(p_status text default 'pending', p_limit integer default 100)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public._is_app_admin(auth.uid()) then raise exception 'not_allowed' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(x order by x.created_at desc) from (
    select o.id, o.kind, o.plan_code, o.amount_egp, o.discount_pct, o.status, o.created_at, o.paid_at, o.payer_note,
           p.display_name, p.user_code, u.email
    from public.billing_orders o join auth.users u on u.id = o.user_id
    left join public.user_profiles p on p.user_id = o.user_id
    where p_status is null or o.status = p_status
    order by o.created_at desc limit least(greatest(coalesce(p_limit, 100), 1), 500)) x), '[]'::jsonb);
end $$;

-- Support-only fulfilment for now; PR 38 replaces this with the full version.
create or replace function public.admin_billing_set_order(p_order uuid, p_action text)
returns void language plpgsql security definer set search_path = '' as $$
declare o public.billing_orders;
begin
  if not public._is_app_admin(auth.uid()) then raise exception 'not_allowed' using errcode = '42501'; end if;
  select * into o from public.billing_orders where id = p_order for update;
  if not found or o.status <> 'pending' then raise exception 'order_not_pending' using errcode = '22023'; end if;
  if p_action = 'paid' then
    if o.kind <> 'support' then raise exception 'kind_not_open' using errcode = '22023'; end if;
    update public.billing_orders set status = 'paid', paid_at = now(), provider_ref = 'manual' where id = o.id;
    insert into public.supporters(user_id) values (o.user_id) on conflict do nothing;
  elsif p_action = 'cancel' then
    update public.billing_orders set status = 'cancelled' where id = o.id;
  else raise exception 'bad_action' using errcode = '22023'; end if;
end $$;

create or replace function public.admin_billing_settings(p_instapay text, p_vodafone_cash text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public._is_app_admin(auth.uid()) then raise exception 'not_allowed' using errcode = '42501'; end if;
  update public.billing_settings set instapay = nullif(trim(p_instapay), ''), vodafone_cash = nullif(trim(p_vodafone_cash), ''),
    note = nullif(trim(p_note), ''), updated_at = now() where id;
end $$;

do $$ declare f text; begin
  foreach f in array array['support_my_status()','support_create_order(integer)','billing_cancel_order(uuid)',
    'billing_set_order_note(uuid,text)','admin_billing_orders(text,integer)','admin_billing_set_order(uuid,text)',
    'admin_billing_settings(text,text,text)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;

commit;
