// Bringing two copies of the same record together, and laying the CR's section notes over a student's own record.
// Nothing here touches the network or the page, so all of it can be tested.
import { keyOf, scheduleOn, stampParts } from './calendar.js';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// Three-way: `base` is what both copies last agreed on. A change on one side wins; if both changed, `mine` wins.
const pick = (base, mine, theirs) => same(mine, base) ? theirs : mine;
function lists(base = [], mine = [], theirs = []) {
  const at = l => new Map(l.map(x => [x.id, x])), b = at(base), m = at(mine), t = at(theirs), out = [];
  for (const id of new Set([...m.keys(), ...t.keys()])) {
    const B = b.get(id), M = m.get(id), T = t.get(id);
    if (M && T) out.push(pick(B, M, T));
    else if (!B) out.push(M || T); // added on one side
    else if (!same(M || T, B)) out.push(M || T); // deleted on one side but edited on the other: keep the edit
  }
  return out;
}
export function merge(base, mine, theirs) {
  if (!mine) return theirs; if (!theirs) return mine;
  const b = base || {}, out = {};
  for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) out[k] = ['courses', 'log', 'tasks', 'past'].includes(k) ? lists(b[k], mine[k], theirs[k]) : pick(b[k], mine[k], theirs[k]);
  const known = new Set(out.courses.map(c => c.id)); out.log = out.log.filter(r => known.has(r.course));
  return out;
}

// ---- Section ----------------------------------------------------------------
// The CR's notes name a course by its code, so they fit students who set their courses up themselves.
export const codeKey = c => (c.code || c.title || '').toLowerCase().replace(/[^a-z0-9]/g, '');
export const findCourse = (state, key) => state.courses.find(c => codeKey(c) === key) || null;
const partOf = (course, name) => course.parts.find(p => (p.name || '') === (name || '')) || (course.parts.length === 1 ? course.parts[0] : null);

// notes: [{ id, date, course: codeKey, part: name, kind: 'off' | 'extra', count }]
export function applySection(state, notes) {
  const offs = new Set(), mine = new Map(state.log.map(r => [r.id, r]));
  for (const n of notes) {
    if (n.kind !== 'off') continue;
    const course = findCourse(state, n.course), part = course && partOf(course, n.part); if (!part) continue;
    const id = keyOf(n.date, course.id, part.id, n.slot); if (!scheduleOn(state, n.date).some(s => s.id === id)) continue; // the other half of the section
    offs.add(id);
    if (!mine.has(id)) state.log.push({ id, date: n.date, course: course.id, part: part.id, status: 'cancelled', count: part.count || 1, by: 'cr' });
  }
  state.log = state.log.filter(r => r.by !== 'cr' || offs.has(r.id)); // the CR took it back
  return state;
}
// Extra classes the CR has added that the student has not answered yet, for one date or for all.
export function sectionExtras(state, notes, date = null) {
  const known = new Set(state.log.map(r => r.id)), out = [];
  for (const n of notes) {
    if (n.kind !== 'extra' || (date && n.date !== date)) continue;
    const course = findCourse(state, n.course), part = course && partOf(course, n.part), id = course && `${n.date}/${course.id}/s${n.id}`;
    if (part && !known.has(id)) out.push({ course, part, id, date: n.date, count: n.count || 1 });
  }
  return out;
}
// Takes class days, times and rooms from the CR's copy of a course. The student's own counts stay, and so do the weeks before `from`.
export function takeDays(mine, theirs, from = null) {
  const before = structuredClone(mine.parts); copyDays(mine, theirs); stampParts(before, mine.parts, before.some(p => p.days.length) ? from : null);
}
function copyDays(mine, theirs) {
  if (theirs.parts.length > 1 && mine.parts.length === 1) { // the CR has it as two labs
    const [first, ...rest] = theirs.parts, { id, base } = mine.parts[0], { base: _, old: __, ...days } = first;
    mine.parts = [{ ...days, id, ...(base && { base }) }, ...rest.map(({ base: _, old: __, ...p }, i) => ({ ...p, id: p.id === id ? `p${i + 2}` : p.id }))]; return;
  }
  for (const p of theirs.parts) {
    const q = mine.parts.find(x => (x.name || '') === (p.name || '')) || (mine.parts.length === 1 && theirs.parts.length === 1 && mine.parts[0]); if (!q) continue;
    for (const k of ['days', 'perWeek', 'every', 'phase', 'count', 'times', 'room', 'double', 'second']) if (p[k] === undefined) delete q[k]; else q[k] = structuredClone(p[k]);
  }
}
