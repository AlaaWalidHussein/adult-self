import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, BookOpen, Check, ChevronDown, ExternalLink, LocateFixed, MapPin, Moon, RotateCcw, Settings, Sun, X } from 'lucide-react';
import { ADHKAR } from './adhkarData.js';
import { CITIES, METHODS, PRAYERS, addDays, browserTz, computePrayerTimes, currentAndNext, formatTime, instantInTz, mergeSettings, ymdInTz } from './prayerTimes.js';
import './devotion.css';
import { countAr, isFemale } from '../wording.js';

const adhkarCount = (n, ar) => ar ? countAr(n, 'ذكر واحد', 'ذكرين', 'أذكار', 'ذكر') : `${n} adhkar`;

const LS_SETTINGS = 'adult-self-devotion-settings';
const LS_CHECKS = 'adult-self-devotion-checks';
const LS_COLLAPSED = 'adult-self-devotion-collapsed';
const LS_NOTIFIED = 'adult-self-devotion-notified';
const POINTS_EACH = 10;

const readJson = (k, fb) => { try { return JSON.parse(localStorage.getItem(k)) ?? fb; } catch { return fb; } };
const writeJson = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked */ } };

const L = {
  ar: {
    kicker: 'صلاتك وأذكارك', title: 'مواقيت اليوم', settings: 'إعدادات المواقيت', next: 'التالية', now: 'الآن',
    done: 'تمّت', mark: 'سجّلي', undo: 'إلغاء التسجيل', morning: 'أذكار الصباح', evening: 'أذكار المساء',
    open: 'افتحي الأذكار', finished: 'أتممت الأذكار', setDone: 'اكتملت', points: 'نقطة', pointsToday: 'نقاط اليوم',
    note: 'النقاط تشجيع اختياري فقط، ولا تقيس إيمانك ولا قيمتك. لو فاتك شيء فلا بأس، ابدئي من جديد.',
    location: 'الموقع', city: 'اختيار مدينة', myLocation: 'موقعي الحالي', manual: 'إحداثيات يدوية', lat: 'خط العرض', lng: 'خط الطول', tz: 'المنطقة الزمنية',
    method: 'طريقة الحساب', madhab: 'حساب العصر', shafi: 'الجمهور (الشافعي والمالكي والحنبلي)', hanafi: 'الحنفي',
    showPoints: 'إظهار النقاط', reminders: 'التذكيرات', enableReminders: 'تفعيل تذكيرات الصلاة والأذكار',
    minutesBefore: 'قبل الصلاة بـ (دقائق)', morningAt: 'تذكير أذكار الصباح', eveningAt: 'تذكير أذكار المساء',
    permission: 'السماح بالإشعارات', permissionGranted: 'الإشعارات مسموحة', permissionDenied: 'الإشعارات محظورة من المتصفح؛ ستظهر التذكيرات داخل التطبيق فقط.',
    remindersHint: 'التذكيرات تعمل وهذه الصفحة مفتوحة في المتصفح.', save: 'حفظ', cancel: 'إلغاء', locating: 'بنحدد موقعك…',
    locError: 'تعذّر تحديد الموقع. اختاري مدينة يدويًا.', count: 'مرات', tap: 'اضغطي للعدّ', reset: 'إعادة العدّ',
    source: 'المصدر', tafsir: 'للتدبّر', quran: 'القرآن الكريم', reviewNote: 'النصوص مطابَقة حرفيًا مع مصادرها، والمعاني الإنجليزية تقريبية. يُراجَع المحتوى علميًا قبل النشر.',
    reminderPrayer: n => `اقترب وقت صلاة ${n}`, reminderPrayerNow: n => `حان وقت صلاة ${n}`, reminderAdhkar: n => `وقت ${n}`,
    signIn: 'سجّل الدخول لحفظ الإنجاز والنقاط على حسابك.', collapse: 'طيّ', expand: 'عرض',
    alAlbani: { Sahih: 'صححه الألباني', Hasan: 'حسّنه الألباني', 'Hasan Sahih': 'قال الألباني: حسن صحيح' },
  },
  en: {
    kicker: 'Prayer & adhkar', title: "Today's prayer times", settings: 'Prayer time settings', next: 'Next', now: 'Now',
    done: 'Done', mark: 'Mark', undo: 'Undo', morning: 'Morning adhkar', evening: 'Evening adhkar',
    open: 'Open adhkar', finished: 'I finished the adhkar', setDone: 'Completed', points: 'pts', pointsToday: "Today's points",
    note: 'Points are optional encouragement only. They never measure your faith or your worth. If you miss something, that is okay; start again.',
    location: 'Location', city: 'Choose a city', myLocation: 'My current location', manual: 'Manual coordinates', lat: 'Latitude', lng: 'Longitude', tz: 'Time zone',
    method: 'Calculation method', madhab: 'Asr calculation', shafi: 'Majority (Shafi, Maliki, Hanbali)', hanafi: 'Hanafi',
    showPoints: 'Show points', reminders: 'Reminders', enableReminders: 'Enable prayer and adhkar reminders',
    minutesBefore: 'Minutes before prayer', morningAt: 'Morning adhkar reminder', eveningAt: 'Evening adhkar reminder',
    permission: 'Allow notifications', permissionGranted: 'Notifications allowed', permissionDenied: 'Notifications are blocked by the browser; reminders will show inside the app only.',
    remindersHint: 'Reminders work while this page is open in the browser.', save: 'Save', cancel: 'Cancel', locating: 'Finding your location…',
    locError: 'Could not get your location. Please choose a city.', count: 'times', tap: 'Tap to count', reset: 'Reset count',
    source: 'Source', tafsir: 'Reflection', quran: 'The Quran', reviewNote: 'Texts are matched word for word against their sources; English lines are approximate meanings. Content is to be reviewed by a scholar before publishing.',
    reminderPrayer: n => `${n} is coming up`, reminderPrayerNow: n => `It is time for ${n}`, reminderAdhkar: n => `Time for ${n}`,
    signIn: 'Sign in to save your check-ins and points to your account.', collapse: 'Collapse', expand: 'Expand',
    alAlbani: { Sahih: 'Graded sahih by al-Albani', Hasan: 'Graded hasan by al-Albani', 'Hasan Sahih': 'Graded hasan sahih by al-Albani' },
  },
};

