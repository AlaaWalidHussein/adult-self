import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, CalendarDays, Check, CheckCircle2, ChevronDown, Clock3, Compass, ExternalLink, Footprints, Lock, PenLine, PlayCircle, Plus, Search } from 'lucide-react';
import './curriculum.css';
import { forgetScroll, readPlace, useScrollMemory, writePlace } from '../keepPlace.js';
import SuggestResource from './SuggestResource.jsx';
import { playSound } from '../sounds.js';
import { w, countAr, isFemale } from '../wording.js';
import { splitNote, useSteps } from './step.js';
import { withIcons } from '../themeArt.jsx';
import { BookBadge, BookLink } from '../library/BookBadge.jsx';
import { isSequential, lockedLessons, readOpened, writeOpened } from './lessonOrder.js';

const tr = (v, l) => (v && typeof v === 'object' ? v[l] || v.ar || v.en || '' : v || '');

const ROLE = {
  foundation: ['تأسيس', 'Foundation'],
  understanding: ['فهم', 'Understanding'],
  application: ['تطبيق', 'Application'],
  reflection: ['مراجعة وتأمل', 'Review & reflection'],
};
const IMPORTANCE = {
  core: ['الأساسي في الدرس', 'Core for this lesson'],
  supplementary: ['للتوسع', 'To go further'],
  enrichment: ['إثراء اختياري', 'Optional enrichment'],
};
const ALWAYS_FREE_PILLAR = 'P02'; // صحبة القرآن والسنة
const IMPORTANCE_ORDER = ['core', 'supplementary', 'enrichment'];

const DEMO = {
  pillars: [{ id: 'p1', code: 'P01', title: { ar: 'الأساس الروحي والهوية الإسلامية', en: 'Spiritual Foundation & Islamic Identity' }, display_order: 1 }],
  modules: [{ id: 'm1', pillar_id: 'p1', code: 'P01-M01', title: { ar: 'فهم العبودية', en: 'Understanding Servitude' }, display_order: 1 }],
  lessons: [
    { id: 'l1', module_id: 'm1', code: 'P01-M01-L01', title: { ar: 'لماذا أنا هنا؟', en: 'Why Am I Here?' }, display_order: 1, suggested_week: 1, estimated_effort_minutes: 30 },
    { id: 'l2', module_id: 'm1', code: 'P01-M01-L02', title: { ar: 'ما معنى العبادة؟', en: 'What Does Worship Mean?' }, display_order: 2, suggested_week: 1, estimated_effort_minutes: 30 },
  ],
};

// Loads the published curriculum (RLS returns only published rows to users).
function useCurriculum(sb, demo) {
  const [state, setState] = useState({ pillars: [], modules: [], lessons: [], loading: !!sb });
  useEffect(() => {
    if (demo || !sb) { setState({ ...DEMO, loading: false }); return; }
    let live = true;
    (async () => {
      const [p, m, l] = await Promise.all([
        sb.from('pillars').select('id,code,title,description,display_order').eq('status', 'published').order('display_order'),
        sb.from('modules').select('id,pillar_id,code,title,central_question,display_order,importance,launch_phase').eq('status', 'published').order('display_order'),
        sb.from('lessons').select('id,module_id,code,title,display_order,suggested_week,estimated_effort_minutes').eq('status', 'published').order('display_order'),
      ]);
      if (live) setState({ pillars: p.data || [], modules: m.data || [], lessons: l.data || [], loading: false });
    })();
    return () => { live = false; };
  }, [sb, demo]);
  return state;
}

function minutesLabel(n, ar) {
  if (!n) return '';
  if (n < 60) return ar ? `${n} د` : `${n} min`;
  const h = Math.floor(n / 60), m = n % 60;
  return ar ? `${h} س${m ? ` ${m} د` : ''}` : `${h} h${m ? ` ${m} min` : ''}`;
}

