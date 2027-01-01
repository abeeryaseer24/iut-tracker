// All the sums. Nothing here touches the page, so every rule can be tested.
// Comparisons use whole numbers (attended x 100 against held x limit), so 94.96% never counts as 95%.

import { weeksBy } from './calendar.js';

export const GRADES = [['A+', 80, 4], ['A', 75, 3.75], ['A-', 70, 3.5], ['B+', 65, 3.25], ['B', 60, 3], ['B-', 55, 2.75], ['C+', 50, 2.5], ['C', 45, 2.25], ['D', 40, 2], ['F', 0, 0]];
export const POINTS = Object.fromEntries(GRADES.map(([g, , p]) => [g, p]));
const EPS = 1e-9;
// A total is rounded up to the next whole mark before it is graded: 79.1 is an A+ and 79.0 an A.
export const GRACE = .9;
export const gradeOf = total => GRADES.find(([, min]) => total >= min - GRACE - EPS)[0];

// ---- Attendance marks -------------------------------------------------------
// range: full marks at `full`%, none at `zero`%, even steps between. table: the 2024 catalogue's bands.
export const TABLE_2024 = [[95, 10], [90, 8], [85, 6], [80, 4], [75, 2]];
export const DEFAULT_RULES = { scale: 'range', full: 95, zero: 85, barred: 85, late: 1 };

// Share of the attendance marks earned, 0 to 1.
export function attShare(attended, held, rules = DEFAULT_RULES) {
  if (!held) return 1;
  if (rules.scale === 'table') return (TABLE_2024.find(([min]) => attended * 100 >= min * held - EPS)?.[1] ?? 0) / 10;
  if (attended * 100 >= rules.full * held - EPS) return 1;
  if (attended * 100 <= rules.zero * held + EPS) return 0;
  return (attended * 100 / held - rules.zero) / (rules.full - rules.zero);
}

export const pct = (a, h) => h ? a / h * 100 : null;
// For showing: cut, not rounded, so the figure never looks better than it is.
export const showPct = (a, h) => h ? (Math.floor(a * 1000 / h + EPS) / 10).toFixed(1) + '%' : '–';
export const meets = (a, h, limit) => a * 100 >= limit * h - EPS;

// Most classes that can still be missed while finishing at or above `limit`. -1 when it is out of reach.
export function canMiss(attended, held, left, limit) {
  const m = Math.floor(((attended + left) * 100 - limit * (held + left)) / 100 + EPS);
  return m < 0 ? -1 : Math.min(m, left);
}
// Classes in a row to attend before the percentage is back at `limit`. null when there are not enough left.
export function toRecover(attended, held, left, limit) {
  if (meets(attended, held, limit)) return 0;
  if (limit >= 100) return null;
  const n = Math.ceil((limit * held - 100 * attended) / (100 - limit) - EPS);
  return n <= left ? n : null;
}

// ---- One course's attendance ------------------------------------------------
const VALUE = { present: 1, absent: 0 };
const worth = (status, late) => status === 'late' ? late : VALUE[status] ?? 0;

// Sittings expected over the semester. A lab every other week meets in half the weeks; in an odd number, the one that starts first gets the extra.
export function planned(part, weeks, term) {
  if (part.total != null) return part.total;
  if (!term || !part.old?.length) return Math.round((part.every === 2 ? (part.phase === 0 ? Math.floor : Math.ceil)(weeks / 2) : weeks) * part.perWeek * (part.count || 1));
  const rate = p => (p.perWeek ?? p.days.length) * (p.every === 2 ? .5 : 1); let sum = 0, done = 0; // the routine changed part way: each stretch at its own rate
  for (const o of part.old) { const w = Math.max(done, Math.min(weeks, weeksBy(term, o.to))); sum += rate(o) * (w - done); done = w; }
  return Math.round((sum + rate(part) * (weeks - done)) * (part.count || 1));
}

// Counts for every part (hardware and software labs are separate parts) and for the course as a whole.
export function attendance(course, log, weeks, rules = DEFAULT_RULES, ended = false, term = null) {
  const late = course.late ?? rules.late;
  const parts = course.parts.map(part => {
    const own = log.filter(r => r.course === course.id && r.part === part.id);
    let held = part.base?.held || 0, attended = part.base?.attended || 0, cancelled = 0, extra = 0, lates = 0, turns = 0;
    for (const r of own) {
      const n = r.count || 1;
      if (r.status === 'cancelled') { if (r.turn) turns += n; else cancelled += n; continue; } // neither held nor missed
      held += n; attended += n * worth(r.status, late);
      if (r.status === 'late') lates += n;
      if (r.extra) extra += n;
    }
    const total = Math.max(held, planned(part, weeks, term) - cancelled - turns + extra);
    return { id: part.id, name: part.name, held, attended, cancelled, turns, lates, total, left: ended ? 0 : total - held };
  });
  const sum = k => parts.reduce((s, p) => s + p[k], 0);
  const all = { held: sum('held'), attended: sum('attended'), cancelled: sum('cancelled'), turns: sum('turns'), lates: sum('lates'), total: sum('total'), left: sum('left') };
  return { parts, ...all, ...outlook(all, rules) };
}

