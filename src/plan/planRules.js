// Personal plan rules: answers in, ordered lessons and a weekly schedule out. No AI and no scoring:
// every choice maps to a hand-written list of existing lessons, so the same answers always give the same plan.
// Each list goes from the foundation, to understanding, to practice. Codes missing from the site are skipped.

export const FOCUS_GROUPS = [
  { title: ['مع ربنا', 'With Allah'], items: [
    { id: 'faith', label: ['نفسي أقرب من ربنا وأحس بصلاتي', 'I want to feel closer to Allah and to my prayer'], short: ['القرب من ربنا', 'closeness to Allah'],
      lessons: ['P02-M03-L01', 'P03-M01-L01', 'P03-M01-L02', 'P03-M01-L04', 'P03-M01-L03', 'P02-M01-L02', 'P03-M02-L10', 'P03-M02-L01'] },
    { id: 'return', label: ['مقصّر وعايز أرجع من غير جلد ذات', 'I fell behind and want to return without beating myself up'], labelF: 'مقصّرة وعايزة أرجع من غير جلد ذات', short: ['الرجوع بعد التقصير', 'returning after falling short'],
      lessons: ['P02-M02-L42', 'P03-M03-L02', 'P03-M03-L01', 'P03-M03-L04', 'P03-M02-L05', 'P03-M03-L03'] },
    { id: 'doubts', label: ['عندي أسئلة عن الدين محتاجة إجابات', 'I have questions about faith that need answers'], short: ['الأسئلة عن الدين', 'questions about faith'],
      lessons: ['P06-M02-L01', 'P06-M01-L02', 'P06-M01-L06', 'P06-M02-L02', 'P06-M02-L03', 'P06-M02-L05', 'P06-M02-L06', 'P06-M02-L04'] },
  ] },
  { title: ['مع نفسي', 'With myself'], items: [
    { id: 'self', label: ['مش عارف نفسي ولا عايز إيه', 'I am not sure who I am or what I want'], labelF: 'مش عارفة نفسي ولا عايزة إيه', short: ['معرفة النفس', 'knowing yourself'],
      lessons: ['P01-M02-L01', 'P01-M03-L01', 'P04-M01-L08', 'P04-M01-L10', 'P01-M04-L01', 'P01-M04-L06', 'P01-M02-L02', 'P04-M01-L01'] },
    { id: 'emotions', label: ['قلق وضغط ومشاعر تقيلة', 'Worry, pressure and heavy feelings'], short: ['القلق والمشاعر', 'worry and feelings'], care: true,
      lessons: ['P04-M04-L04', 'P03-M02-L02', 'P04-M01-L02', 'P04-M05-L02', 'P04-M04-L01', 'P04-M04-L02', 'P04-M01-L07', 'P04-M01-L06', 'P04-M07-L01', 'P04-M02-L02'] },
    { id: 'anger', label: ['العصبية والغضب', 'Anger and losing my temper'], short: ['الغضب', 'anger'],
      lessons: ['P02-M02-L16', 'P04-M01-L11', 'P04-M01-L07', 'P04-M04-L04', 'P05-M02-L01', 'P04-M01-L06'] },
    { id: 'past', label: ['حاجات قديمة لسه واجعاني', 'Old things that still hurt'], short: ['الألم القديم', 'old pain'], care: true,
      lessons: ['P03-M02-L09', 'P04-M02-L01', 'P04-M04-L04', 'P04-M02-L02', 'P04-M02-L03', 'P03-M02-L08'] },
  ] },
  { title: ['مع الناس', 'With people'], items: [
    { id: 'people', label: ['صعب أقول لا، وبرضّي الناس على حساب نفسي', 'I struggle to say no and please people at my own cost'], short: ['الحدود وإرضاء الناس', 'boundaries and people-pleasing'],
      lessons: ['P01-M04-L04', 'P05-M01-L02', 'P05-M01-L05', 'P04-M01-L10', 'P05-M01-L04', 'P05-M01-L03', 'P05-M01-L07', 'P05-M01-L01'] },
    { id: 'family', label: ['العلاقة مع أهلي', 'My relationship with my family'], short: ['العلاقة مع الأهل', 'family'],
      lessons: ['P05-M03-L06', 'P05-M03-L05', 'P05-M02-L01', 'P05-M02-L02', 'P05-M03-L01', 'P05-M03-L04', 'P05-M03-L09'] },
    { id: 'marriage', label: ['الاستعداد للزواج أو تحسين البيت', 'Preparing for marriage or improving my home'], short: ['الزواج والبيت', 'marriage and home'],
      lessons: ['P05-M01-L06', 'P05-M02-L01', 'P05-M03-L06', 'P05-M03-L02', 'P05-M03-L08', 'P05-M02-L02', 'P05-M03-L03', 'P05-M03-L04'] },
  ] },
  { title: ['في يومي وحياتي', 'In my day and life'], items: [
    { id: 'habits', label: ['ببدأ ومبكملش', 'I start things and do not keep going'], short: ['الاستمرار والعادات', 'keeping habits'],
      lessons: ['P04-M03-L02', 'P04-M03-L03', 'P04-M03-L04', 'P04-M03-L06', 'P04-M03-L05', 'P04-M03-L08', 'P04-M03-L01'] },
    { id: 'focus', label: ['وقتي بيضيع والموبايل واخدني', 'My time slips away and my phone takes over'], short: ['الوقت والتركيز', 'time and focus'],
      lessons: ['P08-M01-L01', 'P04-M05-L04', 'P08-M01-L03', 'P08-M01-L04', 'P04-M05-L03', 'P08-M01-L02', 'P08-M01-L09', 'P08-M01-L07', 'P08-M01-L05'] },
    { id: 'decisions', label: ['بتوه في القرارات', 'I get lost when making decisions'], short: ['اتخاذ القرار', 'making decisions'],
      lessons: ['P04-M06-L03', 'P01-M04-L05', 'P04-M06-L01', 'P04-M06-L07', 'P04-M06-L02', 'P04-M01-L09'] },
    { id: 'study', label: ['نفسي أتعلم وأقرأ بجد', 'I want to learn and read seriously'], short: ['التعلم والقراءة', 'learning and reading'],
      lessons: ['P07-M01-L03', 'P07-M01-L01', 'P07-M01-L04', 'P04-M05-L05', 'P07-M01-L02', 'P07-M01-L06', 'P06-M01-L01'] },
    { id: 'money', label: ['الفلوس ومصاريفي', 'Money and spending'], short: ['الفلوس', 'money'],
      lessons: ['P09-M01-L02', 'P09-M01-L03', 'P09-M01-L05', 'P09-M01-L01', 'P09-M01-L07', 'P09-M01-L04'] },
    { id: 'work', label: ['الشغل وأعتمد على نفسي', 'Work and standing on my own feet'], short: ['الشغل والاستقلال', 'work and independence'],
      lessons: ['P09-M03-L02', 'P04-M01-L09', 'P09-M03-L03', 'P09-M03-L05', 'P09-M03-L01', 'P05-M02-L04', 'P08-M01-L06'] },
    { id: 'body', label: ['نومي وطاقتي وصحتي', 'Sleep, energy and health'], short: ['النوم والطاقة', 'sleep and energy'],
      lessons: ['P09-M02-L01', 'P09-M02-L03', 'P04-M04-L02', 'P09-M02-L04', 'P09-M02-L02', 'P09-M02-L05', 'P09-M02-L06'] },
  ] },
];
export const FOCUSES = Object.fromEntries(FOCUS_GROUPS.flatMap(g => g.items).map(f => [f.id, f]));

