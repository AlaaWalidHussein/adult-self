// Movement across the whole site: parts of a page fly in from the top, bottom, right or left, deleted
// rows slide away, windows and messages rise and sink. One observer watches the page, so new pages and
// cards move by themselves as long as they use the shared class names listed below.
// Worship stays calm on purpose: inside CALM parts things only fade in softly, and nothing flies.
const KEY = 'adult-self-motion';
const reduced = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const saved = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
// The person's own choice wins; without one, the device's "reduce motion" setting decides.
export const motionOn = () => { const v = saved(); return v ? v === 'on' : !reduced(); };
const applyMotion = () => { document.documentElement.dataset.motion = motionOn() ? 'on' : 'off'; };
export function setMotionOn(on) {
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* storage blocked: lasts until reload */ }
  document.documentElement.dataset.motion = on ? 'on' : 'off';
  if (!on) for (const el of [...pending.keys()]) settle(el);
}
const active = () => document.documentElement.dataset.motion === 'on';

const HEADS = '.page-head,.welcome-row,.lesson-detail-head,.guest-banner,.verify-banner,.demo-banner,.auth-brand';
const BLOCKS = HEADS + ',.panel,.stat-card,.task-summary-strip>div,.task-toolbar,.managed-task,.habit-card,.pr-tabs,.auth-card,.empty-state,.roadmap-pillar,.library-group,.cp-block,.cp-start,.cp-guest,.cp-intention';
const ROWS = '.task-row,.habit-row,.suggestion-row,.reminder-manage-row,.timeline-row,.lesson-line,.pp-choice,.pp-sitting,.theme-options>*,.pr-answer,.profile-stats>*,.focus-history li,.cm-msg,.cm-room,.lesson-step,.auth-form>*,.auth-links';
const CALM = '.cp-page,.devotion-widget,.lesson-hadith';
const OVERLAYS = '.modal-backdrop,.toast,.scrim,.upd-panel,.task-menu-list';
const LEAVING_ROWS = '.managed-task,.task-row,.reminder-manage-row,.journal-entry,.habit-card,.habit-row,.cm-msg,.task-subtasks>*,.guest-banner,.verify-banner';
const EASE = 'cubic-bezier(.2,.85,.25,1.06)';

const pending = new Map(); // element -> its animation, held on the first frame until it is on screen
let seen = new Set(), page = null, turn = 0, typedAt = 0, touchedAt = 0;
let point = null; // where the person last tapped

const signature = el => el.className + '|' + el.textContent.slice(0, 80);
const all = (node, selector) => [...(node.matches(selector) ? [node] : []), ...node.querySelectorAll(selector)];

function settle(el) { const a = pending.get(el); pending.delete(el); screenWatch?.unobserve(el); a?.cancel(); }

const screenWatch = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
  const now = entries.filter(e => pending.has(e.target));
  // Already scrolled past, or gone: show it as it is.
  now.filter(e => !e.isIntersecting && (e.boundingClientRect.bottom < 0 || !e.target.isConnected)).forEach(e => settle(e.target));
  const starting = now.filter(e => e.isIntersecting).map(e => e.target);
  const blockDelay = new Map(), rowCount = new Map();
  starting.filter(el => el.matches(BLOCKS)).forEach((el, i) => { blockDelay.set(el, Math.min(i, 7) * 80); play(el, blockDelay.get(el)); });
  starting.filter(el => !el.matches(BLOCKS)).forEach(el => {
    const block = el.parentElement?.closest(BLOCKS), n = rowCount.get(el.parentElement) || 0;
    rowCount.set(el.parentElement, n + 1);
    play(el, (blockDelay.has(block) ? blockDelay.get(block) + 160 : 0) + Math.min(n, 9) * 45);
  });
});

function play(el, delay) {
  const a = pending.get(el);
  pending.delete(el);
  screenWatch.unobserve(el);
  a.effect.updateTiming({ delay });
  a.play();
  a.finished.then(() => a.cancel(), () => {}); // hands the element back to its normal styles
}

function hold(el, from, duration) {
  const a = el.animate([from], { duration, easing: EASE, fill: 'both' });
  a.pause();
  pending.set(el, a);
  screenWatch.observe(el);
}

function startOf(el) {
  if (el.closest(CALM)) return { opacity: 0, transform: 'translateY(10px)' };
  const phone = innerWidth < 760, far = phone ? 56 : 120, r = el.getBoundingClientRect();
  if (el.matches(ROWS)) return { opacity: 0, transform: `translateX(${document.querySelector('.rtl') ? 36 : -36}px)` };
  if (el.matches(HEADS)) return { opacity: 0, transform: 'translateY(-46px)' };
  if (el.matches('.stat-card,.task-summary-strip>div')) return { opacity: 0, transform: 'translateY(-60px) scale(.94)' };
  const main = el.closest('.main')?.getBoundingClientRect() || { left: 0, width: innerWidth };
  // Cards that sit beside each other come from their own side; full-width ones take turns.
  const off = (r.left + r.width / 2 - main.left) / main.width - .5;
  const side = Math.abs(off) > .08 ? (off > 0 ? 'right' : 'left') : ['bottom', 'right', 'left'][turn++ % 3];
  if (side === 'bottom') return { opacity: 0, transform: 'translateY(70px)' };
  return { opacity: 0, transform: `translateX(${side === 'right' ? far : -far}px)` };
}

