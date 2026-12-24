// Personal plan: rules against the published lessons, then RLS (migration 051). Run against adult-self-dev only:
// SUPABASE_URL=... SUPABASE_PUBLISHABLE_KEY=... TEST_PASSWORD=... node database/tests/051_personal_plan_test.mjs
// Needs two confirmed test users qa24-f@test.local / qa24-m@test.local. Without TEST_PASSWORD only the rules run.
import { createClient } from '@supabase/supabase-js';
import { DAYS, FOCUSES, MINUTES, STAGES, buildPlan, candidates, cleanAnswers, dayKey, effort, isComplete, schedule, weeksLeft } from '../../src/plan/planRules.js';
const { SUPABASE_URL: U, SUPABASE_PUBLISHABLE_KEY: K, TEST_PASSWORD: P } = process.env;
const mk = () => createClient(U, K, { auth: { persistSession: false } });
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; if (!c || m.length < 90) console.log((c ? 'PASS ' : 'FAIL ') + m); };

const anon = mk();
const { data: lessons, error } = await anon.from('lessons').select('id,code,estimated_effort_minutes').eq('status', 'published');
if (error) throw error;
const byCode = Object.fromEntries(lessons.map(l => [l.code, l]));
const missing = [...Object.values(FOCUSES), ...STAGES].flatMap(f => f.lessons).filter(c => !byCode[c]);
ok(!missing.length, 'every lesson in the rules is published ' + missing);

let plans = 0, bad = [], maxWeeks = 0, minLessons = 99;
const ids = Object.keys(FOCUSES), start = new Date(2026, 11, 24);
for (const a of ids) for (const b of [null, ...ids.filter(x => x !== a)]) for (const s of STAGES) for (const minutes of MINUTES) for (const days of [[5], [6, 1, 3], DAYS]) {
  const answers = { focus: b ? [a, b] : [a], stage: s.id, days, minutes, time: 'any' };
  const codes = buildPlan(answers, byCode, new Set()); plans++;
  const key = `${a}+${b} ${s.id} ${minutes}x${days.length}`;
  minLessons = Math.min(minLessons, codes.length);
  if (codes.length < 3 || codes.length > 10 || new Set(codes).size !== codes.length) bad.push(key + ' count ' + codes.length);
  const ctx = { codes, answers, byCode, done: new Set(), sittings: [] };
  const w = weeksLeft(ctx); if (days.length > 1) maxWeeks = Math.max(maxWeeks, w);
  const all = schedule({ ...ctx, from: start, length: (w + 2) * 7 });
  for (const d of all) { const m = d.items.reduce((n, x) => n + x.minutes, 0); if (m > minutes + 5 || (m && !d.planned)) bad.push(key + ' overfull ' + d.date); }
  for (const c of codes) { const m = all.flatMap(d => d.items).filter(x => x.code === c); if (m.reduce((n, x) => n + x.minutes, 0) !== effort(byCode[c]) || m.filter(x => x.finishes).length !== 1) bad.push(key + ' unfinished ' + c); }
}
ok(!bad.length, `${plans} answer combinations give a valid plan and schedule ${bad.slice(0, 5)}`);
console.log(`     fewest lessons ${minLessons}, longest plan at 3+ days a week: ${maxWeeks} weeks`);

// Live through a plan by always finishing today's items: it must end, with every lesson finished once.
{ const answers = { focus: ['people', 'habits'], stage: 'work', days: [6, 1, 3], minutes: 30, time: 'evening' };
  const codes = buildPlan(answers, byCode, new Set()), done = new Set(); let sittings = [], d = new Date(2026, 11, 24), n = 0;
  while (done.size < codes.length && n++ < 200) { const t = schedule({ codes, answers, byCode, done, sittings, from: d })[0];
    for (const x of t.items) { sittings = [...sittings, { l: x.code, d: t.date, m: x.minutes }]; if (x.finishes) done.add(x.code); }
    if (schedule({ codes, answers, byCode, done, sittings, from: d })[0].items.length) { ok(false, 'a finished day offers more work ' + dayKey(d)); break; }
    d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1); }
  ok(done.size === codes.length && weeksLeft({ codes, answers, byCode, done, sittings }) === 0, `plan of ${codes.length} lessons ends after ${n} days`);
  const next = buildPlan(answers, byCode, done); ok(!next.some(c => done.has(c)), `next stage has no finished lessons (${next.length} new)`);
  ok(new Set([...codes, ...next]).size <= candidates(answers).length, 'stages stay inside the chosen lists'); }
ok(!isComplete(cleanAnswers({ focus: ['gone'], minutes: 7 })) && !isComplete(cleanAnswers(null)), 'old or broken answers are dropped');

if (P) {
  const A = mk(), B = mk();
  const a = await A.auth.signInWithPassword({ email: 'qa24-f@test.local', password: P }), b = await B.auth.signInWithPassword({ email: 'qa24-m@test.local', password: P });
  ok(!a.error && !b.error, 'both users sign in'); const ua = a.data.user.id, row = { answers: { focus: ['self'] }, lesson_codes: ['P01-M02-L01'], sittings: [] };
  let r = await anon.from('user_personal_plans').select('*'); ok(!!r.error, 'visitor cannot read plans');
  r = await A.from('user_personal_plans').upsert({ user_id: ua, ...row }, { onConflict: 'user_id' }); ok(!r.error, 'A saves a plan ' + (r.error?.message || ''));
  r = await A.from('user_personal_plans').upsert({ user_id: ua, ...row, sittings: [{ l: 'P01-M02-L01', d: '2026-12-24', m: 5 }] }, { onConflict: 'user_id' }); ok(!r.error, 'A updates the plan ' + (r.error?.message || ''));
  r = await A.from('user_personal_plans').select('sittings').single(); ok(r.data?.sittings.length === 1, 'A reads it back');
  r = await B.from('user_personal_plans').select('*').eq('user_id', ua); ok(!r.error && !r.data.length, 'B cannot read A');
  r = await B.from('user_personal_plans').update({ answers: {} }).eq('user_id', ua).select('user_id'); ok(!r.data?.length, 'B cannot change A');
  r = await B.from('user_personal_plans').delete().eq('user_id', ua).select('user_id'); ok(!r.data?.length, 'B cannot delete A');
  r = await B.from('user_personal_plans').insert({ user_id: ua, ...row }); ok(!!r.error, 'B cannot write as A');
  r = await A.from('user_personal_plans').upsert({ user_id: ua, ...row, answers: [] }, { onConflict: 'user_id' }); ok(!!r.error, 'malformed answers rejected');
  r = await A.from('user_personal_plans').delete().eq('user_id', ua).select('user_id'); ok(r.data?.length === 1, 'A deletes the plan');
}
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
