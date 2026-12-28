import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Edit3, Lock, Pin, PinOff, Search, Send, Trash2, X } from 'lucide-react';
import './community.css';

// "Notes to self": a private chat with yourself for quick notes and links.
// Owner-only RLS (018). Separate from the journal, which is for reflection.

const L = {
  ar: {
    kicker: 'مساحتك الخاصة', title: 'ملاحظاتي لنفسي',
    desc: 'شات مع نفسك: فكرة، لينك، حاجة عايز تفتكرها. محدش يقدر يشوفها غيرك.',
    private: 'خاص بيك بس', placeholder: 'اكتب ملاحظة… (Enter للحفظ، Shift+Enter لسطر جديد)',
    empty: 'لسه مفيش ملاحظات. اكتب أول واحدة تحت.', pinned: 'المثبّتة', search: 'دوّر في ملاحظاتك',
    pin: 'تثبيت', unpin: 'إلغاء التثبيت', edit: 'تعديل', del: 'مسح', save: 'حفظ', cancel: 'إلغاء',
    deleteConfirm: 'تمسح الملاحظة دي؟', signIn: 'سجّل الدخول عشان تحفظ ملاحظاتك.', demo: 'الملاحظات بتتحفظ بعد تسجيل الدخول.',
    error: 'حصلت مشكلة، جرّب تاني.', edited: 'معدّلة', noMatch: 'مفيش نتايج.',
  },
  en: {
    kicker: 'Your private space', title: 'Notes to self',
    desc: 'A chat with yourself: an idea, a link, something to remember. Nobody else can see it.',
    private: 'Only you', placeholder: 'Write a note… (Enter to save, Shift+Enter for a new line)',
    empty: 'No notes yet. Write the first one below.', pinned: 'Pinned', search: 'Search your notes',
    pin: 'Pin', unpin: 'Unpin', edit: 'Edit', del: 'Delete', save: 'Save', cancel: 'Cancel',
    deleteConfirm: 'Delete this note?', signIn: 'Sign in to save your notes.', demo: 'Notes are saved after signing in.',
    error: 'Something went wrong. Please try again.', edited: 'edited', noMatch: 'No matches.',
  },
};
L.ar_f = { ...L.ar,
  desc: 'شات مع نفسك: فكرة، لينك، حاجة عايزة تفتكريها. محدش يقدر يشوفها غيرك.',
  private: 'خاص بيكي بس', placeholder: 'اكتبي ملاحظة… (Enter للحفظ، Shift+Enter لسطر جديد)',
  empty: 'لسه مفيش ملاحظات. اكتبي أول واحدة تحت.', search: 'دوّري في ملاحظاتك',
  deleteConfirm: 'تمسحي الملاحظة دي؟', signIn: 'سجّل الدخول عشان تحفظ ملاحظاتك.', error: 'حصلت مشكلة، جرّبي تاني.' };
const linkify = s => s.split(/(https?:\/\/[^\s]+)/g).map((p, i) => /^https?:\/\//.test(p)
  ? <a key={i} href={p} target="_blank" rel="noopener noreferrer" dir="ltr">{p}</a> : p);
