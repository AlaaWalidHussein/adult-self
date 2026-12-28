import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { playSound } from '../sounds.js';
import { ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight, Edit3, Lock, Plus, TrendingUp, X } from 'lucide-react';
import { w } from '../wording.js';
import { readPlace, writePlace } from '../keepPlace.js';
import { addMonths, monthEnd, monthOf, monthRanges, monthsBetween, reviewPeriods, todayIso } from './periods.js';
import './progress.css';

const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Cairo';
const pick = (v, ar) => (v && typeof v === 'object' ? v[ar ? 'ar' : 'en'] || v.ar || v.en || '' : v || '');
const monthName = (m, ar) => new Date(m + 'T12:00:00').toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-US', { month: 'long', year: 'numeric' });
const dayName = (d, ar) => new Date(d + 'T12:00:00').toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-US', { day: 'numeric', month: 'long' });
const joinDay = session => (session?.user?.created_at ? new Date(session.user.created_at).toLocaleDateString('en-CA') : todayIso());

const METRICS = [
  ['lessons', 'دروس خلصت', 'Lessons finished'],
  ['tasks', 'مهام خلصت', 'Tasks done'],
  ['focus_minutes', 'دقايق تركيز', 'Focus minutes'],
  ['habits', 'مرات العادات', 'Habit check-ins'],
  ['journal', 'تدوينات', 'Journal entries'],
  ['challenges', 'تحديات يومية', 'Daily challenges'],
];
const MOODS = { very_low: ['منخفض جدًا', 'Very low'], low: ['منخفض', 'Low'], neutral: ['محايد', 'Neutral'], good: ['جيد', 'Good'], very_good: ['جيد جدًا', 'Very good'], mixed: ['مختلط', 'Mixed'] };
const isEmpty = r => !r || METRICS.every(([k]) => !Number(r[k]));

const SAMPLE = {
  now: { lessons: 5, tasks: 14, focus_minutes: 320, habits: 22, journal: 6, challenges: 9, lesson_list: [{ id: 's1', title: { ar: 'اكتشاف الذات', en: 'Self-discovery' } }, { id: 's2', title: { ar: 'إرضاء الناس', en: 'People pleasing' } }], moods: { good: 3, neutral: 2, low: 1 }, highlights: [] },
  before: { lessons: 3, tasks: 16, focus_minutes: 210, habits: 18, journal: 6, challenges: 4 },
};

async function fetchReport(sb, [from, to]) {
  const { data, error } = await sb.rpc('get_my_progress_report', { p_from: from, p_to: to, p_timezone: zone() });
  if (error) throw error;
  return data;
}

const FreeLabel = ({ ar }) => <span className="pr-free">{ar ? 'متاح مجانًا خلال فترة الانطلاق' : 'Free during the launch period'}</span>;

/* ---------- Monthly report ---------- */

// A lower number is only stated, never marked as a drop.
function compareText(now, before, running, ar) {
  if (now > before) return ar ? `أكتر بـ ${now - before} من الشهر اللي قبله` : `${now - before} more than the month before`;
  if (now === before) return ar ? 'زي الشهر اللي قبله' : 'Same as the month before';
  if (running) return ar ? `الشهر اللي قبله لحد نفس اليوم: ${before}` : `Month before, up to the same day: ${before}`;
  return ar ? `الشهر اللي قبله: ${before}` : `Month before: ${before}`;
}

