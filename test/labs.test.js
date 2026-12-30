import test from 'node:test';
import assert from 'node:assert/strict';
import * as K from '../src/calendar.js';
import { attendance, planned } from '../src/calc.js';
import { clean, newCourse } from '../src/store.js';
import { takeDays } from '../src/merge.js';

const term = K.TERMS[0];
const lab = parts => newCourse('lab', .75, { id: 'lab', code: 'EEE 4302', parts });
const turns = [{ id: 'main', name: 'Hardware', perWeek: 1, every: 2, phase: 0, days: [2] }, { id: 'sw', name: 'Software', perWeek: 1, every: 2, phase: 1, days: [1] }];
const make = (parts, log = []) => clean({ profile: { dept: 'EEE', semester: 3 }, term, since: term.start, courses: [lab(parts)], log });

test('software on Monday one week, hardware on Tuesday the next, all semester', () => {
  const s = make(turns), seen = [];
  for (let d = term.start; d <= term.end; d = K.addDays(d, 1)) for (const x of K.scheduleOn(s, d)) seen.push([K.classWeek(term, d), x.part.name, K.dow(d)]);
  assert.ok(seen.length >= 12); assert.equal(new Set(seen.map(x => x[0])).size, seen.length, 'never two in one week');
  for (const [week, name, day] of seen) assert.deepEqual([name, day], week % 2 ? ['Software', 1] : ['Hardware', 2]);
});
test('two labs taking turns add up to one a week', () => {
  for (const weeks of [14, 15, 16]) assert.equal(turns.reduce((n, p) => n + planned(p, weeks), 0), weeks);
});
test('each part keeps its own count and the course uses both', () => {
  const s = make(turns, [{ id: '2026-10-26/lab/sw', date: '2026-10-26', course: 'lab', part: 'sw', status: 'present' }, { id: '2026-11-03/lab/main', date: '2026-11-03', course: 'lab', part: 'main', status: 'absent' }]);
  const a = attendance(s.courses[0], s.log, 14); assert.deepEqual([a.held, a.attended, a.total], [2, 1, 14]); assert.deepEqual(a.parts.map(p => [p.held, p.attended]), [[1, 0], [1, 1]]);
});
test('joining two labs into one keeps the marks of both', () => {
  const s = make([{ id: 'main', perWeek: 1, every: 2, days: [2] }], [{ id: 'a/lab/sw', date: '2026-10-26', course: 'lab', part: 'sw', status: 'present' }, { id: 'b/gone/main', date: '2026-10-26', course: 'gone', part: 'main', status: 'present' }]);
  assert.equal(s.log.length, 1); assert.equal(s.log[0].part, 'main');
});
test('the week on offer skips exam weeks, and at a weekend is the one ahead', () => {
  assert.deepEqual(K.weekAhead(term, '2026-12-30'), { monday: '2026-12-28', phase: K.classWeek(term, '2026-12-30') % 2, now: true });
  assert.equal(K.weekAhead(term, '2026-12-16').monday, '2026-12-28'); assert.equal(K.weekAhead(term, '2027-01-02').monday, '2027-01-04'); assert.equal(K.weekAhead(term, '2027-03-01'), null);
});
test('a split lab in the CR\'s routine reaches a student who has it as one, and their counts stay', () => {
  const mine = lab([{ id: 'main', perWeek: 1, every: 2, base: { held: 4, attended: 3 } }]); takeDays(mine, lab(turns));
  assert.deepEqual(mine.parts.map(p => [p.id, p.name, p.days, p.phase]), [['main', 'Hardware', [2], 0], ['sw', 'Software', [1], 1]]); assert.deepEqual(mine.parts[0].base, { held: 4, attended: 3 });
  const swapped = lab([{ ...turns[0], phase: 1, days: [4] }, { ...turns[1], phase: 0, days: [3] }]); takeDays(swapped, lab(turns)); assert.deepEqual(swapped.parts.map(p => [p.days, p.phase]), [[[2], 0], [[1], 1]]);
});