export function outlook({ held, attended, left }, rules) {
  const barred = rules.barred, full = rules.scale === 'table' ? 95 : rules.full;
  const best = pct(attended + left, held + left);
  const missSafe = canMiss(attended, held, left, barred), missFull = canMiss(attended, held, left, full);
  let state = 'safe';
  if (held + left === 0) state = 'none';
  else if (missSafe < 0) state = 'barred';
  else if (held && !meets(attended, held, barred)) state = 'below';
  else if (held && (missSafe <= 1 && left > 0)) state = 'edge';
  else if (!held) state = 'none';
  return { now: pct(attended, held), best, worst: pct(attended, held + left), missSafe, missFull, state, recover: toRecover(attended, held, left, barred), shareNow: attShare(attended, held, rules), shareBest: attShare(attended + left, held + left, rules) };
}

// ---- Marks ------------------------------------------------------------------
// A component is part of the 100: { id, name, weight, kind: 'att' | 'items' | 'exam', plan, best, items: [{ name, got, of, worth }] }
const has = i => i && i.got !== '' && i.got != null && Number(i.of) > 0;
const ratio = i => Math.min(1, Math.max(0, Number(i.got) / Number(i.of))); // more than full marks is a slip, and counts as full
export const tooHigh = i => has(i) && Number(i.got) > Number(i.of);

export function component(c) {
  if (c.kind === 'exam') return has(c) ? { earned: ratio(c) * c.weight, open: 0 } : { earned: 0, open: c.weight };
  const items = (c.items || []).filter(has);
  const slots = Math.max(c.plan || 1, (c.items || []).length);
  if (c.best && c.best < slots) { // best few count: every counted place carries the same weight
    const each = c.weight / c.best, top = items.map(ratio).sort((a, b) => b - a).slice(0, c.best);
    return { earned: top.reduce((s, r) => s + r * each, 0), open: Math.max(0, c.best - top.length) * each, ceiling: bestCeiling(items, slots, c.best, each) };
  }
  // Items may carry their own worth out of the 100. The rest of the weight is shared evenly.
  const fixed = (c.items || []).filter(i => Number(i.worth) > 0), used = Math.min(c.weight, fixed.reduce((s, i) => s + Number(i.worth), 0));
  const shared = slots - fixed.length, each = shared > 0 ? (c.weight - used) / shared : 0;
  const scale = used && !shared ? c.weight / fixed.reduce((s, i) => s + Number(i.worth), 0) : 1;
  let earned = 0, done = 0;
  for (const i of items) { const w = Number(i.worth) > 0 ? Number(i.worth) * scale : each; earned += ratio(i) * w; done += w; }
  return { earned, open: Math.max(0, c.weight - done) };
}
const bestCeiling = (items, slots, best, each) => [...items.map(ratio), ...Array(Math.max(0, slots - items.length)).fill(1)].sort((a, b) => b - a).slice(0, best).reduce((s, r) => s + r * each, 0);

// Where a course stands out of 100. `share` is the part of the attendance marks to count on.
export function standing(course, share = 1) {
  let earned = 0, open = 0, ceiling = 0, done = 0; const rows = [];
  for (const c of course.scheme) {
    const r = c.kind === 'att' ? { earned: share * c.weight, open: 0 } : component(c);
    earned += r.earned; open += r.open; ceiling += r.ceiling ?? r.earned + r.open;
    if (c.kind !== 'att') done += c.weight - r.open;
    rows.push({ id: c.id, name: c.name, kind: c.kind, weight: c.weight, earned: r.earned, open: r.open });
  }
  return { rows, earned, open, done, ceiling: Math.min(100, ceiling) };
}

