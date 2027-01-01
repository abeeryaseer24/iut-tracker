// Everything is kept in this browser. `clean` rebuilds any data that comes from outside (a backup, a shared
// link, an older version) field by field, so nothing unexpected gets in.
import { theoryScheme, labScheme, projectScheme, usualMeetings, DEFAULT_RULES, POINTS } from './calc.js';
import { suggestTerm, validDate, today } from './calendar.js';

export const KEY = 'iut-tracker', SLOT = 'iut-tracker-slot';
// Which of the device's records is open. A tab left on another one must never write over it.
const slotNow = () => { try { return localStorage.getItem(SLOT) || 'main'; } catch { return 'main'; } };
export const slot = slotNow();
export let frozen = false;
export const freeze = () => { frozen = true; };
export const uid = () => Math.random().toString(36).slice(2, 9);
export const DEPTS = {
  EEE: { name: 'Electrical and Electronic Engineering', title: 'Department of Electrical and Electronic Engineering' },
  ME: { name: 'Mechanical Engineering', title: 'Department of Mechanical and Production Engineering' },
  IPE: { name: 'Industrial and Production Engineering', title: 'Department of Mechanical and Production Engineering' },
  CSE: { name: 'Computer Science and Engineering', title: 'Department of Computer Science and Engineering' },
  SWE: { name: 'Software Engineering', title: 'Department of Computer Science and Engineering' },
  CEE: { name: 'Civil and Environmental Engineering', title: 'Department of Civil and Environmental Engineering' },
  BTM: { name: 'Business and Technology Management', title: 'Department of Business and Technology Management' },
  TVE: { name: 'Technical and Vocational Education', title: 'Department of Technical and Vocational Education' },
};

// The technical education degree runs three years and is taken with one engineering department.
export const semestersOf = dept => dept === 'TVE' ? 6 : 8;
export const SPECS = [['ME', 'Mechanical'], ['EEE', 'Electrical'], ['CSE', 'Computer']];
export const cleanSpec = (dept, spec) => dept === 'TVE' && SPECS.some(([k]) => k === spec) ? { spec } : {};
export const isDept = d => typeof d === 'string' && Object.hasOwn(DEPTS, d);
const isGrade = g => typeof g === 'string' && Object.hasOwn(POINTS, g);
const num = (v, lo, hi, or) => { const n = typeof v === 'string' && v.trim() === '' ? NaN : Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : or; };
const int = (v, lo, hi, or) => { const n = num(v, lo, hi, or); return typeof n === 'number' ? Math.round(n) : n; };
const text = (v, max = 90) => typeof v === 'string' ? v.slice(0, max) : typeof v === 'number' ? String(v) : '';
const mark = v => { const n = num(v, 0, 1000, ''); return n; };
const id = v => /^[\w-]{1,24}$/.test(v) ? v : uid();
const list = (v, max = 60) => Array.isArray(v) ? v.slice(0, max).filter(x => x && typeof x === 'object') : [];