export function MonthReport({ sb, session, lang, demo }) {
  const ar = lang === 'ar', guest = demo || !sb || !session, today = todayIso();
  const joined = joinDay(session), firstMonth = monthOf(joined), thisMonth = monthOf(today);
  const [month, setMonth] = useState(() => (guest || firstMonth === thisMonth ? thisMonth : addMonths(thisMonth, -1)));
  const [state, setState] = useState({ month: null });
  const ranges = monthRanges(month, today);
  const hasBefore = guest || month > firstMonth;

  useEffect(() => {
    if (guest) return;
    let live = true;
    const r = monthRanges(month, today);
    Promise.all([fetchReport(sb, r.now), month > firstMonth ? fetchReport(sb, r.before) : null])
      .then(([now, before]) => { if (live) setState({ month, now, before }); })
      .catch(e => { if (live) setState({ month, error: e.message }); });
    return () => { live = false; };
  }, [sb, guest, session?.user?.id, month, firstMonth, today]);

  const view = guest ? SAMPLE : state.month === month ? state : null;
  const { now, before, error } = view || {};
  const Older = ar ? ChevronRight : ChevronLeft, Newer = ar ? ChevronLeft : ChevronRight;
  const previousName = monthName(addMonths(month, -1), ar);
  const joinedMidBefore = !guest && hasBefore && addMonths(month, -1) === firstMonth && joined > firstMonth;

  return <section className="pr">
    <div className="pr-bar">
      <button type="button" className="icon-btn" disabled={guest || month <= firstMonth} onClick={() => setMonth(addMonths(month, -1))} aria-label={ar ? 'الشهر اللي قبله' : 'Previous month'}><Older size={18} /></button>
      <h2 aria-live="polite">{monthName(month, ar)}</h2>
      <button type="button" className="icon-btn" disabled={guest || month >= thisMonth} onClick={() => setMonth(addMonths(month, 1))} aria-label={ar ? 'الشهر اللي بعده' : 'Next month'}><Newer size={18} /></button>
      <FreeLabel ar={ar} />
    </div>
    {guest && <p className="pr-note">{ar ? 'الأرقام دي مثال. بعد تسجيل الدخول هيظهر هنا تقريرك.' : 'These numbers are a sample. Sign in to see your own report.'}</p>}
    {!guest && ranges.running && hasBefore && <p className="pr-note">{ar ? 'الشهر لسه ماشي، فالمقارنة مع نفس عدد الأيام من الشهر اللي قبله.' : 'This month is still running, so it is compared with the same number of days of the month before.'}</p>}
    {error ? <div className="error-banner">{error}</div> : !view ? <div className="loading"><span className="spinner" />{ar ? 'بنجهّز التقرير…' : 'Preparing your report…'}</div> : <>
      {isEmpty(now) ? <div className="panel pr-text"><h3>{ar ? 'مفيش حاجة متسجلة في الشهر ده' : 'Nothing recorded this month'}</h3><p>{ar ? 'وده عادي، الشهور مش زي بعضها. أي خطوة صغيرة هتظهر هنا.' : 'That is fine; months differ. Any small step will show up here.'}</p></div> : <>
        {!hasBefore && <p className="pr-note">{ar ? w('ده أول شهر ليكي هنا، فالتقرير بيعرض بدايتك من غير مقارنة. المقارنة هتبدأ من الشهر الجاي.', 'ده أول شهر ليك هنا، فالتقرير بيعرض بدايتك من غير مقارنة. المقارنة هتبدأ من الشهر الجاي.') : 'This is your first month here, so the report shows your starting point. Comparison begins next month.'}</p>}
        {joinedMidBefore && <p className="pr-note">{ar ? `بدايتك هنا كانت يوم ${dayName(joined, ar)}، فالشهر اللي قبله مش شهر كامل.` : `You joined on ${dayName(joined, ar)}, so the month before is not a full month.`}</p>}
        {hasBefore && <div className="pr-legend"><span><i className="now" />{monthName(month, ar)}</span><span><i className="before" />{previousName}</span></div>}
        <div className="pr-grid">{METRICS.map(([key, a, e]) => {
          const n = Number(now[key]) || 0, b = Number(before?.[key]) || 0, max = Math.max(n, b, 1);
          return <div className="panel pr-metric" key={key}>
            <span>{ar ? a : e}</span><strong>{n}</strong>
            {hasBefore && <><div className="pr-bars" aria-hidden="true"><i className="now" style={{ width: n / max * 100 + '%' }} /><i className="before" style={{ width: b / max * 100 + '%' }} /></div>
              <small>{compareText(n, b, ranges.running, ar)}</small></>}
          </div>;
        })}</div>
        {now.lesson_list?.length > 0 && <div className="panel pr-text"><h3>{ar ? 'دروس خلصت في الشهر ده' : 'Lessons you finished this month'}</h3><ul>{now.lesson_list.map(l => <li key={l.id}>{pick(l.title, ar)}</li>)}</ul></div>}
        {now.highlights?.length > 0 && <div className="panel pr-text"><h3>{ar ? 'من أحلى اللي في مذكّراتك' : 'Highlights from your journal'}</h3>{now.highlights.map((h, i) => <blockquote key={i}><p>{h.text}</p><small>{dayName(h.day, ar)}</small></blockquote>)}</div>}
        {Object.keys(now.moods || {}).length > 0 && <div className="panel pr-text"><h3>{ar ? 'إحساسك في التدوينات' : 'How you felt in your entries'}</h3><div className="pr-chips">{Object.keys(MOODS).filter(m => now.moods[m]).map(m => <span key={m}>{MOODS[m][ar ? 0 : 1]} <b>{now.moods[m]}</b></span>)}</div></div>}
      </>}
      <p className="pr-foot">{ar ? 'الصلاة والأذكار وصحبة القرآن وعادات العبادة وتحدياتها مش في التقرير عن قصد: العبادة مش أرقام بنقارنها.' : 'Prayer, adhkar, the Quran path, and worship habits and challenges are left out on purpose: worship is not a number to compare.'}</p>
    </>}
  </section>;
}

