// Gentle lesson order inside a module: a lesson opens once the one before it is finished.
// Guidance only, never a barrier: every locked lesson carries an "open it anyway" button, and
// search, the personal plan and direct links open any lesson. Order = display_order, not the code.

// No locks here: Quran and Sunnah, prayer, repentance, and support for someone in distress.
const OPEN_PILLARS = ['P02'];
const OPEN_MODULES = [
  'P03-M01', 'P03-M03', // prayer and dhikr, repentance
  'P03-M06', // patience and trials: support in hardship
  'P04-M02', 'P04-M04', // wounds and when to seek a professional, anxiety and quick calming
  'P06-M03', 'P06-M04', 'P07-M02', 'P07-M03', // enrichment topics that do not build on each other
];

export const isSequential = (module, pillar) => !!module && !OPEN_PILLARS.includes(pillar?.code) && !OPEN_MODULES.includes(module.code);

// Ids of the locked lessons in one module. `lessons` is that module's list in display order,
// `free` holds lessons the user already opened or that belong to their personal plan.
export function lockedLessons(lessons, done, free) {
  return new Set(lessons.filter((l, i) => i > 0 && !done.has(lessons[i - 1].id) && !done.has(l.id) && !free.has(l.id)).map(l => l.id));
}

// Lessons the user opened stay open on this device.
const key = uid => 'adult-self-opened:' + uid;
export function readOpened(uid) {
  try { const v = JSON.parse(localStorage.getItem(key(uid)) || '[]'); return new Set(Array.isArray(v) ? v : []); } catch { return new Set(); }
}
export function writeOpened(uid, ids) {
  try { localStorage.setItem(key(uid), JSON.stringify([...ids])); } catch { /* storage blocked: it stays open until the page closes */ }
}