function enter(nodes) {
  if (Date.now() - typedAt < 900) return; // results that change while typing must not dance
  const blocks = [], rows = [];
  for (const node of nodes) {
    if (node.closest('[data-ghost],.modal-backdrop')) continue;
    all(node, BLOCKS).forEach(el => { if (!el.parentElement?.closest(BLOCKS) || el.parentElement.closest('.modal-backdrop')) blocks.push(el); });
    rows.push(...all(node, ROWS));
  }
  const fresh = el => { const s = signature(el); if (pending.has(el) || seen.has(s)) return false; return s; };
  const todo = [...blocks, ...rows].map(el => [el, fresh(el)]).filter(x => x[1]);
  // Measure everything first, then write, so the browser lays the page out once.
  const starts = todo.map(([el, s]) => { seen.add(s); return el.offsetParent === null && !el.offsetWidth ? null : startOf(el); });
  todo.forEach(([el], i) => { if (starts[i]) hold(el, starts[i], el.closest(CALM) ? 700 : el.matches(ROWS) ? 420 : 620); });
}

const once = (el, frames, duration, easing = EASE) => el.animate(frames, { duration, easing });

function openOverlay(el) {
  // A moving parent would trap a window inside it, so parents stop first.
  for (let p = el.parentElement; p; p = p.parentElement) p.getAnimations().forEach(a => a instanceof CSSAnimation || a.cancel());
  if (el.matches('.modal-backdrop')) {
    once(el, [{ opacity: 0 }, { opacity: 1 }], 240, 'ease-out');
    const box = el.firstElementChild;
    if (box) once(box, [{ opacity: 0, transform: 'translateY(80px) scale(.94)' }, { opacity: 1, transform: 'none' }], 420);
  } else if (el.matches('.toast')) once(el, [{ opacity: 0, transform: 'translateY(70px)' }, { opacity: 1, transform: 'none' }], 420);
  else if (el.matches('.upd-panel')) once(el, [{ opacity: 0, transform: 'translateY(-28px)' }, { opacity: 1, transform: 'none' }], 320);
  else if (el.matches('.scrim')) once(el, [{ opacity: 0 }, { opacity: 1 }], 220, 'ease-out');
}

// React removes things at once, so a picture of the removed part stays for a moment and leaves.
function leave(el, record) {
  const parent = record.target, copy = el.cloneNode(true);
  copy.dataset.ghost = '';
  copy.inert = true;
  copy.setAttribute('aria-hidden', 'true');
  copy.style.pointerEvents = 'none';
  copy.removeAttribute('role');
  all(copy, '[id],[name]').forEach(x => { x.removeAttribute('id'); x.removeAttribute('name'); });
  const was = el.querySelectorAll('input,textarea,select');
  copy.querySelectorAll('input,textarea,select').forEach((x, i) => { if (x.type !== 'file') x.value = was[i].value; });
  parent.insertBefore(copy, record.nextSibling?.parentNode === parent ? record.nextSibling : null);
  let a;
  if (el.matches(OVERLAYS)) {
    const box = el.matches('.modal-backdrop') && copy.firstElementChild;
    if (box) box.animate([{ transform: 'none' }, { transform: 'translateY(60px) scale(.95)' }], { duration: 220, easing: 'ease-in', fill: 'both' });
    const to = el.matches('.toast') ? 'translateY(60px)' : el.matches('.upd-panel,.task-menu-list') ? 'translateY(-14px)' : 'none';
    a = copy.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: to }], { duration: 220, easing: 'ease-in', fill: 'both' });
  } else {
    const h = copy.offsetHeight, m = getComputedStyle(copy), away = document.querySelector('.rtl') ? -1 : 1;
    copy.style.overflow = 'hidden';
    copy.style.boxSizing = 'border-box';
    copy.style.minHeight = '0';
    a = copy.animate([
      { height: h + 'px', opacity: 1, transform: 'none', marginBottom: m.marginBottom, paddingBlock: m.paddingTop, offset: 0 },
      { height: h + 'px', opacity: 0, transform: `translateX(${away * 45}%)`, marginBottom: m.marginBottom, paddingBlock: m.paddingTop, offset: .6 },
      { height: 0, opacity: 0, transform: `translateX(${away * 45}%)`, marginBottom: 0, paddingBlock: 0, offset: 1 },
    ], { duration: 480, easing: 'ease-in-out', fill: 'both' });
  }
  const gone = () => copy.remove();
  a.finished.then(gone, gone);
}