// For each grade: the average needed across everything still to come, or that it is certain or out of reach.
export function needs(s) {
  return GRADES.filter(([g]) => g !== 'F').map(([grade, min, point]) => {
    const short = min - GRACE - s.earned;
    if (short <= EPS) return { grade, min, point, state: 'done', marks: 0, percent: 0 };
    if (short > s.ceiling - s.earned + EPS || !s.open) return { grade, min, point, state: 'out', marks: short, percent: null };
    if (short > s.open + EPS) return { grade, min, point, state: 'swap', marks: short, percent: null }; // only if a later quiz also takes a lower one's place
    return { grade, min, point, state: 'open', marks: short, percent: short / s.open * 100 };
  });
}

// The total if the work still to come goes like the work already marked.
export function projected(s, assume = null) {
  const written = s.rows.filter(r => r.kind !== 'att').reduce((t, r) => t + r.earned, 0);
  const rate = assume ?? (s.done > EPS ? Math.min(1, written / s.done) : null);
  if (rate == null) return null;
  return Math.min(s.ceiling, s.earned + s.open * rate);
}

// A total for showing: cut, not rounded, so 79.06 never reads as 79.1 beside an A.
export const cut = n => Math.floor(n * 10 + 1e-6) / 10;

// ---- GPA --------------------------------------------------------------------
export function gpa(list) { // [{ credit, point }]
  const credits = list.reduce((s, c) => s + c.credit, 0);
  return { credits, gpa: credits ? list.reduce((s, c) => s + c.credit * c.point, 0) / credits : null };
}
export const semesterGpa = sem => sem.courses?.length ? gpa(sem.courses.filter(c => c.grade in POINTS).map(c => ({ credit: Number(c.credit), point: POINTS[c.grade] }))) : { credits: Number(sem.credits) || 0, gpa: sem.gpa === '' || sem.gpa == null ? null : Number(sem.gpa) };
export function cgpa(sems) { return gpa(sems.map(semesterGpa).filter(s => s.gpa != null && s.credits > 0).map(s => ({ credit: s.credits, point: s.gpa }))); }
// Average needed over `next` credits to finish on `target`.
export function neededGpa(target, done, next) {
  if (!next) return null;
  return (target * (done.credits + next) - (done.gpa ?? 0) * done.credits) / next;
}
export const standingClass = g => g >= 3.75 - EPS ? 'First Class with Honours' : g >= 3 - EPS ? 'First Class' : g >= 2 - EPS ? 'Second Class' : 'Below the 2.00 pass mark';

// ---- Starting values --------------------------------------------------------
// The 10 / 30 / 30 / 30 split is in the 2026 EEE and CSE curricula; the others are earlier IUT rules.
export const SCHEMES = {
  now: { name: '10 / 30 / 30 / 30', note: 'EEE and CSE curricula, 2026', parts: [10, 30, 30, 30], plan: 4 },
  guide25: { name: '0 / 20 / 40 / 40', note: 'Students’ Guide 2024–25, no marks for attendance', parts: [0, 20, 40, 40], plan: 4 },
  old: { name: '10 / 15 / 25 / 50', note: 'Before the change, best three of four quizzes', parts: [10, 15, 25, 50], plan: 4, best: 3 },
};
export function theoryScheme(key = 'now') {
  const { parts: [a, q, m, f], plan, best = 0 } = SCHEMES[key];
  return [...(a ? [{ id: 'att', name: 'Attendance', kind: 'att', weight: a }] : []), { id: 'quiz', name: 'Quizzes and assignments', kind: 'items', weight: q, plan, best, items: [] }, { id: 'mid', name: 'Mid-semester exam', kind: 'exam', weight: m, got: '', of: m }, { id: 'final', name: 'Semester final exam', kind: 'exam', weight: f, got: '', of: f }];
}
export const labScheme = () => [{ id: 'att', name: 'Attendance', kind: 'att', weight: 10 }, { id: 'work', name: 'Lab work and reports', kind: 'items', weight: 50, plan: 1, best: 0, items: [] }, { id: 'final', name: 'Lab final, quiz or viva', kind: 'exam', weight: 40, got: '', of: 40 }];
export const projectScheme = () => [{ id: 'work', name: 'Continuous assessment', kind: 'items', weight: 50, plan: 1, best: 0, items: [] }, { id: 'final', name: 'Defence or final report', kind: 'exam', weight: 50, got: '', of: 50 }];

// How often each kind of course usually meets, from the student survey of December 2026.
export function usualMeetings(type, credit) {
  if (type === 'project') return { perWeek: 0, every: 1 };
  if (type === 'lab') return { perWeek: 1, every: credit < 1 ? 2 : 1 };
  return { perWeek: credit >= 3 ? 2 : 1, every: 1 };
}
