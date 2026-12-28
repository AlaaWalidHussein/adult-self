import React, { useCallback, useEffect, useState } from 'react';
import { Lock, RefreshCw, Search, ShieldCheck, Users, Activity, BookOpen, MessageCircle, Flag, VolumeX, Volume2, Ban, Undo2, Lightbulb, ExternalLink, Check, X } from 'lucide-react';
import './admin.css';
import { AdminSupportTab } from '../support/Support.jsx';
import { AdminUpdatesTab } from '../updates/SiteUpdates.jsx';

// Site admin dashboard. Everything comes from SECURITY DEFINER RPCs in 034_app_admin.sql,
// which return aggregates and basic profile fields only. Private content (journal, notes,
// tasks, worship, points) is never readable by the admin: there is no RPC or policy for it.

const L = {
  ar: {
    kicker: 'لوحة الإشراف', title: 'إدارة الموقع',
    desc: 'نظرة عامة على الموقع والمستخدمين، مع الحفاظ على خصوصية كل واحد.',
    privacy: 'خصوصية المستخدمين محفوظة: اللوحة دي بتعرض أرقام عامة وبيانات أساسية بس. المذكّرات والملاحظات والمهام والعادات والصلاة والأذكار والنقاط الشخصية مش ظاهرة لأي مشرف.',
    tabs: { overview: 'نظرة عامة', users: 'المستخدمين', suggestions: 'اقتراحات المصادر', updates: 'الإشعارات', support: 'الدعم' },
    refresh: 'تحديث', loading: 'جاري التحميل…', denied: 'الصفحة دي للمشرفين بس.', error: 'حصلت مشكلة، جرّبي تاني.',
    users: 'المستخدمين', verified: 'أكدوا الإيميل', new7: 'جداد آخر 7 أيام', new30: 'جداد آخر 30 يوم',
    active1: 'نشطين النهارده', active7: 'نشطين آخر 7 أيام', active30: 'نشطين آخر 30 يوم',
    lessons: 'دروس اتكملت', learners: 'بيتعلموا (خلصوا درس أو أكتر)', published: 'دروس منشورة',
    ch30: 'تحديات اتعملت آخر 30 يوم', chUsers: 'مستخدمين عملوا تحديات',
    community: 'المجتمع', women: 'مساحة البنات', men: 'مساحة الشباب', banned: 'محظورين',
    msgs7: 'رسايل آخر 7 أيام', reports: 'بلاغات مفتوحة', openMod: 'افتحي مراجعة البلاغات',
    signups: 'التسجيلات في آخر 12 أسبوع', gender: 'النوع', countries: 'أكتر البلاد', topLessons: 'أكتر الدروس اكتمالًا',
    g: { female: 'أنثى', male: 'ذكر', prefer_not_to_say: 'فضّل ميقولش', unset: 'مش محدد' },
    none: 'لسه مفيش بيانات.',
    search: 'دوّري بالاسم أو الإيميل أو الكود', total: n => `${n} مستخدم`,
    col: { who: 'المستخدم', joined: 'سجّل', last: 'آخر نشاط', status: 'الحالة', lessons: 'دروس', community: 'المجتمع' },
    verifiedYes: 'مأكد', verifiedNo: 'مش مأكد', admin: 'مشرف', notMember: 'مش عضو',
    st: { active: 'نشط', banned: 'محظور' }, mutedUntil: 'مكتوم لحد',
    mute: 'كتم 24 ساعة', unmute: 'إلغاء الكتم', ban: 'حظر من المجتمع', unban: 'إلغاء الحظر', sure: 'متأكدة؟ اضغطي تاني',
    done: 'اتنفذ', more: 'عرض المزيد', never: '—',
    sg: { pending: 'مستنية المراجعة', accepted: 'اتقبلت', rejected: 'اترفضت', empty: 'مفيش اقتراحات هنا.',
      lesson: 'الدرس', by: 'من', sameLink: n => `${n} أشخاص اقترحوا نفس الرابط`, exists: 'الرابط ده موجود كمصدر في درس تاني',
      review: 'مراجعة وقبول', accept: 'قبول وإضافة للدرس', reject: 'رفض', rejectNote: 'سبب الرفض (هيظهر لصاحب الاقتراح، اختياري)',
      title: 'الاسم اللي هيظهر', author: 'صاحبه أو المؤلف', kind: 'النوع', domain: 'المجال', importance: 'مكانه في الدرس', note: 'ملاحظة تحت المصدر في الدرس (اختياري)',
      kinds: { video: 'فيديو', book: 'كتاب', article: 'مقال', audio: 'صوتي', other: 'تاني' },
      domains: { general: 'عام', islamic: 'إسلامي', psychological: 'نفسي', scientific: 'علمي' },
      imp: { enrichment: 'إثراء اختياري', supplementary: 'للتوسع', core: 'أساسي' },
      open: 'افتحي الرابط', check: 'راجعي المحتوى بنفسك قبل القبول: اللي هيتقبل هيظهر لكل المستخدمين.', accepted_ok: 'اتضاف للدرس', rejected_ok: 'اترفض' },
  },
  en: {
    kicker: 'Admin', title: 'Site administration',
    desc: 'An overview of the site and its users, with everyone’s privacy kept.',
    privacy: 'User privacy is protected: this page shows totals and basic profile details only. Journals, notes, tasks, habits, prayer, adhkar and personal points are never visible to any admin.',
    tabs: { overview: 'Overview', users: 'Users', suggestions: 'Resource suggestions', updates: 'Notifications', support: 'Support' },
    refresh: 'Refresh', loading: 'Loading…', denied: 'This page is for admins only.', error: 'Something went wrong. Try again.',
    users: 'Users', verified: 'Verified email', new7: 'New, last 7 days', new30: 'New, last 30 days',
    active1: 'Active today', active7: 'Active, last 7 days', active30: 'Active, last 30 days',
    lessons: 'Lessons completed', learners: 'Learners (1+ lesson)', published: 'Published lessons',
    ch30: 'Challenges done, 30 days', chUsers: 'Users doing challenges',
    community: 'Community', women: 'Women’s space', men: 'Men’s space', banned: 'Banned',
    msgs7: 'Messages, last 7 days', reports: 'Open reports', openMod: 'Open the report queue',
    signups: 'Sign-ups, last 12 weeks', gender: 'Gender', countries: 'Top countries', topLessons: 'Most completed lessons',
    g: { female: 'Female', male: 'Male', prefer_not_to_say: 'Prefer not to say', unset: 'Not set' },
    none: 'No data yet.',
    search: 'Search by name, email or code', total: n => `${n} user(s)`,
    col: { who: 'User', joined: 'Joined', last: 'Last active', status: 'Status', lessons: 'Lessons', community: 'Community' },
    verifiedYes: 'Verified', verifiedNo: 'Not verified', admin: 'Admin', notMember: 'Not a member',
    st: { active: 'Active', banned: 'Banned' }, mutedUntil: 'Muted until',
    mute: 'Mute 24h', unmute: 'Unmute', ban: 'Ban from community', unban: 'Unban', sure: 'Sure? Click again',
    done: 'Done', more: 'Show more', never: '—',
    sg: { pending: 'Pending', accepted: 'Accepted', rejected: 'Rejected', empty: 'No suggestions here.',
      lesson: 'Lesson', by: 'By', sameLink: n => `${n} people suggested this link`, exists: 'This link is already a resource in another lesson',
      review: 'Review & accept', accept: 'Accept and add to lesson', reject: 'Reject', rejectNote: 'Reason (shown to the suggester, optional)',
      title: 'Display title', author: 'Creator / author', kind: 'Type', domain: 'Domain', importance: 'Place in lesson', note: 'Note under the resource (optional)',
      kinds: { video: 'Video', book: 'Book', article: 'Article', audio: 'Audio', other: 'Other' },
      domains: { general: 'General', islamic: 'Islamic', psychological: 'Psychological', scientific: 'Scientific' },
      imp: { enrichment: 'Optional enrichment', supplementary: 'To go further', core: 'Core' },
      open: 'Open link', check: 'Check the content yourself before accepting: accepted links are shown to all users.', accepted_ok: 'Added to the lesson', rejected_ok: 'Rejected' },
  },
};

