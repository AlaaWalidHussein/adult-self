// Greets a signed-in person: after signing up, after signing in, and when they come back after a while.
import { useEffect, useRef } from 'react';
import { playSoundOnFirstTap } from './sounds.js';
import { w } from './wording.js';

const SEEN = 'adult-self-last-seen', NEW = 'adult-self-new-account';
const AWAY_MS = 30 * 60 * 1000; // a reload or a quick look at another tab is not a return
const read = k => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* storage blocked */ } };
const wasAway = () => Date.now() - Number(read(SEEN) || 0) > AWAY_MS;
const seenNow = () => write(SEEN, String(Date.now()));

// The mark outlives the page, because the first sign-in can come later, after the confirmation email.
export const markNewAccount = isNew => write(NEW, isNew ? '1' : null);

// Set `signingIn.current = true` just before a sign-in, so it is always greeted.
export function useWelcome({ session, profile, paused, ar, notify }) {
  const signingIn = useRef(false), greeted = useRef('');
  const uid = session?.user?.id || '';
  const greet = useRef(null);
  greet.current = kind => {
    const name = profile?.display_name || '';
    const call = name ? (ar ? ' يا ' : ', ') + name : '';
    seenNow();
    if (kind === 'first') {
      playSoundOnFirstTap('firstWelcome');
      notify(ar ? w('أهلًا بيكي في يانع', 'أهلًا بيك في يانع') + call + '. ' + w('دي مساحتك، ابدئي على مهلك.', 'دي مساحتك، ابدأ على مهلك.') : 'Welcome to Yanea' + call + '. This is your space, take your time.');
    } else {
      playSoundOnFirstTap('welcome');
      notify(ar ? w('أهلًا بيكي من تاني', 'أهلًا بيك من تاني') + call : 'Welcome back' + call);
    }
  };
  useEffect(() => {
    if (!uid) { greeted.current = ''; return; }
    if (!profile || paused || greeted.current === uid) return;
    greeted.current = uid;
    const first = read(NEW) === '1', signedIn = signingIn.current;
    signingIn.current = false;
    markNewAccount(false);
    if (first) greet.current('first'); else if (signedIn || wasAway()) greet.current('back');
  }, [uid, profile, paused]);
  // Coming back to a page that stayed open.
  useEffect(() => {
    if (!uid) return undefined;
    const onChange = () => { if (document.visibilityState === 'hidden') seenNow(); else if (greeted.current && wasAway()) greet.current('back'); };
    document.addEventListener('visibilitychange', onChange);
    window.addEventListener('pagehide', seenNow);
    return () => { document.removeEventListener('visibilitychange', onChange); window.removeEventListener('pagehide', seenNow); };
  }, [uid]);
  return signingIn;
}
