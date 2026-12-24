import test from 'node:test';
import assert from 'node:assert/strict';
import { merge, applySection, sectionExtras, codeKey } from '../src/merge.js';
import { TERMS, keyOf } from '../src/calendar.js';
import { clean, newCourse } from '../src/store.js';
const make = (more = {}) => clean({ profile: { dept: 'EEE', semester: 3 }, term: TERMS[0], since: TERMS[0].start, courses: [newCourse('theory', 3, { id: 'th', code: 'EEE 4301', parts: [{ id: 'main', perWeek: 2, days: [1, 3] }] }), newCourse('lab', .75, { id: 'lab', code: 'EEE 4302', parts: [{ id: 'main', perWeek: 1, every: 2, phase: 0, days: [2] }] })], log: [], ...more });
const rec = (date, status, course = 'th') => ({ id: keyOf(date, course, 'main'), date, course, part: 'main', status, count: 1 });
const copy = x => structuredClone(x);
test('marks made on two phones are both kept', () => {
  const base = make(), a = copy(base), b = copy(base); a.log.push(rec('2026-12-28', 'present')); b.log.push(rec('2026-12-30', 'absent')); b.target = 3.75;
  const m = merge(base, a, b); assert.deepEqual(m.log.map(r => r.status).sort(), ['absent', 'present']); assert.equal(m.target, 3.75); assert.deepEqual(clean(copy(m)), m);
});
test('a deletion is respected, an edit beats a deletion, and this device wins a clash', () => {
  const base = make({ log: [rec('2026-12-28', 'present'), rec('2026-12-30', 'present'), rec('2027-01-04', 'present')] }), a = copy(base), b = copy(base);
  a.log.splice(0, 1); a.log.splice(0, 1); b.log[1].status = 'absent'; a.log[0].status = 'late'; b.log[2].status = 'absent';
  const m = merge(base, a, b); assert.deepEqual(m.log.map(r => [r.date, r.status]).sort(), [['2026-12-30', 'absent'], ['2027-01-04', 'late']]);
});
test('a course deleted on one phone takes its new marks with it; first sync without a base loses nothing', () => {
  const base = make(), a = copy(base), b = copy(base); a.courses.shift(); b.log.push(rec('2026-12-28', 'present')); assert.equal(merge(base, a, b).log.length, 0);
  const x = make(), y = make({ log: [rec('2026-12-28', 'present')] }); assert.equal(merge(null, x, y).log.length, 1); assert.equal(merge(null, null, y), y);
});
test('a class the CR calls off is marked not held, unless the student has marked it, and can be taken back', () => {
  const s = make({ log: [rec('2026-12-30', 'present')] }), notes = [{ id: 'a', date: '2026-12-28', course: 'eee4301', part: '', kind: 'off' }, { id: 'b', date: '2026-12-30', course: 'eee4301', part: '', kind: 'off' }, { id: 'c', date: '2027-01-05', course: 'eee4302', part: '', kind: 'off' }, { id: 'd', date: '2026-12-28', course: 'none', kind: 'off' }];
  applySection(s, notes); assert.deepEqual(s.log.map(r => [r.date, r.status, r.by]), [['2026-12-30', 'present', undefined], ['2026-12-28', 'cancelled', 'cr']]);
  assert.deepEqual(clean(copy(s)).log, s.log, 'a backup keeps who marked it'); applySection(s, notes); assert.equal(s.log.length, 2); applySection(s, []); assert.equal(s.log.length, 1);
});
test('an extra class from the CR waits for the student to answer it', () => {
  const s = make(), notes = [{ id: 'x1', date: '2027-01-02', course: 'eee4301', part: '', kind: 'extra' }], [e] = sectionExtras(s, notes, '2027-01-02');
  assert.equal(e.course.id, 'th'); assert.equal(sectionExtras(s, notes, '2027-01-03').length, 0); s.log.push({ id: e.id, date: e.date, course: 'th', part: 'main', status: 'present', count: 1, extra: true }); assert.equal(sectionExtras(s, notes).length, 0);
  assert.equal(codeKey({ code: 'Math-4321 ' }), 'math4321');
});
