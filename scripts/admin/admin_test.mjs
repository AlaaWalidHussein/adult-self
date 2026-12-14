// Tests for 034_app_admin on adult-self-dev (never prod).
// Phase "setup": sign up adm-a1 (admin email on dev), adm-u1, adm-u2; check nothing works before a1 is verified.
// Then mark a1 verified in SQL (update user_profiles set email_verified_at = now() ...).
// Phase "main": admin powers + privacy walls.
// Env: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, ADM_PW, ADM_PREFIX (default "adm").
import { createClient } from '@supabase/supabase-js';
const URL = process.env.SUPABASE_URL, KEY = process.env.SUPABASE_PUBLISHABLE_KEY, PW = process.env.ADM_PW;
const PFX = process.env.ADM_PREFIX || 'adm', phase = process.argv[2] || 'main';
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) { pass++; console.log('PASS', name); } else { fail++; console.log('FAIL', name, extra); } };
const err = r => r.error?.message || '';
async function user(tag, signup) {
  const c = createClient(URL, KEY, { auth: { persistSession: false } });
  const email = `${PFX}-${tag}@test.local`;
  let r = await c.auth.signInWithPassword({ email, password: PW });
  if (r.error && signup) r = await c.auth.signUp({ email, password: PW });
  if (r.error || !r.data.session) throw new Error(tag + ' ' + (r.error?.message || 'no session'));
  c.uid = r.data.user.id; c.email = email;
  await c.rpc('ensure_my_profile');
  return c;
}
const anon = createClient(URL, KEY, { auth: { persistSession: false } });

if (phase === 'setup') {
  const a1 = await user('a1', true), u1 = await user('u1', true), u2 = await user('u2', true);
  ok((await a1.rpc('admin_am_i')).data === false, 'unverified admin email is NOT admin');
  ok(err(await a1.rpc('admin_overview')).includes('not_allowed'), 'unverified admin email: overview denied');
  ok(err(await a1.rpc('admin_list_users')).includes('not_allowed'), 'unverified admin email: users denied');
  console.log('a1', a1.uid);
} else {
  const a1 = await user('a1'), u1 = await user('u1'), u2 = await user('u2');
  ok((await a1.rpc('admin_am_i')).data === true, 'verified admin is admin');
  ok((await u1.rpc('admin_am_i')).data === false, 'normal user is not admin');
  ok(err(await anon.rpc('admin_overview')).length > 0, 'anon: overview denied');
  ok(err(await anon.rpc('admin_am_i')).length > 0, 'anon: admin_am_i denied');
  for (const [fn, args] of [['admin_overview', {}], ['admin_list_users', {}], ['admin_set_member', { p_user_id: u2.uid, p_action: 'ban' }]])
    ok(err(await u1.rpc(fn, args)).includes('not_allowed'), `normal user: ${fn} denied`);
  ok(err(await u1.rpc('_is_app_admin', { p_uid: u1.uid })).length > 0, 'internal _is_app_admin not callable');
  ok(err(await u1.rpc('_admin_last_activity')).length > 0, 'internal _admin_last_activity not callable');
  for (const c of [a1, u1]) { const r = await c.from('app_admins').select('*'); ok(r.error || !r.data?.length, 'app_admins table hidden', JSON.stringify(r.data)); }

  // private content stays private
  await u1.from('user_journal_entries').insert({ user_id: u1.uid, content: 'secret journal' });
  await u1.from('user_self_notes').insert({ body: 'secret note' });
  await u1.from('user_profiles').update({ gender: 'female', display_name: 'Test U1', bio: 'secret bio', personal_goal: 'secret goal', birth_date: '1990-01-01', country_code: 'EG' }).eq('user_id', u1.uid);
  for (const t of ['user_journal_entries', 'user_self_notes', 'user_task_instances', 'user_devotion_checkins', 'user_points_ledger', 'user_outputs', 'companionship_reports']) {
    const r = await a1.from(t).select('*').eq('user_id', u1.uid);
    ok(r.error || r.data.length === 0, `admin cannot read others' ${t}`, err(r));
  }
  const pr = await a1.from('user_profiles').select('*').eq('user_id', u1.uid);
  ok(pr.error || pr.data.length === 0, "admin cannot read others' profile row directly");

  const ov = await a1.rpc('admin_overview');
  ok(!ov.error && ov.data.users_total >= 3 && Array.isArray(ov.data.signups_weekly) && ov.data.signups_weekly.length === 12, 'overview works', err(ov));
  console.log(JSON.stringify(ov.data).slice(0, 600));
  const lu = await a1.rpc('admin_list_users', { p_search: `${PFX}-u1` });
  const row = lu.data?.rows?.[0];
  ok(!lu.error && lu.data.total === 1 && row.email === u1.email && row.display_name === 'Test U1' && row.country_code === 'EG', 'list users + search', err(lu) + JSON.stringify(lu.data));
  const txt = JSON.stringify(lu.data);
  ok(!/secret|1990-01-01|birth_date|bio|personal_goal/.test(txt), 'list hides bio/goal/birth date/private text');
  const all = await a1.rpc('admin_list_users', { p_limit: 2 });
  ok(all.data.rows.length === 2 && all.data.total >= 3, 'paging limit');

  // community: admin is a moderator in both spaces
  await a1.from('user_profiles').update({ gender: 'female', display_name: 'Admin' }).eq('user_id', a1.uid);
  await a1.rpc('community_join', { p_accept_rules: true });
  const me = (await a1.rpc('community_me')).data;
  ok(me?.is_moderator === true, 'admin is community moderator', JSON.stringify(me));
  ok(err(await a1.rpc('community_mod_queue')) === '', 'admin can open report queue');

  ok(err(await a1.rpc('admin_set_member', { p_user_id: u2.uid, p_action: 'mute' })).includes('not_member'), 'non-member cannot be muted');
  await u1.rpc('community_join', { p_accept_rules: true });
  ok(err(await a1.rpc('admin_set_member', { p_user_id: u1.uid, p_action: 'mute', p_hours: 2 })) === '', 'mute');
  let m = (await a1.rpc('admin_list_users', { p_search: `${PFX}-u1` })).data.rows[0];
  ok(m.muted_until && new Date(m.muted_until) > new Date(), 'muted_until set');
  ok(err(await u1.rpc('community_post', { p_room_id: (await u1.from('community_rooms').select('id').limit(1)).data[0].id, p_body: 'hello' })).length > 0, 'muted user cannot post');
  await a1.rpc('admin_set_member', { p_user_id: u1.uid, p_action: 'unmute' });
  await a1.rpc('admin_set_member', { p_user_id: u1.uid, p_action: 'ban' });
  m = (await a1.rpc('admin_list_users', { p_search: `${PFX}-u1` })).data.rows[0];
  ok(m.community_status === 'banned' && !m.muted_until, 'unmute + ban');
  await a1.rpc('admin_set_member', { p_user_id: u1.uid, p_action: 'unban' });
  m = (await a1.rpc('admin_list_users', { p_search: `${PFX}-u1` })).data.rows[0];
  ok(m.community_status === 'active', 'unban');
  ok(err(await a1.rpc('admin_set_member', { p_user_id: a1.uid, p_action: 'ban' })).includes('is_moderator'), 'cannot ban a moderator/admin');
  ok(err(await a1.rpc('admin_set_member', { p_user_id: u1.uid, p_action: 'nuke' })).includes('bad_action'), 'bad action rejected');
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
