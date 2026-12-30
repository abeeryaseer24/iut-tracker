import test from 'node:test';
import assert from 'node:assert/strict';
import * as K from '../src/calendar.js';
import { clean, newCourse } from '../src/store.js';
import { routineOf } from '../src/share.js';
import { takeDays } from '../src/merge.js';

const term = K.TERMS[0], copy = structuredClone;
const theory = days => newCourse('theory', 3, { id: 'th', code: 'EEE 4301', parts: [{ id: 'main', perWeek: 2, days }] });
const lab = parts => newCourse('lab', .75, { id: 'lab', code: 'EEE 4302', parts });
const make = (courses, log = []) => clean({ profile: { dept: 'EEE', semester: 3 }, term, since: term.start, courses, log });
const days = (s, from, to) => { const out = []; for (let d = from; d <= to; d = K.addDays(d, 1)) for (const x of K.scheduleOn(s, d)) out.push(d); return out; };

test('a routine that changed keeps its earlier weeks, and nothing past turns up as unmarked', () => {
  const s = make([theory([1, 3])]); for (const u of K.unmarked(s, '2027-01-03')) s.log.push({ id: u.id, date: u.date, course: 'th', part: 'main', status: 'present', count: 1 });
  const was = days(s, term.start, '2027-01-03'), before = copy(s.courses[0].parts); s.courses[0].parts[0].days = [2, 4]; K.stampParts(before, s.courses[0].parts, '2027-01-04');
  assert.deepEqual(days(s, term.start, '2027-01-03'), was); assert.deepEqual(days(s, '2027-01-04', '2027-01-10'), ['2027-01-05', '2027-01-07']); assert.equal(K.unmarked(s, '2027-01-04').length, 0);
  assert.deepEqual(clean(JSON.parse(JSON.stringify(s))).courses[0].parts[0].old, s.courses[0].parts[0].old, 'saved and read back');
});
test('changing twice keeps both earlier routines; putting it back leaves nothing', () => {
  const p = theory([1]).parts, a = copy(p); p[0].days = [2]; K.stampParts(a, p, '2026-11-16'); const b = copy(p); p[0].days = [3]; K.stampParts(b, p, '2027-01-04');
  assert.deepEqual(['2026-11-10', '2026-12-01', '2027-01-05'].map(d => K.partOn(p[0], d).days), [[1], [2], [3]]);
  p[0].days = [2]; K.stampParts(b, p, '2027-01-04'); assert.equal(p[0].old.length, 1); K.stampParts(a, p, null); assert.equal(p[0].old, undefined);
});
test('moving the date while editing does not leave the first date behind', () => {
  const p = theory([1]).parts, a = copy(p); p[0].days = [2]; K.stampParts(a, p, '2027-01-11'); K.stampParts(a, p, '2027-01-04'); assert.deepEqual(p[0].old.map(o => o.to), ['2027-01-03']);
});
test('marks made before a lab was split go to the right half', () => {
  const parts = [{ id: 'main', name: 'Hardware', perWeek: 1, every: 2, phase: 0, days: [2] }, { id: 'sw', name: 'Software', perWeek: 1, every: 2, phase: 1, days: [1] }];
  const r = (date, status) => ({ id: `${date}/lab/main`, date, course: 'lab', part: 'main', status, count: 1 });
  const s = make([lab(parts)], [r('2026-10-26', 'present'), r('2026-11-03', 'absent'), r('2026-11-09', 'present')]), moves = K.strays(s, s.courses[0], '2026-12-30');
  assert.deepEqual(moves.map(m => [m.record.date, m.to.date, m.to.part.id]), [['2026-10-26', '2026-10-26', 'sw'], ['2026-11-09', '2026-11-09', 'sw']]);
  s.log = K.moveMarks(s.log, moves); assert.deepEqual(s.log.map(x => [x.part, x.status]), [['sw', 'present'], ['main', 'absent'], ['sw', 'present']]); assert.equal(K.strays(s, s.courses[0], '2026-12-30').length, 0);
});
test('a corrected day offers to move the mark within its week, never onto one already marked, extra classes left alone', () => {
  const s = make([theory([2])], [{ id: '2026-11-02/th/main', date: '2026-11-02', course: 'th', part: 'main', status: 'present' }, { id: '2026-11-09/th/main', date: '2026-11-09', course: 'th', part: 'main', status: 'present' }, { id: '2026-11-10/th/main', date: '2026-11-10', course: 'th', part: 'main', status: 'absent' }, { id: '2026-11-19/th/x1', date: '2026-11-19', course: 'th', part: 'main', status: 'present', extra: true }]);
  assert.deepEqual(K.strays(s, s.courses[0], '2026-12-30').map(m => [m.record.date, m.to.date]), [['2026-11-02', '2026-11-03']]);
});
test('a shared routine carries only the current days, and the CR’s new days start from today', () => {
  const s = make([theory([1])]), p = s.courses[0].parts, a = copy(p); p[0].days = [2]; K.stampParts(a, p, '2027-01-04'); assert.equal(routineOf(s).courses[0].parts[0].old, undefined);
  const mine = theory([1]); takeDays(mine, theory([4]), '2027-01-04'); assert.deepEqual(['2026-12-01', '2027-01-07'].map(d => K.partOn(mine.parts[0], d).days), [[1], [4]]);
});