const fmtDate = (v, ar) => v ? new Date(v).toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const fmtRel = (v, ar) => {
  if (!v) return '—';
  const d = (Date.now() - new Date(v).getTime()) / 86400000;
  if (d < 1) return ar ? 'النهارده' : 'Today';
  if (d < 2) return ar ? 'امبارح' : 'Yesterday';
  if (d < 30) return ar ? `من ${Math.floor(d)} يوم` : `${Math.floor(d)} days ago`;
  return fmtDate(v, ar);
};
const num = (n, ar) => (n ?? 0).toLocaleString(ar ? 'ar-EG-u-nu-latn' : 'en-US');
const tr = (v, lang) => v && typeof v === 'object' ? (v[lang] || v.ar || v.en || '') : (v || '');
const flag = c => c && /^[A-Z]{2}$/.test(c) ? String.fromCodePoint(...[...c].map(ch => 0x1F1A5 + ch.charCodeAt(0))) : '';

function Stat({ icon: Icon, value, label, tone }) {
  return <div className={'adm-stat' + (tone ? ' tone-' + tone : '')}><span className="adm-stat-icon"><Icon size={17} /></span><b>{value}</b><small>{label}</small></div>;
}

function Bars({ rows, ar, label }) {
  const max = Math.max(1, ...rows.map(r => r.n));
  return <div className="adm-bars" role="img" aria-label={label}>
    {rows.map(r => <div key={r.week} className="adm-bar" title={`${fmtDate(r.week, ar)}: ${r.n}`}>
      <span className="adm-bar-n">{r.n ? num(r.n, ar) : ''}</span>
      <span className="adm-bar-fill" style={{ height: `${Math.max(r.n ? 6 : 2, (r.n / max) * 100)}%` }} />
      <span className="adm-bar-x">{new Date(r.week).toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'numeric' })}</span>
    </div>)}
  </div>;
}

