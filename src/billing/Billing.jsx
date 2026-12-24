// AI subscription, free trial, gifts, invites and "ادعم Adult Self" (donations / pay-it-forward).
// Payments are manual for now: the user pays by InstaPay or Vodafone Cash, writes how they paid on
// the order, and the site admin confirms it from the admin dashboard (migration 047).
import React, { useCallback, useEffect, useState } from 'react';
import { Sparkles, Gift, Heart, Copy, Check, Users, X, RefreshCw, HandHeart } from 'lucide-react';
import './billing.css';

const REF_KEY = 'adult-self-ref';
// Keep ?ref=CODE from an invite link until the visitor has an account, then claim it once.
export function captureInvite() {
  try { const r = new URLSearchParams(window.location.search).get('ref'); if (r && /^AS-[A-Z0-9]{8}$/i.test(r)) localStorage.setItem(REF_KEY, r.toUpperCase()); } catch { /* ignore */ }
}
export async function claimInvite(sb) {
  const code = localStorage.getItem(REF_KEY); if (!sb || !code) return;
  const { error } = await sb.rpc('billing_claim_invite', { p_code: code });
  if (!error) localStorage.removeItem(REF_KEY);
}

export function useBilling(sb, session) {
  const [s, setS] = useState(null);
  const load = useCallback(async () => {
    if (!sb || !session) { setS(null); return; }
    const { data, error } = await sb.rpc('billing_my_status'); if (!error) setS(data);
  }, [sb, session]);
  useEffect(() => { load(); }, [load]);
  return [s, load];
}

