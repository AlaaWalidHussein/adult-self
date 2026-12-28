import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, Check, Edit3, Plus, Send, Trash2, X } from 'lucide-react';
import './updates.css';
import { w } from '../wording.js';

// Site updates (080_site_updates.sql): the bell every signed-in user has, and the admin tab that fills it.

const RECHECK_MS = 5 * 60 * 1000;
const fmt = (d, ar) => new Date(d).toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const num = (n, ar) => Number(n || 0).toLocaleString(ar ? 'ar-EG-u-nu-latn' : 'en-GB');
const textOf = (u, ar) => ({ title: (!ar && u.title_en) || u.title_ar, body: (!ar && u.body_en) || u.body_ar });

function UpdateItem({ u, ar, pageName, onOpen }) {
  const { title, body } = textOf(u, ar);
  return <article className={'upd-item' + (u.unread ? ' unread' : '')}>
    <h4 dir="auto">{title}{u.unread && <span className="upd-new">{ar ? 'جديد' : 'New'}</span>}</h4>
    <p dir="auto">{body}</p>
    <div className="upd-foot">
      {u.published_at && <small>{fmt(u.published_at, ar)}</small>}
      {pageName && <button type="button" className="upd-link" onClick={onOpen}>{ar ? `${w("افتحي", "افتح")} «${pageName}»` : `Open ${pageName}`}</button>}
    </div>
  </article>;
}

export function UpdatesBell({ sb, userId, lang, pages, onGo }) {
  const ar = lang === 'ar';
  const [rows, setRows] = useState([]), [open, setOpen] = useState(false);
  const box = useRef(null), button = useRef(null), last = useRef(0), isOpen = useRef(false);
  isOpen.current = open;

  const load = useCallback(async () => {
    last.current = Date.now();
    const { data, error } = await sb.rpc('get_my_site_updates');
    // Leave an open list alone, so nothing moves or loses its "new" mark while being read.
    if (!error && Array.isArray(data) && !isOpen.current) setRows(data);
  }, [sb, userId]);

  useEffect(() => {
    load();
    const check = () => { if (document.visibilityState === 'visible' && Date.now() - last.current >= RECHECK_MS) load(); };
    const id = setInterval(check, RECHECK_MS);
    document.addEventListener('visibilitychange', check);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', check); };
  }, [load]);

  const close = useCallback(() => { setOpen(false); setRows(r => r.map(x => ({ ...x, unread: false }))); }, []);
  useEffect(() => {
    if (!open) return undefined;
    const outside = e => { if (!box.current?.contains(e.target)) close(); };
    const esc = e => { if (e.key === 'Escape') { close(); button.current?.focus(); } };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', esc); };
  }, [open, close]);

  const unread = open ? 0 : rows.filter(x => x.unread).length;
  const toggle = () => {
    if (open) { close(); return; }
    setOpen(true);
    if (unread) sb.rpc('mark_site_updates_seen', { p_upto: rows[0].published_at }).then(({ error }) => { if (error) console.warn('updates not marked as seen', error.message); });
  };
  const label = ar ? 'الإشعارات' : 'Notifications';
  return <div className="upd" ref={box}>
    <button type="button" ref={button} className="icon-btn upd-bell" title={label} aria-expanded={open}
      aria-label={unread ? (ar ? `${label}، ${num(unread, ar)} جديد` : `${label}, ${unread} new`) : label} onClick={toggle}>
      <Bell size={17} />{unread > 0 && <span className="upd-count">{unread > 9 ? (ar ? '+9' : '9+') : num(unread, ar)}</span>}
    </button>
    {open && <section className="upd-panel" aria-label={label}>
      <header><h3>{label}</h3><button type="button" className="icon-btn" aria-label={ar ? 'إغلاق' : 'Close'} onClick={close}><X size={16} /></button></header>
      <div className="upd-list">
        {rows.length ? rows.map(u => <UpdateItem key={u.id} u={u} ar={ar} pageName={pages[u.page]} onOpen={() => { close(); onGo(u.page); }} />)
          : <p className="upd-empty">{ar ? 'مفيش إشعارات لسه. أي جديد في الموقع هيظهر هنا.' : 'Nothing yet. News about the site will show up here.'}</p>}
      </div>
    </section>}
  </div>;
}

const BLANK = { id: null, title_ar: '', body_ar: '', title_en: '', body_en: '', page: '' };