function Overview({ o, t, ar, lang, onGo }) {
  const g = o.gender || {}, gTotal = Object.values(g).reduce((a, b) => a + b, 0) || 1;
  return <>
    <div className="adm-grid">
      <Stat icon={Users} value={num(o.users_total, ar)} label={t.users} />
      <Stat icon={ShieldCheck} value={num(o.users_verified, ar)} label={t.verified} />
      <Stat icon={Users} value={num(o.new_7d, ar)} label={t.new7} />
      <Stat icon={Users} value={num(o.new_30d, ar)} label={t.new30} />
      <Stat icon={Activity} value={num(o.active_1d, ar)} label={t.active1} />
      <Stat icon={Activity} value={num(o.active_7d, ar)} label={t.active7} />
      <Stat icon={Activity} value={num(o.active_30d, ar)} label={t.active30} />
      <Stat icon={BookOpen} value={num(o.lessons_completed, ar)} label={t.lessons} />
      <Stat icon={BookOpen} value={num(o.learners, ar)} label={t.learners} />
      <Stat icon={BookOpen} value={num(o.lessons_published, ar)} label={t.published} />
      <Stat icon={Activity} value={num(o.challenges_done_30d, ar)} label={t.ch30} />
      <Stat icon={Users} value={num(o.challenge_users_30d, ar)} label={t.chUsers} />
    </div>
    <div className="adm-two">
      <section className="panel adm-card"><h3>{t.signups}</h3><Bars rows={o.signups_weekly || []} ar={ar} label={t.signups} /></section>
      <section className="panel adm-card"><h3>{t.community}</h3>
        <div className="adm-mini">
          <div><b>{num(o.community_members?.women, ar)}</b><small>{t.women}</small></div>
          <div><b>{num(o.community_members?.men, ar)}</b><small>{t.men}</small></div>
          <div><b>{num(o.community_msgs_7d, ar)}</b><small>{t.msgs7}</small></div>
          <div className={o.open_reports ? 'warn' : ''}><b>{num(o.open_reports, ar)}</b><small>{t.reports}</small></div>
          <div><b>{num(o.community_banned, ar)}</b><small>{t.banned}</small></div>
        </div>
        <button className="secondary-btn adm-mod-btn" onClick={() => onGo?.('community')}><Flag size={15} />{t.openMod}</button>
      </section>
    </div>
    <div className="adm-three">
      <section className="panel adm-card"><h3>{t.gender}</h3>
        {Object.entries(g).sort((a, b) => b[1] - a[1]).map(([k, n]) => <div className="adm-share" key={k}>
          <span>{t.g[k] || k}</span><span className="adm-share-track"><span style={{ width: `${(n / gTotal) * 100}%` }} /></span><b>{num(n, ar)}</b></div>)}
      </section>
      <section className="panel adm-card"><h3>{t.countries}</h3>
        {(o.countries || []).length ? o.countries.map(c => <div className="adm-row" key={c.code}><span>{flag(c.code)} {c.code}</span><b>{num(c.n, ar)}</b></div>) : <p className="adm-muted">{t.none}</p>}
      </section>
      <section className="panel adm-card"><h3>{t.topLessons}</h3>
        {(o.top_lessons || []).length ? o.top_lessons.map(l => <div className="adm-row" key={l.code}><span>{tr(l.title, lang) || l.code}</span><b>{num(l.n, ar)}</b></div>) : <p className="adm-muted">{t.none}</p>}
      </section>
    </div>
  </>;
}