const num = (n, ar) => ar ? Number(n).toLocaleString('ar-EG') : String(n);
const day = (v, ar) => v ? new Date(v).toLocaleDateString(ar ? 'ar-EG' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
const PLAN = { m1: ['شهر', '1 month'], m3: ['٣ شهور', '3 months'], m6: ['٦ شهور', '6 months'], m12: ['سنة', '1 year'] };
const KIND = { subscription: ['اشتراك', 'Subscription'], gift: ['هدية', 'Gift'], support: ['دعم', 'Support'], pay_it_forward: ['اشتراك معلّق', 'Pay it forward'] };
const STATUS = { pending: ['مستني التأكيد', 'Waiting for confirmation'], paid: ['اتأكد', 'Confirmed'], cancelled: ['اتلغى', 'Cancelled'] };
const ERR = { trial_used: ['التجربة المجانية اتستخدمت قبل كده.', 'The free trial was already used.'], bad_code: ['الكود ده مش صحيح.', 'This code is not valid.'], code_used: ['الكود ده اتستخدم قبل كده.', 'This code was already used.'], too_many_pending: ['عندك طلبات كتير مستنية. أكّدي أو الغي واحد الأول.', 'You have too many pending orders. Finish or cancel one first.'], bad_amount: ['اكتبي مبلغ صحيح.', 'Enter a valid amount.'], below_plan_price: ['المبلغ أقل من سعر الاشتراك.', 'The amount is below the plan price.'] };
const errText = (e, ar) => { const k = Object.keys(ERR).find(x => String(e?.message || '').includes(x)); return k ? ERR[k][ar ? 0 : 1] : (ar ? 'حصلت مشكلة. جرّبي تاني.' : 'Something went wrong. Try again.'); };

function PayBox({ order, settings, sb, ar, notify, onDone }) {
  const [note, setNote] = useState(order.payer_note || ''), [busy, setBusy] = useState(false);
  const save = async () => { setBusy(true); const { error } = await sb.rpc('billing_set_order_note', { p_order: order.id, p_note: note }); setBusy(false); if (error) notify(errText(error, ar)); else { notify(ar ? 'اتسجل. هنأكد التحويل في أقرب وقت.' : 'Saved. We will confirm the transfer soon.'); onDone(); } };
  const cancel = async () => { await sb.rpc('billing_cancel_order', { p_order: order.id }); onDone(); };
  const none = !settings?.instapay && !settings?.vodafone_cash;
  return <div className="bill-pay">
    <b>{ar ? 'حوّلي ' : 'Transfer '}{num(order.amount_egp, ar)} {ar ? 'جنيه' : 'EGP'}</b>
    {none ? <p>{ar ? 'طرق الدفع لسه بتتجهز. الطلب محفوظ، وهنبلغك أول ما تتفتح.' : 'Payment details are being set up. Your order is saved.'}</p> : <ul>
      {settings.instapay && <li>{ar ? 'إنستاباي: ' : 'InstaPay: '}<bdi dir="ltr">{settings.instapay}</bdi></li>}
      {settings.vodafone_cash && <li>{ar ? 'فودافون كاش: ' : 'Vodafone Cash: '}<bdi dir="ltr">{settings.vodafone_cash}</bdi></li>}
    </ul>}
    {settings?.note && <p className="bill-muted">{settings.note}</p>}
    <label>{ar ? 'بعد التحويل اكتبي الرقم أو الاسم اللي حوّلتي منه' : 'After paying, write the number or name you paid from'}
      <input value={note} maxLength={300} onChange={e => setNote(e.target.value)} dir="auto" /></label>
    <div className="bill-row"><button className="primary-btn" disabled={busy || !note.trim()} onClick={save}>{ar ? 'حوّلت' : 'I have paid'}</button>
      <button className="text-link" onClick={cancel}>{ar ? 'إلغاء الطلب' : 'Cancel order'}</button></div>
  </div>;
}

export default function SubscriptionPage({ sb, session, lang, notify, onAuth, onChanged }) {
  const ar = lang === 'ar', [s, load] = useBilling(sb, session), [settings, setSettings] = useState(null);
  const [gift, setGift] = useState(''), [amount, setAmount] = useState(''), [pifPlan, setPifPlan] = useState('m1'), [copied, setCopied] = useState(false), [busy, setBusy] = useState(false);
  useEffect(() => { if (sb && session) sb.from('billing_settings').select('instapay,vodafone_cash,note').maybeSingle().then(r => setSettings(r.data)); }, [sb, session]);
  const reload = () => { load(); onChanged?.(); };
  const run = async (fn, ok) => { setBusy(true); const { error } = await fn(); setBusy(false); if (error) notify(errText(error, ar)); else { if (ok) notify(ok); reload(); } };
  const order = (kind, plan, amt) => run(() => sb.rpc('billing_create_order', { p_kind: kind, p_plan: plan || null, p_amount: amt || null }), ar ? 'الطلب اتعمل. تفاصيل التحويل تحت.' : 'Order created. Payment details below.');
  const head = <div className="page-head"><div><div className="section-kicker">{ar ? 'المزايا الذكية' : 'AI FEATURES'}</div><h1>{ar ? 'الاشتراك والدعم' : 'Subscription & support'}</h1>
    <p>{ar ? 'الدروس وصحبة القرآن والسنة والمذكرات والعادات والمهام مجانية دايمًا. الاشتراك بيفتح رفيق التعلّم الذكي والمزايا الذكية الجاية.' : 'Lessons, Quran & Sunnah, journal, habits and tasks are always free. The subscription opens the AI companion and upcoming AI features.'}</p></div></div>;
  if (!session) return <div className="content">{head}<div className="panel"><button className="primary-btn" onClick={() => onAuth?.('signup')}>{ar ? 'سجّلي علشان تبدئي' : 'Sign up to start'}</button></div></div>;
  if (!s) return <div className="content">{head}<div className="loading"><span className="spinner" /></div></div>;
  const pending = (s.orders || []).filter(o => o.status === 'pending');
  const link = `${window.location.origin}/?ref=${s.invite_code || ''}`;
  return <div className="content bill">{head}
    <section className="panel bill-status">
      <Sparkles size={20} />
      {s.ai_until ? <div><b>{ar ? 'المزايا الذكية مفتوحة لحد ' : 'AI features are open until '}{day(s.ai_until, ar)}</b>
        <p className="bill-muted">{ar ? `استخدمتي ${num(s.today_used, ar)} من ${num(s.daily_cap, ar)} رسايل النهارده.` : `${s.today_used} of ${s.daily_cap} messages used today.`}</p></div>
        : <div><b>{ar ? 'مفيش اشتراك دلوقتي' : 'No active subscription'}</b>
          {s.trial_available && <p><button className="primary-btn" disabled={busy} onClick={() => run(() => sb.rpc('billing_start_trial'), ar ? 'التجربة المجانية بدأت: أسبوع كامل.' : 'Your free week has started.')}>{ar ? 'جرّبي أسبوع مجانًا' : 'Try one week free'}</button></p>}</div>}
      {s.supporter && <span className="bill-badge"><Heart size={14} />{ar ? 'داعم' : 'Supporter'}</span>}
    </section>

    {pending.map(o => <section key={o.id} className="panel"><h3>{KIND[o.kind][ar ? 0 : 1]}{o.plan_code ? ' · ' + PLAN[o.plan_code][ar ? 0 : 1] : ''}</h3>
      <PayBox order={o} settings={settings} sb={sb} ar={ar} notify={notify} onDone={reload} /></section>)}

    <section className="panel"><h3>{ar ? 'اختاري المدة' : 'Choose a plan'}</h3>
      {s.invite_pct > 0 && <p className="bill-muted">{ar ? `عندك خصم ${num(s.invite_pct, ar)}٪ من الدعوات.` : `You have a ${s.invite_pct}% invite discount.`}</p>}
      <div className="bill-plans">{(s.plans || []).map(p => <button key={p.code} className="bill-plan" disabled={busy} onClick={() => order('subscription', p.code)}>
        <span>{PLAN[p.code][ar ? 0 : 1]}</span>
        <b>{num(p.price, ar)} {ar ? 'جنيه' : 'EGP'}</b>
        {p.price < p.list && <s>{num(p.list, ar)}</s>}
      </button>)}</div>
      <p className="bill-muted">{ar ? 'الدفع بتحويل إنستاباي أو فودافون كاش، ونأكده يدويًا. مفيش تجديد تلقائي.' : 'Pay by InstaPay or Vodafone Cash; we confirm it by hand. No auto-renewal.'}</p>
    </section>

    <section className="panel"><h3><Users size={17} /> {ar ? 'ادعي صحابك' : 'Invite friends'}</h3>
      <p>{ar ? 'كل حد يسجّل من رابطك بياخدك خصم ٥٪ على الاشتراك، لحد ٥ دعوات (٢٥٪). خصم السنة وخصم الدعوات ما بيتجمعوش، والأكبر هو اللي بيتحسب.' : 'Each person who joins from your link gives you 5% off, up to 5 invites (25%). The yearly and invite discounts do not stack; the larger one applies.'}</p>
      <div className="bill-row"><input readOnly value={link} dir="ltr" /><button className="secondary-btn" onClick={() => { navigator.clipboard?.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>{copied ? <Check size={15} /> : <Copy size={15} />}</button></div>
      <p className="bill-muted">{ar ? `سجّل من رابطك: ${num(s.invites, ar)}` : `Joined from your link: ${s.invites}`}</p>
    </section>

    <section className="panel"><h3><Gift size={17} /> {ar ? 'الهدايا' : 'Gifts'}</h3>
      <div className="bill-row">{['m1', 'm3', 'm6', 'm12'].map(c => <button key={c} className="secondary-btn" disabled={busy} onClick={() => order('gift', c)}>{ar ? 'اهدي ' : 'Gift '}{PLAN[c][ar ? 0 : 1]}</button>)}</div>
      {(s.gift_codes || []).length > 0 && <ul className="bill-codes">{s.gift_codes.map(g => <li key={g.code}><bdi dir="ltr">{g.code}</bdi> · {PLAN[g.plan_code][ar ? 0 : 1]} · {g.redeemed ? (ar ? 'اتستخدم' : 'used') : (ar ? 'ابعتيه للي عايزة تهاديه' : 'send it to them')}</li>)}</ul>}
      <div className="bill-row"><input placeholder={ar ? 'عندك كود هدية؟' : 'Have a gift code?'} value={gift} onChange={e => setGift(e.target.value)} dir="ltr" />
        <button className="primary-btn" disabled={busy || !gift.trim()} onClick={() => run(() => sb.rpc('billing_redeem_gift', { p_code: gift }), ar ? 'الهدية اتفعّلت.' : 'Gift activated.').then(() => setGift(''))}>{ar ? 'فعّلي' : 'Redeem'}</button></div>
    </section>

    <section className="panel"><h3><HandHeart size={17} /> {ar ? 'ادعم Adult Self' : 'Support Adult Self'}</h3>
      <p>{ar ? 'أي مبلغ بيساعد الموقع يفضل مجاني للكل، وبتاخد شارة «داعم». الدعم ما بيفتحش المزايا الذكية.' : 'Any amount helps keep the site free for everyone, and you get a "Supporter" badge. Support does not open AI features.'}</p>
      <div className="bill-row"><input type="number" min="1" inputMode="numeric" placeholder={ar ? 'المبلغ بالجنيه' : 'Amount in EGP'} value={amount} onChange={e => setAmount(e.target.value)} />
        <button className="primary-btn" disabled={busy || !(Number(amount) >= 1)} onClick={() => order('support', null, Math.round(Number(amount))).then(() => setAmount(''))}>{ar ? 'ادعم' : 'Support'}</button></div>
      <p>{ar ? 'أو اشتري اشتراك معلّق: بيروح لأول حد مستني في قائمة الانتظار.' : 'Or buy a pay-it-forward subscription for the next person on the waiting list.'}</p>
      <div className="bill-row"><select value={pifPlan} onChange={e => setPifPlan(e.target.value)}>{(s.plans || []).map(p => <option key={p.code} value={p.code}>{PLAN[p.code][ar ? 0 : 1]} · {num(p.list, ar)} {ar ? 'جنيه' : 'EGP'}</option>)}</select>
        <button className="secondary-btn" disabled={busy} onClick={() => order('pay_it_forward', pifPlan)}>{ar ? 'اشتري اشتراك معلّق' : 'Pay it forward'}</button></div>
      <p className="bill-muted">{ar ? `مستنيين دلوقتي: ${num(s.pif_waiting, ar)}` : `Waiting now: ${s.pif_waiting}`}</p>
      {!s.ai_until && (s.waitlist && !s.waitlist.fulfilled_at
        ? <div className="bill-row"><span>{ar ? 'إنتِ في قائمة الانتظار من ' : 'On the waiting list since '}{day(s.waitlist.joined_at, ar)}</span><button className="text-link" onClick={() => run(() => sb.rpc('billing_waitlist', { p_join: false }))}>{ar ? 'اخرجي من القائمة' : 'Leave'}</button></div>
        : <button className="text-link" disabled={busy} onClick={() => run(() => sb.rpc('billing_waitlist', { p_join: true }), ar ? 'اتضافتي لقائمة الانتظار.' : 'Added to the waiting list.')}>{ar ? 'مش قادرة تدفعي دلوقتي؟ ادخلي قائمة الاشتراك المعلّق' : 'Can\'t pay now? Join the pay-it-forward waiting list'}</button>)}
    </section>

    {(s.orders || []).some(o => o.status !== 'pending') && <section className="panel"><h3>{ar ? 'طلباتك' : 'Your orders'}</h3><ul className="bill-codes">
      {s.orders.filter(o => o.status !== 'pending').map(o => <li key={o.id}>{KIND[o.kind][ar ? 0 : 1]} · {num(o.amount_egp, ar)} {ar ? 'جنيه' : 'EGP'} · {STATUS[o.status][ar ? 0 : 1]} · {day(o.created_at, ar)}</li>)}</ul></section>}
  </div>;
}

// Admin: confirm transfers and set the payment numbers.
export function AdminBillingTab({ sb, ar, notify }) {
  const [status, setStatus] = useState('pending'), [rows, setRows] = useState(null), [st, setSt] = useState({ instapay: '', vodafone_cash: '', note: '' });
  const load = useCallback(async () => {
    const { data, error } = await sb.rpc('admin_billing_orders', { p_status: status || null, p_limit: 200 }); setRows(error ? [] : data);
  }, [sb, status]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { sb.from('billing_settings').select('instapay,vodafone_cash,note').maybeSingle().then(r => r.data && setSt({ instapay: r.data.instapay || '', vodafone_cash: r.data.vodafone_cash || '', note: r.data.note || '' })); }, [sb]);
  const act = async (id, a) => { const { error } = await sb.rpc('admin_billing_set_order', { p_order: id, p_action: a }); notify?.(error ? error.message : (a === 'paid' ? (ar ? 'اتأكد الدفع' : 'Marked paid') : (ar ? 'اتلغى' : 'Cancelled'))); load(); };
  const saveSt = async () => { const { error } = await sb.rpc('admin_billing_settings', { p_instapay: st.instapay, p_vodafone_cash: st.vodafone_cash, p_note: st.note }); notify?.(error ? error.message : (ar ? 'اتحفظ' : 'Saved')); };
  return <div className="bill-admin">
    <section className="panel"><h3>{ar ? 'بيانات التحويل اللي بتظهر للمشتركين' : 'Payment details shown to users'}</h3>
      <div className="bill-grid">
        <label>{ar ? 'إنستاباي (العنوان أو الرقم)' : 'InstaPay address or number'}<input dir="ltr" value={st.instapay} onChange={e => setSt({ ...st, instapay: e.target.value })} /></label>
        <label>{ar ? 'رقم فودافون كاش' : 'Vodafone Cash number'}<input dir="ltr" value={st.vodafone_cash} onChange={e => setSt({ ...st, vodafone_cash: e.target.value })} /></label>
        <label>{ar ? 'ملاحظة' : 'Note'}<input value={st.note} onChange={e => setSt({ ...st, note: e.target.value })} /></label>
      </div><button className="primary-btn" onClick={saveSt}>{ar ? 'حفظ' : 'Save'}</button></section>
    <div className="task-filters">{[['pending', STATUS.pending], ['paid', STATUS.paid], ['cancelled', STATUS.cancelled], ['', ['الكل', 'All']]].map(([k, l]) => <button key={k} className={status === k ? 'active' : ''} onClick={() => setStatus(k)}>{l[ar ? 0 : 1]}</button>)}
      <button className="ghost-btn" onClick={load}><RefreshCw size={15} /></button></div>
    {!rows ? <div className="loading"><span className="spinner" /></div> : !rows.length ? <p className="bill-muted">{ar ? 'مفيش طلبات.' : 'No orders.'}</p> :
      <div className="bill-table">{rows.map(o => <div key={o.id} className="panel bill-order">
        <div><b>{o.display_name || o.email}</b> <small dir="ltr">{o.user_code}</small></div>
        <div>{KIND[o.kind][ar ? 0 : 1]}{o.plan_code ? ' · ' + PLAN[o.plan_code][ar ? 0 : 1] : ''} · <b>{num(o.amount_egp, ar)} {ar ? 'جنيه' : 'EGP'}</b>{o.discount_pct ? ` (−${o.discount_pct}%)` : ''}</div>
        <div className="bill-muted">{o.payer_note ? (ar ? 'حوّل من: ' : 'Paid from: ') + o.payer_note : (ar ? 'لسه ما كتبش بيانات التحويل' : 'No transfer details yet')} · {day(o.created_at, ar)}</div>
        {o.status === 'pending' ? <div className="bill-row"><button className="primary-btn" onClick={() => act(o.id, 'paid')}><Check size={15} /> {ar ? 'وصل التحويل' : 'Transfer received'}</button><button className="text-link" onClick={() => act(o.id, 'cancel')}><X size={15} /> {ar ? 'إلغاء' : 'Cancel'}</button></div>
          : <div className="bill-muted">{STATUS[o.status][ar ? 0 : 1]}</div>}
      </div>)}</div>}
  </div>;
}