export const TASKS = ['Quiz', 'Assignment', 'Lab report', 'Presentation', 'Viva', 'Mid-semester exam', 'Semester final exam', 'Other'];
export const validTime = t => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const timesOf = (p, k = 'times') => Object.fromEntries([0, 1, 2, 3, 4, 5, 6].filter(d => validTime(p[k]?.[d])).map(d => [d, p[k][d]]));
const twiceOf = p => { const days = daysOf(p), double = daysOf({ days: p.double }).filter(d => days.includes(d)), second = Object.fromEntries(Object.entries(timesOf(p, 'second')).filter(([d]) => double.includes(Number(d)))); return { ...(double.length && { double }), ...(Object.keys(second).length && { second }) }; };
const daysOf = p => Array.isArray(p.days) ? [...new Set(p.days.filter(d => Number.isInteger(d) && d >= 0 && d <= 6))] : [];
export function cleanPart(p = {}) {
  const times = timesOf(p), old = list(p.old, 20).filter(o => validDate(o?.to)).sort((a, b) => a.to < b.to ? -1 : 1).map(o => ({ to: o.to, perWeek: int(o.perWeek, 0, 14, daysOf(o).length), ...twiceOf(o), days: daysOf(o), every: o.every === 2 ? 2 : 1, phase: o.phase === 0 ? 0 : 1, ...(Object.keys(timesOf(o)).length && { times: timesOf(o) }) })), room = text(p.room, 30).trim();
  const held = num(p.base?.held, 0, 300, 0);
  return { id: id(p.id), name: text(p.name, 30), perWeek: int(p.perWeek, 0, 14, 1), every: p.every === 2 ? 2 : 1, phase: p.phase === 0 ? 0 : 1, count: int(p.count, 1, 4, 1),
    days: daysOf(p), ...twiceOf(p), ...(old.length && { old }),
    ...(Object.keys(times).length && { times }), ...(room && { room }),
    ...(num(p.total, 0, 300, null) != null && { total: int(p.total, 0, 300, 0) }),
    ...(held && { base: { held, attended: num(p.base.attended, 0, held, 0) } }) };
}
function cleanComponent(c) {
  const kind = ['att', 'items', 'exam'].includes(c.kind) ? c.kind : 'exam', weight = num(c.weight, 0, 100, 0), base = { id: id(c.id), name: text(c.name, 40) || 'Marks', kind, weight };
  if (kind === 'att') return base;
  if (kind === 'exam') return { ...base, got: mark(c.got), of: num(c.of, 1, 1000, weight || 100) };
  return { ...base, plan: int(c.plan, 1, 20, 1), best: int(c.best, 0, 20, 0), items: list(c.items, 20).map(i => ({ name: text(i.name, 40), got: mark(i.got), of: mark(i.of), worth: mark(i.worth) })) };
}
export const defaultScheme = (type, key) => type === 'lab' ? labScheme() : type === 'project' ? projectScheme() : theoryScheme(key);
export function cleanCourse(c = {}) {
  const type = ['theory', 'lab', 'project'].includes(c.type) ? c.type : 'theory', parts = list(c.parts, 4).map(cleanPart), scheme = list(c.scheme, 10).map(cleanComponent);
  return { id: id(c.id), code: text(c.code, 30), title: text(c.title) || text(c.code, 30) || 'Untitled course', type, credit: num(c.credit, 0, 20, 3),
    parts: parts.length ? parts : [cleanPart({ id: 'main', ...usualMeetings(type, num(c.credit, 0, 20, 3)) })],
    scheme: scheme.length ? scheme : defaultScheme(type),
    ...(isGrade(c.expect) && { expect: c.expect }), ...(num(c.late, 0, 1, null) != null && { late: num(c.late, 0, 1, 1) }) };
}
export function cleanTerm(t) {
  if (!t || !validDate(t.start) || !validDate(t.end) || t.end < t.start) return suggestTerm(today());
  const range = r => validDate(r?.from) && validDate(r?.to) && r.from <= r.to;
  return { id: text(t.id, 30) || 'own', name: text(t.name, 50) || 'Semester', start: t.start, end: t.end, weeks: int(t.weeks, 1, 30, 14), breaks: list(t.breaks, 12).filter(range).map(b => ({ name: text(b.name, 40) || 'No classes', from: b.from, to: b.to, ...(b.exam && { exam: true }) })), finals: range(t.finals) ? { from: t.finals.from, to: t.finals.to } : null, holidays: list(t.holidays, 60).filter(h => validDate(h.date)).map(h => ({ date: h.date, name: text(h.name, 40) || 'No classes' })) };
}
export function cleanRules(r = {}) {
  const full = num(r.full, 1, 100, 95), zero = num(r.zero, 0, 99, 85);
  return { ...DEFAULT_RULES, scale: r.scale === 'table' ? 'table' : 'range', full, zero: Math.min(zero, full - 1), barred: num(r.barred, 0, 100, 85), late: num(r.late, 0, 1, 1) };
}
export const cleanPast = p => ({ id: id(p.id), name: text(p.name, 40), credits: num(p.credits, 0, 60, ''), gpa: num(p.gpa, 0, 4, ''), ...(Array.isArray(p.courses) && { courses: list(p.courses, 30).map(c => ({ code: text(c.code, 30), title: text(c.title), credit: num(c.credit, 0, 20, 0), grade: isGrade(c.grade) ? c.grade : '' })) }) });
// Marks of a lab part that no longer exists go to the course's first part, so joining two labs into one loses nothing.
export function rehome(log, courses) {
  const at = new Map(courses.map(c => [c.id, c.parts]));
  return log.filter(r => r && at.has(r.course)).map(r => at.get(r.course).some(p => p.id === r.part) ? r : { ...r, part: at.get(r.course)[0].id });
}
// "Not my turn": the lab was held, for another group. Kept as a class that does not count, with a note of why.
export const markOf = r => r.turn ? 'turn' : r.status;
export const asMark = v => v === 'turn' ? { status: 'cancelled', turn: true } : { status: v };
export const remark = (r, v) => { delete r.turn; return Object.assign(r, asMark(v)); };
export const MARKS = [['present', 'Present'], ['late', 'Late'], ['absent', 'Absent'], ['cancelled', 'Not held']];
export const marksFor = course => course.type === 'lab' ? [...MARKS, ['turn', 'Not my turn']] : MARKS;
const STATUS = ['present', 'absent', 'late', 'cancelled'];
export function clean(s) {
  if (!s || typeof s !== 'object' || !isDept(s.profile?.dept)) return null;
  const courses = list(s.courses, 40).map(cleanCourse), log = rehome(list(s.log, 5000), courses);
  const seen = new Set();
  return { v: 1, profile: { name: text(s.profile.name, 40), dept: s.profile.dept, semester: int(s.profile.semester, 1, semestersOf(s.profile.dept), 1), ...cleanSpec(s.profile.dept, s.profile.spec) }, term: cleanTerm(s.term), rules: cleanRules(s.rules), since: validDate(s.since) ? s.since : cleanTerm(s.term).start, courses,
    log: log.filter(r => validDate(r.date) && STATUS.includes(r.status) && typeof r.id === 'string' && r.id.length < 90 && !seen.has(r.id) && seen.add(r.id)).map(r => ({ id: r.id, date: r.date, course: r.course, part: r.part, status: r.status, count: int(r.count, 1, 4, 1), ...(r.extra && { extra: true }), ...(r.by === 'cr' && { by: 'cr' }), ...(r.turn === true && r.status === 'cancelled' && { turn: true }) })),
    tasks: list(s.tasks, 200).filter(t => validDate(t.date)).map(t => ({ id: id(t.id), date: t.date, kind: TASKS.includes(t.kind) ? t.kind : 'Other', title: text(t.title, 60), course: courses.some(c => c.id === t.course) ? t.course : '', done: t.done === true })),
    past: list(s.past, 12).map(cleanPast), target: num(s.target, 0, 4, ''), saved: num(s.saved, 0, 1e14, 0), ...(/^[a-z2-9]{10}$/.test(s.section) && { section: s.section }) };
}

export let state = null;
let broken = false;
export function load() {
  try { const raw = localStorage.getItem(KEY); state = raw ? clean(JSON.parse(raw)) : null; if (raw && !state) localStorage.setItem(`${KEY}-unreadable`, raw); } catch { state = null; }
  return state;
}
export const saveFailed = () => broken;
export function save() {
  if (frozen) return; if (slotNow() !== slot) { frozen = true; location.reload(); return; }
  try { if (state) localStorage.setItem(KEY, JSON.stringify(state)); else localStorage.removeItem(KEY); broken = false; } catch { broken = true; }
  dispatchEvent(new Event('saved'));
}
export function set(next) { state = next; save(); }
export const snapshot = () => JSON.stringify(state);
export function restore(text) { state = JSON.parse(text); save(); }
export const newCourse = (type, credit, more = {}) => cleanCourse({ id: uid(), type, credit, parts: [{ id: 'main', ...usualMeetings(type, credit) }], scheme: defaultScheme(type), ...more });
// Another tab or window of the app changed the data: follow it instead of overwriting it.
export const follow = fn => addEventListener('storage', e => { if (frozen) return; if (slotNow() !== slot) { frozen = true; location.reload(); } else if (e.key === KEY) { load(); fn(); } });
