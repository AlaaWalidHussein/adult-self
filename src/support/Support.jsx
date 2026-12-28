// "ادعم يانع": voluntary support of any amount, by InstaPay or Vodafone Cash, confirmed by the
// site admin. Gives the "داعم" badge. Never unlocks paid features (migration 053_support_donations).
import React, { useCallback, useEffect, useState } from 'react';
import { HandHeart, Heart, Check, X, RefreshCw } from 'lucide-react';
import './support.css';
import { w } from '../wording.js';

const num = (n, ar) => ar ? Number(n).toLocaleString('ar-EG-u-nu-latn') : String(n);
const day = (v, ar) => v ? new Date(v).toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
const STATUS = { pending: ['مستني التأكيد', 'Waiting for confirmation'], paid: ['اتأكد، شكرًا ليك', 'Confirmed, thank you'], cancelled: ['اتلغى', 'Cancelled'] };
const errText = (e, ar) => /bad_amount/.test(e?.message) ? (ar ? 'اكتب مبلغ صحيح.' : 'Enter a valid amount.')
  : /too_many_pending/.test(e?.message) ? (ar ? 'عندك طلبات كتير مستنية. كمّل أو الغي واحد الأول.' : 'Too many pending. Finish or cancel one first.')
  : /not_open/.test(e?.message) ? (ar ? 'الدعم لسه مش متاح.' : 'Support is not open yet.') : (ar ? w('حصلت مشكلة. جرّبي تاني.', 'حصلت مشكلة. جرّب تاني.') : 'Something went wrong. Try again.');

function Pending({ o, settings, sb, ar, notify, onDone }) {
  const [note, setNote] = useState(o.payer_note || '');
  const save = async () => { const { error } = await sb.rpc('billing_set_order_note', { p_order: o.id, p_note: note }); notify(error ? errText(error, ar) : (ar ? 'اتسجل. هنأكد التحويل في أقرب وقت.' : 'Saved. We will confirm it soon.')); onDone(); };
  return <div className="panel sup-pay">
    <b>{ar ? 'حوّل ' : 'Transfer '}{num(o.amount_egp, ar)} {ar ? 'جنيه على:' : 'EGP to:'}</b>
    <ul>{settings.instapay && <li>{ar ? 'إنستاباي: ' : 'InstaPay: '}<bdi dir="ltr">{settings.instapay}</bdi></li>}
      {settings.vodafone_cash && <li>{ar ? 'فودافون كاش: ' : 'Vodafone Cash: '}<bdi dir="ltr">{settings.vodafone_cash}</bdi></li>}</ul>
    {settings.note && <p className="sup-muted">{settings.note}</p>}
    <label>{ar ? w('بعد التحويل اكتبي الرقم أو الاسم اللي حوّلتي منه', 'بعد التحويل اكتب الرقم أو الاسم اللي حوّلت منه') : 'After paying, write the number or name you paid from'}<input value={note} maxLength={300} dir="auto" onChange={e => setNote(e.target.value)} /></label>
    <div className="sup-row"><button className="primary-btn" disabled={!note.trim()} onClick={save}>{o.payer_note ? (ar ? 'تعديل' : 'Update') : (ar ? 'حوّلت' : 'I have paid')}</button>
      <button className="text-link" onClick={async () => { await sb.rpc('billing_cancel_order', { p_order: o.id }); onDone(); }}>{ar ? 'إلغاء' : 'Cancel'}</button></div>
  </div>;
}