export const STAGES = [
  { id: 'student', label: ['بدرس', 'Studying'], short: ['الدراسة', 'your studies'], lessons: ['P07-M01-L04'] },
  { id: 'work', label: ['بشتغل', 'Working'], short: ['الشغل', 'your work'], lessons: ['P05-M02-L04'] },
  { id: 'home', label: ['مسؤولية بيت وأولاد', 'Caring for a home and children'], short: ['مسؤولية البيت', 'your home'], lessons: ['P05-M03-L04'] },
  { id: 'seeking', label: ['بدوّر على شغل أو بداية جديدة', 'Looking for work or a new start'], short: ['البداية الجديدة', 'your new start'], lessons: ['P09-M03-L03', 'P09-M03-L05'] },
  { id: 'away', label: ['عايش لوحدي أو في غربة', 'Living alone or away from home'], labelF: 'عايشة لوحدي أو في غربة', short: ['الاستقلال', 'living on your own'], lessons: ['P09-M03-L02'] },
  { id: 'other', label: ['حاجة تانية', 'Something else'], short: ['', ''], lessons: [] },
];
export const TIMES = [
  { id: 'fajr', label: ['بعد الفجر', 'After Fajr'] },
  { id: 'morning', label: ['الصبح', 'Morning'] },
  { id: 'afternoon', label: ['بعد الضهر', 'Afternoon'] },
  { id: 'evening', label: ['بالليل', 'Evening'] },
  { id: 'any', label: ['حسب اليوم', 'Depends on the day'] },
];
export const MINUTES = [15, 30, 45, 60];
export const DAYS = [6, 0, 1, 2, 3, 4, 5]; // the week starts on Saturday
export const MAX_FOCUS = 2;
export const EMPTY_ANSWERS = { focus: [], stage: '', days: [], minutes: 0, time: '' };

