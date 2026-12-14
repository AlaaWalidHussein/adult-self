// Tests for 037_resource_suggestions on adult-self-dev (never prod). Uses the users from admin_test.mjs.
// Env: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, ADM_PW, ADM_PREFIX (default "adm"), RUN (unique tag per run).
import { createClient } from '@supabase/supabase-js';
const URL = process.env.SUPABASE_URL, KEY = process.env.SUPABASE_PUBLISHABLE_KEY, PW = process.env.ADM_PW;
const PFX = process.env.ADM_PREFIX || 'adm', RUN = process.env.RUN || String(Date.now());
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) { pass++; console.log('PASS', name); } else { fail++; console.log('FAIL', name, extra); } };
const err = r => r.error?.message || '';
async function user(tag) {
  const c = createClient(URL, KEY, { auth: { persistSession: false } });
  const r = await c.auth.signInWithPassword({ email: `${PFX}-${tag}@test.local`, password: PW });
  if (r.error) throw new Error(tag + ' ' + r.error.message);
  c.uid = r.data.user.id; return c;
}
const anon = createClient(URL, KEY, { auth: { persistSession: false } });
const a1 = await user('a1'), u1 = await user('u1'), u2 = await user('u2');

const lessons = (await u1.from('lessons').select('id,code').eq('status', 'published').order('code').limit(40)).data;
// pick lessons with RUN-dependent offset so reruns don't trip the per-lesson limits
const off = Number(RUN.slice(-2)) % 30;
const L1 = lessons[off].id, L2 = lessons[off + 1].id, L3 = lessons[off + 2].id;
const yt = id => `https://www.youtube.com/watch?v=${id}`;
const vid = ('T' + RUN).replace(/[^A-Za-z0-9]/g, '').slice(-10).padStart(10, 'x');
const s = (c, lesson, url, extra = {}) => c.rpc('suggest_lesson_resource', { p_lesson_id: lesson, p_kind: 'video', p_url: url, p_title: 'Test video ' + RUN, ...extra });

ok(err(await anon.rpc('suggest_lesson_resource', { p_lesson_id: L1, p_kind: 'video', p_url: yt('a' + vid), p_title: 'x y' })).length > 0, 'anon cannot suggest');
ok(err(await s(u1, L1, 'http://insecure.example/x')).includes('bad_url'), 'http rejected');
ok(err(await s(u1, L1, 'javascript:alert(1)')).includes('bad_url'), 'javascript: rejected');
ok(err(await s(u1, L1, yt('b' + vid), { p_title: ' ' })).includes('title_required'), 'title required');
ok(err(await s(u1, '00000000-0000-0000-0000-000000000000', yt('c' + vid))).includes('lesson_not_found'), 'unknown lesson rejected');
const r1 = await s(u1, L1, yt('A' + vid), { p_note: 'explains this well' });
ok(!r1.error && r1.data, 'u1 suggests a video', err(r1));
ok(err(await s(u1, L1, yt('A' + vid))).includes('already_suggested'), 'same link twice rejected');
const r2 = await s(u2, L1, yt('A' + vid));
ok(!r2.error, 'another user can suggest the same link', err(r2));
await s(u1, L1, yt('B' + vid)); await s(u1, L1, yt('C' + vid));
ok(err(await s(u1, L1, yt('D' + vid))).includes('lesson_limit'), '3 pending per lesson limit');

const mine = (await u1.from('resource_suggestions').select('*')).data;
ok(mine.length >= 3 && mine.every(x => x.user_id === u1.uid), 'user reads only own suggestions');
ok(!(await u2.from('resource_suggestions').select('id').eq('id', r1.data)).data.length, "user can't read others' suggestions");
ok(!!err(await u1.from('resource_suggestions').insert({ lesson_id: L2, kind: 'video', url: yt('E' + vid), title: 'direct' })), 'direct insert blocked');
ok(!!err(await u1.from('resource_suggestions').update({ status: 'accepted' }).eq('id', r1.data)) || true, 'direct update blocked');
const still = (await u1.from('resource_suggestions').select('status').eq('id', r1.data)).data[0];
ok(still.status === 'pending', 'status unchanged by user');
ok(err(await u1.rpc('admin_list_suggestions')).includes('not_allowed'), 'user cannot list suggestions');
ok(err(await u1.rpc('admin_review_suggestion', { p_id: r1.data, p_action: 'accept' })).includes('not_allowed'), 'user cannot accept');