/* ---------- Review every three months ---------- */

const QUESTIONS = [
  { key: 'changed', ar: () => 'إيه اللي اتغيّر فيك في الشهور دي؟', en: 'What changed in you over these months?', hintAr: 'في تفكيرك، أو ردود أفعالك، أو علاقتك بنفسك وباللي حواليك.', hintEn: 'In your thinking, your reactions, or how you relate to yourself and others.' },
  { key: 'proud', ar: () => w('إيه الحاجة اللي عملتيها وتستاهل تتقدّر؟', 'إيه الحاجة اللي عملتها وتستاهل تتقدّر؟'), en: 'What did you do that deserves credit?', hintAr: 'حتى لو صغيرة، وحتى لو محدش خد باله منها.', hintEn: 'Even if it was small, and even if nobody noticed.' },
  { key: 'heavy', ar: () => 'إيه اللي كان تقيل عليك؟ وإيه اللي ممكن يخففه؟', en: 'What felt heavy, and what could make it lighter?', hintAr: 'من غير لوم. الظروف جزء من الصورة.', hintEn: 'No blame. Circumstances are part of the picture.' },
  { key: 'applied', ar: () => w('إيه حاجة اتعلمتيها وطبقتيها فعلًا؟', 'إيه حاجة اتعلمتها وطبقتها فعلًا؟'), en: 'What did you learn and actually apply?', hintAr: 'موقف واحد حقيقي كفاية.', hintEn: 'One real situation is enough.' },
  { key: 'decision', ar: () => 'إيه القرار أو الحد اللي مستني منك خطوة؟', en: 'Which decision or boundary is waiting for a step from you?', hintAr: 'وإيه اللي مأخّره لحد دلوقتي؟', hintEn: 'And what has been holding it back?' },
  { key: 'focus', ar: () => w('تحبي تركزي على إيه في الـ 3 شهور الجايين؟', 'إيه اللي يستاهل تركيزك في الـ 3 شهور الجايين؟'), en: 'What deserves your focus in the next three months?', hintAr: 'حاجة واحدة أحسن من خمسة. هنفكرك بيها في المراجعة الجاية.', hintEn: 'One thing beats five. We will bring it back in your next review.' },
  { key: 'step', ar: () => 'إيه أول خطوة صغيرة؟', en: 'What is the first small step?', hintAr: 'خطوة تتعمل في أقل من نص ساعة، وممكن تنضاف لمهامك من هنا.', hintEn: 'Something that takes under half an hour. You can add it to your tasks from here.' },
];