export default function SupportPage({ sb, session, lang, notify, onAuth }) {
  const ar = lang === 'ar', [s, setS] = useState(null), [settings, setSettings] = useState(null), [amount, setAmount] = useState(''), [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    if (!sb || !session) return;
    const [a, b] = await Promise.all([sb.rpc('support_my_status'), sb.from('billing_settings').select('instapay,vodafone_cash,note').maybeSingle()]);
    setS(a.data || { orders: [] }); setSettings(b.data || {});
  }, [sb, session]);
  useEffect(() => { load(); }, [load]);
  const open = !!(settings?.instapay || settings?.vodafone_cash);
  const give = async () => { setBusy(true); const { error } = await sb.rpc('support_create_order', { p_amount: Math.round(Number(amount)) }); setBusy(false); if (error) notify(errText(error, ar)); else { setAmount(''); load(); } };
  return <div className="content sup">
    <div className="page-head"><div><div className="section-kicker">{ar ? 'اختياري تمامًا' : 'COMPLETELY OPTIONAL'}</div><h1>{ar ? 'ادعم يانع' : 'Support Yanea'}</h1>
      <p>{ar ? w('الاستفادة من يانع ليها جانبين منفصلين: الاشتراك، وده للمزايا الإضافية لما يبدأ، والدعم، وده مبلغ اختياري لو حابة تساعدي الموقع يكمّل ويكبر. الدعم مش اشتراك ومش بيفتح مزايا إضافية، وهتاخدي معاه شارة «داعم».', 'الاستفادة من يانع ليها جانبين منفصلين: الاشتراك، وده للمزايا الإضافية لما يبدأ، والدعم، وده مبلغ اختياري لو حابب تساعد الموقع يكمّل ويكبر. الدعم مش اشتراك ومش بيفتح مزايا إضافية، وهتاخد معاه شارة «داعم».') : 'There are two separate ways to pay for Yanea: a subscription, for the extra features once it starts, and support, an optional amount if you would like to help the site continue and grow. Support is not a subscription and does not unlock extra features. It comes with a "Supporter" badge.'}</p></div></div>
    {!session ? <div className="panel"><button className="primary-btn" onClick={() => onAuth?.('signin')}>{ar ? 'سجّل الدخول علشان تدعم' : 'Sign in to support'}</button></div>
      : !s ? <div className="loading"><span className="spinner" /></div> : <>
        {s.supporter && <div className="panel sup-badge-row"><span className="sup-badge"><Heart size={15} />{ar ? 'داعم' : 'Supporter'}</span><span>{ar ? 'جزاك الله خيرًا على دعمك.' : 'Thank you for your support.'}</span></div>}
        {(s.orders || []).filter(o => o.status === 'pending').map(o => open && <Pending key={o.id} o={o} settings={settings} sb={sb} ar={ar} notify={notify} onDone={load} />)}
        <section className="panel"><h3><HandHeart size={18} /> {ar ? 'ادعم بأي مبلغ' : 'Give any amount'}</h3>
          {open ? <div className="sup-row"><input type="number" min="1" inputMode="numeric" placeholder={ar ? 'المبلغ بالجنيه' : 'Amount in EGP'} value={amount} onChange={e => setAmount(e.target.value)} />
            <button className="primary-btn" disabled={busy || !(Number(amount) >= 1)} onClick={give}>{ar ? 'ادعم' : 'Support'}</button></div>
            : <p className="sup-muted">{ar ? 'طرق الدعم هتتفتح قريبًا إن شاء الله.' : 'Ways to support will open soon.'}</p>}
        </section>
        {(s.orders || []).some(o => o.status !== 'pending') && <section className="panel"><h3>{ar ? 'دعمك السابق' : 'Your past support'}</h3><ul className="sup-list">
          {s.orders.filter(o => o.status !== 'pending').map(o => <li key={o.id}>{num(o.amount_egp, ar)} {ar ? 'جنيه' : 'EGP'} · {STATUS[o.status][ar ? 0 : 1]} · {day(o.created_at, ar)}</li>)}</ul></section>}
      </>}
  </div>;
}