function UsersTab({ sb, t, ar, notify }) {
  const [q, setQ] = useState(''), [rows, setRows] = useState(null), [total, setTotal] = useState(0), [limit, setLimit] = useState(50);
  const [confirm, setConfirm] = useState(''), [busy, setBusy] = useState('');
  const load = useCallback(async (search = q, lim = limit) => {
    const { data, error } = await sb.rpc('admin_list_users', { p_search: search || null, p_limit: lim, p_offset: 0 });
    if (error) { notify?.(t.error); return; }
    setRows(data.rows); setTotal(data.total);
  }, [sb, q, limit]);
  useEffect(() => { const id = setTimeout(() => load(q, limit), 250); return () => clearTimeout(id); }, [q, limit]);
  const act = async (u, action) => {
    const key = u.id + action;
    if (action === 'ban' && confirm !== key) { setConfirm(key); return; }
    setConfirm(''); setBusy(key);
    const { error } = await sb.rpc('admin_set_member', { p_user_id: u.id, p_action: action, p_hours: 24 });
    setBusy('');
    if (error) notify?.(t.error); else { notify?.(t.done); load(); }
  };
  return <section className="panel adm-users">
    <div className="adm-users-top">
      <label className="search-field"><Search size={16} /><input value={q} onChange={e => setQ(e.target.value)} placeholder={t.search} aria-label={t.search} /></label>
      <span className="adm-muted">{t.total(num(total, ar))}</span>
    </div>
    {!rows ? <div className="loading">{t.loading}</div> : <div className="adm-table-wrap"><table className="adm-table">
      <thead><tr><th>{t.col.who}</th><th>{t.col.joined}</th><th>{t.col.last}</th><th>{t.col.lessons}</th><th>{t.col.community}</th></tr></thead>
      <tbody>{rows.map(u => {
        const muted = u.muted_until && new Date(u.muted_until) > new Date();
        return <tr key={u.id}>
          <td><div className="adm-who">
            <b>{u.display_name || u.full_name || '—'}{u.is_admin && <span className="adm-tag admin"><ShieldCheck size={11} />{t.admin}</span>}</b>
            <span dir="ltr" className="adm-email">{u.email}</span>
            <span className="adm-meta">{u.user_code && <code dir="ltr">{u.user_code}</code>}{u.gender && <span>{t.g[u.gender] || u.gender}</span>}{u.country_code && <span>{flag(u.country_code)} {u.country_code}</span>}
              <span className={'adm-tag ' + (u.email_verified_at ? 'ok' : 'muted')}>{u.email_verified_at ? t.verifiedYes : t.verifiedNo}</span></span>
          </div></td>
          <td>{fmtDate(u.created_at, ar)}</td>
          <td>{fmtRel(u.last_at, ar)}</td>
          <td>{num(u.lessons_done, ar)}</td>
          <td>{!u.space ? <span className="adm-muted">{t.notMember}</span> : <div className="adm-comm">
            <span>{u.space === 'women' ? t.women : t.men} · <span className={'adm-tag ' + (u.community_status === 'banned' ? 'bad' : 'ok')}>{t.st[u.community_status] || u.community_status}</span></span>
            {muted && <small className="adm-muted">{t.mutedUntil} {new Date(u.muted_until).toLocaleString(ar ? 'ar-EG-u-nu-latn' : 'en-GB', { dateStyle: 'short', timeStyle: 'short' })}</small>}
            {u.community_role !== 'moderator' && <div className="adm-actions">
              {muted ? <button className="ghost-btn" disabled={!!busy} onClick={() => act(u, 'unmute')}><Volume2 size={13} />{t.unmute}</button>
                : u.community_status !== 'banned' && <button className="ghost-btn" disabled={!!busy} onClick={() => act(u, 'mute')}><VolumeX size={13} />{t.mute}</button>}
              {u.community_status === 'banned' ? <button className="ghost-btn" disabled={!!busy} onClick={() => act(u, 'unban')}><Undo2 size={13} />{t.unban}</button>
                : <button className="danger-btn adm-small" disabled={!!busy} onClick={() => act(u, 'ban')}><Ban size={13} />{confirm === u.id + 'ban' ? t.sure : t.ban}</button>}
            </div>}
          </div>}</td>
        </tr>;
      })}</tbody>
    </table></div>}
    {rows && rows.length < total && <button className="secondary-btn adm-more" onClick={() => setLimit(l => Math.min(l + 50, 200))}>{t.more}</button>}
  </section>;
}