function onChange(records) {
  const main = document.querySelector('.main'), nowPage = main?.dataset.page || 'auth';
  const added = new Set(), removed = [];
  for (const r of records) {
    r.addedNodes.forEach(n => { if (n.nodeType === 1 && n.isConnected && !n.closest('[data-ghost]')) added.add(n); });
    r.removedNodes.forEach(n => { if (n.nodeType === 1) { all(n, '*').forEach(x => pending.has(x) && !x.isConnected && settle(x)); if (!n.isConnected && !('ghost' in n.dataset)) removed.push([n, r]); } });
  }
  const moved = new Set(records.flatMap(r => [...r.removedNodes]).filter(n => n.isConnected));
  const nodes = [...added].filter(n => !moved.has(n) && n instanceof HTMLElement);
  const newPage = nowPage !== page;
  if (newPage || nodes.some(n => n.matches('.content') || n.querySelector('.content'))) { seen = new Set(); turn = 0; page = nowPage; }
  if (!active()) return;
  nodes.forEach(n => all(n, OVERLAYS).forEach(openOverlay));
  enter(nodes);
  if (newPage) return;
  const back = new Set(nodes.flatMap(n => all(n, LEAVING_ROWS)).map(signature));
  const rows = removed.filter(([n]) => n.matches(LEAVING_ROWS) && !back.has(signature(n)));
  const byTouch = Date.now() - touchedAt < 6000 && Date.now() - typedAt > 900;
  removed.filter(([n, r]) => n.matches(OVERLAYS) && r.target.isConnected).forEach(([n, r]) => leave(n, r));
  if (byTouch && rows.length <= 2) rows.filter(([n, r]) => r.target.isConnected && !r.target.closest(CALM)).forEach(([n, r]) => leave(n, r));
}

// The phone menu: its items follow it in, one after the other.
let menu = null;
const menuWatch = new MutationObserver(([r]) => {
  if (!active() || !menu.classList.contains('open') || /\bopen\b/.test(r.oldValue || '')) return;
  const from = document.querySelector('.rtl') ? 40 : -40;
  menu.querySelectorAll('.nav-item').forEach((el, i) => el.animate([{ opacity: 0, transform: `translateX(${from}px)` }, { opacity: 1, transform: 'none' }], { duration: 360, delay: 60 + i * 28, easing: EASE, fill: 'backwards' }));
});
function followMenu() {
  const now = document.querySelector('.sidebar');
  if (!now || now === menu) return;
  menu = now;
  menuWatch.disconnect();
  menuWatch.observe(menu, { attributes: true, attributeFilter: ['class'], attributeOldValue: true });
}

export const BUD = 'M50 5C68.5 23 87 39.2 87 62.6C87 84.2 70.35 95 50 95C29.65 95 13 84.2 13 62.6C13 39.2 31.5 23 50 5Z';
// A handful of the logo's buds fly up when a task or a lesson is finished. Same rule as sounds: never for worship or habits.
export function flyBuds() {
  const shell = document.querySelector('.app-shell');
  if (!shell || !active() || !shell.animate) return;
  const fresh = point && Date.now() - point.at < 8000, x = fresh ? point.x : innerWidth / 2, y = fresh ? point.y : innerHeight * .6;
  for (let i = 0; i < 14; i++) {
    const bud = document.createElement('span'), size = 10 + Math.random() * 14, dx = (Math.random() - .5) * 260, up = 160 + Math.random() * 240, spin = (Math.random() - .5) * 220;
    bud.className = 'fly-bud';
    bud.dataset.ghost = '';
    bud.setAttribute('aria-hidden', 'true');
    bud.innerHTML = `<svg viewBox="0 0 100 100"><path d="${BUD}"/></svg>`;
    bud.style.cssText = `left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px`;
    shell.append(bud);
    const a = bud.animate([
      { opacity: 0, transform: 'translate(0,0) scale(.3)' },
      { opacity: 1, transform: `translate(${dx * .5}px,${-up * .6}px) rotate(${spin * .5}deg) scale(1)`, offset: .35 },
      { opacity: 0, transform: `translate(${dx}px,${-up}px) rotate(${spin}deg) scale(.8)` },
    ], { duration: 1300 + Math.random() * 700, delay: i * 25, easing: 'ease-out', fill: 'both' });
    const gone = () => bud.remove();
    a.finished.then(gone, gone);
  }
}

export function startMotion(root) {
  applyMotion();
  window.matchMedia?.('(prefers-reduced-motion: reduce)').addEventListener?.('change', applyMotion);
  if (!root.animate || !screenWatch) return; // old browser: the site simply stays still
  addEventListener('pointerdown', e => { touchedAt = Date.now(); point = { x: e.clientX, y: e.clientY, at: touchedAt }; }, { capture: true, passive: true });
  addEventListener('keydown', () => { touchedAt = Date.now(); }, true);
  addEventListener('input', e => { if (e.target.matches?.('textarea,input:not([type=checkbox]):not([type=radio])')) typedAt = Date.now(); }, true);
  addEventListener('yane-done', flyBuds);
  new MutationObserver(records => {
    // Movement is decoration: a mistake here must never leave a part of the page hidden.
    try { onChange(records); followMenu(); } catch (e) { console.warn('motion', e); for (const el of [...pending.keys()]) settle(el); }
  }).observe(root, { childList: true, subtree: true });
}
