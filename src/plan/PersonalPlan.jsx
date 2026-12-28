import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, CalendarDays, Check, CheckCircle2, Clock3, Lock, Pencil, Route, Trash2, Undo2 } from 'lucide-react';
import '../curriculum/curriculum.css';
import './plan.css';
import { w } from '../wording.js';
import { forgetScroll, writePlace } from '../keepPlace.js';
import { playSound } from '../sounds.js';
import { DAYS, EMPTY_ANSWERS, FOCUSES, FOCUS_GROUPS, MAX_FOCUS, MINUTES, STAGES, TIMES, buildPlan, candidates, cleanAnswers, dayKey, effort, isComplete, reasonFor, schedule, weeksLeft } from './planRules.js';

const tr = (v, l) => (v && typeof v === 'object' ? v[l] || v.ar || v.en || '' : v || '');
const DAY_NAMES = { ar: ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'], en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] };
// Approved by the site owner word for word; do not edit.
const CARE_NOTICE = 'المحتوى ده للتزكية والدعم الإيماني، ومش بديل عن الطبيب أو العلاج النفسي. التعب النفسي مش دليل على ضعف الإيمان.';
const CARE_NOTICE_EN = 'This content is for spiritual growth and support. It does not replace a doctor or therapy. Struggling mentally is not a sign of weak faith.';

// A visitor's plan lives in memory only, so it survives the sign-in screen and is saved to the new account.
let guestDraft = null;

function usePlan(sb, session, demo) {
  const uid = session?.user?.id;
  const [state, setState] = useState({ loading: true, failed: false, lessons: [], modules: [], done: new Set(), plan: null });
  const load = useCallback(async () => {
    if (!sb || demo) return { loading: false, failed: false, lessons: [], modules: [], done: new Set(), plan: null };
    const [l, m, p, mine] = await Promise.all([
      sb.from('lessons').select('id,module_id,code,title,estimated_effort_minutes').eq('status', 'published'),
      sb.from('modules').select('id,title').eq('status', 'published'),
      uid ? sb.from('user_lesson_progress').select('lesson_id').eq('user_id', uid).eq('status', 'completed') : { data: [] },
      uid ? sb.from('user_personal_plans').select('answers,lesson_codes,sittings').eq('user_id', uid).maybeSingle() : { data: guestDraft },
    ]);
    const failed = !!(l.error || m.error || p.error || mine.error);
    let plan = mine.data || null;
    if (uid && guestDraft && !failed) {
      if (!plan) {
        const { error } = await sb.from('user_personal_plans').insert({ user_id: uid, ...guestDraft });
        if (!error) plan = guestDraft;
      }
      guestDraft = null;
    }
    const codeById = Object.fromEntries((l.data || []).map(x => [x.id, x.code]));
    return { loading: false, failed, lessons: l.data || [], modules: m.data || [], done: new Set((p.data || []).map(x => codeById[x.lesson_id]).filter(Boolean)), plan };
  }, [sb, uid, demo]);
  useEffect(() => {
    let live = true;
    setState(s => ({ ...s, loading: true }));
    load().then(s => { if (live) setState(s); });
    return () => { live = false; };
  }, [load]);
  const byCode = useMemo(() => Object.fromEntries(state.lessons.map(l => [l.code, l])), [state.lessons]);
  const plan = useMemo(() => {
    if (!state.plan) return null;
    const answers = cleanAnswers(state.plan.answers);
    if (!isComplete(answers)) return null;
    return { answers, codes: state.plan.lesson_codes || [], sittings: Array.isArray(state.plan.sittings) ? state.plan.sittings : [] };
  }, [state.plan]);
  return { ...state, uid, byCode, plan, setState, reload: () => load().then(setState) };
}

export function openLessonInRoadmap(lesson, onGo) {
  writePlace('roadmap.query', '');
  writePlace('roadmap.module', lesson.module_id);
  writePlace('roadmap.lesson', lesson.id);
  forgetScroll('roadmap/' + lesson.id);
  onGo('roadmap');
}

function Choice({ on, onClick, children, multi, badge }) {
  return <button type="button" className={'pp-choice' + (on ? ' is-on' : '')} role={multi ? 'checkbox' : 'radio'} aria-checked={on} onClick={onClick}><span className="pp-mark">{badge || (on ? <Check size={13} /> : null)}</span><span>{children}</span></button>;
}

function Questions({ ar, initial, saving, onDone, onCancel }) {
  const [step, setStep] = useState(0);
  const [a, setA] = useState(initial);
  const head = useRef(null);
  const i = ar ? 0 : 1;
  const set = patch => setA(v => ({ ...v, ...patch }));
  const go = n => { setStep(n); };
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } head.current?.focus(); head.current?.scrollIntoView({ block: 'center' }); }, [step]);
  const label = x => (ar && x.labelF ? w(x.labelF, x.label[0]) : x.label[i]);
  const toggleFocus = id => setA(v => ({ ...v, focus: v.focus.includes(id) ? v.focus.filter(f => f !== id) : v.focus.length < MAX_FOCUS ? [...v.focus, id] : v.focus }));
  const toggleDay = d => setA(v => ({ ...v, days: DAYS.filter(x => (x === d ? !v.days.includes(d) : v.days.includes(x))) }));
  const steps = [
    { title: ar ? 'إيه أكتر حاجة تعباك الفترة دي؟' : 'What weighs on you most these days?',
      hint: ar ? w('اختاري حاجة أو اتنين، وابدئي بالأهم.', 'اختار حاجة أو اتنين، وابدأ بالأهم.') : 'Pick one or two, the most important first.', ok: a.focus.length > 0,
      body: FOCUS_GROUPS.map(g => <div className="pp-group" key={g.title[1]} role="group" aria-label={g.title[i]}><h3>{g.title[i]}</h3><div className="pp-choices">{g.items.map(x => { const at = a.focus.indexOf(x.id); return <Choice key={x.id} multi on={at >= 0} badge={at >= 0 ? at + 1 : null} onClick={() => toggleFocus(x.id)}>{label(x)}</Choice>; })}</div></div>) },
    { title: ar ? 'إيه أقرب وصف لظروفك دلوقتي؟' : 'What best describes your life right now?', hint: '', ok: !!a.stage,
      body: <div className="pp-choices" role="radiogroup">{STAGES.map(s => <Choice key={s.id} on={a.stage === s.id} onClick={() => set({ stage: s.id })}>{label(s)}</Choice>)}</div> },
    { title: ar ? 'أنهي أيام فيها مساحة ليك؟' : 'Which days have room for you?',
      hint: ar ? 'يومين تلاتة كفاية جدًا. الهدف إن الخطة تكمل، مش تزحم.' : 'Two or three are plenty. The plan should last, not crowd you.', ok: a.days.length > 0,
      body: <div className="pp-choices pp-days">{DAYS.map(d => <Choice key={d} multi on={a.days.includes(d)} onClick={() => toggleDay(d)}>{DAY_NAMES[ar ? 'ar' : 'en'][d]}</Choice>)}</div> },
    { title: ar ? 'قد إيه وإمتى في اليوم؟' : 'How long, and when in the day?', hint: '', ok: a.minutes > 0 && !!a.time,
      body: <><div className="pp-group"><h3>{ar ? 'مدة الجلسة' : 'Sitting length'}</h3><div className="pp-choices pp-days" role="radiogroup">{MINUTES.map(m => <Choice key={m} on={a.minutes === m} onClick={() => set({ minutes: m })}>{ar ? `${m} دقيقة` : `${m} minutes`}</Choice>)}</div></div>
        <div className="pp-group"><h3>{ar ? 'أنسب وقت' : 'Best time'}</h3><div className="pp-choices pp-days" role="radiogroup">{TIMES.map(x => <Choice key={x.id} on={a.time === x.id} onClick={() => set({ time: x.id })}>{x.label[i]}</Choice>)}</div></div></> },
  ];
  const s = steps[step], last = step === steps.length - 1;
  const Next = ar ? ArrowLeft : ArrowRight, Prev = ar ? ArrowRight : ArrowLeft;
  return (
    <section className="panel pp-questions">
      <div className="pp-steps"><small>{ar ? `سؤال ${step + 1} من ${steps.length}` : `Question ${step + 1} of ${steps.length}`}</small><span aria-hidden="true">{steps.map((_, n) => <i key={n} className={n <= step ? 'on' : ''} />)}</span></div>
      <h2 ref={head} tabIndex={-1}>{s.title}</h2>
      {s.hint && <p className="pp-hint">{s.hint}</p>}
      {s.body}
      <div className="pp-actions">
        {step > 0 ? <button type="button" className="ghost-btn" onClick={() => go(step - 1)}><Prev size={16} />{ar ? 'السؤال اللي قبله' : 'Previous'}</button> : onCancel ? <button type="button" className="ghost-btn" onClick={onCancel}>{ar ? 'إلغاء' : 'Cancel'}</button> : <span />}
        <button type="button" className="primary-btn" disabled={!s.ok || saving} onClick={() => (last ? onDone(a) : go(step + 1))}>{last ? (ar ? 'جهّز خطتي' : 'Build my plan') : (ar ? 'التالي' : 'Next')}{!last && <Next size={16} />}</button>
      </div>
      <p className="pp-private"><Lock size={14} />{ar ? w('الأسئلة دي بترتب الدروس بس، ومش اختبار نفسي ولا تشخيص. إجاباتك خاصة بيكي ومحدش غيرك بيشوفها على الموقع.', 'الأسئلة دي بترتب الدروس بس، ومش اختبار نفسي ولا تشخيص. إجاباتك خاصة بيك ومحدش غيرك بيشوفها على الموقع.') : 'These questions only order the lessons. They are not a psychological test or a diagnosis. Your answers are private and nobody else on the site can see them.'}</p>
    </section>
  );
}

