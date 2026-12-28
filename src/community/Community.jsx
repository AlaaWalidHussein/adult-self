import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Ban, Flag, Hash, HeartHandshake, Lock, MessageCircle, Reply, Send, ShieldCheck, Trash2, Users, X } from 'lucide-react';
import './community.css';
import { withIcons } from '../themeArt.jsx';

// Community chat ("companions on the journey").
// Rules from the product decisions: women and men have separate spaces (locked at join),
// only display name + user code are shown, no counters or leaderboards, worship is never
// compared, report / block / moderator review. All writes go through RPCs (see 018).

const PAGE = 50;
const tr = (v, l) => (v && typeof v === 'object' ? v[l] || v.ar || v.en || '' : v || '');
const REASONS = ['inappropriate', 'harassment', 'shaming', 'private_info', 'spam', 'fatwa', 'other'];

const L = {
  ar: {
    kicker: 'رفقاء الرحلة', title: 'مجتمع الرحلة',
    desc: 'مساحة نتشجع فيها ونكمل مع بعض. مش لوحدك في الطريق.',
    signIn: 'سجّل الدخول عشان تدخل المجتمع.',
    demo: 'المجتمع بيشتغل بعد تسجيل الدخول بحساب حقيقي.',
    needGender: 'المجتمع فيه مساحة للنساء ومساحة للرجال، كل واحدة لوحدها. عشان ندخلك المساحة المناسبة، اختار النوع (ذكر أو أنثى) من الملف الشخصي في الإعدادات.',
    needName: 'اختار «الاسم المفضل للنداء» من الملف الشخصي الأول، لأنه الاسم اللي هيظهر للناس.',
    goSettings: 'افتح الإعدادات',
    rulesTitle: 'قواعد المجتمع',
    rules: [
      'الهدف هنا الرفقة والتشجيع: كلام طيب ونصيحة بلطف، من غير تجريح أو تعيير أو سخرية من حد.',
      'العبادة بين العبد وربه: منشاركش أعداد صلوات أو ختمات ولا نقارن نفسنا ببعض. مفيش منافسة في الطاعة.',
      'مفيش فتاوى هنا: الأسئلة الشرعية بنرجعها لأهل العلم والمصادر الموثوقة.',
      'الخصوصية أمانة: متشاركوش أرقام تليفون أو إيميلات أو عناوين أو حسابات تواصل، ومتطلبوهاش من حد.',
      'كل مساحة لنوع واحد بس (نساء / رجال). المشرفة بس موجودة في المساحتين للمتابعة والرد، ورسايلها عليها شارة «المشرفة». ومفيش رسايل خاصة.',
      'لو حاجة ضايقتك: بلّغ عن الرسالة أو احظر الشخص، والإدارة بتراجع البلاغات.',
      'المجتمع مش بديل عن مختص: لو حد في أزمة أو خطر، لازم يتواصل مع مختص أو جهة طوارئ.',
    ],
    whatShows: 'اللي بيظهر منك: اسمك المفضل وكود المستخدم بس. مذكراتك ومهامك ونقاطك وعباداتك وكل بياناتك التانية مش بتظهر لحد.',
    space: { women: 'مساحة النساء', men: 'مساحة الرجال' },
    accept: 'قرأت القواعد وموافق عليها', join: 'ادخل المجتمع',
    banned: 'حسابك موقوف من المجتمع. باقي الموقع شغال عادي.',
    rooms: 'الغرف', general: 'عام', pillars: 'المحاور',
    placeholder: 'اكتب رسالة… (Enter للإرسال، Shift+Enter لسطر جديد)', send: 'إرسال',
    empty: 'لسه مفيش رسايل هنا. ابدأ أنت بكلمة طيبة 🤍',
    older: 'رسايل أقدم', loading: 'بنحمّل…',
    replyTo: 'رد على', cancel: 'إلغاء', deleted: 'الرسالة اتمسحت',
    hiddenOwn: 'رسالتك مستخبية لحد ما الإدارة تراجعها.',
    react: { dua: 'بارك الله فيك', support: 'معاك' },
    encouraged: n => `${n} شجّعوك 🤍`,
    reply: 'رد', report: 'إبلاغ', block: 'حظر', del: 'مسح',
    reportTitle: 'إبلاغ عن رسالة', reportNote: 'تفاصيل (اختياري)', reportSend: 'إرسال البلاغ',
    reasons: { inappropriate: 'كلام غير لائق', harassment: 'مضايقة', shaming: 'تجريح أو تعيير', private_info: 'بيانات شخصية', spam: 'إعلانات أو سبام', fatwa: 'فتوى بدون مصدر', other: 'سبب تاني' },
    reported: 'وصل البلاغ، شكرًا إنك بتحافظ على المساحة.',
    blockConfirm: n => `حظر ${n}؟ مش هتشوف رسايله تاني، وهو مش هيعرف.`,
    blocked: 'اتحظر. تقدر تلغي الحظر من «المحظورين».',
    blockedList: 'المحظورين', unblock: 'إلغاء الحظر', noBlocked: 'مفيش حد محظور.',
    deleteConfirm: 'تمسح الرسالة دي؟',
    errors: {
      rate_limited: 'براحة شوية 🙂 استنى ثواني قبل الرسالة الجاية.',
      private_info: 'الرسالة فيها إيميل أو رقم تليفون. حفاظًا على الخصوصية مش مسموح بيهم هنا.',
      muted: 'مش هتقدر تبعت رسايل لفترة مؤقتة بقرار من الإدارة.',
      banned: 'حسابك موقوف من المجتمع.',
      body_length: 'الرسالة لازم تكون من حرف لـ1000 حرف.',
      gender_required: 'اختار النوع من الملف الشخصي الأول.',
      name_required: 'اختار الاسم المفضل للنداء من الملف الشخصي الأول.',
      generic: 'حصلت مشكلة، جرّب تاني.',
    },
    mutedUntil: d => `الإرسال متوقف مؤقتًا لحد ${d}.`,
    mod: 'مراجعة البلاغات', modEmpty: 'مفيش بلاغات مفتوحة. الحمد لله.',
    modDismiss: 'الرسالة سليمة', modRemove: 'مسح الرسالة', modRestore: 'إظهارها تاني', modMute: 'إيقاف الإرسال 24 ساعة', modBan: 'إيقاف من المجتمع',
    modDone: 'اتنفذ', hiddenAuto: 'مستخبية تلقائيًا (3 بلاغات)', reportsN: n => `${n} بلاغ`,
    banConfirm: 'إيقاف الشخص ده من المجتمع نهائيًا؟',
    rulesBtn: 'القواعد', live: 'مباشر', modBadge: 'المشرفة',
  },
  en: {
    kicker: 'Companions on the journey', title: 'Community',
    desc: 'A place to encourage each other and keep going together. You are not walking alone.',
    signIn: 'Sign in to join the community.',
    demo: 'The community works after signing in with a real account.',
    needGender: 'The community has a space for women and a separate space for men. To place you in the right one, choose your gender (male or female) in your profile in Settings.',
    needName: 'Choose a "Preferred name" in your profile first. It is the name people will see.',
    goSettings: 'Open Settings',
    rulesTitle: 'Community rules',
    rules: [
      'We are here for companionship and encouragement: kind words and gentle advice, never shaming, mocking or hurting anyone.',
      'Worship is between you and Allah: do not share prayer or khatma counts and do not compare. Worship is never a competition.',
      'No fatwas here: religious questions go to qualified scholars and trusted sources.',
      'Privacy is a trust: do not share or ask for phone numbers, emails, addresses or social accounts.',
      'Each space is for one gender only (women / men). Only the moderator is present in both spaces, and her messages carry a "Moderator" badge. There are no private messages.',
      'If something bothers you, report the message or block the person. Reports are reviewed.',
      'The community is not a substitute for a professional: anyone in crisis or danger should contact a professional or emergency services.',
    ],
    whatShows: 'What others see: your preferred name and user code only. Your journal, tasks, points, worship and all other data stay private.',
    space: { women: "Women's space", men: "Men's space" },
    accept: 'I have read and accept the rules', join: 'Join the community',
    banned: 'Your account is suspended from the community. The rest of the app works as usual.',
    rooms: 'Rooms', general: 'General', pillars: 'Pillars',
    placeholder: 'Write a message… (Enter to send, Shift+Enter for a new line)', send: 'Send',
    empty: 'No messages yet. Start with a kind word 🤍',
    older: 'Older messages', loading: 'Loading…',
    replyTo: 'Replying to', cancel: 'Cancel', deleted: 'Message deleted',
    hiddenOwn: 'Your message is hidden until a moderator reviews it.',
    react: { dua: 'Barak Allahu feek', support: "I'm with you" },
    encouraged: n => `${n} encouraged you 🤍`,
    reply: 'Reply', report: 'Report', block: 'Block', del: 'Delete',
    reportTitle: 'Report a message', reportNote: 'Details (optional)', reportSend: 'Send report',
    reasons: { inappropriate: 'Inappropriate', harassment: 'Harassment', shaming: 'Shaming or mocking', private_info: 'Personal information', spam: 'Spam or ads', fatwa: 'Fatwa without a source', other: 'Other' },
    reported: 'Report received. Thank you for keeping this space safe.',
    blockConfirm: n => `Block ${n}? You will no longer see their messages, and they will not be told.`,
    blocked: 'Blocked. You can undo it from "Blocked".',
    blockedList: 'Blocked', unblock: 'Unblock', noBlocked: 'Nobody is blocked.',
    deleteConfirm: 'Delete this message?',
    errors: {
      rate_limited: 'Easy 🙂 wait a few seconds before the next message.',
      private_info: 'The message contains an email or phone number. These are not allowed here, to protect privacy.',
      muted: 'You cannot send messages for a while (moderator decision).',
      banned: 'Your account is suspended from the community.',
      body_length: 'A message must be 1 to 1000 characters.',
      gender_required: 'Choose your gender in your profile first.',
      name_required: 'Choose a preferred name in your profile first.',
      generic: 'Something went wrong. Please try again.',
    },
    mutedUntil: d => `Sending is paused until ${d}.`,
    mod: 'Review reports', modEmpty: 'No open reports.',
    modDismiss: 'Message is fine', modRemove: 'Remove message', modRestore: 'Show it again', modMute: 'Mute 24 hours', modBan: 'Suspend from community',
    modDone: 'Done', hiddenAuto: 'Auto-hidden (3 reports)', reportsN: n => `${n} report(s)`,
    banConfirm: 'Suspend this person from the community?',
    rulesBtn: 'Rules', live: 'Live', modBadge: 'Moderator',
  },
};

