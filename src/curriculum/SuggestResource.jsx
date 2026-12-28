import React, { useCallback, useEffect, useState } from 'react';
import { Lightbulb, Send, X, Clock3, CheckCircle2, XCircle } from 'lucide-react';
import { isFemale } from '../wording.js';

// "Suggest a resource" box under a lesson. Suggestions go to the admin (037_resource_suggestions);
// nothing is shown to other users unless the admin accepts it.

const T = {
  ar: {
    title: 'تعرف فيديو أو كتاب يدعم الدرس ده؟',
    desc: 'ابعته كاقتراح، والإدارة هتراجعه. لو اتقبل هيظهر في الدرس لكل الناس.',
    open: 'اقترح مصدر', signIn: 'سجّل الدخول عشان تقدر تقترح مصدر.',
    kind: 'النوع', kinds: { video: 'فيديو', book: 'كتاب', article: 'مقال', audio: 'صوتي / بودكاست', other: 'حاجة تانية' },
    url: 'الرابط', urlHint: 'لازم يبدأ بـ https://', name: 'اسم الفيديو أو الكتاب', author: 'صاحبه أو المؤلف (اختياري)',
    note: 'إزاي بيدعم الدرس؟ (اختياري)', send: 'ابعت الاقتراح', cancel: 'إلغاء', sending: 'بيتبعت…',
    thanks: 'وصل اقتراحك، شكرًا! هتلاقي حالته هنا.', mine: 'اقتراحاتك للدرس ده',
    st: { pending: 'مستني المراجعة', accepted: 'اتقبل واتضاف', rejected: 'مش هيتضاف' },
    errors: {
      bad_url: 'الرابط لازم يبدأ بـ https:// ومن غير مسافات.', title_required: 'اكتب اسم الفيديو أو الكتاب.',
      daily_limit: 'وصلت لحد الاقتراحات النهارده (10). جرّب بكرة.', lesson_limit: 'عندك 3 اقتراحات مستنية مراجعة في الدرس ده. استنى لما تتراجع.',
      already_suggested: 'إنت اقترحت الرابط ده قبل كده للدرس ده.', already_in_lesson: 'الرابط ده موجود فعلًا في الدرس.',
      generic: 'حصلت مشكلة، جرّب تاني.',
    },
  },
  en: {
    title: 'Know a video or book that supports this lesson?',
    desc: 'Send it as a suggestion and the admin will review it. If accepted, it appears in the lesson for everyone.',
    open: 'Suggest a resource', signIn: 'Sign in to suggest a resource.',
    kind: 'Type', kinds: { video: 'Video', book: 'Book', article: 'Article', audio: 'Audio / podcast', other: 'Other' },
    url: 'Link', urlHint: 'Must start with https://', name: 'Title of the video or book', author: 'Creator or author (optional)',
    note: 'How does it support the lesson? (optional)', send: 'Send suggestion', cancel: 'Cancel', sending: 'Sending…',
    thanks: 'Suggestion received, thank you! You can follow its status here.', mine: 'Your suggestions for this lesson',
    st: { pending: 'Waiting for review', accepted: 'Accepted and added', rejected: 'Not added' },
    errors: {
      bad_url: 'The link must start with https:// and have no spaces.', title_required: 'Write the title.',
      daily_limit: 'You reached today’s limit (10). Try tomorrow.', lesson_limit: 'You have 3 suggestions waiting for review on this lesson.',
      already_suggested: 'You already suggested this link for this lesson.', already_in_lesson: 'This link is already in the lesson.',
      generic: 'Something went wrong. Try again.',
    },
  },
};
const AR_FEMALE = {
  ...T.ar,
  title: 'تعرفي فيديو أو كتاب يدعم الدرس ده؟', desc: 'ابعتيه كاقتراح، والإدارة هتراجعه. لو اتقبل هيظهر في الدرس لكل الناس.',
  open: 'اقترحي مصدر', signIn: 'سجّلي الدخول عشان تقدري تقترحي مصدر.', send: 'ابعتي الاقتراح',
  errors: {
    ...T.ar.errors, title_required: 'اكتبي اسم الفيديو أو الكتاب.', daily_limit: 'وصلتي لحد الاقتراحات النهارده (10). جرّبي بكرة.',
    lesson_limit: 'عندك 3 اقتراحات مستنية مراجعة في الدرس ده. استني لما تتراجع.', already_suggested: 'إنتي اقترحتي الرابط ده قبل كده للدرس ده.', generic: 'حصلت مشكلة، جرّبي تاني.',
  },
};