function SuggestionCard({ sb, s, t, ar, lang, notify, onDone }) {
  const g = t.sg, [open, setOpen] = useState(false), [busy, setBusy] = useState(false);
  const [f, setF] = useState({ title: s.title, author: s.author || '', kind: s.kind, domain: 'general', importance: 'enrichment', note: '', reject: '' });
  const set = k => e => setF(x => ({ ...x, [k]: e.target.value }));
  const review = async action => {
    setBusy(true);
    const { error } = await sb.rpc('admin_review_suggestion', action === 'accept'
      ? { p_id: s.id, p_action: 'accept', p_title: f.title, p_author: f.author || null, p_kind: f.kind, p_domain: f.domain, p_importance: f.importance, p_lesson_note: f.note || null }
      : { p_id: s.id, p_action: 'reject', p_admin_note: f.reject || null });
    setBusy(false);
    if (error) { notify?.(t.error); return; }
    notify?.(action === 'accept' ? g.accepted_ok : g.rejected_ok); onDone();
  };
  const thumb = s.youtube_id ? `https://i.ytimg.com/vi/${s.youtube_id}/mqdefault.jpg` : null;
  return <article className="panel adm-sg">
    <div className="adm-sg-top">
      {thumb && <a href={s.url} target="_blank" rel="noreferrer noopener" className="adm-sg-thumb"><img src={thumb} alt="" loading="lazy" /></a>}
      <div className="adm-sg-main">
        <small className="adm-muted">{g.lesson}: <bdi>{s.lesson_code}</bdi> · {tr(s.lesson_title, lang)}</small>
        <h4 dir="auto">{g.kinds[s.kind] || s.kind} · {s.title}</h4>
        {s.author && <small dir="auto">{s.author}</small>}
        <a className="adm-sg-url" dir="ltr" href={s.url} target="_blank" rel="noreferrer noopener"><ExternalLink size={12} /> {s.url}</a>
        {s.note && <p dir="auto" className="adm-sg-note">«{s.note}»</p>}
        <div className="adm-meta">
          <span>{g.by}: {s.by_name || '—'} {s.by_code && <code dir="ltr">{s.by_code}</code>}</span>
          <span>{fmtDate(s.created_at, ar)}</span>
          {s.same_link_count > 1 && <span className="adm-tag ok">{g.sameLink(num(s.same_link_count, ar))}</span>}
          {s.existing_resource_id && <span className="adm-tag">{g.exists}</span>}
          {s.status !== 'pending' && <span className={'adm-tag ' + (s.status === 'accepted' ? 'ok' : 'bad')}>{g[s.status]}</span>}
          {s.admin_note && <span>· {s.admin_note}</span>}
        </div>
      </div>
      {s.status === 'pending' && !open && <button className="secondary-btn adm-sg-btn" onClick={() => setOpen(true)}>{g.review}</button>}
    </div>
    {open && <div className="adm-sg-form stack-form">
      <p className="adm-privacy"><Lightbulb size={15} /><span>{g.check}</span></p>
      <div className="form-grid">
        <label>{g.title}<input dir="auto" maxLength={200} value={f.title} onChange={set('title')} /></label>
        <label>{g.author}<input dir="auto" maxLength={120} value={f.author} onChange={set('author')} /></label>
        <label>{g.kind}<select value={f.kind} onChange={set('kind')}>{Object.entries(g.kinds).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label>{g.domain}<select value={f.domain} onChange={set('domain')}>{Object.entries(g.domains).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label>{g.importance}<select value={f.importance} onChange={set('importance')}>{Object.entries(g.imp).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label>{g.note}<input dir="auto" value={f.note} onChange={set('note')} /></label>
      </div>
      <div className="adm-sg-actions">
        <button className="primary-btn" disabled={busy} onClick={() => review('accept')}><Check size={15} /> {g.accept}</button>
        <input className="adm-sg-reject" dir="auto" maxLength={300} placeholder={g.rejectNote} value={f.reject} onChange={set('reject')} />
        <button className="danger-btn" disabled={busy} onClick={() => review('reject')}><X size={14} /> {g.reject}</button>
        <button className="ghost-btn" onClick={() => setOpen(false)}>{ar ? 'إغلاق' : 'Close'}</button>
      </div>
    </div>}
  </article>;
}

function SuggestionsTab({ sb, t, ar, lang, notify, onCount }) {
  const [status, setStatus] = useState('pending'), [rows, setRows] = useState(null);
  const load = useCallback(async () => {
    const { data, error } = await sb.rpc('admin_list_suggestions', { p_status: status });
    if (error) { notify?.(t.error); return; }
    setRows(data); if (status === 'pending') onCount?.(data.length);
  }, [sb, status]);
  useEffect(() => { setRows(null); load(); }, [load]);
  return <>
    <div className="task-filters adm-tabs">{['pending', 'accepted', 'rejected'].map(k => <button key={k} className={status === k ? 'active' : ''} onClick={() => setStatus(k)}>{t.sg[k]}</button>)}</div>
    {!rows ? <div className="loading">{t.loading}</div> : !rows.length ? <div className="panel adm-card adm-muted">{t.sg.empty}</div>
      : <div className="adm-sg-list">{rows.map(s => <SuggestionCard key={s.id} sb={sb} s={s} t={t} ar={ar} lang={lang} notify={notify} onDone={load} />)}</div>}
  </>;
}

export default function AdminPage({ sb, lang, notify, onGo, pages }) {
  const ar = lang === 'ar', t = L[ar ? 'ar' : 'en'];
  const [tab, setTab] = useState('overview'), [o, setO] = useState(null), [denied, setDenied] = useState(false), [pending, setPending] = useState(0);
  const load = useCallback(async () => {
    if (!sb) return;
    const { data, error } = await sb.rpc('admin_overview');
    if (error) { if (/not_allowed/.test(error.message)) setDenied(true); else notify?.(t.error); return; }
    setO(data);
    const sg = await sb.rpc('admin_list_suggestions', { p_status: 'pending' }); if (!sg.error) setPending(sg.data.length);
  }, [sb]);
  useEffect(() => { load(); }, [load]);
  if (denied) return <div className="content"><div className="panel adm-denied"><Lock size={18} />{t.denied}</div></div>;
  return <div className="content adm">
    <div className="page-head"><div><div className="section-kicker">{t.kicker}</div><h1>{t.title}</h1><p>{t.desc}</p></div>
      <button className="ghost-btn" onClick={load}><RefreshCw size={15} /> {t.refresh}</button></div>
    <p className="adm-privacy"><Lock size={15} /><span>{t.privacy}</span></p>
    <div className="task-filters adm-tabs" role="tablist">
      {Object.entries(t.tabs).map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>{l}{k === 'suggestions' && pending > 0 && <span className="adm-count">{num(pending, ar)}</span>}</button>)}
    </div>
    {tab === 'overview' ? (o ? <Overview o={o} t={t} ar={ar} lang={lang} onGo={onGo} /> : <div className="loading">{t.loading}</div>)
      : tab === 'support' ? <AdminSupportTab sb={sb} ar={ar} notify={notify} />
      : tab === 'updates' ? <AdminUpdatesTab sb={sb} lang={lang} notify={notify} pages={pages} />
      : tab === 'users' ? <UsersTab sb={sb} t={t} ar={ar} notify={notify} />
      : <SuggestionsTab sb={sb} t={t} ar={ar} lang={lang} notify={notify} onCount={setPending} />}
  </div>;
}
