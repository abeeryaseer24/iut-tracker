import test from 'node:test';
import assert from 'node:assert/strict';
import * as K from '../src/calendar.js';
import { clean, newCourse } from '../src/store.js';
import { pack, unpack } from '../src/share.js';
const [winter, summer] = K.TERMS;
test('the published semesters have 14 and 15 class weeks', () => { for (const t of K.TERMS) assert.equal(K.countWeeks(t), t.weeks, t.name); });
test('class weeks skip the mid-semester exams', () => {
  assert.equal(K.classWeek(winter, '2026-10-26'), 1); assert.equal(K.classWeek(winter, '2026-12-11'), 7); assert.equal(K.classWeek(winter, '2026-12-15'), null); assert.equal(K.classWeek(winter, '2026-12-28'), 8); assert.equal(K.classWeek(winter, '2027-02-12'), 14); assert.equal(K.classWeek(winter, '2027-02-13'), null);
  assert.equal(K.classWeek(summer, '2027-06-07'), 8);
});
test('semesters start on a Monday; holidays and exams have no classes', () => { for (const t of K.TERMS) assert.equal(K.dow(t.start), 1); assert.ok(!K.isClassDay(winter, '2026-12-16')); assert.ok(!K.isClassDay(summer, '2027-03-26')); assert.ok(K.isClassDay(winter, '2027-01-05')); });
const lab = (days, phase) => newCourse('lab', .75, { id: 'lab', parts: [{ id: 'main', perWeek: 1, every: 2, phase, days }] });
const make = courses => clean({ profile: { dept: 'EEE', semester: 3 }, term: winter, since: winter.start, courses, log: [] });
test('an alternate-week lab meets seven times, and the two halves never clash', () => {
  const dates = phase => { const s = make([lab([2], phase)]), out = []; for (let d = winter.start; d <= winter.end; d = K.addDays(d, 1)) if (K.scheduleOn(s, d).length) out.push(d); return out; };
  const a = dates(1), b = dates(0); assert.equal(a.length, 7); assert.equal(b.length, 7); assert.ok(!a.some(d => b.includes(d)));
});
test('unmarked classes: counted from the first tracked day, cleared by marking', () => {
  const s = make([newCourse('theory', 3, { id: 'th', parts: [{ id: 'main', perWeek: 2, every: 1, days: [1, 3] }] })]);
  assert.equal(K.unmarked(s, '2026-11-01').length, 2); s.log.push({ id: K.keyOf('2026-10-26', 'th', 'main') }); assert.equal(K.unmarked(s, '2026-11-01').length, 1);
  s.since = '2026-12-28'; assert.equal(K.unmarked(s, '2026-12-24').length, 0); assert.equal(K.unmarked(s, '2026-12-30').length, 2);
});
test('choosing between two dates sets the right half', () => { const [x, y] = K.nextPair(winter, 2, '2026-12-24'); assert.equal(x.date, '2026-12-29'); assert.equal(y.date, '2027-01-05'); assert.notEqual(x.phase, y.phase); assert.ok(K.meetsOn({ days: [2], every: 2, phase: x.phase }, winter, x.date)); });
test('damaged or hostile data is repaired or refused', () => {
  assert.equal(clean(null), null); assert.equal(clean({ profile: { dept: '__proto__' } }), null); assert.equal(clean({ profile: { dept: 'toString' } }), null);
  const s = clean({ profile: { dept: 'CSE', semester: 99, name: { x: 1 } }, courses: [{ credit: 'x', parts: [{ days: [9, 1, '2'], base: { held: 5, attended: 50 } }] }, null, 4], log: [{ id: 'a', date: '2026-02-31', status: 'present' }], rules: { full: 80, zero: 90 }, past: [{ gpa: 9 }] });
  assert.equal(s.profile.semester, 8); assert.equal(s.courses.length, 1); assert.deepEqual(s.courses[0].parts[0].days, [1]); assert.equal(s.courses[0].parts[0].base.attended, 5); assert.equal(s.log.length, 0); assert.ok(s.rules.zero < s.rules.full); assert.equal(s.past[0].gpa, 4);
  assert.deepEqual(clean(JSON.parse(JSON.stringify(s))), s, 'cleaning twice changes nothing');
});
test('a shared routine carries the timetable and leaves marks and attendance out', async () => {
  const s = make([newCourse('theory', 3, { id: 'th', code: 'EEE 4301', title: 'Power', parts: [{ id: 'main', perWeek: 2, days: [1, 3], base: { held: 9, attended: 8 } }], expect: 'A' })]);
  s.profile.name = 'Private Person'; s.courses[0].scheme[1].items = [{ name: 'Quiz 1', got: 3, of: 20, worth: '' }]; s.courses[0].scheme[2].got = 11;
  const code = await pack(s), back = await unpack(code), flat = JSON.stringify(back);
  assert.ok(!/Private|Quiz 1/.test(flat)); assert.equal(back.courses[0].parts[0].base, undefined); assert.equal(back.courses[0].expect, undefined); assert.equal(back.courses[0].scheme[2].got, ''); assert.deepEqual(back.courses[0].parts[0].days, [1, 3]); assert.match(code, /^[\w-]+$/);
  await assert.rejects(unpack('0bm90IGpzb24')); await assert.rejects(unpack('1zzzz'));
});
test('the reminder file repeats on class days until classes end', () => { const f = K.reminderFile(make([newCourse('theory', 3, { parts: [{ id: 'main', days: [1, 3] }] })])); assert.match(f, /BYDAY=MO,WE;UNTIL=20270212/); assert.ok(f.includes('\r\nBEGIN:VALARM')); });
const two = extra => make([newCourse('theory', 3, { id: 'th', code: 'EEE 4301', parts: [{ id: 'main', perWeek: 2, days: [1, 3], ...extra }] }), newCourse('lab', .75, { id: 'lab', parts: [{ id: 'main', perWeek: 1, every: 2, phase: 0, days: [1], count: 2, times: { 1: '08:00' }, room: ' 304 ' }] })]);
test('time off counts attendances on the routine, skipping exams, holidays and marked classes', () => {
  const s = two(), n = (a, b) => K.timeOff(s, a, b).map(r => r.miss);
  assert.deepEqual(n('2026-12-28', '2026-12-30'), [2, 2]); assert.deepEqual(n('2027-01-04', '2027-01-04'), [1, 0]); assert.deepEqual(n('2026-12-14', '2026-12-25'), [0, 0]);
  s.log.push({ id: K.keyOf('2026-12-28', 'th', 'main') }); assert.deepEqual(n('2026-12-28', '2026-12-30'), [1, 2]);
});
test('a day is listed by start time, untimed classes last', () => { const s = two(); assert.deepEqual(K.scheduleOn(s, '2026-12-28').map(x => [x.course.id, x.time]), [['lab', '08:00'], ['th', '']]); assert.equal(s.courses[1].parts[0].room, '304'); assert.equal(K.clock('00:05'), '12:05 am'); assert.equal(K.clock('14:30'), '2:30 pm'); });
test('the next class day skips the exam break and ends with the semester', () => { const s = two(); assert.equal(K.nextClasses(s, '2026-12-12').date, '2026-12-28'); assert.equal(K.nextClasses(s, '2026-01-01').date, winter.start); assert.equal(K.nextClasses(s, '2027-02-12'), null); });
test('class times that make no sense are dropped, good ones are shared', async () => { const s = two({ times: { 1: '25:00', 3: '10:15', x: '09:00' } }); assert.deepEqual(s.courses[0].parts[0].times, { 3: '10:15' }); assert.deepEqual((await unpack(await pack(s))).courses[0].parts[0].times, { 3: '10:15' }); });
test('deadlines survive a backup, bad ones do not, and are not shared', async () => {
  const s = clean({ ...two(), tasks: [{ id: 'q', date: '2027-01-05', kind: 'Quiz', title: 'Private; note, 2', course: 'th' }, { date: 'soon' }, { id: 'z', date: '2027-01-06', kind: 'Hack', course: 'gone' }] });
  assert.equal(s.tasks.length, 2); assert.equal(s.tasks[1].kind, 'Other'); assert.equal(s.tasks[1].course, ''); assert.deepEqual(clean(JSON.parse(JSON.stringify(s))), s); assert.ok(!JSON.stringify(await unpack(await pack(s))).includes('Private'));
  const f = K.taskFile([{ ...s.tasks[0], name: s.tasks[0].title }]); assert.match(f, /DTSTART;VALUE=DATE:20270105\r\nDTEND;VALUE=DATE:20270106\r\nSUMMARY:Private\\; note\\, 2/);
});
