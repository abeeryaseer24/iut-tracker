import test from 'node:test';
import assert from 'node:assert/strict';
import * as K from '../src/calendar.js';
import { attendance, planned } from '../src/calc.js';
import { clean, newCourse } from '../src/store.js';
import { applySection, codeKey } from '../src/merge.js';

const term = K.TERMS[0];
const theory = (more = {}) => newCourse('theory', 3, { id: 'th', code: 'EEE 4301', parts: [{ id: 'main', perWeek: 2, days: [1], double: [1], times: { 1: '08:00' }, second: { 1: '10:00' }, ...more }] });
const lab = (more = {}) => newCourse('lab', .75, { id: 'lab', code: 'EEE 4302', parts: [{ id: 'main', perWeek: 1, every: 2, phase: 1, days: [2], ...more }] });
const make = (courses, log = []) => clean({ profile: { dept: 'EEE', semester: 3 }, term, since: term.start, courses, log });
const mark = (id, date, course, status, more) => ({ id, date, course, part: 'main', status, count: 1, ...more });

test('two classes on one day are two marks with their own times', () => {
  const s = make([theory()]), day = K.scheduleOn(s, '2026-11-02'); assert.deepEqual(day.map(x => [x.id, x.time]), [['2026-11-02/th/main', '08:00'], ['2026-11-02/th/main~2', '10:00']]);
  s.log.push(mark(day[0].id, '2026-11-02', 'th', 'present'), mark(day[1].id, '2026-11-02', 'th', 'absent')); const a = attendance(clean(JSON.parse(JSON.stringify(s))).courses[0], s.log, 14);
  assert.deepEqual([a.held, a.attended, a.total], [2, 1, 28]); assert.equal(K.unmarked(s, '2026-11-03').filter(u => u.date === '2026-11-02').length, 0); assert.equal(K.strays(s, s.courses[0], '2026-12-30').length, 0);
  assert.equal(K.timeOff(s, '2026-11-09', '2026-11-09')[0].miss, 2);
});
test('a second class without its day is dropped, and a mark on it can move once there is only one', () => {
  assert.equal(theory({ days: [2] }).parts[0].double, undefined);
  const s = make([theory({ double: [], days: [1, 3] })], [mark('2026-11-02/th/main', '2026-11-02', 'th', 'present'), mark('2026-11-02/th/main~2', '2026-11-02', 'th', 'absent')]); assert.deepEqual(K.strays(s, s.courses[0], '2026-12-30').map(m => m.to.id), ['2026-11-04/th/main']);
});
test('the CR can call off just the second class', () => {
  const s = make([theory()]); applySection(s, [{ id: 'n', date: '2026-11-02', course: codeKey(s.courses[0]), part: '', kind: 'off', slot: 2 }]); assert.deepEqual(s.log.map(r => r.id), ['2026-11-02/th/main~2']);
});
test('not my turn is neither held nor missed, is remembered, and is not called Not held', () => {
  const s = make([lab({ every: 1 })], [mark('2026-11-03/lab/main', '2026-11-03', 'lab', 'cancelled', { turn: true }), mark('2026-11-10/lab/main', '2026-11-10', 'lab', 'present')]), a = attendance(s.courses[0], s.log, 14);
  assert.deepEqual([a.held, a.attended, a.turns, a.cancelled, a.total], [1, 1, 1, 0, 13]); assert.equal(s.log[0].turn, true);
});
test('swapping the weeks of an every-other-week lab keeps earlier weeks', () => {
  const s = make([lab()]), c = s.courses[0], on = d => K.meetsOn(c.parts[0], term, d), was = ['2026-10-27', '2026-11-03', '2026-11-10'].map(on); assert.equal(on('2026-11-24'), true);
  K.swapWeeks(c, c.parts[0], term, '2026-11-24'); assert.deepEqual(['2026-10-27', '2026-11-03', '2026-11-10'].map(on), was); assert.deepEqual(['2026-11-24', '2026-12-01', '2026-12-08'].map(on), [false, true, false]);
});
test('a weekly lab that is really every other week, and its total', () => {
  const s = make([lab({ every: 1 })]), c = s.courses[0], on = d => K.meetsOn(c.parts[0], term, d); K.swapWeeks(c, c.parts[0], term, '2026-11-24');
  assert.deepEqual(['2026-11-17', '2026-11-24', '2026-12-01', '2026-12-08'].map(on), [true, false, true, false]); assert.equal(planned(c.parts[0], 14, term), 9); // four weekly, then ten weeks at half
});
test('hardware and software swap together', () => {
  const s = make([newCourse('lab', .75, { id: 'lab', parts: [{ id: 'main', name: 'Hardware', perWeek: 1, every: 2, phase: 1, days: [2] }, { id: 'sw', name: 'Software', perWeek: 1, every: 2, phase: 0, days: [1] }] })]), c = s.courses[0];
  K.swapWeeks(c, c.parts[0], term, '2026-11-24'); assert.deepEqual(['2026-11-23', '2026-11-24', '2026-11-30', '2026-12-01'].map(d => K.scheduleOn(s, d).map(x => x.part.name).join()), ['Software', '', '', 'Hardware']);
});
