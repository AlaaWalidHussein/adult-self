// Short, quiet interface sounds, made in the browser (no audio files, nothing to license or download).
// Worship stays silent on purpose: no sounds for prayer, adhkar, the Quran path, daily challenges, or
// habits (people log prayer and Quran as habits). Do not add calls there.
const KEY = 'adult-self-sounds';
const VOLUME = 0.12;

// [frequency in Hz, start in seconds, length in seconds, loudness (1 when left out)]
const SOUNDS = {
  done: [[587.33, 0, 0.35], [880, 0.09, 0.5]],
  focusEnd: [[523.25, 0, 0.9], [659.25, 0.28, 0.9], [783.99, 0.56, 1.5]],
  focusStart: [[440, 0, 0.3], [659.25, 0.1, 0.5]],
  focusPause: [[659.25, 0, 0.3], [440, 0.1, 0.5]],
  tap: [[740, 0, 0.07, 0.4]],
  welcome: [[392, 0, 0.6], [523.25, 0.14, 0.6], [659.25, 0.28, 1]],
  firstWelcome: [[392, 0, 0.7], [523.25, 0.16, 0.7], [659.25, 0.32, 0.8], [783.99, 0.48, 0.9], [1046.5, 0.66, 1.6]],
  breakEnd: [[659.25, 0, 0.7], [523.25, 0.25, 1]],
};

export const soundsOn = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
export const setSoundsOn = on => { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* storage blocked: stays on */ } };

let ctx = null;
let waiting = null; // { name, until }: a greeting that waits for the first tap
// Browsers only allow audio after the person touches the page, so it is prepared on their first tap or key.
// The end-of-session sound comes from a timer, not a tap, and depends on this.
function unlock() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx || !soundsOn()) return;
  try {
    // iPhone: respect the silent switch and never interrupt a video or music that is playing.
    if (navigator.audioSession) navigator.audioSession.type = 'ambient';
    ctx = ctx || new Ctx();
    if (ctx.state !== 'running') ctx.resume().then(playWaiting).catch(() => {}); else playWaiting();
  } catch { /* no audio on this device */ }
}
['pointerup', 'keydown'].forEach(e => window.addEventListener(e, unlock, { passive: true }));

// Not ready means nobody touched the page yet. Skip then: a sound that arrives late only confuses.
const ready = () => soundsOn() && ctx?.state === 'running';

export function playSound(name) {
  if (name === 'done') window.dispatchEvent(new Event('yane-done')); // buds fly up (motion/motion.js), even when muted
  if (!ready()) return;
  for (const [freq, start, length, loudness = 1] of SOUNDS[name]) {
    const osc = ctx.createOscillator(), gain = ctx.createGain(), at = ctx.currentTime + start;
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(VOLUME * loudness, at + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + length);
  }
}

// For greetings: opening the site is not a tap, so the sound waits a little for the first one.
export function playSoundOnFirstTap(name) {
  if (ready()) playSound(name); else waiting = { name, until: Date.now() + 30000 };
}
function playWaiting() {
  const w = waiting;
  waiting = null;
  if (w && Date.now() < w.until) playSound(w.name);
}

// For events that every open tab of the site notices, like the end of a session: only one tab plays it.
export function playSoundOnce(name, id) {
  if (!ready()) return;
  const play = () => {
    try {
      if (localStorage.getItem(KEY + '-last') === id) return;
      localStorage.setItem(KEY + '-last', id);
    } catch { /* storage blocked: play anyway */ }
    playSound(name);
  };
  if (navigator.locks) navigator.locks.request(KEY, play).catch(() => {}); else play();
}