// Feminine Arabic for the women's space (and for women who have not joined yet).
L.ar_f = {
  ...L.ar,
  signIn: 'سجّل الدخول عشان تدخل المجتمع.',
  needGender: 'المجتمع فيه مساحة للنساء ومساحة للرجال، كل واحدة لوحدها. عشان ندخلك المساحة المناسبة، اختاري النوع (ذكر أو أنثى) من الملف الشخصي في الإعدادات.',
  needName: 'اختاري «الاسم المفضل للنداء» من الملف الشخصي الأول، لأنه الاسم اللي هيظهر للناس.',
  rules: L.ar.rules.map((r, i) => i === 5 ? 'لو حاجة ضايقتك: بلّغي عن الرسالة أو احظري الشخص، والإدارة بتراجع البلاغات.' : r),
  accept: 'قرأت القواعد وموافقة عليها', join: 'ادخلي المجتمع',
  placeholder: 'اكتبي رسالة… (Enter للإرسال، Shift+Enter لسطر جديد)',
  empty: 'لسه مفيش رسايل هنا. ابدئي إنتِ بكلمة طيبة 🤍',
  react: { dua: 'بارك الله فيكِ', support: 'معاكِ' },
  reported: 'وصل البلاغ، شكرًا إنك بتحافظي على المساحة.',
  blockConfirm: n => `حظر ${n}؟ مش هتشوفي رسايلها تاني، وهي مش هتعرف.`,
  blocked: 'اتحظرت. تقدري تلغي الحظر من «المحظورين».',
  deleteConfirm: 'تمسحي الرسالة دي؟',
  errors: { ...L.ar.errors,
    rate_limited: 'براحة شوية 🙂 استني ثواني قبل الرسالة الجاية.',
    muted: 'مش هتقدري تبعتي رسايل لفترة مؤقتة بقرار من الإدارة.',
    gender_required: 'اختاري النوع من الملف الشخصي الأول.',
    name_required: 'اختاري الاسم المفضل للنداء من الملف الشخصي الأول.' },
};