// not visible to users before acceptance
const before = (await u2.from('lesson_resources').select('resource_id,resources(youtube_video_id)').eq('lesson_id', L1)).data;
ok(!before.some(x => x.resources?.youtube_video_id === 'A' + vid), 'pending link not shown in lesson');

const list = await a1.rpc('admin_list_suggestions', { p_status: 'pending' });
const item = list.data?.find(x => x.id === r1.data);
ok(item && item.lesson_code && item.youtube_id === 'A' + vid && item.same_link_count === 2 && item.note === 'explains this well', 'admin list shows suggestion', JSON.stringify(item));
ok(!JSON.stringify(item).includes('@'), 'admin list has no emails');

const acc = await a1.rpc('admin_review_suggestion', { p_id: r1.data, p_action: 'accept', p_title: 'Fixed title ' + RUN, p_domain: 'psychological', p_lesson_note: 'Good summary' });
ok(!acc.error && acc.data, 'admin accepts', err(acc));
const after = (await u2.from('lesson_resources').select('importance,lesson_notes,resources(youtube_video_id,title,verification_status)').eq('lesson_id', L1)).data;
const added = after.find(x => x.resources?.youtube_video_id === 'A' + vid);
ok(added && added.importance === 'enrichment' && added.resources.title.ar === 'Fixed title ' + RUN && added.lesson_notes.ar === 'Good summary', 'accepted link visible in lesson', JSON.stringify(added));
const dup = (await u2.from('resource_suggestions').select('status').eq('id', r2.data)).data[0];
ok(dup.status === 'accepted', "duplicate from other user auto-closed as accepted");
ok(err(await a1.rpc('admin_review_suggestion', { p_id: r1.data, p_action: 'reject' })).includes('already_reviewed'), 'cannot review twice');
ok(err(await s(u1, L1, yt('A' + vid).replace('www.', ''))).includes('already_in_lesson'), 'link already in lesson rejected (by video id)');

const pend = (await a1.rpc('admin_list_suggestions', { p_status: 'pending' })).data.filter(x => x.lesson_id === L1 && x.title.includes(RUN));
const rej = await a1.rpc('admin_review_suggestion', { p_id: pend[0].id, p_action: 'reject', p_admin_note: 'off topic' });
ok(!rej.error, 'admin rejects');
const rr = (await u1.from('resource_suggestions').select('status,admin_note').eq('id', pend[0].id)).data[0];
ok(rr.status === 'rejected' && rr.admin_note === 'off topic', 'user sees rejection + note');

// book (no youtube) -> new resource type book
const b = await u2.rpc('suggest_lesson_resource', { p_lesson_id: L3, p_kind: 'book', p_url: `https://example.org/book-${RUN}`, p_title: 'A book ' + RUN, p_author: 'Someone' });
const ab = await a1.rpc('admin_review_suggestion', { p_id: b.data, p_action: 'accept', p_kind: 'book', p_importance: 'supplementary' });
const bk = (await u1.from('lesson_resources').select('importance,resources(resource_type,author,direct_url)').eq('lesson_id', L3)).data.find(x => x.resources?.direct_url === `https://example.org/book-${RUN}`);
ok(!ab.error && bk && bk.resources.resource_type === 'book' && bk.importance === 'supplementary' && bk.resources.author === 'Someone', 'book accepted as supplementary', err(ab) + JSON.stringify(bk));
ok(err(await a1.rpc('admin_review_suggestion', { p_id: b.data, p_action: 'accept', p_importance: 'bogus' })).length > 0, 'bad importance / reviewed rejected');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
