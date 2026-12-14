-- Tests for 011_daily_challenges. Runs inside a transaction and rolls back.
-- Needs 010 + 011 + 012 applied. Creates two throwaway users, publishes the
-- library inside the transaction only, and checks: daily assignment is stable,
-- swap/manual pick, skip without penalty, 5 points once per day, no repeats,
-- RLS isolation, anon denied, date guard, drafts invisible.
begin;

insert into auth.users(id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'dc-test-a@example.invalid'),
  ('00000000-0000-4000-8000-0000000000b2', 'dc-test-b@example.invalid');

create temp table _ctx(d date);
insert into _ctx values ((now() at time zone 'utc')::date);
grant select on _ctx to authenticated, anon;

-- Helpers to switch identity.
create or replace function pg_temp.as_user(u uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', u::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

-- 1) Nothing published -> null, and a draft cannot be picked manually.
update public.daily_challenges set status = 'draft';
select pg_temp.as_user('00000000-0000-4000-8000-0000000000a1');
do $$ begin
  assert public.get_my_daily_challenge((select d from _ctx)) is null, 'expected null with no published challenges';
  assert (select count(*) from public.daily_challenges) = 0, 'drafts must be invisible';
  begin
    perform public.swap_my_daily_challenge((select d from _ctx), 'DC-SPR-001');
    assert false, 'manual pick of a draft must fail';
  exception when sqlstate '22023' then null; end;
end $$;
reset role;

-- 2) Publish and assign.
update public.daily_challenges set status = 'published';
select pg_temp.as_user('00000000-0000-4000-8000-0000000000a1');
do $$
declare d date := (select d from _ctx); a jsonb; b jsonb; s jsonb; m jsonb; c jsonb; c2 jsonb;
begin
  a := public.get_my_daily_challenge(d);
  assert a->>'status' = 'assigned' and a->>'selection_source' = 'auto', 'auto assign';
  b := public.get_my_daily_challenge(d);
  assert a->'challenge'->>'id' = b->'challenge'->>'id', 'same challenge on reload';

  s := public.swap_my_daily_challenge(d);
  assert s->'challenge'->>'id' <> a->'challenge'->>'id', 'swap gives another challenge';
  assert s->>'selection_source' = 'swap' and (s->>'swaps')::int = 1, 'swap recorded';

  m := public.swap_my_daily_challenge(d, 'DC-FIN-004');
  assert m->'challenge'->>'code' = 'DC-FIN-004' and m->>'selection_source' = 'manual', 'manual pick';

  s := public.swap_my_daily_challenge(d, null, 'LRN');
  assert s->'challenge'->>'domain_code' = 'LRN', 'swap within domain';

  s := public.skip_my_daily_challenge(d);
  assert s->>'status' = 'skipped', 'skip';
  assert (select coalesce(sum(points), 0) from public.user_points_ledger) = 0, 'skip costs and gives nothing';

  c := public.complete_my_daily_challenge(d, '  ');
  assert c->>'status' = 'completed' and (c->>'newly_awarded')::boolean, 'complete awards';
  assert c->>'reflection' is null, 'blank reflection stored as null';
  c2 := public.complete_my_daily_challenge(d, 'second tap');
  assert not (c2->>'newly_awarded')::boolean, 'no double award';
  assert (select sum(points) from public.user_points_ledger where source = 'daily_challenge') = 5, 'exactly 5 points';

  begin
    perform public.swap_my_daily_challenge(d);
    assert false, 'swap after completion must fail';
  exception when sqlstate '22023' then null; end;

  c := public.save_my_challenge_reflection(d, 'I noticed I rush.');
  assert c->>'reflection' = 'I noticed I rush.', 'reflection saved';
  assert (public.get_my_points_summary(d)->>'today')::int = 5, 'summary shows 5';

  begin
    perform public.get_my_daily_challenge(d + 5);
    assert false, 'date guard';
  exception when sqlstate '22023' then null; end;

  begin
    insert into public.user_daily_challenges(user_id, local_date, challenge_id, selection_source)
    values (auth.uid(), d - 1, (a->'challenge'->>'id')::uuid, 'auto');
    assert false, 'direct insert must be denied';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- 3) RLS: user B sees nothing of A.
select pg_temp.as_user('00000000-0000-4000-8000-0000000000b2');
do $$ begin
  assert (select count(*) from public.user_daily_challenges) = 0, 'B sees no rows of A';
  assert (select count(*) from public.user_challenge_history) = 0, 'B sees no history of A';
  assert (select count(*) from public.user_points_ledger) = 0, 'B sees no points of A';
end $$;
reset role;

-- 4) anon is denied.
set local role anon;
do $$ begin
  begin
    perform public.get_my_daily_challenge((now() at time zone 'utc')::date);
    assert false, 'anon must be denied';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- 5) Variety: up to 60 simulated days for user B -> no repeats, no same domain two days running.
do $$
declare u uuid := '00000000-0000-4000-8000-0000000000b2'; d0 date := (now() at time zone 'utc')::date - 70; i int; cid uuid;
  n int := least(60, (select count(*) * 3 / 4 from public.daily_challenges where status = 'published'));
begin
  for i in 0..n - 1 loop
    cid := public._pick_challenge(u, d0 + i, null, null, null);
    insert into public.user_daily_challenges(user_id, local_date, challenge_id, selection_source) values (u, d0 + i, cid, 'auto');
    insert into public.user_challenge_history(user_id, challenge_id, local_date) values (u, cid, d0 + i);
  end loop;
  assert (select count(distinct challenge_id) from public.user_daily_challenges where user_id = u) = n, 'no repeats';
  assert not exists (
    select 1 from public.user_daily_challenges x
      join public.user_daily_challenges y on y.user_id = x.user_id and y.local_date = x.local_date + 1
      join public.daily_challenges cx on cx.id = x.challenge_id
      join public.daily_challenges cy on cy.id = y.challenge_id
     where x.user_id = u and cx.domain_code = cy.domain_code), 'domain changes day to day';
end $$;

-- 6) Preferences: only chosen domains are auto-picked.
insert into public.user_challenge_preferences(user_id, domains) values ('00000000-0000-4000-8000-0000000000a1', '{BOD,EMO}');
do $$
declare i int; cid uuid; dom text;
begin
  for i in 1..10 loop
    cid := public._pick_challenge('00000000-0000-4000-8000-0000000000a1', (now() at time zone 'utc')::date + 1, null, null, null);
    select domain_code into dom from public.daily_challenges where id = cid;
    assert dom in ('BOD','EMO'), 'preference respected';
  end loop;
end $$;

select 'all daily challenge tests passed' as result;
rollback;