export default function SuggestResource({ sb, lang, lessonId, demo }) {
  const t = lang === 'ar' ? (isFemale() ? AR_FEMALE : T.ar) : T.en;
  const [uid, setUid] = useState(null), [open, setOpen] = useState(false), [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ kind: 'video', url: '', title: '', author: '', note: '' });
  const [msg, setMsg] = useState(null), [mine, setMine] = useState([]);
  useEffect(() => { if (!sb || demo) return; sb.auth.getSession().then(({ data }) => setUid(data.session?.user?.id || null)); }, [sb, demo]);
  const load = useCallback(async () => {
    if (!sb || !uid) return;
    const { data } = await sb.from('resource_suggestions').select('id,kind,url,title,status,admin_note,created_at')
      .eq('lesson_id', lessonId).order('created_at', { ascending: false });
    setMine(data || []);
  }, [sb, uid, lessonId]);
  useEffect(() => { load(); }, [load]);
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));
  const send = async e => {
    e.preventDefault(); setBusy(true); setMsg(null);
    const { error } = await sb.rpc('suggest_lesson_resource', { p_lesson_id: lessonId, p_kind: form.kind, p_url: form.url.trim(),
      p_title: form.title, p_author: form.author || null, p_note: form.note || null });
    setBusy(false);
    if (error) { const k = Object.keys(t.errors).find(x => error.message.includes(x)) || 'generic'; setMsg({ tone: 'err', text: t.errors[k] }); return; }
    setForm({ kind: 'video', url: '', title: '', author: '', note: '' }); setOpen(false);
    setMsg({ tone: 'ok', text: t.thanks }); load();
  };
  if (demo) return null;
  const Icon = { pending: Clock3, accepted: CheckCircle2, rejected: XCircle };
  return <section className="panel suggest-box">
    <div className="suggest-head">
      <span className="suggest-icon"><Lightbulb size={18} /></span>
      <div><h3>{t.title}</h3><p>{t.desc}</p></div>
      {!open && <button className="secondary-btn" onClick={() => { setOpen(true); setMsg(null); }} disabled={!uid}>{t.open}</button>}
    </div>
    {!uid && <p className="suggest-note">{t.signIn}</p>}
    {open && uid && <form className="stack-form suggest-form" onSubmit={send}>
      <div className="form-grid">
        <label>{t.kind}<select value={form.kind} onChange={set('kind')}>{Object.entries(t.kinds).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label>{t.url}<input type="url" dir="ltr" required placeholder="https://" pattern="https://.+" title={t.urlHint} maxLength={500} value={form.url} onChange={set('url')} /></label>
      </div>
      <label>{t.name}<input required minLength={2} maxLength={200} dir="auto" value={form.title} onChange={set('title')} /></label>
      <label>{t.author}<input maxLength={120} dir="auto" value={form.author} onChange={set('author')} /></label>
      <label>{t.note}<textarea maxLength={600} rows={3} dir="auto" value={form.note} onChange={set('note')} /></label>
      <div className="modal-actions"><button type="button" className="ghost-btn" onClick={() => setOpen(false)}><X size={14} /> {t.cancel}</button>
        <button className="primary-btn" disabled={busy}><Send size={15} /> {busy ? t.sending : t.send}</button></div>
    </form>}
    {msg && <p className={'suggest-msg tone-' + msg.tone} role={msg.tone === 'err' ? 'alert' : 'status'}>{msg.text}</p>}
    {mine.length > 0 && <div className="suggest-mine"><b>{t.mine}</b>
      {mine.map(s => { const I = Icon[s.status] || Clock3; return <div key={s.id} className={'suggest-item st-' + s.status}>
        <span dir="auto">{t.kinds[s.kind]} · {s.title}</span>
        <span className="suggest-status"><I size={13} />{t.st[s.status]}{s.admin_note ? ` · ${s.admin_note}` : ''}</span>
      </div>; })}
    </div>}
  </section>;
}