function ThreeMonths({ sb, months, today, ar, sample }) {
  const [rows, setRows] = useState(null), [error, setError] = useState('');
  const key = months.join();
  useEffect(() => {
    setRows(null); setError('');
    if (sample) { setRows([SAMPLE.before, SAMPLE.now, null]); return; }
    let live = true;
    Promise.all(key.split(',').map(m => (m > today ? null : fetchReport(sb, [m, monthEnd(m) < today ? monthEnd(m) : today]))))
      .then(r => { if (live) setRows(r); }).catch(e => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [sb, key, today, sample]);
  if (error) return <div className="error-banner">{error}</div>;
  if (!rows) return <div className="loading"><span className="spinner" /></div>;
  return <div className="pr-table"><table>
    <thead><tr><td />{months.map(m => <th scope="col" key={m}>{new Date(m + 'T12:00:00').toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-US', { month: 'long' })}</th>)}</tr></thead>
    <tbody>{METRICS.map(([k, a, e]) => <tr key={k}><th scope="row">{ar ? a : e}</th>{rows.map((r, i) => <td key={i}>{r ? Number(r[k]) || 0 : '—'}</td>)}</tr>)}</tbody>
  </table></div>;
}

export function QuarterReview({ sb, session, lang, demo, notify, onChanged }) {
  const ar = lang === 'ar', guest = demo || !sb || !session, today = todayIso(), uid = session?.user?.id;
  const [reviews, setReviews] = useState(guest ? [] : null), [error, setError] = useState('');
  const [chosen, setChosen] = useState(null), [step, setStep] = useState(0), [editing, setEditing] = useState(false);
  const [answers, setAnswers] = useState({}), [saving, setSaving] = useState(false), [adding, setAdding] = useState(false);
  const saved = useRef('{}'), queue = useRef(Promise.resolve(true));

  useEffect(() => {
    if (guest) { setReviews([]); return; }
    let live = true;
    sb.from('user_progress_reviews').select('period_start,answers,finished_at').order('period_start')
      .then(({ data, error: e }) => { if (!live) return; if (e) setError(e.message); else setReviews(data); });
    return () => { live = false; };
  }, [sb, guest, uid]);

  // Saved reviews keep the count, so a change of time zone cannot shift the periods.
  const joinMonth = monthOf(joinDay(session)), firstSaved = reviews?.[0]?.period_start;
  const base = !firstSaved ? joinMonth : addMonths(firstSaved, -3 * Math.max(0, Math.floor(monthsBetween(joinMonth, firstSaved) / 3)));
  const periods = useMemo(() => reviewPeriods(base, today), [base, today]);
  const find = start => reviews?.find(r => r.period_start === start);
  const due = periods.find(p => p.ended && !find(p.start)?.finished_at);
  const latestEnded = periods.find(p => p.ended);
  const start = chosen || (due && due === latestEnded ? due.start : periods[0].start);
  const period = periods.find(p => p.start === start) || periods[0];
  const review = find(period.start);
  const previous = [...(reviews || [])].reverse().find(r => r.period_start < period.start && r.answers?.focus);
  const loaded = reviews !== null;

  // Load the stored answers when the period changes, not after every save.
  useEffect(() => {
    if (!loaded) return;
    const a = find(period.start)?.answers || {};
    saved.current = JSON.stringify(a); setAnswers(a); setStep(0); setEditing(false);
  }, [loaded, period.start]);

  const save = useCallback((next, finished) => {
    if (guest) { notify(ar ? 'سجّل الدخول عشان تحفظ مراجعتك' : 'Sign in to save your review'); return Promise.resolve(false); }
    const text = JSON.stringify(next);
    if (finished === undefined && text === saved.current) return queue.current;
    saved.current = text;
    const at = period.start;
    const run = async () => {
      setSaving(true);
      const row = { period_start: at, answers: next };
      if (finished !== undefined) row.finished_at = finished;
      const { data, error: e } = await sb.from('user_progress_reviews').upsert(row, { onConflict: 'user_id,period_start' }).select('period_start,answers,finished_at').single();
      setSaving(false);
      if (e) { saved.current = ''; notify((ar ? 'المراجعة متحفظتش: ' : 'Your review was not saved: ') + e.message); return false; }
      setReviews(list => [...(list || []).filter(r => r.period_start !== at), data].sort((x, y) => x.period_start.localeCompare(y.period_start)));
      return true;
    };
    // One at a time, so an older answer never lands after a newer one.
    const job = queue.current.then(run, run);
    queue.current = job;
    return job;
  }, [guest, ar, notify, sb, period.start]);

  // Moves at once; a failed save is announced and tried again with the next step.
  const go = n => { if (!guest) save(answers); setStep(n); };
  const finish = async () => {
    if (await save(answers, new Date().toISOString())) { setChosen(period.start); setEditing(false); setStep(0); notify(ar ? 'اتحفظت مراجعتك' : 'Your review is saved'); onChanged?.(); }
  };
  const addTask = async () => {
    const title = (answers.step || '').trim().slice(0, 200);
    if (!title || adding) return;
    if (guest) { notify(ar ? 'سجّل الدخول الأول' : 'Sign in first'); return; }
    setAdding(true);
    const { error: e } = await sb.from('user_task_instances').insert({ user_id: uid, title_override: { ar: title, en: title }, status: 'unscheduled', priority: 'normal', is_personal_task: true });
    if (e) notify(e.message);
    else { const next = { ...answers, task_added: title }; setAnswers(next); await save(next); notify(ar ? 'اتضافت لمهامك من غير موعد' : 'Added to your tasks, without a date'); onChanged?.(); }
    setAdding(false);
  };

  if (error) return <div className="error-banner">{error}</div>;
  if (!loaded) return <div className="loading"><span className="spinner" />{ar ? 'بنجهّز المراجعة…' : 'Preparing your review…'}</div>;

  const label = p => `${monthName(p.months[0], ar)} – ${monthName(p.months[2], ar)}`;
  const Back = ar ? ArrowRight : ArrowLeft, Next = ar ? ArrowLeft : ArrowRight;
  const readOnly = review?.finished_at && !editing;
  const q = QUESTIONS[step - 1];
  const taskAdded = answers.task_added && answers.task_added === (answers.step || '').trim().slice(0, 200);

  return <section className="pr">
    <div className="pr-bar">
      {periods.length > 1 ? <select value={period.start} aria-label={ar ? 'فترة المراجعة' : 'Review period'} onChange={async e => { const v = e.target.value; if (readOnly || guest || await save(answers)) setChosen(v); }}>{periods.map(p => <option key={p.start} value={p.start}>{label(p)}{find(p.start)?.finished_at ? ' ✓' : ''}</option>)}</select> : <h2>{label(period)}</h2>}
      <FreeLabel ar={ar} />
    </div>
    <p className="pr-note"><Lock size={14} /> {ar ? 'إجاباتك ليك لوحدك، ومش بتظهر في لوحة الإشراف. وكل الأسئلة اختيارية.' : 'Your answers are yours alone and do not appear in the admin dashboard. Every question is optional.'}</p>

    {readOnly ? <div className="panel pr-text">
      <h3>{ar ? 'مراجعتك' : 'Your review'}</h3>
      {QUESTIONS.filter(x => (answers[x.key] || '').trim()).map(x => <div className="pr-answer" key={x.key}><b>{ar ? x.ar() : x.en}</b><p>{answers[x.key]}</p></div>)}
      {!QUESTIONS.some(x => (answers[x.key] || '').trim()) && <p>{ar ? 'المراجعة دي خلصت من غير إجابات مكتوبة.' : 'This review was finished without written answers.'}</p>}
      <ThreeMonths sb={sb} months={period.months} today={today} ar={ar} />
      <button type="button" className="secondary-btn pr-fit" onClick={() => { setEditing(true); setStep(1); }}><Edit3 size={15} />{ar ? 'تعديل الإجابات' : 'Edit answers'}</button>
    </div> : <div className="panel pr-text pr-wizard">
      <div className="pr-steps" role="progressbar" aria-valuemin={0} aria-valuemax={QUESTIONS.length} aria-valuenow={step} aria-label={ar ? 'خطوات المراجعة' : 'Review steps'}>{[0, ...QUESTIONS].map((_, i) => <i key={i} className={i <= step ? 'on' : ''} />)}</div>
      {step === 0 ? <>
        <h3>{ar ? 'بصّة على الـ 3 شهور' : 'A look at the three months'}</h3>
        {!period.ended && <p>{ar ? `الفترة دي بتخلص يوم ${dayName(period.end, ar)}. ممكن الكتابة من دلوقتي والتكملة بعدين.` : `This period ends on ${dayName(period.end, ar)}. You can start writing now and continue later.`}</p>}
        <ThreeMonths sb={sb} months={period.months} today={today} ar={ar} sample={guest} />
        {previous && <blockquote><small>{ar ? 'تركيزك اللي كتبته في المراجعة اللي فاتت' : 'The focus you wrote in your last review'}</small><p>{previous.answers.focus}</p></blockquote>}
        <p>{ar ? '7 أسئلة قصيرة، والإجابات بتتحفظ مع كل خطوة.' : '7 short questions. Your answers are saved at each step.'}</p>
      </> : <>
        <label htmlFor="pr-answer"><h3>{ar ? q.ar() : q.en}</h3></label>
        <p>{ar ? q.hintAr : q.hintEn}</p>
        <textarea id="pr-answer" key={q.key} rows="6" maxLength="2000" value={answers[q.key] || ''} onChange={e => setAnswers({ ...answers, [q.key]: e.target.value })} onBlur={() => { if (!guest) save(answers); }} />
        {q.key === 'step' && (answers.step || '').trim() && <button type="button" className="secondary-btn pr-fit" disabled={taskAdded || adding} onClick={addTask}>{taskAdded ? <Check size={15} /> : <Plus size={15} />}{taskAdded ? (ar ? 'موجودة في مهامك' : 'In your tasks') : (ar ? 'ضيفها لمهامي' : 'Add to my tasks')}</button>}
      </>}
      <div className="pr-actions">
        {step > 0 && <button type="button" className="secondary-btn" onClick={() => go(step - 1)}><Back size={15} />{ar ? 'اللي قبله' : 'Back'}</button>}
        <span className="pr-saving" role="status">{saving ? (ar ? 'بيتحفظ…' : 'Saving…') : ''}</span>
        {step < QUESTIONS.length ? <button type="button" className="primary-btn" onClick={() => go(step + 1)}>{step === 0 ? (ar ? 'نبدأ' : 'Begin') : (answers[q.key] || '').trim() ? (ar ? 'اللي بعده' : 'Next') : (ar ? 'نعدّي السؤال ده' : 'Skip this one')}<Next size={15} /></button>
          : <button type="button" className="primary-btn" onClick={finish}><Check size={15} />{ar ? 'خلصت المراجعة' : 'Finish review'}</button>}
      </div>
    </div>}
  </section>;
}

/* ---------- Small reminder on the dashboard ---------- */

const HIDE_KEY = 'adult-self-progress-nudge';
const daysSince = (day, today) => Math.round((new Date(today + 'T12:00:00') - new Date(day + 'T12:00:00')) / 864e5);

export function ProgressNudge({ sb, session, lang, onGo }) {
  const ar = lang === 'ar', uid = session?.user?.id;
  const [nudge, setNudge] = useState(null);
  useEffect(() => {
    setNudge(null);
    if (!sb || !uid) return;
    let live = true;
    const today = todayIso(), joinMonth = monthOf(joinDay(session)), hidden = localStorage.getItem(HIDE_KEY) || '';
    const show = n => { if (live && !hidden.split(' ').includes(n.id)) { setNudge(n); return true; } return false; };
    (async () => {
      const ended = reviewPeriods(joinMonth, today).find(p => p.ended);
      if (ended && daysSince(ended.end, today) <= 30) {
        const { data, error } = await sb.from('user_progress_reviews').select('finished_at').eq('period_start', ended.start).maybeSingle();
        if (!error && !data?.finished_at && show({ id: 'q' + ended.start, tab: 'review' })) return;
      }
      const last = addMonths(monthOf(today), -1);
      if (Number(today.slice(8)) <= 7 && last >= joinMonth) {
        const report = await fetchReport(sb, [last, monthEnd(last)]).catch(() => null);
        if (!isEmpty(report)) show({ id: 'm' + last, tab: 'month', month: last });
      }
    })();
    return () => { live = false; };
  }, [sb, uid]);
  if (!nudge) return null;
  const hide = () => { localStorage.setItem(HIDE_KEY, [...(localStorage.getItem(HIDE_KEY) || '').split(' ').filter(Boolean).slice(-5), nudge.id].join(' ')); setNudge(null); };
  return <div className="panel pr-nudge"><TrendingUp size={18} />
    <span>{nudge.tab === 'review' ? (ar ? 'عدّى 3 شهور. وقت هادي للمراجعة، لما يناسبك.' : 'Three months have passed. A quiet moment to look back, whenever it suits you.') : (ar ? `تقرير ${monthName(nudge.month, ar)} جاهز.` : `Your ${monthName(nudge.month, ar)} report is ready.`)}</span>
    <button type="button" className="text-link" onClick={() => { writePlace('growth.tab', nudge.tab); onGo('growth'); }}>{nudge.tab === 'review' ? (ar ? 'افتح المراجعة' : 'Open review') : (ar ? 'افتح التقرير' : 'Open report')}</button>
    <button type="button" className="icon-btn small" onClick={hide} aria-label={ar ? 'إخفاء' : 'Hide'}><X size={15} /></button>
  </div>;
}

/* ---------- Tabs of the growth page ---------- */

const TABS = [['month', 'تقرير الشهر', 'Monthly report'], ['review', 'مراجعة كل 3 شهور', 'Three-month review'], ['all', 'كل رحلتي', 'Whole journey']];

export function GrowthTabs({ children, ...props }) {
  const ar = props.lang === 'ar';
  const [tab, setTab] = useState(() => { const v = readPlace('growth.tab', 'month'); return TABS.some(t => t[0] === v) ? v : 'month'; });
  useEffect(() => { writePlace('growth.tab', tab); }, [tab]);
  return <>
    <div className="pr-tabs" role="group" aria-label={ar ? 'أقسام الصفحة' : 'Page sections'}>{TABS.map(([id, a, e]) => <button type="button" key={id} aria-pressed={tab === id} onClick={() => { playSound('tap'); setTab(id); }}>{ar ? a : e}</button>)}</div>
    {tab === 'month' ? <MonthReport {...props} /> : tab === 'review' ? <QuarterReview {...props} /> : children}
  </>;
}
