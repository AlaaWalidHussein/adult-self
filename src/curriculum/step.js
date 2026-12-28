// The applied step of a lesson source. Notes end with "المخرج: …" in the third person; steps.json
// holds the same text rewritten to speak to the reader, keyed by the original:
//   "+"      feminine ي goes here (اكتب+ → اكتبي, ابدأ+ → ابدئي)
//   "~"      feminine ة goes here (عارف~ → عارفة)
//   "{a|b}"  general form | feminine form
//   leading "=" something to come out with (shown as a goal, without the add-to-tasks button)
// A note whose text is not in the file simply stays inside the note.
import { useEffect, useState } from 'react';

const MARK = 'المخرج:';
let cache = null;

export function useSteps() {
  const [steps, setSteps] = useState(cache);
  useEffect(() => {
    if (cache) return undefined;
    let live = true;
    import('./steps.json').then(m => { cache = m.default; if (live) setSteps(cache); }).catch(() => {});
    return () => { live = false; };
  }, []);
  return steps;
}

export function speakTo(text, female) {
  const s = text.replace(/\{([^|}]*)\|([^}]*)\}/g, (_, general, feminine) => (female ? feminine : general));
  if (!female) return s.replace(/[+~]/g, '');
  return s.replace(/أ\+/g, 'ئي').replace(/\+/g, 'ي').replace(/~(?=ها?(?![ء-ي]))/g, 'ا').replace(/~/g, 'ة');
}

// Splits a note into what the source is about and the step the reader can take.
export function splitNote(note, steps, female) {
  const at = (note || '').indexOf(MARK);
  if (at < 0) return { note };
  const about = note.slice(0, at).trim(), raw = note.slice(at + MARK.length).trim();
  const found = steps?.[raw];
  if (!found) return { note: `${about} الهدف: ${raw}`.trim() };
  return found[0] === '=' ? { note: about, goal: speakTo(found.slice(1), female) } : { note: about, step: speakTo(found, female) };
}
