-- Adult Self 047: AI subscription, free trial, gifts, invite discount, donations ("ادعم Adult Self"),
-- pay-it-forward waiting list, and the daily AI message cap.
--
-- Payments are in MANUAL mode for now: a user creates an order (status 'pending'), and a site admin
-- marks it paid from the admin dashboard after the money arrives. When Paymob is connected later, its
-- webhook (an edge function with the service role) will call public._billing_fulfil_order() instead.
--
-- Free forever (never gated here): lessons, صحبة القرآن والسنة, journal, habits, tasks, raw data export.
-- Paid: AI companion (and later the weekly AI report, designed PDFs, certificates, extra themes).
-- A support donation NEVER unlocks AI. A pay-it-forward donation must cover a full plan price.
-- All tables are owner-only or admin-only; every write goes through SECURITY DEFINER functions.
begin;

-- Plans (EGP). m12 is the "yearly" plan: its built-in discount and the invite discount don't stack.
create table if not exists public.billing_plans (
  code       text primary key,
  months     integer not null check (months > 0),
  price_egp  integer not null check (price_egp > 0),
  sort_order integer not null default 0
);
alter table public.billing_plans enable row level security;
revoke all on public.billing_plans from public, anon, authenticated;
grant select on public.billing_plans to anon, authenticated;
drop policy if exists billing_plans_read on public.billing_plans;
create policy billing_plans_read on public.billing_plans for select to anon, authenticated using (true);
insert into public.billing_plans (code, months, price_egp, sort_order) values
  ('m1', 1, 149, 1), ('m3', 3, 399, 2), ('m6', 6, 749, 3), ('m12', 12, 1349, 4)
on conflict (code) do update set months = excluded.months, price_egp = excluded.price_egp, sort_order = excluded.sort_order;

-- Every period of AI access a user has (trial, purchase, gift, pay-it-forward, admin grant).
create table if not exists public.ai_access_periods (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  source     text not null check (source in ('trial','purchase','gift','pay_it_forward','admin')),
  plan_code  text references public.billing_plans(code),
  starts_at  timestamptz not null,
  ends_at    timestamptz not null check (ends_at > starts_at),
  order_id   uuid,
  created_at timestamptz not null default now()
);
create index if not exists ai_access_periods_user_idx on public.ai_access_periods(user_id, ends_at desc);
create unique index if not exists ai_access_one_trial on public.ai_access_periods(user_id) where source = 'trial';

-- Orders: subscription for me, a gift, a support donation, or a pay-it-forward donation.
create table if not exists public.billing_orders (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  kind         text not null check (kind in ('subscription','gift','support','pay_it_forward')),
  plan_code    text references public.billing_plans(code),
  amount_egp   integer not null check (amount_egp > 0),
  discount_pct integer not null default 0 check (discount_pct between 0 and 100),
  status       text not null default 'pending' check (status in ('pending','paid','cancelled')),
  provider     text not null default 'manual' check (provider in ('manual','paymob')),
  provider_ref text,
  created_at   timestamptz not null default now(),
  paid_at      timestamptz,
  check (kind = 'support' or plan_code is not null)
);
create index if not exists billing_orders_user_idx on public.billing_orders(user_id, created_at desc);
create index if not exists billing_orders_status_idx on public.billing_orders(status, created_at desc);

create table if not exists public.gift_codes (
  code        text primary key,
  plan_code   text not null references public.billing_plans(code),
  order_id    uuid not null unique references public.billing_orders(id) on delete cascade,
  bought_by   uuid not null references auth.users(id) on delete cascade,
  redeemed_by uuid references auth.users(id) on delete set null,
  redeemed_at timestamptz,
  created_at  timestamptz not null default now()
);

-- Invites: one row per invited user (an account can be invited only once).
create table if not exists public.referrals (
  invitee_id uuid primary key references auth.users(id) on delete cascade,
  inviter_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (invitee_id <> inviter_id)
);
create index if not exists referrals_inviter_idx on public.referrals(inviter_id);

