// Shared between pages: the current state, moving around, and the marking actions.
import { state, save, snapshot, restore, markOf, asMark, remark } from './store.js';
import { attendance, standing, projected, gradeOf, POINTS } from './calc.js';
import { keyOf, partIn, today } from './calendar.js';
import { toast } from './ui.js';

let draw = () => {};
export const onDraw = fn => { draw = fn; };
export const refresh = () => draw();
export const go = path => { if (location.hash === `#/${path}`) draw(true); else location.hash = `#/${path}`; };
export const ended = () => today() > state.term.end;

// Change something, save, redraw, and offer to undo it.
export function act(message, change) {
  const before = snapshot(); if (change() === false) return;
  save(); refresh();
  if (message) toast(message, () => { restore(before); refresh(); });
}
export const att = course => attendance(course, state.log, state.term.weeks, state.rules, ended(), state.term);

export function setMark(date, course, part, status, id = keyOf(date, course.id, part.id)) {
  const old = state.log.find(r => r.id === id);
  act(null, () => {
    if (old) delete old.by;
    if (old && (!status || markOf(old) === status)) state.log.splice(state.log.indexOf(old), 1);
    else if (old) remark(old, status);
    else state.log.push({ id, date, course: course.id, part: part.id, ...asMark(status), count: part.count || 1, ...(partIn(id) !== part.id && { extra: true }) });
  });
}

// Attendance for the forecast: what the student has now, or what they get by attending everything left.
export const shareFor = (a, best) => best || !a.held ? a.shareBest : a.shareNow;
export function forecast(course) {
  const a = att(course), s = standing(course, shareFor(a)), total = projected(s);
  const auto = total == null ? null : gradeOf(total), grade = course.expect || auto;
  return { a, s, total, auto, grade, point: grade ? POINTS[grade] : null };
}
export const daysSinceBackup = () => state.saved ? Math.floor((Date.now() - state.saved) / 864e5) : null;