export default function PersonalPlanPage({ sb, session, lang, demo, notify, onGo, onProgress, PageHead }) {
  const ar = lang === 'ar', i = ar ? 0 : 1;
  const { loading, failed, modules, byCode, done, plan, uid, setState, reload } = usePlan(sb, session, demo);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const modTitle = useMemo(() => Object.fromEntries(modules.map(m => [m.id, m.title])), [modules]);
  const saveFailed = () => notify(ar ? w('ماتحفظتش. جرّبي تاني.', 'ماتحفظتش. جرّب تاني.') : 'Not saved. Please try again.');

  const save = async row => {
    if (uid) {
      const { error } = await sb.from('user_personal_plans').upsert({ user_id: uid, ...row }, { onConflict: 'user_id' });
      if (error) { saveFailed(); return false; }
    } else guestDraft = row;
    setState(s => ({ ...s, plan: row }));
    return true;
  };
  const create = async answers => {
    setBusy(true);
    const ok = await save({ answers, lesson_codes: buildPlan(answers, byCode, done), sittings: plan?.sittings || [] });
    setBusy(false);
    if (ok) { setEditing(false); window.scrollTo(0, 0); }
  };
  const remove = async () => {
    setBusy(true);
    const { error } = uid ? await sb.from('user_personal_plans').delete().eq('user_id', uid) : {};
    setBusy(false);
    if (error) return saveFailed();
    guestDraft = null; setConfirming(false); setState(s => ({ ...s, plan: null }));
  };
  // The lesson mark is the same one as in the lesson page, so both places always agree.
  const setDone = async (code, value) => {
    const { error } = await sb.rpc('set_my_lesson_done', { p_lesson_id: byCode[code].id, p_done: value });
    if (error) { saveFailed(); return false; }
    if (value) playSound('done');
    setState(s => { const next = new Set(s.done); if (value) next.add(code); else next.delete(code); return { ...s, done: next }; });
    onProgress?.();
    return true;
  };
  const row = sittings => ({ answers: plan.answers, lesson_codes: plan.codes, sittings });
  const today = dayKey(new Date());
  const tick = async item => {
    if (!uid) return notify(ar ? 'سجّل الدخول عشان تحفظ خطتك.' : 'Sign in to save your plan.');
    setBusy(true);
    if (await save(row([...plan.sittings, { l: item.code, d: today, m: item.minutes, ...(item.finishes ? { f: 1 } : {}) }])) && item.finishes) await setDone(item.code, true);
    setBusy(false);
  };
  const lastSitting = plan?.sittings[plan.sittings.length - 1];
  const undo = async () => {
    setBusy(true);
    if (await save(row(plan.sittings.slice(0, -1))) && lastSitting.f && byCode[lastSitting.l]) await setDone(lastSitting.l, false);
    setBusy(false);
  };

  const head = <PageHead kicker={ar ? 'على مقاسك' : 'MADE FOR YOU'} title={ar ? 'خطتي الشخصية' : 'My Personal Plan'} desc={ar ? 'كام سؤال عن ظروفك ووقتك، ويطلعلك ترتيب دروس وجدول أسبوعي يناسبك. المسار الكامل مفتوح زي ما هو.' : 'A few questions about your life and time, then an order of lessons and a weekly schedule that fits. The full roadmap stays open as it is.'} action={<span className="launch-free">{ar ? 'متاح مجانًا خلال فترة الانطلاق' : 'Free during the launch period'}</span>} />;
  if (loading) return <div className="content">{head}<div className="loading"><span className="spinner" />{ar ? 'لحظة…' : 'One moment…'}</div></div>;
  if (failed) return <div className="content">{head}<div className="empty-inline">{ar ? 'الخطة مش بتفتح دلوقتي.' : 'The plan could not load.'} <button className="ghost-btn" onClick={reload}>{ar ? 'حاول مرة ثانية' : 'Try again'}</button></div></div>;
  if (!plan || editing) return <div className="content">{head}<Questions ar={ar} initial={plan?.answers || EMPTY_ANSWERS} saving={busy} onDone={create} onCancel={plan ? () => setEditing(false) : null} /></div>;

  const { answers, sittings } = plan;
  const codes = plan.codes.filter(c => byCode[c]);
  const ctx = { codes, answers, byCode, done, sittings };
  const week = schedule({ ...ctx, from: new Date() });
  const weeks = weeksLeft(ctx);
  const doneCount = codes.filter(c => done.has(c)).length;
  const later = candidates(answers).map(x => x.code).filter(c => byCode[c] && !codes.includes(c) && !done.has(c));
  const finished = weeks === 0;
  const time = TIMES.find(x => x.id === answers.time);
  const care = answers.focus.some(f => FOCUSES[f].care);
  const todayDone = sittings.filter(s => s.d === today && byCode[s.l]);
  const title = c => tr(byCode[c].title, lang);
  return (
    <div className="content pp-page">
      {head}
      {!uid && <div className="pp-note"><span>{ar ? w('خطتك جاهزة. سجّلي الدخول من فوق عشان تتحفظ.', 'خطتك جاهزة. سجّل الدخول من فوق عشان تتحفظ.') : 'Your plan is ready. Sign in from the top to save it.'}</span></div>}
      <section className="panel pp-summary">
        <div>
          <h2>{answers.focus.map(f => FOCUSES[f].short[i]).join(ar ? '، و' : ' and ')}</h2>
          <p>{[ar ? `${answers.days.length === 1 ? 'يوم واحد' : answers.days.length === 2 ? 'يومين' : answers.days.length > 10 ? answers.days.length : `${answers.days.length} أيام`} في الأسبوع` : `${answers.days.length} day${answers.days.length > 1 ? 's' : ''} a week`, ar ? `${answers.minutes} دقيقة` : `${answers.minutes} minutes`, time.id === 'any' ? '' : time.label[i]].filter(Boolean).join(' · ')}</p>
          <p>{finished ? '' : ar ? `باقي حوالي ${weeks === 1 ? 'أسبوع' : weeks === 2 ? 'أسبوعين' : weeks <= 10 ? `${weeks} أسابيع` : `${weeks} أسبوع`} على مهلك` : `About ${weeks} week${weeks > 1 ? 's' : ''} left, at your own pace`}</p>
        </div>
        <button className="secondary-btn" onClick={() => setEditing(true)}><Pencil size={15} />{ar ? w('غيّري إجاباتك', 'غيّر إجاباتك') : 'Change my answers'}</button>
      </section>
      {care && <p className="pp-care">{ar ? CARE_NOTICE : CARE_NOTICE_EN}</p>}

      {finished ? (
        <section className="panel pp-finished"><CheckCircle2 size={26} /><div><h2>{ar ? 'خلّصت المرحلة دي' : 'You finished this stage'}</h2><p>{later.length ? (ar ? 'فيه دروس تانية من نفس اختياراتك لما يناسبك وقت.' : 'More lessons from the same choices are ready whenever you are.') : (ar ? w('تقدري تغيّري إجاباتك وتبدئي خطة جديدة.', 'تقدر تغيّر إجاباتك وتبدأ خطة جديدة.') : 'You can change your answers and start a new plan.')}</p></div>
          {later.length > 0 && <button className="primary-btn" disabled={busy} onClick={() => create(answers)}>{ar ? 'المرحلة الجاية' : 'Next stage'}</button>}
          {lastSitting && lastSitting.d === today && <button className="ghost-btn" disabled={busy} onClick={undo}><Undo2 size={15} />{ar ? 'تراجع' : 'Undo'}</button>}
        </section>
      ) : (
        <section className="panel pp-week">
          <h2><CalendarDays size={18} />{ar ? 'أسبوعك الجاي' : 'Your next seven days'}</h2>
          <p className="pp-hint">{ar ? 'لو يوم فات، الجدول بيتحرك معاك لوحده. مفيش متأخرات.' : 'If you miss a day, the schedule moves with you. Nothing is ever late.'}</p>
          <ol>{week.map((d, n) => (
            <li key={d.date} className={(n === 0 ? 'is-today ' : '') + (d.items.length || (n === 0 && todayDone.length) ? '' : 'is-rest')}>
              <b>{n === 0 ? (ar ? 'النهارده' : 'Today') : DAY_NAMES[ar ? 'ar' : 'en'][d.day]}</b>
              <div>
                {n === 0 && todayDone.map((s, k) => <div className="pp-sitting is-done" key={k}><CheckCircle2 size={17} /><span>{title(s.l)}<small>{ar ? 'خلصت' : 'Done'}</small></span>{s === lastSitting && <button className="ghost-btn" disabled={busy} onClick={undo}><Undo2 size={14} />{ar ? 'تراجع' : 'Undo'}</button>}</div>)}
                {d.items.map(x => (
                  <div className="pp-sitting" key={x.code}>
                    <button type="button" className="pp-link" onClick={() => openLessonInRoadmap(byCode[x.code], onGo)}><BookOpen size={17} /><span>{title(x.code)}<small>{ar ? `${x.minutes} ${x.minutes <= 10 ? 'دقايق' : 'دقيقة'}` : `${x.minutes} min`}{!x.finishes || x.minutes < effort(byCode[x.code]) ? (x.finishes ? (ar ? ' · آخر جزء' : ' · last part') : (ar ? ' · جزء من الدرس' : ' · part of the lesson')) : ''}</small></span></button>
                    {n === 0 && <button type="button" className="secondary-btn" disabled={busy} onClick={() => tick(x)}><Check size={15} />{x.finishes ? (ar ? 'خلّصت الدرس' : 'Lesson finished') : (ar ? 'خلّصت الجزء' : 'Part finished')}</button>}
                  </div>))}
                {!d.items.length && !(n === 0 && todayDone.length) && <span className="pp-rest">{d.planned ? (ar ? 'مساحة فاضية' : 'Free') : (ar ? 'راحة' : 'Rest')}</span>}
              </div>
            </li>))}</ol>
        </section>
      )}

      <section className="panel pp-order">
        <h2><Route size={18} />{ar ? 'ترتيب دروسك' : 'Your lessons in order'}</h2>
        <p className="pp-hint">{ar ? `${doneCount} من ${codes.length} خلصوا` : `${doneCount} of ${codes.length} finished`}</p>
        <ol>{codes.map((c, n) => { const why = reasonFor(c, answers); return (
          <li key={c}><button type="button" className="pp-link" onClick={() => openLessonInRoadmap(byCode[c], onGo)}>
            <span className={'pp-num' + (done.has(c) ? ' is-done' : '')}>{done.has(c) ? <Check size={15} role="img" aria-label={ar ? 'خلّصته' : 'Finished'} /> : n + 1}</span>
            <span>{title(c)}<small>{tr(modTitle[byCode[c].module_id], lang)}{why?.[i] ? (ar ? ` · عشان ${why[0]}` : ` · for ${why[1]}`) : ''}</small></span>
            <em><Clock3 size={13} />{ar ? `${effort(byCode[c])} د` : `${effort(byCode[c])} min`}</em>
          </button></li>); })}</ol>
        {!finished && later.length > 0 && <details><summary>{ar ? `للمرحلة الجاية (${later.length})` : `For the next stage (${later.length})`}</summary><ul>{later.map(c => <li key={c}>{title(c)}</li>)}</ul></details>}
      </section>
      <div className="pp-foot">
        <button type="button" className="ghost-btn" onClick={() => onGo('quran')}>{ar ? 'وردك اليومي في صحبة القرآن والسنة' : 'Your daily portion in Quran & Sunnah'}</button>
        {confirming ? <span className="pp-confirm">{ar ? 'نمسح الخطة والإجابات؟ علامات الدروس هتفضل.' : 'Delete the plan and answers? Lesson marks stay.'}<button className="ghost-btn" disabled={busy} onClick={remove}>{ar ? 'امسح' : 'Delete'}</button><button className="ghost-btn" onClick={() => setConfirming(false)}>{ar ? 'إلغاء' : 'Cancel'}</button></span>
          : <button type="button" className="ghost-btn" onClick={() => setConfirming(true)}><Trash2 size={14} />{ar ? 'مسح الخطة' : 'Delete plan'}</button>}
      </div>
    </div>
  );
}