const errKey = e => {
  const m = e?.message || '';
  return Object.keys(L.en.errors).find(k => m.includes(k)) || 'generic';
};
const initials = n => (n || '?').trim().slice(0, 1).toUpperCase();
const timeLabel = (iso, lang) => {
  const d = new Date(iso), now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  return d.toLocaleString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US', sameDay ? { hour: 'numeric', minute: '2-digit' } : { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
};

function Dialog({ title, onClose, children }) {
  return <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}>
    <section className="modal" role="dialog" aria-label={title}>
      <div className="modal-head"><h2>{title}</h2><button className="icon-btn" onClick={onClose} aria-label="close"><X size={18} /></button></div>
      {children}
    </section>
  </div>;
}

function Rules({ t }) {
  return <ol className="cm-rules">{t.rules.map((r, i) => <li key={i}>{r}</li>)}</ol>;
}

export default function CommunityPage({ sb, session, lang, demo, notify, onGo, gender }) {
  const [me, setMe] = useState(null);
  const fem = me?.space ? me.space === 'women' : gender === 'female';
  const t = L[lang === 'ar' ? (fem ? 'ar_f' : 'ar') : 'en'];
  const [loading, setLoading] = useState(true);
  const [accepted, setAccepted] = useState(false);
  const [rooms, setRooms] = useState([]);
  const [roomId, setRoomId] = useState(null);
  const [showRules, setShowRules] = useState(false);
  const [showBlocked, setShowBlocked] = useState(false);

  const loadMe = useCallback(async () => {
    if (!sb || !session) { setLoading(false); return; }
    const { data, error } = await sb.rpc('community_me');
    if (error) notify?.(t.errors.generic); else setMe(data);
    setLoading(false);
  }, [sb, session]); // eslint-disable-line
  useEffect(() => { loadMe(); }, [loadMe]);

  useEffect(() => {
    if (!sb || !me?.joined || me.status !== 'active') return;
    sb.from('community_rooms').select('id,space,slug,kind,title,description,display_order').order('display_order').then(({ data }) => {
      setRooms(data || []);
      setRoomId(id => id || data?.[0]?.id || null);
    });
  }, [sb, me?.joined, me?.status]);

  const join = async () => {
    const { data, error } = await sb.rpc('community_join', { p_accept_rules: true });
    if (error) return notify?.(t.errors[errKey(error)]);
    setMe(data);
  };

  const head = <div className="page-head"><div><div className="section-kicker">{t.kicker}</div><h1>{t.title}</h1><p>{t.desc}</p></div>
    {me?.joined && me.status === 'active' && <div className="cm-head-actions">
      <span className="cm-space-pill">{me.is_moderator ? <><ShieldCheck size={14} />{t.modBadge}</> : <><Lock size={14} />{t.space[me.space]}</>}</span>
      <button className="ghost-btn" onClick={() => setShowRules(true)}>{t.rulesBtn}</button>
      <button className="ghost-btn" onClick={() => setShowBlocked(true)}><Ban size={15} />{t.blockedList}</button>
    </div>}</div>;

  if (demo || !sb) return <div className="content">{head}<div className="panel cm-card">{t.demo}</div></div>;
  if (!session) return <div className="content">{head}<div className="panel cm-card">{t.signIn}</div></div>;
  if (loading || !me) return <div className="content">{head}<div className="loading"><span className="spinner" />{t.loading}</div></div>;

  if (me.joined && me.status === 'banned') return <div className="content">{head}<div className="panel cm-card">{t.banned}</div></div>;

  if (!me.joined) {
    const blocker = !me.eligible_space ? t.needGender : !me.has_name ? t.needName : null;
    return <div className="content">{head}
      <section className="panel cm-card cm-join">
        <span className="stat-icon green"><Users /></span>
        {blocker ? <><p>{blocker}</p><button className="primary-btn" onClick={() => onGo?.('settings')}>{t.goSettings}</button></> : <>
          <h2>{t.rulesTitle} · {t.space[me.eligible_space]}</h2>
          <Rules t={t} />
          <p className="cm-privacy"><ShieldCheck size={16} />{t.whatShows}</p>
          <label className="cm-accept"><input type="checkbox" checked={accepted} onChange={e => setAccepted(e.target.checked)} />{t.accept}</label>
          <button className="primary-btn" disabled={!accepted} onClick={join}>{t.join}</button>
        </>}
      </section>
    </div>;
  }

  const room = rooms.find(r => r.id === roomId);
  // A moderator sees both spaces; her own space first.
  const spaces = [...new Set(rooms.map(r => r.space))].sort((a, b) => (a === me.space ? -1 : b === me.space ? 1 : 0));
  return <div className="content">{head}
    <div className="cm-layout">
      <aside className="panel cm-rooms" aria-label={t.rooms}>
        {spaces.map(sp => <React.Fragment key={sp}>
          {spaces.length > 1 && <div className="cm-space-head"><Lock size={13} />{t.space[sp]}</div>}
          <div className="cm-rooms-label">{t.general}</div>
          {rooms.filter(r => r.space === sp && r.kind !== 'pillar').map(r => <RoomBtn key={r.id} r={r} lang={lang} active={r.id === roomId} onClick={() => setRoomId(r.id)} />)}
          <div className="cm-rooms-label">{t.pillars}</div>
          {rooms.filter(r => r.space === sp && r.kind === 'pillar').map(r => <RoomBtn key={r.id} r={r} lang={lang} active={r.id === roomId} onClick={() => setRoomId(r.id)} />)}
        </React.Fragment>)}
        {me.is_moderator && <><div className="cm-rooms-label">{t.mod}</div>
          <button className={'cm-room ' + (roomId === 'mod' ? 'active' : '')} onClick={() => setRoomId('mod')}><ShieldCheck size={15} /><span>{t.mod}</span></button></>}
      </aside>
      {roomId === 'mod' ? <ModQueue sb={sb} lang={lang} t={t} notify={notify} />
        : room ? <ChatRoom key={room.id} sb={sb} session={session} room={room} me={me} lang={lang} t={t} notify={notify} onMeChanged={loadMe} />
        : <div className="panel cm-card">{t.loading}</div>}
    </div>
    {showRules && <Dialog title={t.rulesTitle} onClose={() => setShowRules(false)}><Rules t={t} /><p className="cm-privacy"><ShieldCheck size={16} />{t.whatShows}</p></Dialog>}
    {showBlocked && <BlockedList sb={sb} session={session} t={t} notify={notify} onClose={() => setShowBlocked(false)} />}
  </div>;
}