L.ar_general = {
  ...L.ar, mark: 'سجّل', open: 'افتح الأذكار', tap: 'اضغط للعدّ',
  note: 'النقاط تشجيع اختياري فقط، ولا تقيس إيمانك ولا قيمتك. لو فاتك شيء فلا بأس، ابدأ من جديد.',
  locError: 'تعذّر تحديد الموقع. اختر مدينة يدويًا.',
};

function gradeLabel(g, l) {
  const v = g.replace(/^Al-Albani:\s*/, '');
  return l.alAlbani[v] || g;
}

export default function PrayerAdhkarWidget({ sb, session, lang, demo, notify }) {
  const ar = lang === 'ar';
  const l = ar ? (isFemale() ? L.ar : L.ar_general) : L.en;
  const signedIn = !!(sb && session && !demo);
  const [settings, setSettings] = useState(() => mergeSettings(readJson(LS_SETTINGS, null)));
  const [checks, setChecks] = useState({}); // { [item_key]: true } for the current local day
  const [points, setPoints] = useState(null);
  const [busyKey, setBusyKey] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [adhkarOpen, setAdhkarOpen] = useState(null); // 'morning' | 'evening' | null
  const [collapsed, setCollapsed] = useState(() => readJson(LS_COLLAPSED, false));
  const [now, setNow] = useState(() => new Date());
  const tz = settings.location.tz || browserTz();
  const day = ymdInTz(tz, now);

  // Tick every 30s so "next prayer" and the local day stay current.
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(id); }, []);

  // Load settings from the account when signed in.
  useEffect(() => {
    if (!signedIn) return;
    let off = false;
    sb.from('user_devotion_settings').select('settings').maybeSingle().then(({ data, error }) => {
      if (off || error || !data) return;
      const s = mergeSettings(data.settings);
      setSettings(s); writeJson(LS_SETTINGS, s);
    });
    return () => { off = true; };
  }, [signedIn, sb, session?.user?.id]);

  const loadChecks = useCallback(async () => {
    if (!signedIn) {
      const all = readJson(LS_CHECKS, {});
      setChecks(all[day] || {});
      return;
    }
    const { data, error } = await sb.from('user_devotion_checkins').select('item_key').eq('local_date', day);
    if (!error) setChecks(Object.fromEntries((data || []).map(r => [r.item_key, true])));
    const p = await sb.rpc('get_my_points_summary', { p_local_date: day });
    if (!p.error) setPoints(p.data);
  }, [signedIn, sb, day]);
  useEffect(() => { loadChecks(); }, [loadChecks]);
  // Other widgets (daily challenge) award points too; refresh today's total when they do.
  useEffect(() => { window.addEventListener('adult-self:points-changed', loadChecks); return () => window.removeEventListener('adult-self:points-changed', loadChecks); }, [loadChecks]);

  const times = useMemo(() => {
    try { return computePrayerTimes(settings, day); } catch { return null; }
  }, [settings, day]);
  const { current, next } = useMemo(() => times ? currentAndNext(times, now) : { current: null, next: null }, [times, now]);

  const toggle = async (key) => {
    if (busyKey) return;
    const done = !checks[key];
    setBusyKey(key);
    setChecks(c => ({ ...c, [key]: done || undefined }));
    if (!signedIn) {
      const all = readJson(LS_CHECKS, {});
      const keep = Object.fromEntries(Object.entries(all).filter(([d]) => d >= addDays(day, -7)));
      keep[day] = { ...(keep[day] || {}), [key]: done || undefined };
      writeJson(LS_CHECKS, keep);
      setBusyKey('');
      return;
    }
    const { error } = await sb.rpc('set_devotion_checkin', { p_item: key, p_local_date: day, p_done: done });
    setBusyKey('');
    if (error) { notify?.(error.message); }
    await loadChecks();
  };

  const saveSettings = async (s) => {
    setSettings(s); writeJson(LS_SETTINGS, s); setShowSettings(false);
    if (signedIn) {
      const { error } = await sb.from('user_devotion_settings').upsert({ user_id: session.user.id, settings: s });
      if (error) notify?.(error.message);
    }
  };

  useReminders({ settings, times, day, tz, l, notify });

  const localPoints = Object.values(checks).filter(Boolean).length * POINTS_EACH;
  const todayPoints = signedIn ? (points?.today ?? localPoints) : localPoints;
  const cityName = settings.location.mode === 'city'
    ? (CITIES.find(c => c.key === settings.location.city)?.[ar ? 'ar' : 'en'] || settings.location.label)
    : settings.location.mode === 'geo' ? l.myLocation : `${(+settings.location.lat).toFixed(2)}, ${(+settings.location.lng).toFixed(2)}`;
  const adhkarDone = { morning: !!checks.adhkar_morning, evening: !!checks.adhkar_evening };

  return (
    <section className="panel devotion-widget" aria-label={l.kicker}>
      <div className="devotion-head">
        <div>
          <div className="section-kicker">{l.kicker}</div>
          <h2>{l.title}</h2>
          <button type="button" className="devotion-location" onClick={() => setShowSettings(true)}>
            <MapPin size={13} /><span>{cityName}</span><span className="devotion-dot">·</span>
            <span>{METHODS.find(m => m.key === settings.method)?.[ar ? 'ar' : 'en']}</span>
          </button>
        </div>
        <div className="devotion-head-actions">
          {settings.showPoints && <span className="devotion-points" title={l.note}>{todayPoints} {l.points}</span>}
          <button type="button" className="icon-btn small" onClick={() => setShowSettings(true)} aria-label={l.settings}><Settings size={16} /></button>
          <button type="button" className="icon-btn small" onClick={() => { setCollapsed(!collapsed); writeJson(LS_COLLAPSED, !collapsed); }} aria-expanded={!collapsed} aria-label={collapsed ? l.expand : l.collapse}>
            <ChevronDown size={16} className={collapsed ? '' : 'devotion-rot'} />
          </button>
        </div>
      </div>
      {!collapsed && <>
        <div className="devotion-prayers" role="list">
          {PRAYERS.map(p => {
            const isDone = !!checks[p.key];
            return (
              <div role="listitem" key={p.key} className={'devotion-prayer' + (isDone ? ' done' : '') + (next === p.key ? ' next' : '') + (current === p.key ? ' current' : '')}>
                <div className="devotion-prayer-top">
                  <b>{ar ? p.ar : p.en}</b>
                  {next === p.key && <span className="devotion-badge">{l.next}</span>}
                  {current === p.key && !isDone && <span className="devotion-badge soft">{l.now}</span>}
                </div>
                <time>{times ? formatTime(times[p.key], tz, lang) : '—'}</time>
                <button type="button" className="devotion-check" aria-pressed={isDone} disabled={busyKey === p.key}
                  onClick={() => toggle(p.key)} aria-label={(isDone ? l.undo : l.mark) + ' ' + (ar ? p.ar : p.en)}>
                  <Check size={14} /><span>{isDone ? l.done : l.mark}</span>
                  {settings.showPoints && !isDone && <small>+{POINTS_EACH}</small>}
                </button>
              </div>
            );
          })}
        </div>
        <div className="devotion-adhkar">
          {[['morning', Sun, 'adhkar_morning'], ['evening', Moon, 'adhkar_evening']].map(([k, Icon, key]) => (
            <div key={k} className={'devotion-adhkar-card ' + k + (adhkarDone[k] ? ' done' : '')}>
              <span className="devotion-adhkar-icon"><Icon size={18} /></span>
              <div className="devotion-adhkar-copy">
                <b>{l[k]}</b>
                <small>{adhkarDone[k] ? l.setDone : adhkarCount(ADHKAR.filter(a => a.when === k || a.when === 'both').length, ar)}</small>
              </div>
              <div className="devotion-adhkar-actions">
                <button type="button" className="ghost-btn" onClick={() => setAdhkarOpen(k)}><BookOpen size={14} />{l.open}</button>
                <button type="button" className="devotion-check" aria-pressed={adhkarDone[k]} disabled={busyKey === key} onClick={() => toggle(key)}>
                  <Check size={14} /><span>{adhkarDone[k] ? l.done : l.mark}</span>
                  {settings.showPoints && !adhkarDone[k] && <small>+{POINTS_EACH}</small>}
                </button>
              </div>
            </div>
          ))}
        </div>
        <p className="devotion-note">{l.note}{!signedIn && <> {l.signIn}</>}</p>
      </>}
      {showSettings && <SettingsModal l={l} ar={ar} settings={settings} onSave={saveSettings} onClose={() => setShowSettings(false)} />}
      {adhkarOpen && <AdhkarModal l={l} ar={ar} when={adhkarOpen} day={day} done={adhkarDone[adhkarOpen]}
        onClose={() => setAdhkarOpen(null)}
        onFinish={async () => { if (!adhkarDone[adhkarOpen]) await toggle(adhkarOpen === 'morning' ? 'adhkar_morning' : 'adhkar_evening'); setAdhkarOpen(null); }} />}
    </section>
  );
}

