import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, Check, ChevronDown, Clock3, ListFilter, RefreshCw, Settings2, SkipForward, Sparkles, X } from 'lucide-react';
import { browserTz, mergeSettings, ymdInTz } from '../devotion/prayerTimes.js';
import { openLessonInRoadmap } from '../plan/PersonalPlan.jsx';
import './challenges.css';

// Daily challenge widget. Sits next to the prayer & adhkar widget in .dashboard-top-widgets.
// Rules: one challenge per local day; swap or pick manually; skip without penalty;
// 5 points once per day (enforced in the database); no streaks anywhere.

const POINTS = 5;
const LS_DEVOTION = 'adult-self-devotion-settings'; // shared time zone + "show points" setting
const POINTS_EVENT = 'adult-self:points-changed';

const L = {
  // Arabic UI in the feminine form; ar (general) below swaps the few gendered words.
  ar_f: {
    kicker: 'تحدي اليوم', done: 'أنجزته', another: 'تحدي تاني', choose: 'اختيار تحدي', skip: 'تخطي النهارده',
    skipped: 'عدّيتي تحدي النهارده، وده عادي. بكرة يوم جديد، أو اختاري تحدي تاني دلوقتي لو حابة.',
    completed: 'أحسنتِ، التحدي خلص', min: 'د', points: 'نقاط', lesson: 'الدرس المرتبط', more: 'تفاصيل واختيارات', less: 'إخفاء التفاصيل',
    reflect: 'تأمل بعد الإنجاز (اختياري)', reflectPh: 'اكتبي اللي لاحظتيه…', save: 'حفظ التأمل', saved: 'اتحفظ التأمل',
    finish: 'تأكيد الإنجاز', cancel: 'إلغاء', loading: 'بنجهز تحدي اليوم…', empty: 'مفيش تحديات منشورة لسه. هتظهر هنا بعد المراجعة.',
    signIn: 'سجّل الدخول عشان يظهر تحدي اليوم ويتحفظ إنجازك.', error: 'ماقدرناش نحمّل التحدي. جرّبي تاني.', retry: 'إعادة المحاولة',
    pickTitle: 'اختاري تحدي اليوم', allDomains: 'كل المجالات', pick: 'اختيار', prefsTitle: 'المجالات المفضلة',
    prefsHint: 'لو اخترتي مجالات، تحدي اليوم هييجي منها. سيبيها فاضية لو عايزة تنوّع من كل المجالات.', prefsSave: 'حفظ',
    note: 'التخطي مش بينقّص حاجة، ومفيش سلاسل أيام. النقاط تشجيع اختياري بس.', demo: 'وضع تجريبي: مفيش حاجة بتتحفظ.',
    diff: ['', 'سهل', 'متوسط', 'محتاج مجهود'], noAlt: 'مفيش تحدي بديل دلوقتي.',
  },
  en: {
    kicker: "Today's challenge", done: 'I did it', another: 'Another one', choose: 'Choose', skip: 'Skip today',
    skipped: "You skipped today's challenge, and that's fine. A new day comes tomorrow, or pick another one now if you like.",
    completed: 'Well done, completed', min: 'min', points: 'pts', lesson: 'Linked lesson', more: 'Details & options', less: 'Hide details',
    reflect: 'Reflection (optional)', reflectPh: 'Write what you noticed…', save: 'Save reflection', saved: 'Reflection saved',
    finish: 'Confirm', cancel: 'Cancel', loading: "Preparing today's challenge…", empty: 'No challenges are published yet. They will appear here after the library is reviewed.',
    signIn: "Sign in to see today's challenge and save your progress.", error: 'Could not load the challenge. Please try again.', retry: 'Retry',
    pickTitle: "Choose today's challenge", allDomains: 'All domains', pick: 'Choose', prefsTitle: 'Preferred domains',
    prefsHint: 'If you choose domains, your daily challenge will come from them. Leave empty for variety across all domains.', prefsSave: 'Save',
    note: 'Skipping takes nothing away and there are no streaks. Points are optional encouragement only.', demo: 'Demo mode: nothing is saved.',
    diff: ['', 'Easy', 'Medium', 'Challenging'], noAlt: 'No alternative challenge right now.',
  },
};