function RoomBtn({ r, lang, active, onClick }) {
  const Icon = r.kind === 'pillar' ? Hash : r.kind === 'challenge' ? HeartHandshake : MessageCircle;
  return <button className={'cm-room ' + (active ? 'active' : '')} onClick={onClick}><Icon size={15} /><span>{tr(r.title, lang)}</span></button>;
}

function ChatRoom({ sb, session, room, me, lang, t, notify, onMeChanged }) {
  const uid = session.user.id;
  const [msgs, setMsgs] = useState([]);
  const [authors, setAuthors] = useState({});
  const [mine, setMine] = useState({});        // message_id -> Set(kind) I reacted with
  const [onMineCount, setOnMineCount] = useState({}); // my message_id -> distinct people who encouraged
  const [hasMore, setHasMore] = useState(false);
  const [busy, setBusy] = useState(true);
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [sending, setSending] = useState(false);
  const [reportFor, setReportFor] = useState(null);
  const [live, setLive] = useState(false);
  const listRef = useRef(null);
  const atBottom = useRef(true);
  const authorsRef = useRef({});
  authorsRef.current = authors;

  const ensureAuthors = useCallback(async ids => {
    const missing = [...new Set(ids)].filter(id => id && !authorsRef.current[id]);
    if (!missing.length) return;
    const { data } = await sb.from('community_members').select('user_id,display_name,user_code,role').in('user_id', missing);
    if (data?.length) setAuthors(a => { const n = { ...a }; data.forEach(m => { n[m.user_id] = m; }); return n; });
  }, [sb]);

  const loadReactions = useCallback(async list => {
    const ids = list.map(m => m.id);
    if (!ids.length) return;
    const { data } = await sb.from('community_reactions').select('message_id,user_id,kind').in('message_id', ids);
    const my = {}, cnt = {};
    const people = {};
    (data || []).forEach(r => {
      if (r.user_id === uid) (my[r.message_id] ||= new Set()).add(r.kind);
      else (people[r.message_id] ||= new Set()).add(r.user_id);
    });
    Object.entries(people).forEach(([k, s]) => { cnt[k] = s.size; });
    setMine(m => ({ ...m, ...my }));
    setOnMineCount(c => ({ ...c, ...cnt }));
  }, [sb, uid]);

  const fetchPage = useCallback(async before => {
    let q = sb.from('community_messages').select('id,room_id,user_id,body,reply_to,created_at,deleted_at,hidden_at')
      .eq('room_id', room.id).order('created_at', { ascending: false }).limit(PAGE);
    if (before) q = q.lt('created_at', before);
    const { data, error } = await q;
    if (error) { notify?.(t.errors.generic); return []; }
    const list = (data || []).reverse();
    setHasMore((data || []).length === PAGE);
    await ensureAuthors(list.map(m => m.user_id));
    loadReactions(list);
    return list;
  }, [sb, room.id, ensureAuthors, loadReactions]); // eslint-disable-line

  useEffect(() => {
    let alive = true;
    setBusy(true);
    fetchPage().then(list => { if (alive) { setMsgs(list); setBusy(false); atBottom.current = true; } });
    const ch = sb.channel('community-' + room.id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'community_messages', filter: `room_id=eq.${room.id}` }, async p => {
        await ensureAuthors([p.new.user_id]);
        setMsgs(list => list.some(m => m.id === p.new.id) ? list : [...list, p.new]);
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'community_messages', filter: `room_id=eq.${room.id}` }, p => {
        setMsgs(list => list.map(m => m.id === p.new.id ? { ...m, ...p.new } : m));
      })
      .subscribe(s => setLive(s === 'SUBSCRIBED'));
    return () => { alive = false; sb.removeChannel(ch); };
  }, [sb, room.id]); // eslint-disable-line

  useEffect(() => {
    const el = listRef.current;
    if (el && atBottom.current) el.scrollTop = el.scrollHeight;
  }, [msgs]);

  const onScroll = () => {
    const el = listRef.current;
    if (el) atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  const loadOlder = async () => {
    if (!msgs.length) return;
    const el = listRef.current, prevH = el?.scrollHeight || 0;
    atBottom.current = false;
    const older = await fetchPage(msgs[0].created_at);
    setMsgs(list => [...older.filter(o => !list.some(m => m.id === o.id)), ...list]);
    requestAnimationFrame(() => { if (el) el.scrollTop = el.scrollHeight - prevH; });
  };

  const send = async e => {
    e?.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    const { data: id, error } = await sb.rpc('community_post', { p_room_id: room.id, p_body: body, p_reply_to: replyTo?.id || null });
    setSending(false);
    if (error) { const k = errKey(error); notify?.(t.errors[k]); if (k === 'muted' || k === 'banned') onMeChanged?.(); return; }
    setText(''); setReplyTo(null); atBottom.current = true;
    // Realtime normally delivers it; add it right away in case the socket is slow.
    setMsgs(list => list.some(m => m.id === id) ? list : [...list, { id, room_id: room.id, user_id: uid, body, reply_to: replyTo?.id || null, created_at: new Date().toISOString() }]);
  };

  const react = async (m, kind) => {
    const { data, error } = await sb.rpc('community_toggle_reaction', { p_message_id: m.id, p_kind: kind });
    if (error) return notify?.(t.errors.generic);
    setMine(x => { const s = new Set(x[m.id] || []); data ? s.add(kind) : s.delete(kind); return { ...x, [m.id]: s }; });
  };

  const del = async m => {
    if (!window.confirm(t.deleteConfirm)) return;
    const { error } = await sb.rpc('community_delete_message', { p_message_id: m.id });
    if (error) return notify?.(t.errors.generic);
    setMsgs(list => list.map(x => x.id === m.id ? { ...x, body: '', deleted_at: new Date().toISOString() } : x));
  };

  const block = async m => {
    const name = authors[m.user_id]?.display_name || '';
    if (!window.confirm(t.blockConfirm(name))) return;
    const { error } = await sb.rpc('community_block', { p_user_id: m.user_id });
    if (error) return notify?.(t.errors.generic);
    setMsgs(list => list.filter(x => x.user_id !== m.user_id));
    notify?.(t.blocked);
  };

  const byId = useMemo(() => Object.fromEntries(msgs.map(m => [m.id, m])), [msgs]);
  const muted = me.muted_until && new Date(me.muted_until) > new Date();

  return <section className="panel cm-chat">
    <header className="cm-chat-head">
      <div><h2>{tr(room.title, lang)}{me.is_moderator && <span className="cm-space-pill cm-room-space">{t.space[room.space]}</span>}</h2>{room.description && <p>{tr(room.description, lang)}</p>}</div>
      <span className={'cm-live ' + (live ? 'on' : '')}>{t.live}</span>
    </header>
    <div className="cm-list" ref={listRef} onScroll={onScroll} aria-live="polite">
      {hasMore && <button className="ghost-btn cm-older" onClick={loadOlder}>{t.older}</button>}
      {busy ? <div className="loading"><span className="spinner" />{t.loading}</div>
        : !msgs.length ? <div className="cm-empty">{withIcons(t.empty)}</div>
        : msgs.map((m, i) => {
          const a = authors[m.user_id] || {};
          const own = m.user_id === uid;
          const prev = msgs[i - 1];
          const grouped = prev && prev.user_id === m.user_id && new Date(m.created_at) - new Date(prev.created_at) < 5 * 60000;
          const parent = m.reply_to && byId[m.reply_to];
          return <article key={m.id} className={'cm-msg ' + (own ? 'own ' : '') + (grouped ? 'grouped' : '')}>
            {!grouped && <div className="cm-avatar" aria-hidden>{initials(a.display_name)}</div>}
            <div className="cm-bubble-wrap">
              {!grouped && <div className="cm-meta"><b>{a.display_name || '…'}</b>{a.role === 'moderator' && <span className="cm-mod-badge"><ShieldCheck size={11} />{t.modBadge}</span>}<code dir="ltr">{a.user_code}</code><time>{timeLabel(m.created_at, lang)}</time></div>}
              <div className={'cm-bubble ' + (m.deleted_at ? 'deleted' : '')}>
                {parent && !m.deleted_at && <div className="cm-quote"><Reply size={12} />{authors[parent.user_id]?.display_name}: {parent.deleted_at ? t.deleted : parent.body.slice(0, 120)}</div>}
                {m.deleted_at ? <i>{t.deleted}</i> : <span className="cm-text">{m.body}</span>}
                {own && m.hidden_at && !m.deleted_at && <small className="cm-hidden-note">{t.hiddenOwn}</small>}
              </div>
              {!m.deleted_at && <div className="cm-actions">
                {!own && ['dua', 'support'].map(k => <button key={k} className={'cm-react ' + (mine[m.id]?.has(k) ? 'on' : '')} onClick={() => react(m, k)} aria-pressed={!!mine[m.id]?.has(k)}>{withIcons(k === 'dua' ? '🤍' : '🤝')} {t.react[k]}</button>)}
                {own && onMineCount[m.id] > 0 && <span className="cm-encouraged">{withIcons(t.encouraged(onMineCount[m.id]))}</span>}
                <button className="cm-icon" title={t.reply} aria-label={t.reply} onClick={() => setReplyTo(m)}><Reply size={14} /></button>
                {!own && <button className="cm-icon" title={t.report} aria-label={t.report} onClick={() => setReportFor(m)}><Flag size={14} /></button>}
                {!own && <button className="cm-icon" title={t.block} aria-label={t.block} onClick={() => block(m)}><Ban size={14} /></button>}
                {(own || me.is_moderator) && <button className="cm-icon" title={t.del} aria-label={t.del} onClick={() => del(m)}><Trash2 size={14} /></button>}
              </div>}
            </div>
          </article>;
        })}
    </div>
    {muted ? <div className="cm-muted">{t.mutedUntil(timeLabel(me.muted_until, lang))}</div> :
      <form className="cm-composer" onSubmit={send}>
        {replyTo && <div className="cm-replying"><Reply size={13} />{t.replyTo} <b>{authors[replyTo.user_id]?.display_name}</b>: {replyTo.body.slice(0, 80)}<button type="button" onClick={() => setReplyTo(null)} aria-label={t.cancel}><X size={14} /></button></div>}
        <div className="cm-compose-row">
          <textarea value={text} maxLength={1000} rows={1} placeholder={t.placeholder}
            onChange={e => setText(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
          <button className="primary-btn" disabled={sending || !text.trim()} aria-label={t.send}><Send size={16} /></button>
        </div>
      </form>}
    {reportFor && <ReportDialog sb={sb} t={t} msg={reportFor} notify={notify} onClose={() => setReportFor(null)} />}
  </section>;
}

function ReportDialog({ sb, t, msg, notify, onClose }) {
  const [reason, setReason] = useState('inappropriate');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async e => {
    e.preventDefault(); setBusy(true);
    const { error } = await sb.rpc('community_report', { p_message_id: msg.id, p_reason: reason, p_note: note || null });
    setBusy(false);
    if (error) return notify?.(t.errors[errKey(error)]);
    notify?.(t.reported); onClose();
  };
  return <Dialog title={t.reportTitle} onClose={onClose}>
    <form className="stack-form" onSubmit={submit}>
      <blockquote className="cm-report-quote">{msg.body.slice(0, 300)}</blockquote>
      <div className="cm-reasons">{REASONS.map(r => <label key={r}><input type="radio" name="reason" checked={reason === r} onChange={() => setReason(r)} />{t.reasons[r]}</label>)}</div>
      <label>{t.reportNote}<textarea maxLength={300} rows={2} value={note} onChange={e => setNote(e.target.value)} /></label>
      <div className="modal-actions equal-actions"><button type="button" className="secondary-btn" onClick={onClose}>{t.cancel}</button><button className="primary-btn" disabled={busy}>{t.reportSend}</button></div>
    </form>
  </Dialog>;
}

function BlockedList({ sb, session, t, notify, onClose }) {
  const [list, setList] = useState(null);
  const load = useCallback(async () => {
    const { data } = await sb.from('community_blocks').select('blocked_id').eq('blocker_id', session.user.id);
    const ids = (data || []).map(b => b.blocked_id);
    const { data: members } = ids.length ? await sb.from('community_members').select('user_id,display_name,user_code').in('user_id', ids) : { data: [] };
    setList(ids.map(id => members?.find(m => m.user_id === id) || { user_id: id, display_name: '—', user_code: '' }));
  }, [sb, session]);
  useEffect(() => { load(); }, [load]);
  const unblock = async id => {
    const { error } = await sb.rpc('community_unblock', { p_user_id: id });
    if (error) return notify?.(t.errors.generic);
    load();
  };
  return <Dialog title={t.blockedList} onClose={onClose}>
    {!list ? <p>{t.loading}</p> : !list.length ? <p>{t.noBlocked}</p> :
      <ul className="cm-blocked">{list.map(m => <li key={m.user_id}><span><b>{m.display_name}</b> <code dir="ltr">{m.user_code}</code></span><button className="secondary-btn" onClick={() => unblock(m.user_id)}>{t.unblock}</button></li>)}</ul>}
  </Dialog>;
}

function ModQueue({ sb, lang, t, notify }) {
  const [items, setItems] = useState(null);
  const load = useCallback(async () => {
    const { data, error } = await sb.rpc('community_mod_queue');
    if (error) { notify?.(t.errors.generic); setItems([]); } else setItems(data || []);
  }, [sb]); // eslint-disable-line
  useEffect(() => { load(); }, [load]);
  const act = async (m, action, extra = {}) => {
    if (extra.p_ban && !window.confirm(t.banConfirm)) return;
    const { error } = await sb.rpc('community_mod_action', { p_message_id: m.id, p_action: action, ...extra });
    if (error) return notify?.(t.errors.generic);
    notify?.(t.modDone); load();
  };
  return <section className="panel cm-chat cm-mod">
    <header className="cm-chat-head"><div><h2>{t.mod}</h2></div><button className="ghost-btn" onClick={load}>↻</button></header>
    <div className="cm-list">
      {!items ? <div className="loading"><span className="spinner" />{t.loading}</div> : !items.length ? <div className="cm-empty">{t.modEmpty}</div> :
        items.map(m => <article key={m.id} className="cm-mod-item">
          <div className="cm-meta"><b>{m.author_name}</b><code dir="ltr">{m.author_code}</code><span className="cm-space-pill">{t.space[m.space]}</span><span>{tr(m.room_title, lang)}</span><time>{timeLabel(m.created_at, lang)}</time></div>
          <div className="cm-bubble">{m.deleted_at ? <i>{t.deleted}</i> : m.body}</div>
          <div className="cm-mod-reports">
            <b>{t.reportsN(m.report_count)}</b>{m.hidden_reason === 'auto_reports' && <span className="cm-flag">{t.hiddenAuto}</span>}
            <ul>{m.reports.map((r, i) => <li key={i}>{t.reasons[r.reason]}{r.note ? ` · ${r.note}` : ''}</li>)}</ul>
          </div>
          <div className="cm-mod-actions">
            <button className="secondary-btn" onClick={() => act(m, m.hidden_at ? 'restore' : 'dismiss')}>{m.hidden_at ? t.modRestore : t.modDismiss}</button>
            <button className="secondary-btn" onClick={() => act(m, 'remove')}>{t.modRemove}</button>
            <button className="secondary-btn" onClick={() => act(m, 'remove', { p_mute_hours: 24 })}>{t.modRemove} + {t.modMute}</button>
            <button className="danger-btn" onClick={() => act(m, 'remove', { p_ban: true })}>{t.modRemove} + {t.modBan}</button>
          </div>
        </article>)}
    </div>
  </section>;
}
