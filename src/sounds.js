// Short, quiet interface sounds, made in the browser (no audio files, nothing to license or download).
// Worship stays silent on purpose: no sounds for prayer, adhkar, the Quran path, daily challenges, or
// habits (people log prayer and Quran as habits). Do not add calls there.
const KEY = 'adult-self-sounds';
const VOLUME = 0.12;

// [frequency in Hz, start in seconds, length in seconds]
const SOUNDS = {
  done: [[587.33, 0, 0.35], [880, 0.09, 0.5]],
  focusEnd: [[523.25, 0, 0.9], [659.25, 0.28, 0.9], [783.99, 0.56, 1.5]],
  breakEnd: [[659.25, 0, 0.7], [523.25, 0.25, 1]],
};

export const soundsOn = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
export const setSoundsOn = on => { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* storage blocked: stays on */ } };

let ctx = null;
// Browsers only allow audio after the person touches the page, so it is prepared on their first tap or key.
// The end-of-session sound comes from a timer, not a tap, and depends on this.
function unlock() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx || !soundsOn()) return;
  try {
    // iPhone: respect the silent switch and never interrupt a video or music that is playing.
    if (navigator.audioSession) navigator.audioSession.type = 'ambient';
    ctx = ctx || new Ctx();
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  } catch { /* no audio on this device */ }
}
['pointerup', 'keydown'].forEach(e => window.addEventListener(e, unlock, { passive: true }));

// Not ready means nobody touched the page yet. Skip then: a sound that arrives late only confuses.
const ready = () => soundsOn() && ctx?.state === 'running';

export function playSound(name) {
  if (!ready()) return;
  for (const [freq, start, length] of SOUNDS[name]) {
    const osc = ctx.createOscillator(), gain = ctx.createGain(), at = ctx.currentTime + start;
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(VOLUME, at + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + length);
  }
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