const STAGE_WEEKS = 8; // a stage should feel finishable, so long lists are split
const MIN_LESSONS = 3, MAX_LESSONS = 10;
const TOLERANCE = 5; // never leave a five-minute crumb for another day

export const effort = l => Math.max(5, l?.estimated_effort_minutes || 30);

// Saved answers may come from an older version of the questions.
export function cleanAnswers(a) {
  const v = a && typeof a === 'object' ? a : {};
  return {
    focus: (Array.isArray(v.focus) ? v.focus : []).filter(f => FOCUSES[f]).slice(0, MAX_FOCUS),
    stage: STAGES.some(s => s.id === v.stage) ? v.stage : '',
    days: DAYS.filter(d => Array.isArray(v.days) && v.days.includes(d)),
    minutes: MINUTES.includes(v.minutes) ? v.minutes : 0,
    time: TIMES.some(x => x.id === v.time) ? v.time : '',
  };
}
export const isComplete = a => a.focus.length > 0 && !!a.stage && a.days.length > 0 && a.minutes > 0 && !!a.time;

// Every candidate in order, with the answer that brought it: two from the first concern, then one from
// the second, and the life-stage lesson third.
export function candidates(answers) {
  const [a, b] = answers.focus.map(id => FOCUSES[id].lessons.map(code => ({ code, from: id })));
  const first = [...(a || [])], second = [...(b || [])], out = [];
  while (first.length || second.length) out.push(...first.splice(0, 2), ...second.splice(0, 1));
  const stage = STAGES.find(s => s.id === answers.stage);
  out.splice(3, 0, ...(stage?.lessons || []).map(code => ({ code, from: 'stage' })));
  const seen = new Set();
  return out.filter(x => !seen.has(x.code) && seen.add(x.code));
}

// byCode: published lessons by code. done: Set of finished lesson codes.
// Returns this stage's lesson codes; what does not fit stays for the next stage.
export function buildPlan(answers, byCode, done) {
  const open = candidates(answers).map(x => x.code).filter(c => byCode[c] && !done.has(c));
  const budget = answers.days.length * answers.minutes * STAGE_WEEKS;
  const picked = new Set();
  let used = 0;
  for (const c of open) {
    const m = effort(byCode[c]);
    if (picked.size >= MAX_LESSONS) break;
    if (m <= budget / 2 && used + m <= budget) { picked.add(c); used += m; }
  }
  // Very little time: still give a real start, with the shortest lessons left.
  const rest = open.filter(c => !picked.has(c)).sort((x, y) => effort(byCode[x]) - effort(byCode[y]));
  while (picked.size < MIN_LESSONS && rest.length) picked.add(rest.shift());
  return open.filter(c => picked.has(c));
}

export function reasonFor(code, answers) {
  const hit = candidates(answers).find(x => x.code === code);
  if (!hit) return null;
  return hit.from === 'stage' ? STAGES.find(s => s.id === answers.stage).short : FOCUSES[hit.from].short;
}

const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const dayKey = iso;

// Minutes still to go in a lesson. A finished lesson whose mark was undone gets a short revisit.
function minutesLeft(code, byCode, sittings) {
  const total = effort(byCode[code]);
  const spent = sittings.filter(s => s.l === code).reduce((n, s) => n + s.m, 0);
  return total - spent > 0 ? total - spent : Math.min(total, 10);
}

// Lays what is left over the next `length` days starting at `from`. It always starts from today, so a
// missed day is never shown as late: the lesson simply moves to the next free day.
export function schedule({ codes, answers, byCode, done, sittings, from, length = 7 }) {
  const queue = codes.filter(c => byCode[c] && !done.has(c)).map(code => ({ code, left: minutesLeft(code, byCode, sittings) }));
  const out = [];
  for (let i = 0; i < length; i++) {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i);
    const date = iso(d);
    const items = [];
    if (answers.days.includes(d.getDay())) {
      let room = answers.minutes - sittings.filter(s => s.d === date).reduce((n, s) => n + s.m, 0);
      while (room > TOLERANCE && queue.length) {
        const x = queue[0];
        const finishes = x.left <= room + TOLERANCE;
        const minutes = finishes ? x.left : room;
        items.push({ code: x.code, minutes, finishes });
        room -= minutes; x.left -= minutes;
        if (finishes) queue.shift();
      }
    }
    out.push({ date, day: d.getDay(), planned: answers.days.includes(d.getDay()), items });
  }
  return out;
}

export function weeksLeft({ codes, answers, byCode, done, sittings }) {
  const total = codes.filter(c => byCode[c] && !done.has(c)).reduce((n, c) => n + minutesLeft(c, byCode, sittings), 0);
  return total ? Math.max(1, Math.ceil(total / (answers.days.length * answers.minutes))) : 0;
}