// The dashboard's one "next lesson": the plan's when there is a plan with lessons left.
export function usePlanNext(sb, session, demo) {
  const { loading, failed, byCode, modules, done, plan } = usePlan(sb, session, demo);
  const day = !loading && plan ? schedule({ codes: plan.codes, answers: plan.answers, byCode, done, sittings: plan.sittings, from: new Date() }).find(d => d.items.length) : null;
  const l = day && byCode[day.items[0].code];
  return { loading, failed, hasPlan: !!plan, day: day ? { ...day, isToday: day.date === dayKey(new Date()) } : null,
    lesson: l ? { ...l, module_title: modules.find(m => m.id === l.module_id)?.title } : null };
}
export const planDayName = (day, ar) => (day.isToday ? (ar ? 'النهارده' : 'Today') : DAY_NAMES[ar ? 'ar' : 'en'][day.day]);

// Dashboard card: an invitation to make a plan, or a word when its stage is finished.
export function PersonalPlanCard({ planNext, lang, demo, onGo }) {
  const ar = lang === 'ar';
  const { loading, failed, hasPlan, lesson } = planNext;
  if (loading || failed || demo || lesson) return null;
  return (
    <button type="button" className="panel pp-card" onClick={() => onGo('plan')}>
      <Route size={20} />
      <span><b>{hasPlan ? (ar ? 'خطتي الشخصية' : 'My personal plan') : (ar ? w('ابدئي من هنا: خطتي الشخصية', 'ابدأ من هنا: خطتي الشخصية') : 'Start here: my personal plan')}</b><small>{!hasPlan
        ? (ar ? 'كام سؤال عنك، ويطلعلك ترتيب دروس وجدول على مقاسك' : 'A few questions about you, then lessons and a schedule that fit')
        : (ar ? 'خلّصت المرحلة دي' : 'You finished this stage')}</small></span>
      {ar ? <ArrowLeft size={16} /> : <ArrowRight size={16} />}
    </button>
  );
}