L.ar = {
  ...L.ar_f,
  skipped: 'عدّيت تحدي النهارده، وده عادي. بكرة يوم جديد، أو اختار تحدي تاني دلوقتي لو حابب.',
  completed: 'أحسنت، التحدي خلص', reflectPh: 'اكتب اللي لاحظته…',
  signIn: 'سجّل الدخول عشان يظهر تحدي اليوم ويتحفظ إنجازك.', error: 'ماقدرناش نحمّل التحدي. جرّب تاني.',
  pickTitle: 'اختار تحدي اليوم',
  prefsHint: 'لو اخترت مجالات، تحدي اليوم هييجي منها. سيبها فاضية لو عايز تنوّع من كل المجالات.',
};

const DEMO = [
  { code: 'DC-EMO-001', domain_code: 'EMO', domain_title: { ar: 'الراحة والصحة النفسية', en: 'Rest & Emotional Wellbeing' }, difficulty: 1, duration_minutes: 3,
    title: { ar: 'تنفس مربع', en: 'Box breathing' },
    instructions: { ar: 'اتنفس بطريقة المربع: شهيق 4، حبس 4، زفير 4، حبس 4، لمدة تلات دقايق.', en: 'Do box breathing: inhale 4, hold 4, exhale 4, hold 4, for three minutes.' },
    reflection_prompt: { ar: 'إحساسك اتغير إزاي بعد التمرين؟', en: 'How did you feel after the exercise?' } },
  { code: 'DC-CHR-003', domain_code: 'CHR', domain_title: { ar: 'الأخلاق والقيم', en: 'Character & Values' }, difficulty: 1, duration_minutes: 5,
    title: { ar: 'كلمة طيبة مقصودة', en: 'A deliberate kind word' },
    instructions: { ar: 'قول كلمة تقدير صادقة ومحددة لتلات أشخاص النهارده.', en: 'Give sincere, specific appreciation to three people today.' },
    reflection_prompt: { ar: 'استقبلوا التقدير إزاي؟ وإنت حسيت بإيه؟', en: 'How did they receive it, and how did you feel?' },
    lesson: { code: 'P01-M04-L03', title: { ar: 'القيم الإسلامية: القيم الأساسية ومعانيها', en: 'Islamic Values: Core Values & Their Meanings' } } },
  { code: 'DC-LRN-001', domain_code: 'LRN', domain_title: { ar: 'التعلم والمعرفة', en: 'Learning & Knowledge' }, difficulty: 1, duration_minutes: 20,
    title: { ar: 'قراية عشر صفحات', en: 'Read ten pages' },
    instructions: { ar: 'اقرا عشر صفحات من كتاب نافع.', en: 'Read ten pages of a beneficial book.' },
    reflection_prompt: { ar: 'إيه الفكرة اللي عايز تفتكرها؟', en: 'Which idea do you want to remember?' } },
];

// Arabic text uses the feminine variant (ar_f) when the profile gender is female; otherwise the general form.
const tx = (o, lang, fem) => (o && ((lang === 'ar' && fem && o.ar_f) || o[lang] || o.ar || o.en)) || '';
const readDevotion = () => { try { return mergeSettings(JSON.parse(localStorage.getItem(LS_DEVOTION))); } catch { return mergeSettings(null); } };
const localDay = () => ymdInTz(readDevotion().location?.tz || browserTz(), new Date());