export function AdminUpdatesTab({ sb, lang, notify, pages }) {
  const ar = lang === 'ar';
  const [rows, setRows] = useState(null), [form, setForm] = useState(null), [busy, setBusy] = useState(false), [sure, setSure] = useState('');
  const failed = ar ? 'حصلت مشكلة، جرّبي تاني.' : 'Something went wrong. Please try again.';
  const load = useCallback(async () => {
    const { data, error } = await sb.rpc('admin_list_site_updates');
    if (error) notify?.(failed); else setRows(data);
  }, [sb, failed]);
  useEffect(() => { load(); }, [load]);
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  const save = async e => {
    e.preventDefault(); setBusy(true);
    const { error } = await sb.rpc('admin_save_site_update', { p_id: form.id, p_title_ar: form.title_ar, p_body_ar: form.body_ar, p_title_en: form.title_en || null, p_body_en: form.body_en || null, p_page: form.page || null });
    setBusy(false);
    if (error) { notify?.(failed); return; }
    notify?.(ar ? 'اتحفظ' : 'Saved'); setForm(null); load();
  };
  // Publishing reaches everyone and removing hides it from everyone: both need a second tap.
  const act = async (u, action) => {
    if (sure !== u.id + action) { setSure(u.id + action); return; }
    setSure(''); setBusy(true);
    const { error } = await sb.rpc('admin_set_site_update', { p_id: u.id, p_action: action });
    setBusy(false);
    if (error) { notify?.(failed); return; }
    notify?.(action === 'publish' ? (ar ? 'وصل لكل المستخدمين' : 'Sent to everyone') : (ar ? 'اتشال' : 'Removed')); load();
  };

  return <>
    {!form && <button type="button" className="primary-btn upd-add" onClick={() => setForm(BLANK)}><Plus size={16} /> {ar ? 'إشعار جديد' : 'New notification'}</button>}
    {form && <form className="panel adm-card stack-form upd-form" onSubmit={save}>
      <label>{ar ? 'العنوان' : 'Title (Arabic)'}<input dir="auto" required minLength={2} maxLength={120} value={form.title_ar} onChange={set('title_ar')} /></label>
      <label>{ar ? 'النص' : 'Text (Arabic)'}<textarea dir="auto" required minLength={2} maxLength={1500} rows={5} value={form.body_ar} onChange={set('body_ar')} /></label>
      <label>{ar ? 'زرار يفتح صفحة (اختياري)' : 'Button that opens a page (optional)'}<select value={form.page} onChange={set('page')}><option value="">{ar ? 'من غير زرار' : 'No button'}</option>{Object.entries(pages).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      <details open={!!(form.title_en || form.body_en)}><summary>{ar ? 'النص بالإنجليزي (اختياري)' : 'English text (optional)'}</summary>
        <label>{ar ? 'العنوان بالإنجليزي' : 'Title'}<input dir="ltr" maxLength={120} value={form.title_en} onChange={set('title_en')} /></label>
        <label>{ar ? 'النص بالإنجليزي' : 'Text'}<textarea dir="ltr" maxLength={1500} rows={4} value={form.body_en} onChange={set('body_en')} /></label>
      </details>
      <div className="upd-actions">
        <button className="primary-btn" disabled={busy}><Check size={15} /> {form.published_at ? (ar ? 'حفظ التعديل' : 'Save changes') : (ar ? 'حفظ كمسودة' : 'Save draft')}</button>
        <button type="button" className="secondary-btn" onClick={() => setForm(null)}>{ar ? 'إلغاء' : 'Cancel'}</button>
      </div>
    </form>}
    {!rows ? <div className="loading">{ar ? 'جاري التحميل…' : 'Loading…'}</div>
      : !rows.length ? <div className="panel adm-card adm-muted">{ar ? 'لسه مفيش إشعارات.' : 'No notifications yet.'}</div>
        : <div className="adm-sg-list">{rows.map(u => <div className="panel adm-card upd-admin" key={u.id}>
          <div className="adm-meta">
            <span className={'adm-tag' + (u.status === 'published' ? ' ok' : '')}>{u.status === 'published' ? (ar ? 'منشور' : 'Published') : (ar ? 'مسودة، محدش شايفها غيرك' : 'Draft, only you can see it')}</span>
            {u.status === 'published' && <span>{ar ? `اتشاف من ${num(u.seen_count, ar)}` : `Seen by ${u.seen_count}`}</span>}
          </div>
          <UpdateItem u={u} ar={ar} />
          {pages[u.page] && <small className="adm-muted">{ar ? 'الزرار بيفتح' : 'Button opens'}: {pages[u.page]}</small>}
          <div className="upd-actions">
            {u.status === 'draft' && <button type="button" className="primary-btn" disabled={busy} onClick={() => act(u, 'publish')}><Send size={14} /> {sure === u.id + 'publish' ? (ar ? 'متأكدة؟ هيوصل لكل المستخدمين' : 'Sure? It goes to everyone') : (ar ? 'نشر للكل' : 'Publish to everyone')}</button>}
            <button type="button" className="secondary-btn" disabled={busy} onClick={() => setForm({ ...BLANK, ...Object.fromEntries(Object.entries(u).filter(([, v]) => v !== null)) })}><Edit3 size={14} /> {ar ? 'تعديل' : 'Edit'}</button>
            <button type="button" className="danger-btn" disabled={busy} onClick={() => act(u, 'remove')}><Trash2 size={14} /> {sure === u.id + 'remove' ? (ar ? 'متأكدة؟ اضغطي تاني' : 'Sure? Tap again') : (ar ? 'حذف' : 'Remove')}</button>
          </div>
        </div>)}</div>}
  </>;
}
