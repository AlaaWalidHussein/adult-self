// Calendar arithmetic for the monthly report and the three-month review.
// Every value is a local calendar day written as 'YYYY-MM-DD'.
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => new Date(s + 'T12:00:00');

export const todayIso = () => iso(new Date());
export const monthOf = day => day.slice(0, 8) + '01';
export const addMonths = (month, n) => { const d = parse(month); return iso(new Date(d.getFullYear(), d.getMonth() + n, 1, 12)); };
export const monthEnd = month => { const d = parse(month); return iso(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12)); };
export const monthsBetween = (a, b) => { const x = parse(a), y = parse(b); return (y.getFullYear() - x.getFullYear()) * 12 + y.getMonth() - x.getMonth(); };

// The month's own range and the range it is compared with. A month still running is
// compared with the same number of days of the month before, so it never looks short.
export function monthRanges(month, today) {
  const running = month === monthOf(today), before = addMonths(month, -1), beforeEnd = monthEnd(before);
  const sameDay = before.slice(0, 8) + today.slice(8);
  return {
    running,
    now: [month, running ? today : monthEnd(month)],
    before: [before, running && sameDay < beforeEnd ? sameDay : beforeEnd],
  };
}

// Three-month periods counted from the month the user joined, newest first. The first one may still be running.
export function reviewPeriods(joinMonth, today) {
  const count = Math.max(0, Math.floor(monthsBetween(joinMonth, monthOf(today)) / 3)) + 1;
  return Array.from({ length: count }, (_, i) => {
    const start = addMonths(joinMonth, i * 3), end = monthEnd(addMonths(start, 2));
    return { start, end, months: [0, 1, 2].map(n => addMonths(start, n)), ended: end < today };
  }).reverse();
}
