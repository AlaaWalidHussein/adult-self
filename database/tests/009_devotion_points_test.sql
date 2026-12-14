-- Run on the DEV project only. Creates two throwaway users inside one DO block and
-- ends with raise exception 'ALL_TESTS_PASSED', which rolls everything back.
-- Passed on adult-self-dev 2026-12-14.
do $t$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); r jsonb; n int; s jsonb; d date := (now() at time zone 'utc')::date; failed boolean;
begin
  insert into auth.users(id, aud, role, email, instance_id) values (a,'authenticated','authenticated','t009a@example.test','00000000-0000-0000-0000-000000000000'),(b,'authenticated','authenticated','t009b@example.test','00000000-0000-0000-0000-000000000000');
  perform set_config('request.jwt.claims', json_build_object('sub',a,'role','authenticated')::text, true);
  set local role authenticated;
  r := public.set_devotion_checkin('fajr', d, true); assert (r->>'awarded')::boolean, 'first award';
  r := public.set_devotion_checkin('fajr', d, true); assert not (r->>'awarded')::boolean, 'no double award';
  r := public.set_devotion_checkin('adhkar_morning', d, true);
  s := public.get_my_points_summary(d); assert (s->>'today')::int = 20, 'today 20 got '||s;
  r := public.set_devotion_checkin('fajr', d, false);
  s := public.get_my_points_summary(d); assert (s->>'today')::int = 10, 'after untick 10';
  r := public.set_devotion_checkin('fajr', d, true);
  s := public.get_my_points_summary(d); assert (s->>'today')::int = 20, 'retick 20 not 30';
  select count(*) into n from public.user_devotion_checkins; assert n = 2, 'own checkins 2';
  failed := false; begin perform public.set_devotion_checkin('fajr', d - 5, true); exception when others then failed := true; end; assert failed, 'old date rejected';
  failed := false; begin perform public.set_devotion_checkin('tahajjud', d, true); exception when others then failed := true; end; assert failed, 'bad item rejected';
  failed := false; begin insert into public.user_points_ledger(user_id,source,source_key,local_date,points) values (a,'devotion','x',d,100); exception when others then failed := true; end; assert failed, 'direct ledger insert denied';
  failed := false; begin perform public._award_points(a,'devotion','y',d,50); exception when others then failed := true; end; assert failed, '_award_points not callable';
  failed := false; begin insert into public.user_devotion_checkins(user_id,local_date,item_key) values (a,d,'asr'); exception when others then failed := true; end; assert failed, 'direct checkin insert denied';
  insert into public.user_devotion_settings(user_id, settings) values (a, '{"method":"Egyptian"}');
  failed := false; begin insert into public.user_devotion_settings(user_id, settings) values (b, '{}'); exception when others then failed := true; end; assert failed, 'cannot write other user settings';
  perform set_config('request.jwt.claims', json_build_object('sub',b,'role','authenticated')::text, true);
  select count(*) into n from public.user_devotion_checkins; assert n = 0, 'B sees 0 checkins';
  select count(*) into n from public.user_points_ledger; assert n = 0, 'B sees 0 ledger';
  select count(*) into n from public.user_devotion_settings; assert n = 0, 'B sees 0 settings';
  s := public.get_my_points_summary(d); assert (s->>'total')::int = 0, 'B total 0';
  set local role anon;
  failed := false; begin perform public.set_devotion_checkin('fajr', d, true); exception when others then failed := true; end; assert failed, 'anon denied';
  failed := false; begin select count(*) into n from public.user_points_ledger; exception when others then failed := true; end; assert failed, 'anon ledger denied';
  reset role;
  raise exception 'ALL_TESTS_PASSED';
end $t$;