export default function DailyChallengeWidget({ sb, session, lang, demo, notify, gender, onGo }) {
  const ar = lang === 'ar';
  const fem = gender === 'female';
  const l = ar ? (fem ? L.ar_f : L.ar) : L.en;
  const signedIn = !!(sb && session && !demo);
  const [day, setDay] = useState(localDay);
  const [state, setState] = useState(null); // RPC payload: { status, challenge, reflection, points_awarded, ... }
  const [phase, setPhase] = useState('loading'); // loading | ready | empty | error | signedOut
  const [busy, setBusy] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [reflection, setReflection] = useState('');
  const [more, setMore] = useState(false);
  const [picker, setPicker] = useState(false);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const showPoints = readDevotion().showPoints !== false;

  // Follow the local day: re-check every minute and when the tab regains focus.
  useEffect(() => {
    const tick = () => setDay(localDay());
    const id = setInterval(tick, 60000);
    window.addEventListener('focus', tick);
    return () => { clearInterval(id); window.removeEventListener('focus', tick); };
  }, []);

  const apply = useCallback(data => {
    setState(data);
    setReflection(data?.reflection || '');
    setPhase(data ? 'ready' : 'empty');
  }, []);

  const load = useCallback(async () => {
    if (demo) {
      const i = Math.abs([...day].reduce((a, c) => a + c.charCodeAt(0), 0)) % DEMO.length;
      apply({ status: 'assigned', challenge: DEMO[i], reflection: null });
      return;
    }
    if (!signedIn) { setPhase('signedOut'); return; }
    setPhase(p => (p === 'ready' ? p : 'loading'));
    const { data, error } = await sb.rpc('get_my_daily_challenge', { p_local_date: day });
    if (error) { setPhase('error'); return; }
    apply(data);
  }, [demo, signedIn, sb, day, apply]);

  useEffect(() => { load(); }, [load, session?.user?.id]);

  const call = async (key, fn, args, after) => {
    if (demo) { after?.(); return; }
    setBusy(key);
    const { data, error } = await sb.rpc(fn, { p_local_date: day, ...args });
    setBusy('');
    if (error) {
      notify?.(/no alternative/.test(error.message) ? l.noAlt : l.error);
      return null;
    }
    apply(data);
    after?.(data);
    return data;
  };

  const demoUpdate = patch => setState(s => ({ ...s, ...patch }));

  const complete = () => call('done', 'complete_my_daily_challenge', { p_reflection: reflection || null }, data => {
    setConfirming(false);
    if (demo) demoUpdate({ status: 'completed', reflection });
    if (data?.newly_awarded) window.dispatchEvent(new CustomEvent(POINTS_EVENT));
    notify?.(showPoints && (demo || data?.newly_awarded) ? `${l.completed} · +${POINTS} ${l.points}` : l.completed);
  });
  const saveReflection = () => call('reflect', 'save_my_challenge_reflection', { p_reflection: reflection }, () => {
    if (demo) demoUpdate({ reflection });
    notify?.(l.saved);
  });
  const skip = () => call('skip', 'skip_my_daily_challenge', {}, () => { if (demo) demoUpdate({ status: 'skipped' }); });
  const swap = (args = {}) => call('swap', 'swap_my_daily_challenge', args, () => {
    setPicker(false); setConfirming(false);
    if (demo) {
      const cur = state?.challenge?.code;
      const next = DEMO.find(d => d.code === args.p_code) || DEMO[(DEMO.findIndex(d => d.code === cur) + 1) % DEMO.length];
      apply({ status: 'assigned', challenge: next, reflection: null });
    }
  });

  const openLesson = async () => {
    const { data } = sb && !demo ? await sb.from('lessons').select('id,module_id').eq('code', c.lesson.code).eq('status', 'published').maybeSingle() : {};
    if (data) openLessonInRoadmap(data, onGo); else notify?.(l.error);
  };

  const c = state?.challenge;
  const status = state?.status;

  return (
    <section className="panel challenge-widget" aria-label={l.kicker} aria-busy={phase === 'loading' || !!busy}>
      <div className="challenge-head">
        <div className="challenge-head-title">
          <span className="challenge-icon"><Sparkles size={16} /></span>
          <div>
            <div className="section-kicker">{l.kicker}</div>
            {c && <span className={'challenge-domain d-' + c.domain_code}>{tx(c.domain_title, lang)}</span>}
          </div>
        </div>
        <div className="challenge-head-actions">
          {more && showPoints && phase === 'ready' && status !== 'completed' && <span className="challenge-points">+{POINTS} {l.points}</span>}
          {signedIn && <button type="button" className="icon-btn small" onClick={() => setPrefsOpen(true)} aria-label={l.prefsTitle} title={l.prefsTitle}><Settings2 size={15} /></button>}
        </div>
      </div>

      {phase === 'loading' && <div className="challenge-msg"><span className="spinner" />{l.loading}</div>}
      {phase === 'signedOut' && <div className="challenge-msg">{l.signIn}</div>}
      {phase === 'empty' && <div className="challenge-msg">{l.empty}</div>}
      {phase === 'error' && <div className="challenge-msg">{l.error} <button type="button" className="text-link" onClick={load}>{l.retry}</button></div>}

      {phase === 'ready' && c && (
        <>
          <div className={'challenge-body ' + (status || '')}>
            <h3>{status === 'completed' && <Check size={16} className="challenge-done-mark" />}{tx(c.title, lang, fem)}</h3>
            <p className={more || confirming ? '' : 'challenge-short'}>{tx(c.instructions, lang, fem)}</p>
            {more && <div className="challenge-meta">
              <span><Clock3 size={12} />{c.duration_minutes} {l.min}</span>
              <span>{l.diff[c.difficulty] || ''}</span>
              {c.lesson && <button type="button" className="challenge-lesson" title={l.lesson} disabled={demo || !onGo} onClick={openLesson}><BookOpen size={12} /><span>{l.lesson}: {tx(c.lesson.title, lang)}</span></button>}
            </div>}
          </div>

          {status === 'skipped' && <p className="challenge-gentle">{l.skipped}</p>}

          {(confirming || (status === 'completed' && more)) && (
            <div className="challenge-reflect">
              <label htmlFor="challenge-reflection">{l.reflect}</label>
              <small>{tx(c.reflection_prompt, lang, fem)}</small>
              <textarea id="challenge-reflection" rows={2} maxLength={2000} value={reflection} placeholder={l.reflectPh} onChange={e => setReflection(e.target.value)} />
            </div>
          )}

          <div className="challenge-actions">
            {status === 'completed' ? (
              <>
                <span className="challenge-completed"><Check size={14} />{l.completed}{showPoints && state.points_awarded !== false ? ` · +${POINTS} ${l.points}` : ''}</span>
                {more && <button type="button" className="ghost-btn" disabled={!!busy || reflection === (state.reflection || '')} onClick={saveReflection}>{l.save}</button>}
              </>
            ) : confirming ? (
              <>
                <button type="button" className="primary-btn" disabled={!!busy} onClick={complete}><Check size={14} />{l.finish}</button>
                <button type="button" className="ghost-btn" disabled={!!busy} onClick={() => setConfirming(false)}>{l.cancel}</button>
              </>
            ) : (
              <>
                <button type="button" className="primary-btn" disabled={!!busy} onClick={() => setConfirming(true)}><Check size={14} />{l.done}</button>
                {more && <><button type="button" className="ghost-btn" disabled={!!busy} onClick={() => swap()}><RefreshCw size={13} className={busy === 'swap' ? 'spin' : ''} />{l.another}</button>
                <button type="button" className="ghost-btn" disabled={!!busy} onClick={() => setPicker(true)}><ListFilter size={13} />{l.choose}</button>
                {status !== 'skipped' && <button type="button" className="text-link challenge-skip" disabled={!!busy} onClick={skip}><SkipForward size={13} />{l.skip}</button>}</>}
              </>
            )}
            {!confirming && <button type="button" className="text-link challenge-more" aria-expanded={more} onClick={() => setMore(!more)}>{more ? l.less : l.more}<ChevronDown size={14} /></button>}
          </div>
          {more && <p className="challenge-note">{demo ? l.demo + ' ' : ''}{l.note}</p>}
        </>
      )}

      {picker && <ChallengePicker sb={sb} demo={demo} lang={lang} fem={fem} l={l} current={c?.code} onClose={() => setPicker(false)} onPick={code => swap({ p_code: code })} />}
      {prefsOpen && <ChallengePrefs sb={sb} lang={lang} l={l} onClose={() => setPrefsOpen(false)} notify={notify} />}
    </section>
  );
}