const lessonsLabel = (n, ar) => ar ? countAr(n, 'درس واحد', 'درسين', 'دروس', 'درس') : `${n} ${n === 1 ? 'lesson' : 'lessons'}`;
const modulesLabel = (n, ar) => ar ? countAr(n, 'وحدة واحدة', 'وحدتين', 'وحدات', 'وحدة') : `${n} ${n === 1 ? 'module' : 'modules'}`;

export function LessonDetail({ sb, lang, demo, lesson, place, module, pillar, focusId, backLabel, onBack, session, notify, onGo, onProgress, done, onDone, next, onNext }) {
  const ar = lang === 'ar';
  const uid = session?.user?.id, signedIn = !!uid;
  const steps = useSteps();
  const [added, setAdded] = useState(() => new Set());
  const [adding, setAdding] = useState('');
  const [items, setItems] = useState(null);
  const [hadith, setHadith] = useState([]);
  const focusRef = useRef(null);
  const [saving, setSaving] = useState(false);
  const toggleDone = async () => { setSaving(true); await onDone(!done); setSaving(false); };
  // Opened from a search card (focusId): go to that exact item inside the lesson.
  useScrollMemory('roadmap/' + lesson.id, items !== null, focusRef);
  useEffect(() => {
    if (demo || !sb) { setItems([]); return; }
    let live = true;
    sb.from('lesson_evidence')
      .select('display_order,islamic_evidence(id,evidence_type,text_ar,hadith_collection,hadith_number,hadith_grading,source_url,context_notes,scholarly_disagreement)')
      .eq('lesson_id', lesson.id)
      .order('display_order')
      .then(({ data }) => { if (live) setHadith((data || []).map(x => x.islamic_evidence).filter(Boolean)); });
    sb.from('lesson_resources')
      .select('display_order,resource_role,importance,learning_role,suggested_week,lesson_notes,why_selected,resources(id,title,author,direct_url,youtube_video_id,duration_minutes,content_format,resource_type,access_type)')
      .eq('lesson_id', lesson.id)
      .order('display_order')
      .then(({ data }) => { if (live) setItems((data || []).filter(x => x.resources)); });
    return () => { live = false; };
  }, [sb, demo, lesson.id]);

  // Steps of this lesson already sent to the user's tasks, so the button never adds one twice.
  const fromLesson = `من درس: ${tr(lesson.title, 'ar')}`;
  useEffect(() => {
    if (!sb || demo || !uid) { setAdded(new Set()); return undefined; }
    let live = true;
    sb.from('user_task_instances').select('title_override').eq('description_override->>ar', fromLesson)
      .then(({ data }) => { if (live) setAdded(new Set((data || []).map(x => x.title_override?.ar))); });
    return () => { live = false; };
  }, [sb, demo, uid, fromLesson]);
  const addStep = async step => {
    if (!uid || demo) return notify?.(ar ? 'سجّل الدخول الأول عشان تتحفظ في مهامك.' : 'Sign in first to save it in your tasks.');
    setAdding(step);
    const now = new Date();
    const { error } = await sb.from('user_task_instances').insert({
      user_id: uid, is_personal_task: true, task_template_id: null, lesson_id: null, module_id: null,
      title_override: { ar: step, en: step },
      description_override: { ar: fromLesson, en: `From lesson: ${tr(lesson.title, 'en')}` },
      scheduled_date: [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-'),
      priority: 'normal', estimated_minutes: 15, status: 'not_started',
    });
    setAdding('');
    if (error) return notify?.(ar ? w('ماتحفظتش. جرّبي تاني.', 'ماتحفظتش. جرّب تاني.') : 'Not saved. Please try again.');
    setAdded(prev => new Set(prev).add(step));
    notify?.(ar ? 'اتضافت لمهام النهارده' : 'Added to today’s tasks');
    onProgress?.();
    return undefined;
  };
  const writeAbout = () => {
    writePlace('journal.draftTitle', ar ? `اللي فهمته من درس: ${tr(lesson.title, 'ar')}` : `What I took from: ${tr(lesson.title, 'en')}`);
    onGo?.('journal');
  };

  const groups = useMemo(() => {
    const g = {};
    (items || []).forEach(x => { const k = x.importance || (x.resource_role === 'core' ? 'core' : 'supplementary'); (g[k] = g[k] || []).push(x); });
    return IMPORTANCE_ORDER.filter(k => g[k]).map(k => [k, g[k]]).concat(Object.keys(g).filter(k => !IMPORTANCE_ORDER.includes(k)).map(k => [k, g[k]]));
  }, [items]);

  // Core lessons and the whole Quran & Sunnah pillar stay free for good, so they never carry the launch label.
  const launchFree = !!pillar && pillar.code !== ALWAYS_FREE_PILLAR;
  const Back = ar ? ArrowRight : ArrowLeft, Forward = ar ? ArrowLeft : ArrowRight;
  return (
    <div className="lesson-detail">
      <button className="ghost-btn lesson-back" onClick={onBack}><Back size={16} />{backLabel || (ar ? 'رجوع للدروس' : 'Back to lessons')}</button>
      <header className="panel lesson-detail-head">
        <small>{[place, pillar && tr(pillar.title, lang), module && tr(module.title, lang)].filter(Boolean).join(' · ')}</small>
        <h2>{tr(lesson.title, lang)}</h2>
        <div className="lesson-detail-meta">
          {lesson.suggested_week && <span><CalendarDays size={14} />{ar ? `الأسبوع المقترح ${lesson.suggested_week}` : `Suggested week ${lesson.suggested_week}`}</span>}
          {lesson.estimated_effort_minutes ? <span><Clock3 size={14} />{ar ? 'المدة المقترحة: ' : 'Suggested time: '}{minutesLabel(lesson.estimated_effort_minutes, ar)}</span> : null}
        </div>
        {module?.central_question && tr(module.central_question, lang) && <p className="lesson-question">{tr(module.central_question, lang)}</p>}
      </header>
      {hadith.map(h => {
        const dis = tr(h.scholarly_disagreement, 'ar');
        const dorar = h.context_notes?.dorar_search;
        return (
          <section className="panel lesson-hadith" key={h.id}>
            <h3>{ar ? 'نص الحديث' : 'Hadith text (Arabic)'}</h3>
            <p className="lesson-hadith-text" dir="rtl" lang="ar">{h.text_ar}</p>
            {h.hadith_grading && <p className="lesson-hadith-grade" dir="rtl"><b>{ar ? 'الدرجة: ' : 'Grading: '}</b><bdi>{h.hadith_grading}</bdi></p>}
            {dis && <div className="lesson-hadith-dispute" dir="rtl"><b>{ar ? 'فيه خلاف بين العلماء في درجته' : 'Scholars differ on its grading'}</b><p>{dis}</p><small>{ar ? 'الموقع لا يرجّح ولا يفتي؛ نعرض أقوال أهل العلم كما في الدرر السنية.' : 'The platform does not rule on this; scholars\' views are shown as listed on Dorar.'}</small></div>}
            <div className="lesson-hadith-links">
              {h.source_url && <a className="ghost-btn" href={h.source_url} target="_blank" rel="noreferrer noopener"><ExternalLink size={14} />Sunnah.com</a>}
              {dorar && <a className="ghost-btn" href={dorar} target="_blank" rel="noreferrer noopener"><ExternalLink size={14} />{ar ? 'الدرر السنية' : 'Dorar'}</a>}
            </div>
          </section>
        );
      })}
      {items === null && <div className="loading">{ar ? 'بنجهّز الدرس…' : 'Preparing the lesson…'}</div>}
      {items && !items.length && <div className="empty-inline">{ar ? 'مفيش مواد منشورة للدرس ده لسه.' : 'No published materials for this lesson yet.'}</div>}
      {groups.map(([k, list]) => (
        <section className="lesson-video-group" key={k}>
          <h3>{(IMPORTANCE[k] || [k, k])[ar ? 0 : 1]}{launchFree && k !== 'core' && <span className="launch-free">{ar ? 'متاح مجانًا خلال فترة الانطلاق' : 'Free during the launch period'}</span>}</h3>
          {list.map(x => {
            const r = x.resources;
            const { note, step, goal } = splitNote(tr(x.lesson_notes, lang), steps, isFemale());
            const thumb = r.youtube_video_id ? `https://i.ytimg.com/vi/${r.youtube_video_id}/mqdefault.jpg` : null;
            return (
              <article className={'panel lesson-video' + (r.id === focusId ? ' is-focus' : '')} ref={r.id === focusId ? focusRef : undefined} key={r.id}>
                {thumb && <a className="lesson-video-thumb" href={r.direct_url} target="_blank" rel="noreferrer noopener"><img src={thumb} alt="" loading="lazy" onError={e => { e.currentTarget.style.visibility = 'hidden'; }} /><PlayCircle size={30} /></a>}
                <div className="lesson-video-body">
                  <div className="lesson-video-tags">
                    {x.learning_role && <span className={'role-chip role-' + x.learning_role}>{ROLE[x.learning_role]?.[ar ? 0 : 1] || x.learning_role}</span>}
                    {r.resource_type === 'book' && <BookBadge access={r.access_type} lang={lang} />}
                    {r.duration_minutes ? <span><Clock3 size={13} />{minutesLabel(r.duration_minutes, ar)}</span> : null}
                    {tr(r.content_format, lang) && <span dir="auto">{tr(r.content_format, lang)}</span>}
                  </div>
                  <h4 dir="auto">{tr(r.title, lang)}</h4>
                  {r.author && <small dir="auto" className="lesson-video-author">{r.author}</small>}
                  {note && <p dir="auto" style={{ whiteSpace: 'pre-line' }}>{withIcons(note)}</p>}
                  {goal && <p dir="auto" className="lesson-goal"><b>{ar ? 'الهدف: ' : 'Goal: '}</b>{goal}</p>}
                  {step && <div className="lesson-step">
                    <Footprints size={17} aria-hidden="true" />
                    <p dir="auto"><b>{ar ? 'خطوتك: ' : 'Your step: '}</b>{step}</p>
                    {added.has(step)
                      ? <span className="lesson-step-added"><Check size={14} />{ar ? 'في مهامك' : 'In your tasks'}</span>
                      : <button type="button" className="ghost-btn" disabled={adding === step} onClick={() => addStep(step)}><Plus size={14} />{ar ? w('أضيفيها لمهامي', 'أضفها لمهامي') : 'Add to my tasks'}</button>}
                  </div>}
                  {r.resource_type === 'book' ? <BookLink book={r} lang={lang} className="secondary-btn lesson-video-link" /> : r.direct_url && <a className="secondary-btn lesson-video-link" href={r.direct_url} target="_blank" rel="noreferrer noopener"><ExternalLink size={14} />{r.youtube_video_id ? (ar ? 'شاهد على يوتيوب' : 'Watch on YouTube') : (ar ? 'افتح الرابط' : 'Open link')}</a>}
                </div>
              </article>
            );
          })}
        </section>
      ))}
      {items && items.length > 0 && <button type="button" className="secondary-btn lesson-write" onClick={writeAbout}><PenLine size={16} />{ar ? w('اكتبي اللي فهمتيه في مذكّراتك', 'اكتب اللي فهمته في مذكّراتك') : 'Write what you took from this lesson'}</button>}
      {items !== null && !demo && (
        <section className={'panel lesson-done' + (done ? ' is-done' : '')}>
          {done
            ? <><span className="lesson-done-mark"><CheckCircle2 size={18} />{ar ? 'خلّصت الدرس ده' : 'You finished this lesson'}</span><button type="button" className="ghost-btn" onClick={toggleDone} disabled={saving}>{ar ? 'تراجع' : 'Undo'}</button>{next && <button type="button" className="primary-btn lesson-next" onClick={onNext}><span>{ar ? 'الدرس اللي بعده: ' : 'Next lesson: '}{tr(next.title, lang)}</span><Forward size={16} /></button>}</>
            : <><button type="button" className="primary-btn" onClick={toggleDone} disabled={saving || !signedIn}><Check size={16} />{ar ? 'خلّصت الدرس' : 'I finished this lesson'}</button><small>{signedIn ? (ar ? w('العلامة دي خاصة بيكي، والتراجع عنها ممكن في أي وقت.', 'العلامة دي خاصة بيك، والتراجع عنها ممكن في أي وقت.') : 'A mark for you only. You can undo it any time.') : (ar ? 'سجّل الدخول عشان تحفظ الدروس اللي خلّصتها.' : 'Sign in to keep track of the lessons you finish.')}</small></>}
        </section>
      )}
      {items !== null && <SuggestResource sb={sb} lang={lang} lessonId={lesson.id} demo={demo} />}
      {items && items.length > 0 && <p className="tasks-footnote">{ar ? w('الملخصات من كتابة الموقع، والفيديوهات والكتب ملك أصحابها وبنعرض روابطها بس. خدي اللي يناسب طاقتك، والأساسي يكفي.','الملخصات من كتابة الموقع، والفيديوهات والكتب ملك أصحابها وبنعرض روابطها بس. خد اللي يناسب طاقتك، والأساسي يكفي.') : 'Summaries are written by the platform; videos belong to their creators and are linked only. Take what fits your energy; the core is enough.'}</p>}
    </div>
  );
}

export function CurriculumRoadmap({ sb, lang, t, demo, session, isAdmin, notify, onGo, onProgress, PageHead, Empty }) {
  const ar = lang === 'ar';
  const { pillars, modules, lessons, loading } = useCurriculum(sb, demo);
  const [expanded, setExpanded] = useState(() => readPlace('roadmap.module', ''));
  const [openId, setOpenId] = useState(() => readPlace('roadmap.lesson', ''));
  const [focusId, setFocusId] = useState(() => readPlace('roadmap.focusResource', '')); // set by the library page
  const [query, setQuery] = useState(() => readPlace('roadmap.query', ''));
  const [resources, setResources] = useState(null);
  // Lessons the user marked as finished. A plain record: no points, streaks or comparison.
  const [doneIds, setDoneIds] = useState(() => new Set());
  const uid = session?.user?.id;
  // Lessons open in order only for a signed-in user whose progress loaded: a visitor cannot mark
  // a lesson as finished, so a lock would be a dead end for them.
  const [ordered, setOrdered] = useState(false);
  // Site admins see every lesson open, and can switch to what a normal user sees.
  const [asUser, setAsUser] = useState(false);
  const locking = ordered && (!isAdmin || asUser);
  const [opened, setOpened] = useState(() => new Set());
  const [planCodes, setPlanCodes] = useState([]);
  useEffect(() => {
    setDoneIds(new Set()); setOrdered(false); setPlanCodes([]); setOpened(uid ? readOpened(uid) : new Set());
    if (!sb || demo || !uid) return undefined;
    let live = true;
    Promise.all([
      sb.from('user_lesson_progress').select('lesson_id').eq('user_id', uid).eq('status', 'completed'),
      sb.from('user_personal_plans').select('lesson_codes').eq('user_id', uid).maybeSingle(),
    ]).then(([p, plan]) => {
      if (!live) return;
      setDoneIds(new Set((p.data || []).map(x => x.lesson_id)));
      setPlanCodes(plan.data?.lesson_codes || []);
      setOrdered(!p.error && !plan.error);
    });
    return () => { live = false; };
  }, [sb, demo, uid]);
  const markDone = async (lessonId, done) => {
    const { error } = await sb.rpc('set_my_lesson_done', { p_lesson_id: lessonId, p_done: done });
    if (error) { notify?.(ar ? w('ماتحفظتش. جرّبي تاني.', 'ماتحفظتش. جرّب تاني.') : 'Not saved. Please try again.'); return; }
    if (done) playSound('done');
    setDoneIds(prev => { const next = new Set(prev); if (done) next.add(lessonId); else next.delete(lessonId); return next; });
    onProgress?.();
  };
  const modById = useMemo(() => Object.fromEntries(modules.map(m => [m.id, m])), [modules]);
  const pilById = useMemo(() => Object.fromEntries(pillars.map(p => [p.id, p])), [pillars]);
  // The API returns at most 1000 rows per request, so read page by page or search would silently miss the rest.
  useEffect(() => {
    if (!sb || demo) return undefined;
    let live = true;
    (async () => {
      const all = [];
      for (let from = 0; live; from += 1000) {
        const { data } = await sb.from('resources').select('id,title,author,resource_type,domain,direct_url,lesson_resources(lesson_id)').eq('verification_status', 'verified').order('title').order('id').range(from, from + 999);
        all.push(...(data || []));
        if (!data || data.length < 1000) break;
      }
      if (live) setResources(all);
    })();
    return () => { live = false; };
  }, [sb, demo]);
  useEffect(() => { writePlace('roadmap.module', expanded); }, [expanded]);
  useEffect(() => { writePlace('roadmap.lesson', openId); }, [openId]);
  useEffect(() => { writePlace('roadmap.query', query); }, [query]);
  const lessonById = useMemo(() => Object.fromEntries(lessons.map(l => [l.id, l])), [lessons]);
  const open = lessonById[openId];
  // However a lesson was reached (button, search, plan, link), it stays open afterwards.
  useEffect(() => {
    if (!uid || !open || opened.has(open.id) || (isAdmin && !asUser)) return;
    const next = new Set(opened).add(open.id);
    writeOpened(uid, next); setOpened(next);
  }, [uid, open, opened, isAdmin, asUser]);
  const free = useMemo(() => new Set([...opened, ...lessons.filter(l => planCodes.includes(l.code)).map(l => l.id)]), [opened, planCodes, lessons]);
  // Suggested start: the first module on the map that still has an unfinished lesson.
  const startModule = useMemo(() => pillars.flatMap(p => modules.filter(m => m.pillar_id === p.id)).find(m => lessons.some(l => l.module_id === m.id && !doneIds.has(l.id)))?.id, [pillars, modules, lessons, doneIds]);
  const q = query.trim().toLowerCase();
  const waiting = loading || (q && !demo && !!sb && resources === null);
  // Set when another page sends the user to a specific module.
  const [focusModule] = useState(() => readPlace('roadmap.focusModule', ''));
  const moduleRef = useRef(null);
  useEffect(() => { writePlace('roadmap.focusModule', ''); writePlace('roadmap.focusResource', ''); }, []);
  useScrollMemory(open ? null : q ? 'roadmap/search' : 'roadmap', !waiting, moduleRef);
  const search = v => { if (!q) forgetScroll('roadmap/search'); setQuery(v); };
  // Also unfolds the lesson's module, so the map shows where the lesson lives.
  const openLesson = (l, resourceId = '') => { forgetScroll('roadmap/' + l.id); setExpanded(l.module_id); setFocusId(resourceId); setOpenId(l.id); };
  const lessonHits = q ? [...lessons].sort((a, b) => (a.code > b.code ? 1 : -1)).filter(l => { const m = modById[l.module_id]; return (tr(l.title, lang) + ' ' + l.code + ' ' + tr(m?.title, lang) + ' ' + tr(pilById[m?.pillar_id]?.title, lang)).toLowerCase().includes(q); }) : [];
  const resourceHits = q ? (resources || []).filter(r => (tr(r.title, lang) + ' ' + (r.author || '')).toLowerCase().includes(q)).slice(0, 30) : [];
  // Readers see "Lesson 3", counted in reading order; the code stays internal, since lessons keep theirs when they move.
  const lessonPlace = l => { const n = lessons.filter(x => x.module_id === l.module_id).indexOf(l) + 1; return n ? (ar ? `الدرس ${n}` : `Lesson ${n}`) : ''; };
  const siblings = open ? lessons.filter(l => l.module_id === open.module_id) : [];
  const nextLesson = open && siblings[siblings.indexOf(open) + 1];
  if (open) return <div className="content"><LessonDetail key={open.id} next={nextLesson} onNext={() => openLesson(nextLesson)} sb={sb} lang={lang} demo={demo} lesson={open} place={lessonPlace(open)} module={modById[open.module_id]} pillar={pilById[modById[open.module_id]?.pillar_id]} focusId={focusId} backLabel={q ? (ar ? 'رجوع لنتائج البحث' : 'Back to search results') : ''} onBack={() => setOpenId('')} session={session} notify={notify} onGo={onGo} onProgress={onProgress} done={doneIds.has(open.id)} onDone={done => markDone(open.id, done)} /></div>;
  if (openId && loading) return <div className="content"><div className="loading">{t.loading}</div></div>;
  return (
    <div className="content">
      <PageHead kicker={ar ? 'خريطة رحلتك' : 'YOUR LEARNING MAP'} title={ar ? 'مساري التعليمي' : 'My Roadmap'} desc={ar ? w('مسار مرن من محاور ووحدات ودروس تساعدك تربطي الفهم بالتطبيق.','مسار مرن من محاور ووحدات ودروس تساعدك تربط الفهم بالتطبيق.') : 'A flexible path of pillars, modules and lessons that connect understanding with practice.'} />
      <div className="search-field roadmap-search"><Search size={17} /><input type="search" placeholder={ar ? w('ابحثي في الدروس والوحدات والمصادر','ابحث في الدروس والوحدات والمصادر') : 'Search lessons, modules and resources'} value={query} onChange={e => search(e.target.value)} /></div>
      {isAdmin && !q && <button type="button" className="ghost-btn roadmap-as-user" aria-pressed={asUser} onClick={() => setAsUser(v => !v)}><Lock size={15} />{asUser ? (ar ? w('ارجعي لعرض المشرفة: كل الدروس مفتوحة', 'ارجع لعرض المشرف: كل الدروس مفتوحة') : 'Back to admin view: all lessons open') : (ar ? w('شوفي ترتيب القفل زي المستخدمين', 'شوف ترتيب القفل زي المستخدمين') : 'See the lesson order as users do')}</button>}
      {q && (
        <div className="roadmap-results">
          <div className="learning-list">
            {lessonHits.map(l => { const m = modById[l.module_id]; return (
              <button type="button" className="panel learning-card learning-card-btn" key={l.id} onClick={() => openLesson(l)}>
                <span className="lesson-icon"><BookOpen /></span>
                <div><small>{lessonPlace(l)}</small><h3>{tr(l.title, lang)}</h3><p>{tr(m?.title, lang)}{m && pilById[m.pillar_id] ? ` · ${tr(pilById[m.pillar_id].title, lang)}` : ''}</p></div>
                <span className="duration-chip"><Clock3 size={14} />{minutesLabel(l.estimated_effort_minutes || 30, ar)}</span>
              </button>); })}
          </div>
          {resourceHits.length > 0 && <><h3 className="roadmap-results-head">{ar ? 'مصادر' : 'Resources'}</h3><div className="resource-grid">{resourceHits.map(r => {
            const places = (r.lesson_resources || []).map(x => lessonById[x.lesson_id]).filter(Boolean).sort((a, b) => (a.code > b.code ? 1 : -1));
            return (
              <article className="panel resource-card" key={r.id}>
                <h3 dir="auto">{places.length ? <button type="button" className="resource-title-btn" onClick={() => openLesson(places[0], r.id)}>{tr(r.title, lang)}</button> : tr(r.title, lang)}</h3>
                <p>{r.author || r.domain}</p>
                {places.map(l => { const m = modById[l.module_id]; return (
                  <button type="button" className="resource-place" key={l.id} onClick={() => openLesson(l, r.id)}>
                    <Compass size={16} /><span><b>{ar ? 'افتحه في المسار' : 'Open in the path'}</b><small>{[tr(pilById[m?.pillar_id]?.title, lang), tr(m?.title, lang), tr(l.title, lang)].filter(Boolean).join(' › ')}</small></span>
                  </button>); })}
                {r.direct_url && <a href={r.direct_url} target="_blank" rel="noreferrer">{ar ? 'افتح المصدر' : 'Open resource'} ↗</a>}
              </article>
            );
          })}</div></>}
          {waiting ? <div className="loading">{t.loading}</div> : !lessonHits.length && !resourceHits.length && <Empty t={t} />}
        </div>
      )}
      {!q && loading && <div className="loading">{t.loading}</div>}
      {!q && pillars.map(p => {
        const ms = modules.filter(m => m.pillar_id === p.id);
        const count = lessons.filter(l => ms.some(m => m.id === l.module_id)).length;
        return (
          <section className="roadmap-pillar" key={p.id}>
            <div className="roadmap-hero panel"><span className="stat-icon green"><Compass /></span><div><b>{tr(p.title, lang)}</b><p><bdi>{modulesLabel(ms.length, ar)}</bdi> · <bdi>{lessonsLabel(count, ar)}</bdi></p></div></div>
            <div className="roadmap-modules">
              {ms.map((m, i) => {
                const ls = lessons.filter(l => l.module_id === m.id);
                const sequential = isSequential(m, p);
                const locked = locking && sequential ? lockedLessons(ls, doneIds, free) : new Set();
                const here = sequential && (ordered || !uid) ? ls.find(l => !doneIds.has(l.id) && !locked.has(l.id)) : null;
                return (
                  <article className="panel roadmap-module" key={m.id} ref={m.id === focusModule ? moduleRef : undefined}>
                    <button className="module-toggle" onClick={() => setExpanded(expanded === m.id ? '' : m.id)}>
                      <span className="module-number">{String(i + 1).padStart(2, '0')}</span>
                      <div><small>{ar ? `الوحدة ${i + 1}` : `Module ${i + 1}`}</small><h3>{tr(m.title, lang)}</h3><p>{lessonsLabel(ls.length, ar)}{m.id === startModule && (ordered || !uid) && <span className="path-chip">{ar ? 'البداية المقترحة' : 'Suggested start'}</span>}</p></div>
                      <ChevronDown className={expanded === m.id ? 'rotated' : ''} />
                    </button>
                    {expanded === m.id && (
                      <div className="module-lessons">
                        {ls.map(l => locked.has(l.id) ? (
                          <div className="lesson-line lesson-line-locked" key={l.id}>
                            <Lock size={17} aria-hidden="true" />
                            <div><b>{tr(l.title, lang)}</b><small>{ar ? w('الأفضل تخلّصي اللي قبله', 'الأفضل تخلّص اللي قبله') : 'Best after the lesson before it'}</small></div>
                            <button type="button" className="ghost-btn" aria-label={`${ar ? w('افتحيه برضه', 'افتحه برضه') : 'Open it anyway'}: ${tr(l.title, lang)}`} onClick={() => openLesson(l)}>{ar ? w('افتحيه برضه', 'افتحه برضه') : 'Open it anyway'}</button>
                          </div>
                        ) : (
                          <button type="button" className="lesson-line lesson-line-btn" key={l.id} onClick={() => openLesson(l)}>
                            {doneIds.has(l.id) ? <CheckCircle2 size={17} className="lesson-line-done" role="img" aria-label={ar ? 'خلّصته' : 'Finished'} /> : <BookOpen size={17} />}
                            <div><b>{tr(l.title, lang)}</b><small>{lessonPlace(l)}{l.suggested_week ? (ar ? ` · أسبوع ${l.suggested_week}` : ` · week ${l.suggested_week}`) : ''}</small></div>
                            {l === here && <span className="path-chip">{ls.some(x => doneIds.has(x.id)) ? (ar ? w('كمّلي من هنا', 'كمّل من هنا') : 'Continue here') : (ar ? w('ابدئي من هنا', 'ابدأ من هنا') : 'Start here')}</span>}
                          </button>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
      {!q && !loading && !pillars.length && <Empty t={t} />}
    </div>
  );
}
