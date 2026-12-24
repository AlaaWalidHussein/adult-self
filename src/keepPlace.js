// Remembers where the user stopped (page, open lesson, scroll position) so that
// leaving the site and coming back never starts them from the top again.
// sessionStorage keeps each browser tab independent; localStorage covers a closed
// tab or a phone that dropped the page, for one day.
import { useLayoutEffect } from 'react';

const KEY = 'adult-self-place';
const MAX_AGE = 24 * 60 * 60 * 1000;

function load() {
  try {
    const own = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    if (own) return own;
    const last = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (last && Date.now() - last.at < MAX_AGE) return last;
  } catch { /* storage blocked or corrupt: start fresh */ }
  return {};
}

export function readPlace(key, fallback) {
  const v = load()[key];
  return v === undefined ? fallback : v;
}

export function writePlace(key, value) {
  try {
    const text = JSON.stringify({ ...load(), [key]: value, at: Date.now() });
    sessionStorage.setItem(KEY, text);
    localStorage.setItem(KEY, text);
  } catch { /* storage blocked: the page still works, it just will not remember */ }
}

export function clearPlace() {
  try { sessionStorage.removeItem(KEY); localStorage.removeItem(KEY); } catch { /* ignore */ }
}

export const forgetScroll = key => writePlace('scroll:' + key, 0);

const USER_INPUT = ['wheel', 'touchstart', 'pointerdown', 'keydown'];

// Restores the window scroll saved under `key` once `ready`, then keeps it up to date.
// Content keeps arriving after the first paint, so it re-applies the position until the
// page height settles, and gives up as soon as the user touches the page.
// `focusRef` (optional) opens at that element instead of the saved position.
// Pass key = null to leave the scroll alone.
export function useScrollMemory(key, ready = true, focusRef = null) {
  useLayoutEffect(() => {
    if (!key || !ready) return undefined;
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
    const focus = focusRef?.current;
    const target = focus ? 0 : readPlace('scroll:' + key, 0);
    const maxScroll = () => document.documentElement.scrollHeight - window.innerHeight;
    let restoring = target > 0, frame = 0, saveTimer = 0, height = -1, steadySince = 0;
    const started = performance.now();
    const save = () => { clearTimeout(saveTimer); saveTimer = 0; writePlace('scroll:' + key, Math.round(window.scrollY)); };
    const step = now => {
      if (!restoring) return;
      const max = maxScroll();
      window.scrollTo(0, Math.min(target, max));
      if (max !== height) { height = max; steadySince = now; }
      if ((max >= target && now - steadySince > 600) || now - started > 8000) { restoring = false; return; }
      frame = requestAnimationFrame(step);
    };
    if (restoring) step(started); else if (focus) focus.scrollIntoView({ block: 'center' }); else window.scrollTo(0, 0);
    const stop = () => { restoring = false; };
    const onScroll = () => { if (!restoring && !saveTimer) saveTimer = setTimeout(save, 150); };
    const flush = () => { if (saveTimer) save(); };
    USER_INPUT.forEach(e => window.addEventListener(e, stop, { passive: true }));
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', flush);
    return () => {
      restoring = false; cancelAnimationFrame(frame); clearTimeout(saveTimer);
      USER_INPUT.forEach(e => window.removeEventListener(e, stop));
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', flush);
    };
  }, [key, ready]); // eslint-disable-line
}