function useDomains(sb, demo) {
  const [domains, setDomains] = useState([]);
  useEffect(() => {
    if (demo || !sb) { setDomains(DEMO.map((d, i) => ({ code: d.domain_code, title: d.domain_title, display_order: i + 1 }))); return; }
    sb.from('challenge_domains').select('code,title,display_order').order('display_order').then(({ data }) => setDomains(data || []));
  }, [sb, demo]);
  return domains;
}

function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal challenge-modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head"><h2>{title}</h2><button type="button" className="icon-btn" onClick={onClose} aria-label="close"><X size={16} /></button></div>
        {children}
      </div>
    </div>
  );
}

function ChallengePicker({ sb, demo, lang, fem, l, current, onClose, onPick }) {
  const domains = useDomains(sb, demo);
  const [domain, setDomain] = useState('');
  const [items, setItems] = useState(null);
  useEffect(() => {
    if (demo || !sb) { setItems(DEMO.filter(d => !domain || d.domain_code === domain)); return; }
    let q = sb.from('daily_challenges').select('code,domain_code,title,instructions,difficulty,duration_minutes').order('code');
    if (domain) q = q.eq('domain_code', domain);
    q.then(({ data }) => setItems(data || []));
  }, [sb, demo, domain]);
  const byCode = useMemo(() => Object.fromEntries(domains.map(d => [d.code, d])), [domains]);
  return (
    <Modal title={l.pickTitle} onClose={onClose}>
      <div className="challenge-domain-filter" role="group">
        <button type="button" className={domain === '' ? 'active' : ''} onClick={() => setDomain('')}>{l.allDomains}</button>
        {domains.map(d => <button type="button" key={d.code} className={domain === d.code ? 'active' : ''} onClick={() => setDomain(d.code)}>{tx(d.title, lang)}</button>)}
      </div>
      <div className="challenge-pick-list">
        {items === null ? <div className="challenge-msg"><span className="spinner" /></div> : items.map(it => (
          <div key={it.code} className={'challenge-pick ' + (it.code === current ? 'current' : '')}>
            <div>
              <b>{tx(it.title, lang, fem)}</b>
              <small>{tx(byCode[it.domain_code]?.title, lang)} · {it.duration_minutes} {l.min} · {l.diff[it.difficulty]}</small>
              <p>{tx(it.instructions, lang, fem)}</p>
            </div>
            <button type="button" className="secondary-btn" disabled={it.code === current} onClick={() => onPick(it.code)}>{l.pick}</button>
          </div>
        ))}
      </div>
    </Modal>
  );
}