// Admin tab: set the transfer details and confirm received transfers.
export function AdminSupportTab({ sb, ar, notify }) {
  const [status, setStatus] = useState('pending'), [rows, setRows] = useState(null), [st, setSt] = useState({ instapay: '', vodafone_cash: '', note: '' });
  const load = useCallback(async () => { const { data, error } = await sb.rpc('admin_billing_orders', { p_status: status || null, p_limit: 200 }); setRows(error ? [] : data); }, [sb, status]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { sb.from('billing_settings').select('instapay,vodafone_cash,note').maybeSingle().then(r => r.data && setSt({ instapay: r.data.instapay || '', vodafone_cash: r.data.vodafone_cash || '', note: r.data.note || '' })); }, [sb]);
  const act = async (id, a) => { const { error } = await sb.rpc('admin_billing_set_order', { p_order: id, p_action: a }); notify?.(error ? error.message : a === 'paid' ? (ar ? 'اتأكد، وخد شارة «داعم»' : 'Confirmed, badge given') : (ar ? 'اتلغى' : 'Cancelled')); load(); };
  const saveSt = async () => { const { error } = await sb.rpc('admin_billing_settings', { p_instapay: st.instapay, p_vodafone_cash: st.vodafone_cash, p_note: st.note }); notify?.(error ? error.message : (ar ? 'اتحفظ' : 'Saved')); };
  return <div className="sup">
    <section className="panel"><h3>{ar ? 'بيانات التحويل اللي بتظهر للداعمين' : 'Transfer details shown to supporters'}</h3>
      <p className="sup-muted">{ar ? 'طول ما الخانتين فاضيين، صفحة الدعم بتقول «قريبًا» ومش بتطلب تحويل من حد.' : 'While both are empty, the support page says "soon" and asks no one to pay.'}</p>
      <div className="sup-grid">
        <label>{ar ? 'إنستاباي (العنوان أو الرقم)' : 'InstaPay address or number'}<input dir="ltr" value={st.instapay} onChange={e => setSt({ ...st, instapay: e.target.value })} /></label>
        <label>{ar ? 'رقم فودافون كاش' : 'Vodafone Cash number'}<input dir="ltr" value={st.vodafone_cash} onChange={e => setSt({ ...st, vodafone_cash: e.target.value })} /></label>
        <label>{ar ? 'ملاحظة (اختياري)' : 'Note (optional)'}<input value={st.note} onChange={e => setSt({ ...st, note: e.target.value })} /></label>
      </div><button className="primary-btn" onClick={saveSt}>{ar ? 'حفظ' : 'Save'}</button></section>
    <div className="task-filters">{[['pending', STATUS.pending[0], 'Pending'], ['paid', 'اتأكد', 'Confirmed'], ['cancelled', 'اتلغى', 'Cancelled'], ['', 'الكل', 'All']].map(([k, a, e]) => <button key={k} className={status === k ? 'active' : ''} onClick={() => setStatus(k)}>{ar ? a : e}</button>)}
      <button className="ghost-btn" onClick={load} aria-label="refresh"><RefreshCw size={15} /></button></div>
    {!rows ? <div className="loading"><span className="spinner" /></div> : !rows.length ? <p className="sup-muted">{ar ? 'مفيش طلبات.' : 'No orders.'}</p> :
      <div className="sup-table">{rows.map(o => <div key={o.id} className="panel sup-order">
        <div><b>{o.display_name || o.email}</b> <small dir="ltr">{o.user_code}</small></div>
        <div><b>{num(o.amount_egp, ar)} {ar ? 'جنيه' : 'EGP'}</b> · {day(o.created_at, ar)}</div>
        <div className="sup-muted">{o.payer_note ? (ar ? 'حوّل من: ' : 'Paid from: ') + o.payer_note : (ar ? 'لسه ما كتبش بيانات التحويل' : 'No transfer details yet')}</div>
        {o.status === 'pending' ? <div className="sup-row"><button className="primary-btn" onClick={() => act(o.id, 'paid')}><Check size={15} /> {ar ? 'وصل التحويل' : 'Transfer received'}</button><button className="text-link" onClick={() => act(o.id, 'cancel')}><X size={15} /> {ar ? 'إلغاء' : 'Cancel'}</button></div>
          : <div className="sup-muted">{STATUS[o.status][ar ? 0 : 1]}</div>}
      </div>)}</div>}
  </div>;
}
