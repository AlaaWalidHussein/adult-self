// Tests for 080_site_updates on adult-self-dev (never prod).
// Needs four confirmed users made in SQL on dev (sign-up refuses @test.local): <prefix>-a1, -u1, -u2, -late.
// a1: email in app_admins and user_profiles.email_verified_at set. late: auth.users.created_at in the future.
// Env: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, UPD_PW, UPD_PREFIX (default "upd").
import { createClient } from '@supabase/supabase-js';
const URL = process.env.SUPABASE_URL, KEY = process.env.SUPABASE_PUBLISHABLE_KEY, PW = process.env.UPD_PW;
const PFX = process.env.UPD_PREFIX || 'upd';
if (!URL?.includes('dfddjeunimymcremzkgc')) throw new Error('dev project only');
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) { pass++; console.log('PASS', name); } else { fail++; console.log('FAIL', name, extra); } };
const err = r => r.error?.message || '';
const client = () => createClient(URL, KEY, { auth: { persistSession: false } });
async function user(tag) {
  const c = client(), cred = { email: `${PFX}-${tag}@test.local`, password: PW };
  const r = await c.auth.signInWithPassword(cred);
  if (r.error || !r.data.session) throw new Error(tag + ' ' + (r.error?.message || 'no session'));
  await c.rpc('ensure_my_profile'); return c;
}
const anon = client();
const a = await user('a1'), u1 = await user('u1'), u2 = await user('u2');
const save = (c, x = {}) => c.rpc('admin_save_site_update', { p_id: null, p_title_ar: 'تجربة ' + Date.now(), p_body_ar: 'نص التجربة', ...x });
const act = (c, id, p_action) => c.rpc('admin_set_site_update', { p_id: id, p_action });
const mine = async c => (await c.rpc('get_my_site_updates')).data;
const find = async (c, id) => (await mine(c)).find(x => x.id === id);

for (const [n, c] of [['anon', anon], ['user', u1]]) {
  for (const t of ['site_updates', 'site_update_seen']) {
    ok(!!err(await c.from(t).select('*')), `${n}: ${t} not readable directly`);
  }
  ok(!!err(await c.from('site_updates').insert({ title_ar: 'xx', body_ar: 'xx' })), `${n}: direct insert blocked`);
  ok(!!err(await c.rpc('admin_list_site_updates')), `${n}: admin list denied`);
  ok(!!err(await save(c)), `${n}: save denied`);
}
ok(!!err(await anon.rpc('get_my_site_updates')), 'anon: no updates');
ok(!!err(await anon.rpc('mark_site_updates_seen', { p_upto: new Date().toISOString() })), 'anon: cannot mark');
ok(err(await save(a, { p_body_ar: ' ' })).includes('text_required'), 'empty text refused');
ok(!!err(await save(a, { p_page: 'javascript:x' })), 'bad page refused');

const d1 = await save(a, { p_page: 'focus' }); ok(d1.data, 'admin saves a draft', err(d1));
ok(!(await find(u1, d1.data)), 'draft hidden from users');
ok(!!err(await act(u1, d1.data, 'publish')), 'user cannot publish');
ok(!err(await act(a, d1.data, 'publish')), 'admin publishes');
const n1 = await find(u1, d1.data);
ok(n1?.unread === true && n1.page === 'focus', 'user sees it unread', JSON.stringify(n1));
ok(!!err(await act(a, d1.data, 'publish')), 'cannot publish twice');

const d2 = await save(a); await act(a, d2.data, 'publish');
await u1.rpc('mark_site_updates_seen', { p_upto: n1.published_at });
ok((await find(u1, d1.data)).unread === false, 'seen after marking');
ok((await find(u1, d2.data)).unread === true, 'one published meanwhile stays unread');
ok((await find(u2, d1.data)).unread === true, "another user's state is separate");
await u1.rpc('mark_site_updates_seen', { p_upto: '2099-01-01T00:00:00Z' });
const d3 = await save(a); await act(a, d3.data, 'publish');
ok((await find(u1, d3.data)).unread === true, 'a future mark cannot hide later updates');
await u1.rpc('mark_site_updates_seen', { p_upto: '2020-01-01T00:00:00Z' });
ok((await find(u1, d2.data)).unread === false, 'an old mark does not undo seen');

ok((await a.rpc('admin_list_site_updates')).data.find(x => x.id === d1.data).seen_count >= 1, 'admin gets a seen total');
await save(a, { p_id: d1.data, p_title_ar: 'بعد التصحيح' });
const fixed = await find(u1, d1.data);
ok(fixed.title_ar === 'بعد التصحيح' && fixed.unread === false, 'fixing text does not make it unread again');
for (const d of [d1, d2, d3]) await act(a, d.data, 'remove');
ok(!(await find(u2, d1.data)), 'removed update disappears');
const late = await user('late');
const d4 = await save(a); await act(a, d4.data, 'publish');
ok((await find(late, d4.data)).unread === false, 'an account newer than the update does not get it as unread');
await act(a, d4.data, 'remove');
console.log(`${pass} pass, ${fail} fail`); process.exit(fail ? 1 : 0);