-- Supporters ("داعم" badge). Only user ids; readable by signed-in users so the badge can show.
create table if not exists public.supporters (
  user_id uuid primary key references auth.users(id) on delete cascade,
  since   timestamptz not null default now()
);

-- Pay-it-forward: donated subscriptions waiting for a person, and people waiting for one.
create table if not exists public.pif_pool (
  id          uuid primary key default gen_random_uuid(),
  plan_code   text not null references public.billing_plans(code),
  order_id    uuid not null unique references public.billing_orders(id) on delete cascade,
  assigned_to uuid references auth.users(id) on delete set null,
  assigned_at timestamptz,
  created_at  timestamptz not null default now()
);
create table if not exists public.pif_waitlist (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  joined_at   timestamptz not null default now(),
  fulfilled_at timestamptz
);

-- AI messages per user per day (Africa/Cairo day). Cap is enforced in _ai_consume().
create table if not exists public.ai_usage_daily (
  user_id uuid not null references auth.users(id) on delete cascade,
  day     date not null,
  used    integer not null default 0,
  primary key (user_id, day)
);

do $$ declare t text; begin
  foreach t in array array['ai_access_periods','billing_orders','gift_codes','referrals','supporters','pif_pool','pif_waitlist','ai_usage_daily'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
  end loop;
end $$;
grant select on public.supporters to authenticated;
drop policy if exists supporters_read on public.supporters;
create policy supporters_read on public.supporters for select to authenticated using (true);
-- Everything else: no policy, read through the functions below only.

-- ---------- helpers (not callable by clients) ----------
create or replace function public._ai_active_until(p_uid uuid)
returns timestamptz language sql stable security definer set search_path = '' as $$
  select max(ends_at) from public.ai_access_periods where user_id = p_uid and starts_at <= now() and ends_at > now()
$$;

create or replace function public._referral_pct(p_uid uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select least(count(*), 5)::integer * 5 from public.referrals where inviter_id = p_uid
$$;

-- Final price for a plan: invite discount (5% each, max 25%). For m12 the larger of the two
-- discounts wins: min(yearly list price, 12 x monthly price minus the invite discount).
create or replace function public._billing_price(p_uid uuid, p_plan text, out price integer, out pct integer)
language plpgsql stable security definer set search_path = '' as $$
declare pl public.billing_plans; m1 integer; r integer := public._referral_pct(p_uid);
begin
  select * into pl from public.billing_plans where code = p_plan;
  if not found then raise exception 'bad_plan' using errcode = '22023'; end if;
  if p_plan = 'm12' then
    select price_egp into m1 from public.billing_plans where code = 'm1';
    price := least(pl.price_egp, round(m1 * 12 * (100 - r) / 100.0)::integer);
    pct := case when price < pl.price_egp then r else 0 end;
  else
    price := round(pl.price_egp * (100 - r) / 100.0)::integer; pct := r;
  end if;
end $$;

-- Adds months of AI after any access the user already has.
create or replace function public._grant_ai(p_uid uuid, p_source text, p_plan text, p_order uuid)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare st timestamptz := greatest(now(), coalesce(public._ai_active_until(p_uid), now())); m integer; en timestamptz;
begin
  select months into m from public.billing_plans where code = p_plan;
  en := st + make_interval(months => m);
  insert into public.ai_access_periods(user_id, source, plan_code, starts_at, ends_at, order_id)
  values (p_uid, p_source, p_plan, st, en, p_order);
  return en;
end $$;

-- Matches free pay-it-forward subscriptions with the oldest people waiting.
create or replace function public._pif_match()
returns integer language plpgsql security definer set search_path = '' as $$
declare p record; w uuid; n integer := 0;
begin
  for p in select * from public.pif_pool where assigned_to is null order by created_at for update skip locked loop
    select user_id into w from public.pif_waitlist where fulfilled_at is null order by joined_at limit 1 for update skip locked;
    exit when w is null;
    perform public._grant_ai(w, 'pay_it_forward', p.plan_code, p.order_id);
    update public.pif_pool set assigned_to = w, assigned_at = now() where id = p.id;
    update public.pif_waitlist set fulfilled_at = now() where user_id = w;
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function public._billing_fulfil_order(p_order uuid, p_provider_ref text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare o public.billing_orders;
begin
  select * into o from public.billing_orders where id = p_order for update;
  if not found then raise exception 'no_order' using errcode = '22023'; end if;
  if o.status = 'paid' then return; end if;
  if o.status <> 'pending' then raise exception 'order_not_pending' using errcode = '22023'; end if;
  update public.billing_orders set status = 'paid', paid_at = now(), provider_ref = coalesce(p_provider_ref, provider_ref) where id = o.id;
  if o.kind = 'subscription' then
    perform public._grant_ai(o.user_id, 'purchase', o.plan_code, o.id);
  elsif o.kind = 'gift' then
    insert into public.gift_codes(code, plan_code, order_id, bought_by)
    values ('GIFT-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)), o.plan_code, o.id, o.user_id);
  elsif o.kind = 'pay_it_forward' then
    insert into public.pif_pool(plan_code, order_id) values (o.plan_code, o.id);
    insert into public.supporters(user_id) values (o.user_id) on conflict do nothing;
    perform public._pif_match();
  else -- support
    insert into public.supporters(user_id) values (o.user_id) on conflict do nothing;
  end if;
end $$;

-- Used by the ai-companion edge function (service role). Checks access and the daily cap, then counts.
create or replace function public._ai_consume(p_uid uuid, p_cap integer default 10)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare d date := (now() at time zone 'Africa/Cairo')::date; u integer;
begin
  if public._ai_active_until(p_uid) is null then return jsonb_build_object('ok', false, 'reason', 'no_access'); end if;
  insert into public.ai_usage_daily(user_id, day, used) values (p_uid, d, 0) on conflict do nothing;
  update public.ai_usage_daily set used = used + 1 where user_id = p_uid and day = d and used < p_cap returning used into u;
  if u is null then return jsonb_build_object('ok', false, 'reason', 'daily_cap', 'cap', p_cap); end if;
  return jsonb_build_object('ok', true, 'used', u, 'cap', p_cap);
end $$;

create or replace function public._ai_refund(p_uid uuid)
returns void language sql security definer set search_path = '' as $$
  update public.ai_usage_daily set used = greatest(used - 1, 0)
  where user_id = p_uid and day = (now() at time zone 'Africa/Cairo')::date
$$;

do $$ declare f text; begin
  foreach f in array array['_ai_active_until(uuid)','_referral_pct(uuid)','_billing_price(uuid,text)','_grant_ai(uuid,text,text,uuid)',
    '_pif_match()','_billing_fulfil_order(uuid,text)','_ai_consume(uuid,integer)','_ai_refund(uuid)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated';
  end loop;
end $$;
grant execute on function public._ai_consume(uuid, integer), public._ai_refund(uuid), public._billing_fulfil_order(uuid, text) to service_role;

-- ---------- user functions ----------
create or replace function public.billing_my_status()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid(); res jsonb;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  select jsonb_build_object(
    'ai_until', public._ai_active_until(uid),
    'ai_source', (select source from public.ai_access_periods where user_id = uid and starts_at <= now() and ends_at > now() order by ends_at desc limit 1),
    'trial_available', not exists (select 1 from public.ai_access_periods where user_id = uid and source = 'trial'),
    'today_used', coalesce((select used from public.ai_usage_daily where user_id = uid and day = (now() at time zone 'Africa/Cairo')::date), 0),
    'daily_cap', 10,
    'invite_code', (select user_code from public.user_profiles where user_id = uid),
    'invites', (select count(*) from public.referrals where inviter_id = uid),
    'invite_pct', public._referral_pct(uid),
    'invited_by_set', exists (select 1 from public.referrals where invitee_id = uid),
    'supporter', exists (select 1 from public.supporters where user_id = uid),
    'plans', (select jsonb_agg(jsonb_build_object('code', p.code, 'months', p.months, 'list', p.price_egp,
               'price', (public._billing_price(uid, p.code)).price, 'pct', (public._billing_price(uid, p.code)).pct) order by p.sort_order)
              from public.billing_plans p),
    'waitlist', (select jsonb_build_object('joined_at', joined_at, 'fulfilled_at', fulfilled_at) from public.pif_waitlist where user_id = uid),
    'pif_waiting', (select count(*) from public.pif_waitlist where fulfilled_at is null),
    'orders', coalesce((select jsonb_agg(x order by x.created_at desc) from (
               select id, kind, plan_code, amount_egp, discount_pct, status, created_at, paid_at, payer_note
               from public.billing_orders where user_id = uid order by created_at desc limit 10) x), '[]'::jsonb),
    'gift_codes', coalesce((select jsonb_agg(jsonb_build_object('code', code, 'plan_code', plan_code, 'redeemed', redeemed_at is not null) order by created_at desc)
               from public.gift_codes where bought_by = uid), '[]'::jsonb)
  ) into res;
  return res;
end $$;

create or replace function public.billing_start_trial()
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); st timestamptz; en timestamptz;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if exists (select 1 from public.ai_access_periods where user_id = uid and source = 'trial') then
    raise exception 'trial_used' using errcode = '22023';
  end if;
  st := greatest(now(), coalesce(public._ai_active_until(uid), now())); en := st + interval '7 days';
  insert into public.ai_access_periods(user_id, source, starts_at, ends_at) values (uid, 'trial', st, en);
  return en;
end $$;

-- kind: subscription | gift (need p_plan) | support (any p_amount >= 1) | pay_it_forward (p_plan; pays the full list price).
create or replace function public.billing_create_order(p_kind text, p_plan text default null, p_amount integer default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); pr record; amt integer; pct integer := 0; oid uuid;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if (select count(*) from public.billing_orders where user_id = uid and status = 'pending') >= 5 then
    raise exception 'too_many_pending' using errcode = '22023';
  end if;
  if p_kind = 'subscription' then
    select * into pr from public._billing_price(uid, p_plan); amt := pr.price; pct := pr.pct;
  elsif p_kind in ('gift','pay_it_forward') then
    select price_egp into amt from public.billing_plans where code = p_plan;
    if amt is null then raise exception 'bad_plan' using errcode = '22023'; end if;
    if p_kind = 'pay_it_forward' and coalesce(p_amount, amt) < amt then raise exception 'below_plan_price' using errcode = '22023'; end if;
    amt := greatest(amt, coalesce(p_amount, amt));
  elsif p_kind = 'support' then
    if p_amount is null or p_amount < 1 or p_amount > 100000 then raise exception 'bad_amount' using errcode = '22023'; end if;
    amt := p_amount; p_plan := null;
  else raise exception 'bad_kind' using errcode = '22023'; end if;
  insert into public.billing_orders(user_id, kind, plan_code, amount_egp, discount_pct)
  values (uid, p_kind, p_plan, amt, pct) returning id into oid;
  return jsonb_build_object('id', oid, 'amount_egp', amt, 'discount_pct', pct, 'status', 'pending', 'provider', 'manual');
end $$;

create or replace function public.billing_cancel_order(p_order uuid)
returns void language sql security definer set search_path = '' as $$
  update public.billing_orders set status = 'cancelled' where id = p_order and user_id = auth.uid() and status = 'pending'
$$;

create or replace function public.billing_redeem_gift(p_code text)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); g public.gift_codes;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  select * into g from public.gift_codes where code = upper(trim(p_code)) for update;
  if not found then raise exception 'bad_code' using errcode = '22023'; end if;
  if g.redeemed_at is not null then raise exception 'code_used' using errcode = '22023'; end if;
  update public.gift_codes set redeemed_by = uid, redeemed_at = now() where code = g.code;
  return public._grant_ai(uid, 'gift', g.plan_code, g.order_id);
end $$;

-- Called once after sign-up with the inviter's user code from the invite link (?ref=CODE).
-- Only for accounts younger than 14 days; an account can be invited once; not by yourself.
create or replace function public.billing_claim_invite(p_code text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); inv uuid;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  select user_id into inv from public.user_profiles where user_code = upper(trim(p_code));
  if inv is null or inv = uid then return false; end if;
  if (select created_at from auth.users where id = uid) < now() - interval '14 days' then return false; end if;
  insert into public.referrals(invitee_id, inviter_id) values (uid, inv) on conflict do nothing;
  return found;
end $$;

create or replace function public.billing_waitlist(p_join boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if p_join then
    insert into public.pif_waitlist(user_id) values (uid) on conflict (user_id) do nothing;
    perform public._pif_match();
  else
    delete from public.pif_waitlist where user_id = uid and fulfilled_at is null;
  end if;
  return (select jsonb_build_object('joined_at', joined_at, 'fulfilled_at', fulfilled_at) from public.pif_waitlist where user_id = uid);
end $$;

-- ---------- admin ----------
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

create or replace function public.admin_billing_set_order(p_order uuid, p_action text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public._is_app_admin(auth.uid()) then raise exception 'not_allowed' using errcode = '42501'; end if;
  if p_action = 'paid' then perform public._billing_fulfil_order(p_order, 'manual');
  elsif p_action = 'cancel' then update public.billing_orders set status = 'cancelled' where id = p_order and status = 'pending';
  else raise exception 'bad_action' using errcode = '22023'; end if;
end $$;

do $$ declare f text; begin
  foreach f in array array['billing_my_status()','billing_start_trial()','billing_create_order(text,text,integer)',
    'billing_cancel_order(uuid)','billing_redeem_gift(text)','billing_claim_invite(text)','billing_waitlist(boolean)',
    'admin_billing_orders(text,integer)','admin_billing_set_order(uuid,text)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;


-- ---------- manual transfer (InstaPay / Vodafone Cash), confirmed by the admin ----------
alter table public.billing_orders add column if not exists payer_note text check (char_length(payer_note) <= 300);
create table if not exists public.billing_settings (
  id          boolean primary key default true check (id),
  instapay    text check (char_length(instapay) <= 100),
  vodafone_cash text check (char_length(vodafone_cash) <= 30),
  note        text check (char_length(note) <= 500),
  updated_at  timestamptz not null default now()
);
insert into public.billing_settings(id) values (true) on conflict do nothing;
alter table public.billing_settings enable row level security;
revoke all on public.billing_settings from public, anon, authenticated;
grant select on public.billing_settings to authenticated;
drop policy if exists billing_settings_read on public.billing_settings;
create policy billing_settings_read on public.billing_settings for select to authenticated using (true);

-- The payer writes how they paid (sender number / InstaPay name / reference) on a pending order.
create or replace function public.billing_set_order_note(p_order uuid, p_note text)
returns void language sql security definer set search_path = '' as $$
  update public.billing_orders set payer_note = left(trim(p_note), 300)
  where id = p_order and user_id = auth.uid() and status = 'pending'
$$;
create or replace function public.admin_billing_settings(p_instapay text, p_vodafone_cash text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public._is_app_admin(auth.uid()) then raise exception 'not_allowed' using errcode = '42501'; end if;
  update public.billing_settings set instapay = nullif(trim(p_instapay), ''), vodafone_cash = nullif(trim(p_vodafone_cash), ''),
    note = nullif(trim(p_note), ''), updated_at = now() where id;
end $$;
revoke all on function public.billing_set_order_note(uuid, text), public.admin_billing_settings(text, text, text) from public, anon;
grant execute on function public.billing_set_order_note(uuid, text), public.admin_billing_settings(text, text, text) to authenticated;

commit;