function ChallengePrefs({ sb, lang, l, onClose, notify }) {
  const domains = useDomains(sb, false);
  const [sel, setSel] = useState(null);
  useEffect(() => {
    sb.from('user_challenge_preferences').select('domains').maybeSingle().then(({ data }) => setSel(data?.domains || []));
  }, [sb]);
  const toggle = code => setSel(s => (s.includes(code) ? s.filter(x => x !== code) : [...s, code]));
  const save = async () => {
    const { data: u } = await sb.auth.getUser();
    const { error } = await sb.from('user_challenge_preferences').upsert({ user_id: u?.user?.id, domains: sel, updated_at: new Date().toISOString() });
    if (error) { notify?.(l.error); return; }
    onClose();
  };
  return (
    <Modal title={l.prefsTitle} onClose={onClose}>
      <p className="challenge-note">{l.prefsHint}</p>
      {sel === null ? <div className="challenge-msg"><span className="spinner" /></div> : (
        <div className="challenge-domain-filter">
          {domains.map(d => <button type="button" key={d.code} aria-pressed={sel.includes(d.code)} className={sel.includes(d.code) ? 'active' : ''} onClick={() => toggle(d.code)}>{tx(d.title, lang)}</button>)}
        </div>
      )}
      <div className="modal-actions"><button type="button" className="ghost-btn" onClick={onClose}>{l.cancel}</button><button type="button" className="primary-btn" disabled={sel === null} onClick={save}>{l.prefsSave}</button></div>
    </Modal>
  );
}