function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const onKey = e => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <section className={'modal devotion-modal' + (wide ? ' wide' : '')} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head"><h2>{title}</h2><button type="button" className="icon-btn" onClick={onClose} aria-label="close"><X size={18} /></button></div>
        {children}
      </section>
    </div>
  );
}

function SettingsModal({ l, ar, settings, onSave, onClose }) {
  const [s, setS] = useState(settings);
  const [geoState, setGeoState] = useState('');
  const [perm, setPerm] = useState(() => (typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'));
  const setLoc = loc => setS(x => ({ ...x, location: { ...x.location, ...loc } }));
  const setRem = r => setS(x => ({ ...x, reminders: { ...x.reminders, ...r } }));
  const tzs = useMemo(() => { try { return Intl.supportedValuesOf('timeZone'); } catch { return [...new Set(CITIES.map(c => c.tz))]; } }, []);

  const pickCity = key => {
    const c = CITIES.find(x => x.key === key);
    if (c) setS(x => ({ ...x, method: c.method, location: { mode: 'city', city: c.key, lat: c.lat, lng: c.lng, tz: c.tz, label: null } }));
  };
  const locate = () => {
    if (!navigator.geolocation) return setGeoState(l.locError);
    setGeoState(l.locating);
    navigator.geolocation.getCurrentPosition(
      pos => { setLoc({ mode: 'geo', city: null, lat: +pos.coords.latitude.toFixed(4), lng: +pos.coords.longitude.toFixed(4), tz: browserTz() }); setGeoState(''); },
      () => setGeoState(l.locError), { timeout: 15000, maximumAge: 600000 });
  };
  const askPermission = async () => {
    if (typeof Notification === 'undefined') return;
    try { setPerm(await Notification.requestPermission()); } catch { /* ignore */ }
  };
  const valid = Number.isFinite(+s.location.lat) && Math.abs(+s.location.lat) <= 90 && Number.isFinite(+s.location.lng) && Math.abs(+s.location.lng) <= 180;

  return (
    <Modal title={l.settings} onClose={onClose}>
      <form className="stack-form devotion-settings" onSubmit={e => { e.preventDefault(); if (valid) onSave({ ...s, location: { ...s.location, lat: +s.location.lat, lng: +s.location.lng } }); }}>
        <fieldset>
          <legend>{l.location}</legend>
          <div className="devotion-seg">
            {[['city', l.city], ['geo', l.myLocation], ['manual', l.manual]].map(([m, label]) => (
              <button type="button" key={m} className={s.location.mode === m ? 'active' : ''} onClick={() => m === 'geo' ? locate() : setLoc({ mode: m })}>{m === 'geo' && <LocateFixed size={13} />}{label}</button>
            ))}
          </div>
          {geoState && <small className="devotion-hint">{geoState}</small>}
          {s.location.mode === 'city' && (
            <label>{l.city}
              <select value={s.location.city || ''} onChange={e => pickCity(e.target.value)}>
                {CITIES.map(c => <option key={c.key} value={c.key}>{ar ? c.ar : c.en}</option>)}
              </select>
            </label>
          )}
          {s.location.mode !== 'city' && (
            <div className="form-grid">
              <label>{l.lat}<input type="number" step="0.0001" min="-90" max="90" value={s.location.lat} onChange={e => setLoc({ lat: e.target.value, mode: 'manual' })} /></label>
              <label>{l.lng}<input type="number" step="0.0001" min="-180" max="180" value={s.location.lng} onChange={e => setLoc({ lng: e.target.value, mode: 'manual' })} /></label>
              <label>{l.tz}<select value={s.location.tz} onChange={e => setLoc({ tz: e.target.value })}>{tzs.map(z => <option key={z} value={z}>{z}</option>)}</select></label>
            </div>
          )}
        </fieldset>
        <div className="form-grid">
          <label>{l.method}<select value={s.method} onChange={e => setS({ ...s, method: e.target.value })}>{METHODS.map(m => <option key={m.key} value={m.key}>{ar ? m.ar : m.en}</option>)}</select></label>
          <label>{l.madhab}<select value={s.madhab} onChange={e => setS({ ...s, madhab: e.target.value })}><option value="shafi">{l.shafi}</option><option value="hanafi">{l.hanafi}</option></select></label>
        </div>
        <label className="devotion-switch"><input type="checkbox" checked={s.showPoints} onChange={e => setS({ ...s, showPoints: e.target.checked })} /><span>{l.showPoints}</span></label>
        <fieldset>
          <legend><Bell size={13} /> {l.reminders}</legend>
          <label className="devotion-switch"><input type="checkbox" checked={s.reminders.enabled} onChange={e => setRem({ enabled: e.target.checked })} /><span>{l.enableReminders}</span></label>
          {s.reminders.enabled && <>
            <div className="devotion-chips">
              {PRAYERS.map(p => (
                <label key={p.key} className={'devotion-chip' + (s.reminders.prayers[p.key] ? ' on' : '')}>
                  <input type="checkbox" checked={!!s.reminders.prayers[p.key]} onChange={e => setRem({ prayers: { ...s.reminders.prayers, [p.key]: e.target.checked } })} />{ar ? p.ar : p.en}
                </label>
              ))}
            </div>
            <div className="form-grid">
              <label>{l.minutesBefore}<input type="number" min="0" max="60" value={s.reminders.minutesBefore} onChange={e => setRem({ minutesBefore: Math.max(0, Math.min(60, +e.target.value || 0)) })} /></label>
              <label><span className="devotion-inline"><input type="checkbox" checked={s.reminders.adhkarMorning} onChange={e => setRem({ adhkarMorning: e.target.checked })} />{l.morningAt}</span>
                <input type="time" value={s.reminders.adhkarMorningTime} disabled={!s.reminders.adhkarMorning} onChange={e => setRem({ adhkarMorningTime: e.target.value })} /></label>
              <label><span className="devotion-inline"><input type="checkbox" checked={s.reminders.adhkarEvening} onChange={e => setRem({ adhkarEvening: e.target.checked })} />{l.eveningAt}</span>
                <input type="time" value={s.reminders.adhkarEveningTime} disabled={!s.reminders.adhkarEvening} onChange={e => setRem({ adhkarEveningTime: e.target.value })} /></label>
            </div>
            <div className="devotion-perm">
              {perm === 'granted' ? <small>✓ {l.permissionGranted}</small>
                : perm === 'denied' || perm === 'unsupported' ? <small>{l.permissionDenied}</small>
                  : <button type="button" className="secondary-btn" onClick={askPermission}><Bell size={14} />{l.permission}</button>}
              <small className="devotion-hint">{l.remindersHint}</small>
            </div>
          </>}
        </fieldset>
        <div className="modal-actions equal-actions">
          <button type="button" className="secondary-btn" onClick={onClose}>{l.cancel}</button>
          <button className="primary-btn" disabled={!valid}>{l.save}</button>
        </div>
      </form>
    </Modal>
  );
}

function AdhkarModal({ l, ar, when, day, done, onClose, onFinish }) {
  const list = ADHKAR.filter(a => a.when === when || a.when === 'both');
  const storeKey = `adult-self-adhkar-count-${when}`;
  const [counts, setCounts] = useState(() => { const v = readJson(storeKey, {}); return v.day === day ? v.counts : {}; });
  useEffect(() => { writeJson(storeKey, { day, counts }); }, [counts, day, storeKey]);
  const tap = a => setCounts(c => ({ ...c, [a.id]: Math.min(a.count, (c[a.id] || 0) + 1) }));
  const completed = list.filter(a => (counts[a.id] || 0) >= a.count).length;

  return (
    <Modal title={l[when]} onClose={onClose} wide>
      <div className="devotion-adhkar-progress"><span><i style={{ width: (completed / list.length * 100) + '%' }} /></span><small>{completed} / {list.length}</small></div>
      <div className="devotion-adhkar-list">
        {list.map(a => {
          const c = counts[a.id] || 0, full = c >= a.count;
          return (
            <article key={a.id} className={'devotion-dhikr' + (full ? ' full' : '')}>
              <p className="devotion-dhikr-text" dir="rtl" lang="ar">{a.text}</p>
              {!ar && <p className="devotion-dhikr-meaning">{a.meaning_en}</p>}
              {a.note && <p className="devotion-dhikr-note">{ar ? a.note.ar : a.note.en}</p>}
              <div className="devotion-dhikr-foot">
                <div className="devotion-dhikr-src">
                  <span>{l.source}:</span>
                  {a.quran && <span>{l.quran}: {a.quran}</span>}
                  {a.sources.map(s => (
                    <a key={s.url} href={s.url} target="_blank" rel="noreferrer noopener">{ar ? s.ar : s.en}{s.grades.length ? ` (${s.grades.map(g => gradeLabel(g, l)).join('، ')})` : ''}<ExternalLink size={11} /></a>
                  ))}
                  {(a.tafsir || []).map(f => (
                    <a key={f.url} href={f.url} target="_blank" rel="noreferrer noopener">{l.tafsir}: {ar ? f.ar : f.en}<ExternalLink size={11} /></a>
                  ))}
                </div>
                <div className="devotion-counter">
                  {c > 0 && <button type="button" className="icon-btn small" onClick={() => setCounts(x => ({ ...x, [a.id]: 0 }))} aria-label={l.reset}><RotateCcw size={13} /></button>}
                  <button type="button" className={'devotion-count-btn' + (full ? ' full' : '')} onClick={() => tap(a)} aria-label={l.tap}>
                    {full ? <Check size={15} /> : null}<b>{c}</b><small>/ {a.count}</small>
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
      <p className="devotion-note">{l.reviewNote}</p>
      <div className="modal-actions equal-actions">
        <button type="button" className="secondary-btn" onClick={onClose}>{l.cancel}</button>
        <button type="button" className="primary-btn" onClick={onFinish} disabled={done}><Check size={15} />{done ? l.setDone : l.finished}</button>
      </div>
    </Modal>
  );
}

// In-page reminders: schedules timers for today's remaining prayers and adhkar.
// Uses browser notifications when allowed, otherwise an in-app toast. Each reminder fires once per day.
function useReminders({ settings, times, day, tz, l, notify }) {
  const timers = useRef([]);
  const ar = l !== L.en;
  useEffect(() => {
    timers.current.forEach(clearTimeout); timers.current = [];
    const r = settings.reminders;
    if (!r.enabled || !times) return;
    const events = [];
    for (const p of PRAYERS) {
      if (!r.prayers[p.key]) continue;
      const at = new Date(times[p.key].getTime() - (r.minutesBefore || 0) * 60000);
      const name = ar ? p.ar : p.en;
      events.push({ key: p.key, at, text: r.minutesBefore ? l.reminderPrayer(name) : l.reminderPrayerNow(name) });
    }
    if (r.adhkarMorning) events.push({ key: 'adhkar_morning', at: instantInTz(day, r.adhkarMorningTime, tz), text: l.reminderAdhkar(l.morning) });
    if (r.adhkarEvening) events.push({ key: 'adhkar_evening', at: instantInTz(day, r.adhkarEveningTime, tz), text: l.reminderAdhkar(l.evening) });
    const nowMs = Date.now();
    for (const ev of events) {
      const delay = ev.at.getTime() - nowMs;
      if (delay < -60000 || delay > 24 * 3600000) continue; // skip past events (1 min grace) and far future
      timers.current.push(setTimeout(() => fire(day, ev, notify, ar), Math.max(0, delay)));
    }
    return () => { timers.current.forEach(clearTimeout); timers.current = []; };
  }, [settings, times, day, tz, l, notify, ar]);
}

function fire(day, ev, notify, ar) {
  const sent = readJson(LS_NOTIFIED, {});
  const id = `${day}:${ev.key}`;
  if (sent[id]) return;
  const keep = Object.fromEntries(Object.entries(sent).filter(([k]) => k.slice(0, 10) >= addDays(day, -2)));
  keep[id] = 1; writeJson(LS_NOTIFIED, keep);
  try {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      new Notification(ar ? 'يانع' : 'Yanea', { body: ev.text, tag: 'adult-self-' + id, icon: '/favicon.svg' });
      return;
    }
  } catch { /* some mobile browsers only allow notifications from a service worker */ }
  notify?.(ev.text);
}
