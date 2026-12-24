// RLS and report tests for 052 on adult-self-dev. Users <prefix>-a (seeded) and <prefix>-b @test.local.
import { createClient } from '@supabase/supabase-js';
const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, PR_TEST_PASSWORD, PR_PREFIX = 'pr24' } = process.env;
let fail = 0;
const ok = (c, name, extra = '') => { if (!c) fail++; console.log(c ? 'PASS' : 'FAIL', name, c ? '' : extra); };
const client = () => createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
const login = async t => { const c = client(); const { data, error } = await c.auth.signInWithPassword({ email: `${PR_PREFIX}-${t}@test.local`, password: PR_TEST_PASSWORD }); if (error) throw error; c.uid = data.user.id; return c; };
const T = 'user_progress_reviews', start = '2020-01-01';
const report = (c, a, b) => c.rpc('get_my_progress_report', { p_from: a, p_to: b, p_timezone: 'Africa/Cairo' });
const a = await login('a'), b = await login('b'), anon = client();

const nov = (await report(a, '2026-11-01', '2026-11-30')).data, dec = (await report(a, '2026-12-01', '2026-12-31')).data;
console.log(JSON.stringify({ nov, dec }));
ok(nov.lessons === 1 && dec.lessons === 3, 'a lesson finished just after midnight counts in the local month');
ok(nov.challenges === 3, 'worship challenges are not counted', nov.challenges);
ok(nov.tasks === 7 && nov.focus_minutes === 250 && nov.journal === 2, 'tasks, focus and journal totals');
ok((await report(b, '2026-11-01', '2026-11-30')).data.tasks === 0, "another user's data does not leak into the report");
ok((await report(anon, '2026-11-01', '2026-11-30')).error, 'guests cannot call the report');
ok((await report(a, '2026-12-01', '2026-11-01')).error, 'reversed range is refused');

const up = await a.from(T).upsert({ period_start: start, answers: { proud: 'x' } }, { onConflict: 'user_id,period_start' }).select().single();
ok(up.data?.user_id === a.uid, 'owner saves a review', up.error?.message);
const again = await a.from(T).upsert({ period_start: start, answers: { proud: 'y' } }, { onConflict: 'user_id,period_start' }).select().single();
ok(again.data?.id === up.data?.id && again.data?.answers.proud === 'y', 'saving again updates the same review');
ok((await b.from(T).select('*').eq('id', up.data.id)).data.length === 0, 'another user cannot read it');
ok((await b.from(T).update({ answers: {} }).eq('id', up.data.id).select()).data?.length === 0, 'another user cannot change it');
ok((await b.from(T).delete().eq('id', up.data.id).select()).data?.length === 0, 'another user cannot delete it');
ok((await b.from(T).insert({ user_id: a.uid, period_start: '2020-04-01' })).error, 'cannot write in someone else\'s name');
ok((await anon.from(T).select('*')).error, 'guests have no access');
ok((await a.from(T).insert({ period_start: '2020-04-02' })).error, 'a period starts on the first of a month');
ok((await a.from(T).delete().eq('id', up.data.id).select()).data?.length === 1, 'owner deletes it');
console.log(fail ? `${fail} failed` : 'all passed'); process.exit(fail ? 1 : 0);