const stamp = (iso, lang) => new Date(iso).toLocaleString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export default function SelfNotesPage({ sb, session, lang, demo, notify, gender }) {
  const t = L[lang === 'ar' ? (gender === 'female' ? 'ar_f' : 'ar') : 'en'];
  const [notes, setNotes] = useState(null);
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState(null);
  const [editText, setEditText] = useState('');
  const listRef = useRef(null);

  const load = useCallback(async () => {
    if (!sb || !session) return;
    const { data, error } = await sb.from('user_self_notes').select('*').order('created_at', { ascending: true }).limit(1000);
    if (error) notify?.(t.error); else setNotes(data || []);
  }, [sb, session]); // eslint-disable-line
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (listRef.current && !q) listRef.current.scrollTop = listRef.current.scrollHeight; }, [notes?.length, q]);

  const add = async e => {
    e?.preventDefault();
    const body = text.trim();
    if (!body) return;
    const { data, error } = await sb.from('user_self_notes').insert({ body }).select().single();
    if (error) return notify?.(t.error);
    setNotes(n => [...(n || []), data]); setText('');
  };
  const patch = async (n, values) => {
    const { data, error } = await sb.from('user_self_notes').update(values).eq('id', n.id).select().single();
    if (error) return notify?.(t.error);
    setNotes(list => list.map(x => x.id === n.id ? data : x));
  };
  const del = async n => {
    if (!window.confirm(t.deleteConfirm)) return;
    const { error } = await sb.from('user_self_notes').delete().eq('id', n.id);
    if (error) return notify?.(t.error);
    setNotes(list => list.filter(x => x.id !== n.id));
  };
  const saveEdit = async () => { if (editText.trim()) await patch(editing, { body: editText.trim() }); setEditing(null); };

  const shown = useMemo(() => (notes || []).filter(n => !q || n.body.toLowerCase().includes(q.toLowerCase())), [notes, q]);
  const pinned = shown.filter(n => n.pinned);

  const head = <div className="page-head"><div><div className="section-kicker">{t.kicker}</div><h1>{t.title}</h1><p>{t.desc}</p></div><span className="cm-space-pill"><Lock size={14} />{t.private}</span></div>;
  if (demo || !sb) return <div className="content">{head}<div className="panel cm-card">{t.demo}</div></div>;
  if (!session) return <div className="content">{head}<div className="panel cm-card">{t.signIn}</div></div>;

  const renderNote = (n, key) => <article key={key} className="cm-msg own note">
    <div className="cm-bubble-wrap">
      <div className={'cm-bubble ' + (n.pinned ? 'pinned' : '')}>
        {editing?.id === n.id ? <div className="cm-edit">
          <textarea value={editText} maxLength={4000} rows={3} onChange={e => setEditText(e.target.value)} autoFocus />
          <div><button className="icon-btn small" onClick={saveEdit} aria-label={t.save}><Check size={14} /></button><button className="icon-btn small" onClick={() => setEditing(null)} aria-label={t.cancel}><X size={14} /></button></div>
        </div> : <span className="cm-text">{linkify(n.body)}</span>}
      </div>
      <div className="cm-actions">
        <time>{stamp(n.created_at, lang)}{n.updated_at && new Date(n.updated_at) - new Date(n.created_at) > 2000 ? ` · ${t.edited}` : ''}</time>
        <button className="cm-icon" title={n.pinned ? t.unpin : t.pin} aria-label={n.pinned ? t.unpin : t.pin} onClick={() => patch(n, { pinned: !n.pinned })}>{n.pinned ? <PinOff size={14} /> : <Pin size={14} />}</button>
        <button className="cm-icon" title={t.edit} aria-label={t.edit} onClick={() => { setEditing(n); setEditText(n.body); }}><Edit3 size={14} /></button>
        <button className="cm-icon" title={t.del} aria-label={t.del} onClick={() => del(n)}><Trash2 size={14} /></button>
      </div>
    </div>
  </article>;

  return <div className="content">{head}
    <section className="panel cm-chat cm-notes">
      <header className="cm-chat-head">
        <label className="cm-search"><Search size={15} /><input value={q} onChange={e => setQ(e.target.value)} placeholder={t.search} /></label>
      </header>
      {pinned.length > 0 && <div className="cm-pinned"><div className="cm-rooms-label"><Pin size={12} /> {t.pinned}</div>{pinned.map(n => renderNote(n, 'p' + n.id))}</div>}
      <div className="cm-list" ref={listRef}>
        {!notes ? null : !notes.length ? <div className="cm-empty">{t.empty}</div> : !shown.length ? <div className="cm-empty">{t.noMatch}</div> : shown.map(n => renderNote(n, n.id))}
      </div>
      <form className="cm-composer" onSubmit={add}>
        <div className="cm-compose-row">
          <textarea value={text} maxLength={4000} rows={1} placeholder={t.placeholder} onChange={e => setText(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); add(); } }} />
          <button className="primary-btn" disabled={!text.trim()} aria-label={t.save}><Send size={16} /></button>
        </div>
      </form>
    </section>
  </div>;
}
