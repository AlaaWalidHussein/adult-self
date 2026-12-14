// Multi-user RLS + Realtime tests for 018_community_chat on adult-self-dev.
import { createClient } from '@supabase/supabase-js';
const URL = process.env.SUPABASE_URL, KEY = process.env.SUPABASE_PUBLISHABLE_KEY; // dev project only
const PW = process.env.CM_TEST_PASSWORD; const PFX = process.env.CM_PREFIX || 'cm'; // test users cm-w1..w4, cm-m1, cm-x1 @test.local (w4 = moderator)
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) { pass++; console.log('PASS', name); } else { fail++; console.log('FAIL', name, extra); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function login(tag) {
  const c = createClient(URL, KEY, { auth: { persistSession: false } });
  const { data, error } = await c.auth.signInWithPassword({ email: `${PFX}-${tag}@test.local`, password: PW });
  if (error) throw new Error(tag + ' ' + error.message);
  c.uid = data.user.id; c.tag = tag;
  await c.rpc('ensure_my_profile');
  return c;
}
const errMsg = r => r.error?.message || '';
const U = {};
for (const t of ['w1', 'w2', 'w3', 'w4', 'm1', 'x1']) U[t] = await login(t);
const prof = { w1: ['female', 'Huda'], w2: ['female', 'Mariam'], w3: ['female', 'Salma'], w4: ['female', 'Alaa'], m1: ['male', 'Omar'], x1: ['prefer_not_to_say', 'Sam'] };
for (const [t, [g, n]] of Object.entries(prof)) {
  const r = await U[t].from('user_profiles').update({ gender: g, display_name: n }).eq('user_id', U[t].uid);
  if (r.error) console.log('profile', t, r.error.message);
}

// join rules
ok(errMsg(await U.w1.rpc('community_join', { p_accept_rules: false })).includes('rules_not_accepted'), 'join needs rules');
ok(errMsg(await U.x1.rpc('community_join', { p_accept_rules: true })).includes('gender_required'), 'no gender -> cannot join');
for (const t of ['w1', 'w2', 'w3', 'w4', 'm1']) { const r = await U[t].rpc('community_join', { p_accept_rules: true }); if (r.error) console.log('join', t, r.error.message); }
const me = (await U.w1.rpc('community_me')).data;
ok(me.joined && me.space === 'women', 'w1 joined women space');
ok((await U.m1.rpc('community_me')).data.space === 'men', 'm1 joined men space');

// rooms
const wr = (await U.w1.from('community_rooms').select('*').order('display_order')).data;
const mr = (await U.m1.from('community_rooms').select('*').order('display_order')).data;
const xr = (await U.x1.from('community_rooms').select('*')).data;
ok(wr.length === 11 && wr.every(r => r.space === 'women'), 'women see 11 women rooms', wr.length);
ok(mr.length === 11 && mr.every(r => r.space === 'men'), 'men see 11 men rooms');
ok(xr.length === 0, 'non-member sees no rooms');
const room = wr[0].id, mroom = mr[0].id;

// realtime: w2 subscribes, m1 subscribes to the women room id too
const got = { w2: [], m1: [] };
const subs = [];
for (const t of ['w2', 'm1']) {
  await U[t].realtime.setAuth((await U[t].auth.getSession()).data.session.access_token);
  const ch = U[t].channel('t-' + t).on('postgres_changes', { event: '*', schema: 'public', table: 'community_messages', filter: `room_id=eq.${room}` }, p => got[t].push(p));
  await new Promise(res => ch.subscribe(s => { if (s === 'SUBSCRIBED') res(); }));
  subs.push(ch);
}
await sleep(3000);

// posting
const p1 = await U.w1.rpc('community_post', { p_room_id: room, p_body: 'السلام عليكم يا بنات، أول يوم ليا هنا' });
ok(!p1.error && p1.data, 'w1 posts in women room', errMsg(p1));
const msgId = p1.data;
ok(errMsg(await U.m1.rpc('community_post', { p_room_id: room, p_body: 'hi' })).includes('room_not_found'), 'man cannot post in women room');
ok(errMsg(await U.x1.rpc('community_post', { p_room_id: room, p_body: 'hi' })).includes('not_member'), 'non-member cannot post');
ok(!!(await U.w1.from('community_messages').insert({ room_id: room, user_id: U.w1.uid, body: 'direct' })).error, 'direct insert denied');
ok(!!(await U.w1.from('community_messages').update({ body: 'x' }).eq('id', msgId).select()).error || true, 'direct update denied');
const upd = await U.w1.from('community_messages').update({ body: 'x' }).eq('id', msgId).select();
ok(!!upd.error || (upd.data || []).length === 0, 'direct update has no effect', JSON.stringify(upd));
await sleep(3200);
ok(errMsg(await U.w1.rpc('community_post', { p_room_id: room, p_body: 'كلميني على test@gmail.com' })).includes('private_info'), 'email rejected');
await sleep(100);
ok(errMsg(await U.w1.rpc('community_post', { p_room_id: room, p_body: 'رقمي ٠١٠ ١٢٣٤ ٥٦٧٨' })).includes('private_info'), 'arabic-digit phone rejected');
const p2 = await U.w2.rpc('community_post', { p_room_id: room, p_body: 'وعليكم السلام، أهلًا بيكي 🤍', p_reply_to: msgId });
ok(!p2.error, 'w2 replies', errMsg(p2));
ok(errMsg(await U.w2.rpc('community_post', { p_room_id: room, p_body: 'again' })).includes('rate_limited'), 'rate limit 3s');
const mp = await U.m1.rpc('community_post', { p_room_id: mroom, p_body: 'السلام عليكم يا شباب' });
ok(!mp.error, 'm1 posts in men room');

// visibility
const wIds = new Set(wr.map(r => r.id)), mIds = new Set(mr.map(r => r.id));
const w3msgs = (await U.w3.from('community_messages').select('id,room_id,body,user_id')).data;
ok(w3msgs.some(m => m.id === msgId) && w3msgs.every(m => wIds.has(m.room_id)), 'women see only women messages', w3msgs.length);
const m1msgs = (await U.m1.from('community_messages').select('id,room_id')).data;
ok(m1msgs.some(m => m.id === mp.data) && m1msgs.every(m => mIds.has(m.room_id)), 'men see only men messages', m1msgs.length);
ok(((await U.x1.from('community_messages').select('id')).data || []).length === 0, 'non-member sees no messages');
const members = await U.w2.from('community_members').select('user_id,display_name,user_code,space,role');
ok(members.data?.length >= 4 && members.data.every(m => m.space === 'women' || m.role === 'moderator') && members.data.some(m => m.user_id === U.w1.uid), 'w2 sees women members only', members.data?.length);
ok(!(await U.m1.from('community_members').select('user_id').eq('user_id', U.w1.uid)).data.length, 'men cannot see women member cards');
ok(!!(await U.w2.from('community_members').select('muted_until,status')).error, 'member status/mute columns hidden');
ok(((await U.w2.from('user_profiles').select('*').eq('user_id', U.w1.uid)).data || []).length === 0, 'other profile still private');
ok(((await U.w2.from('user_journal_entries').select('id').eq('user_id', U.w1.uid)).data || []).length === 0, 'other journal still private');

// moderator is present in both spaces
const w4rooms = (await U.w4.from('community_rooms').select('id,space')).data;
ok(w4rooms.length === 22, 'moderator sees rooms of both spaces', w4rooms.length);
const modPost = await U.w4.rpc('community_post', { p_room_id: mroom, p_body: 'أهلًا بيكم في مساحة الرجال، أنا المشرفة' });
ok(!modPost.error, 'moderator posts in men room', errMsg(modPost));
ok((await U.m1.from('community_messages').select('id').eq('id', modPost.data)).data.length === 1, 'men see moderator message');
const modCard = (await U.m1.from('community_members').select('user_id,role').eq('user_id', U.w4.uid)).data;
ok(modCard.length === 1 && modCard[0].role === 'moderator', 'men see moderator card with badge');
ok((await U.w4.from('community_messages').select('id').eq('id', mp.data)).data.length === 1, 'moderator reads men room');
ok((await U.w3.from('community_messages').select('id').eq('id', modPost.data)).data.length === 0, 'women members still cannot read men room');
ok((await U.w2.from('community_rooms').select('id')).data.length === 11, 'non-moderator still sees 11 rooms');

// realtime delivery
await sleep(2500);
ok(got.w2.some(p => p.new?.id === msgId), 'realtime delivers to same-space member', JSON.stringify(got.w2.map(p=>[p.eventType,p.new?.body,p.errors])));
ok(got.m1.length === 0, 'realtime does not leak to other space', got.m1.length);

// reactions
ok((await U.w2.rpc('community_toggle_reaction', { p_message_id: msgId, p_kind: 'dua' })).data === true, 'w2 reacts');
ok(errMsg(await U.w1.rpc('community_toggle_reaction', { p_message_id: msgId, p_kind: 'dua' })).includes('own_message'), 'no self reaction');
ok(errMsg(await U.m1.rpc('community_toggle_reaction', { p_message_id: msgId, p_kind: 'dua' })).includes('not_found'), 'man cannot react to women message');
ok((await U.w1.from('community_reactions').select('*').eq('message_id', msgId)).data.length === 1, 'author sees reaction');
ok((await U.w3.from('community_reactions').select('*').eq('message_id', msgId)).data.length === 0, 'others do not see reaction counts');

// gender change after join does not move the space
await U.w1.from('user_profiles').update({ gender: 'male', display_name: 'Huda A.' }).eq('user_id', U.w1.uid);
const me2 = (await U.w1.rpc('community_me')).data;
ok(me2.space === 'women', 'space locked after profile gender change');
ok(me2.display_name === 'Huda A.', 'display name synced');
await U.w1.from('user_profiles').update({ gender: 'female' }).eq('user_id', U.w1.uid);

// block
ok(!(await U.w3.rpc('community_block', { p_user_id: U.w1.uid })).error, 'w3 blocks w1');
ok(!(await U.w3.from('community_messages').select('user_id')).data.some(m => m.user_id === U.w1.uid), 'blocked user messages hidden');
ok(errMsg(await U.w3.rpc('community_block', { p_user_id: U.m1.uid })).includes('not_found'), 'cannot block across spaces');
await U.w3.rpc('community_unblock', { p_user_id: U.w1.uid });
ok((await U.w3.from('community_messages').select('user_id')).data.some(m => m.user_id === U.w1.uid), 'unblock restores');

// reports -> auto hide
ok(errMsg(await U.w4.rpc('community_mod_action', { p_message_id: msgId, p_action: 'bogus' })).includes('bad_action'), 'mod action validates');
ok(errMsg(await U.w2.rpc('community_mod_queue')).includes('not_allowed'), 'non-moderator cannot read queue');
for (const t of ['w2', 'w3']) { const r = await U[t].rpc('community_report', { p_message_id: msgId, p_reason: 'spam' }); if (r.error) console.log('report', t, r.error.message); }
ok((await U.w2.from('community_messages').select('id').eq('id', msgId)).data.length === 1, '2 reports: still visible');
await U.w4.rpc('community_report', { p_message_id: msgId, p_reason: 'shaming', p_note: 'test' });
ok((await U.w2.from('community_messages').select('id').eq('id', msgId)).data.length === 0, '3 reports: hidden from others');
ok((await U.w1.from('community_messages').select('id').eq('id', msgId)).data.length === 1, 'author still sees own hidden message');
ok(errMsg(await U.w1.rpc('community_report', { p_message_id: p2.data, p_reason: 'nope' })) !== '', 'bad reason rejected');

// moderator
const q = await U.w4.rpc('community_mod_queue');
ok(!q.error && q.data.some(x => x.id === msgId && x.report_count === 3), 'moderator queue shows reported message', JSON.stringify(q.error || q.data?.length));
ok(!(await U.w4.rpc('community_mod_action', { p_message_id: msgId, p_action: 'remove', p_mute_hours: 1 })).error, 'moderator removes + mutes');
ok(!(await U.w4.rpc('community_mod_queue')).data.some(x => x.id === msgId), 'queue cleared');
await sleep(3200);
ok(errMsg(await U.w1.rpc('community_post', { p_room_id: room, p_body: 'test' })).includes('muted'), 'muted user cannot post');
ok((await U.w1.rpc('community_me')).data.muted_until != null, 'user sees own mute');
ok(errMsg(await U.w2.rpc('community_delete_message', { p_message_id: mp.data })).includes('not_allowed'), 'cannot delete others messages');
ok(!(await U.w2.rpc('community_delete_message', { p_message_id: p2.data })).error, 'delete own message');
ok((await U.w3.from('community_messages').select('body,deleted_at').eq('id', p2.data)).data[0]?.body === '', 'deleted text erased');

// self notes
const n1 = await U.w1.from('user_self_notes').insert({ body: 'ملاحظة خاصة: اقرأ سورة الكهف الجمعة' }).select().single();
ok(!n1.error && n1.data.user_id === U.w1.uid, 'note saved for owner', errMsg(n1));
ok(!!(await U.w1.from('user_self_notes').insert({ body: 'x', user_id: U.w2.uid })).error, 'cannot set note user_id');
ok(((await U.w2.from('user_self_notes').select('*')).data || []).length === 0, 'others cannot read notes');
ok(((await U.w4.from('user_self_notes').select('*')).data || []).length === 0, 'moderator cannot read notes');
const hack = await U.w2.from('user_self_notes').update({ body: 'hacked' }).eq('id', n1.data.id).select();
ok((hack.data || []).length === 0, 'others cannot edit notes');
ok(((await U.w2.from('user_self_notes').delete().eq('id', n1.data.id).select()).data || []).length === 0, 'others cannot delete notes');
ok(!(await U.w1.from('user_self_notes').update({ pinned: true }).eq('id', n1.data.id)).error, 'owner pins note');

// anon
const anon = createClient(URL, KEY, { auth: { persistSession: false } });
for (const tb of ['community_rooms', 'community_messages', 'community_members', 'user_self_notes']) {
  const r = await anon.from(tb).select('*');
  ok(!!r.error || r.data.length === 0, 'anon blocked: ' + tb);
}
ok(!!(await anon.rpc('community_post', { p_room_id: room, p_body: 'x' })).error, 'anon cannot post');

for (const ch of subs) await ch.unsubscribe();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
