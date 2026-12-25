import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/calc.js';
const near = (a, b, d = 1e-6) => assert.ok(Math.abs(a - b) < d, `${a} is not ${b}`);
const R = C.DEFAULT_RULES;

test('worked example: 17 of 20 held, 28 left', () => {
  assert.equal(C.showPct(17, 20), '85.0%');
  assert.equal(C.canMiss(17, 20, 28, 85), 4);
  assert.equal(C.canMiss(17, 20, 28, 95), -1);
});
test('canMiss is exactly the largest safe number, checked by brute force', () => {
  for (let h = 0; h <= 30; h++) for (let a = 0; a <= h; a++) for (let l = 0; l <= 12; l++) for (const T of [65, 75, 85, 95]) {
    let best = -1; for (let m = 0; m <= l; m++) if ((a + l - m) * 100 >= T * (h + l)) best = m;
    if (h + l) assert.equal(C.canMiss(a, h, l, T), best, `${a}/${h} left ${l} at ${T}`);
  }
});
test('recovering takes the smallest run of classes', () => {
  for (let h = 1; h <= 30; h++) for (let a = 0; a <= h; a++) {
    let n = null; for (let i = 0; i <= 15; i++) if ((a + i) * 100 >= 85 * (h + i)) { n = i; break; }
    assert.equal(C.toRecover(a, h, 15, 85), n);
  }
});
test('94.96% is not 95%', () => { assert.ok(C.attShare(9496, 10000, R) < 1); assert.equal(C.attShare(95, 100, R), 1); assert.equal(C.showPct(9499, 10000), '94.9%'); });
test('attendance marks: 95 gives all, 85 gives none, evenly between', () => {
  assert.equal(C.attShare(19, 20, R), 1); assert.equal(C.attShare(17, 20, R), 0); assert.equal(C.attShare(10, 20, R), 0); near(C.attShare(9, 10, R), .5);
});
test('2024 table', () => {
  const t = { ...R, scale: 'table' };
  for (const [p, m] of [[100, 10], [95, 10], [94, 8], [90, 8], [89, 6], [85, 6], [84, 4], [80, 4], [75, 2], [74, 0]]) near(C.attShare(p, 100, t) * 10, m);
});
test('grade boundaries, with totals rounded up to the next whole mark', () => {
  for (const [m, g] of [[100, 'A+'], [80, 'A+'], [79.9, 'A+'], [79.1, 'A+'], [79, 'A'], [75, 'A'], [74.1, 'A'], [74, 'A-'], [70, 'A-'], [65, 'B+'], [60, 'B'], [55, 'B-'], [50, 'C+'], [45, 'C'], [40, 'D'], [39.1, 'D'], [39, 'F'], [0, 'F']]) assert.equal(C.gradeOf(m), g);
});
const theory = (o = {}) => ({ id: 'c', parts: [{ id: 'p', perWeek: 2, every: 1 }], scheme: C.theoryScheme(), ...o });
test('a 3-credit course meeting twice has 28 classes in 14 weeks and 30 in 15', () => {
  assert.equal(C.planned({ perWeek: 2 }, 14), 28); assert.equal(C.planned({ perWeek: 2 }, 15), 30);
  assert.equal(C.planned({ perWeek: 1, every: 2 }, 14), 7); assert.equal(C.planned({ perWeek: 1, every: 2 }, 15), 8); assert.equal(C.planned({ perWeek: 2, total: 26 }, 14), 26);
});
test('cancelled classes shorten the semester, extra ones lengthen it, neither changes the percentage wrongly', () => {
  const log = [['present'], ['absent'], ['cancelled'], ['present', { extra: true }]].map(([status, x]) => ({ course: 'c', part: 'p', status, ...x }));
  const a = C.attendance(theory(), log, 14);
  assert.equal(a.held, 3); assert.equal(a.attended, 2); assert.equal(a.total, 28); assert.equal(a.left, 25); assert.equal(a.cancelled, 1);
});
test('hardware and software labs keep their own counts but share one percentage', () => {
  const lab = { id: 'c', parts: [{ id: 'hw', name: 'Hardware', perWeek: 1, every: 2 }, { id: 'sw', name: 'Software', perWeek: 1, every: 2 }], scheme: C.labScheme() };
  const log = [{ course: 'c', part: 'hw', status: 'present' }, { course: 'c', part: 'hw', status: 'present' }, { course: 'c', part: 'sw', status: 'absent' }, { course: 'c', part: 'sw', status: 'present' }];
  const a = C.attendance(lab, log, 14);
  assert.deepEqual(a.parts.map(p => [p.attended, p.held]), [[2, 2], [1, 2]]); assert.equal(a.now, 75); assert.equal(a.total, 14);
});
test('late counts as set, and a course can differ', () => {
  const log = [{ course: 'c', part: 'p', status: 'late' }, { course: 'c', part: 'p', status: 'present' }];
  assert.equal(C.attendance(theory(), log, 14).attended, 2);
  assert.equal(C.attendance(theory({ late: .5 }), log, 14).attended, 1.5);
  assert.equal(C.attendance(theory({ late: 0 }), log, 14, { ...R, late: 1 }).attended, 1);
});
test('counts from before joining and double periods', () => {
  const c = theory(); c.parts[0].base = { held: 14, attended: 13 };
  const a = C.attendance(c, [{ course: 'c', part: 'p', status: 'present', count: 2 }], 14);
  assert.equal(a.held, 16); assert.equal(a.attended, 15); assert.equal(a.left, 12);
});
test('warning states', () => {
  const s = (attended, held, left) => C.outlook({ held, attended, left }, R).state;
  assert.equal(s(14, 14, 14), 'safe'); assert.equal(s(11, 14, 14), 'below'); assert.equal(s(12, 14, 14), 'safe'); assert.equal(s(8, 14, 14), 'barred'); assert.equal(s(0, 0, 28), 'none'); assert.equal(s(24, 27, 1), 'edge');
  assert.equal(C.outlook({ held: 28, attended: 23, left: 0 }, R).state, 'barred');
});
const marked = (q, mid, fin) => { const s = C.theoryScheme(); s[1].items = q.map(([got, of, worth]) => ({ got, of, worth })); s[2] = { ...s[2], ...(mid && { got: mid[0], of: mid[1] }) }; s[3] = { ...s[3], ...(fin && { got: fin[0], of: fin[1] }) }; return { scheme: s }; };
test('marks before the final: what each grade needs', () => {
  const s = C.standing(marked([[15, 20], [15, 20], [15, 20], [15, 20]], [24, 30]), 1); // 10 + 22.5 + 24
  near(s.earned, 56.5); near(s.open, 30); near(s.ceiling, 86.5);
  const n = Object.fromEntries(C.needs(s).map(x => [x.grade, x]));
  near(n['A+'].marks, 22.6); near(n['A+'].percent, 22.6 / 30 * 100); assert.equal(n['B-'].state, 'done'); near(n.B.marks, 2.6);
  const low = C.standing(marked([[5, 20], [5, 20], [5, 20], [5, 20]], [10, 30]), 0);
  assert.equal(C.needs(low)[0].state, 'out');
});
test('everything marked: total and grade', () => {
  const s = C.standing(marked([[20, 20], [20, 20], [10, 20], [10, 20]], [15, 30], [60, 100]), .5);
  near(s.open, 0); near(s.earned, 5 + 22.5 + 15 + 18); assert.equal(C.gradeOf(s.earned), 'B'); near(C.projected(s), s.earned);
});
test('best three of four quizzes', () => {
  const c = { kind: 'items', weight: 15, plan: 4, best: 3, items: [{ got: 10, of: 10 }, { got: 0, of: 10 }, { got: 5, of: 10 }] };
  let r = C.component(c); near(r.earned, 7.5); near(r.ceiling, 12.5);
  c.items.push({ got: 10, of: 10 }); r = C.component(c); near(r.earned, 12.5); near(r.open, 0);
});
test('a quiz can carry its own worth', () => {
  const r = C.component({ kind: 'items', weight: 30, plan: 3, items: [{ got: 10, of: 10, worth: 15 }, { got: 5, of: 10 }] });
  near(r.earned, 15 + 3.75); near(r.open, 7.5);
});
test('a zero is a mark, an empty box is not', () => { near(C.component({ kind: 'exam', weight: 30, got: 0, of: 30 }).open, 0); near(C.component({ kind: 'exam', weight: 30, got: '', of: 30 }).open, 30); });
test('projection follows the work already marked', () => {
  const s = C.standing(marked([[16, 20], [16, 20], [16, 20], [16, 20]], [24, 30]), 1); near(C.projected(s), 10 + 24 + 24 + 24); assert.equal(C.projected(C.standing(marked([]), 1)), null); near(C.projected(s, 1), 88);
});
test('every scheme adds up to 100', () => { for (const s of [...Object.keys(C.SCHEMES).map(C.theoryScheme), C.labScheme(), C.projectScheme()]) assert.equal(s.reduce((t, c) => t + c.weight, 0), 100); });
test('GPA is weighted by credit, and F counts as zero', () => {
  near(C.gpa([{ credit: 3, point: 4 }, { credit: .75, point: 3 }]).gpa, 3.8);
  const s = [{ credits: 23.5, gpa: 3.6 }, { courses: [{ credit: 3, grade: 'A+' }, { credit: 3, grade: 'F' }] }, { credits: '', gpa: '' }];
  near(C.cgpa(s).gpa, (23.5 * 3.6 + 12) / 29.5); near(C.cgpa(s).credits, 29.5);
});
test('GPA needed for a target', () => {
  near(C.neededGpa(3.5, { credits: 46.75, gpa: 3.4 }, 23.25), (3.5 * 70 - 3.4 * 46.75) / 23.25);
  near(C.neededGpa(3.5, { credits: 0, gpa: null }, 20), 3.5); assert.equal(C.neededGpa(3, { credits: 10, gpa: 3 }, 0), null);
});
test('degree classes', () => { assert.equal(C.standingClass(3.75), 'First Class with Honours'); assert.equal(C.standingClass(3.74), 'First Class'); assert.equal(C.standingClass(2.99), 'Second Class'); });
test('more than full marks counts as full and is pointed out', () => {
  near(C.component({ kind: 'exam', weight: 30, got: 31, of: 30 }).earned, 30); assert.ok(C.tooHigh({ got: 31, of: 30 })); assert.ok(!C.tooHigh({ got: 30, of: 30 })); assert.ok(!C.tooHigh({ got: '', of: 30 }));
});
test('getting exactly the marks a grade needs earns that grade', () => {
  const s = { earned: 41.3, open: 50, ceiling: 91.3, rows: [] };
  for (const n of C.needs(s)) if (n.state === 'open') { assert.equal(C.gradeOf(s.earned + n.marks), n.grade); assert.notEqual(C.gradeOf(s.earned + n.marks - .01), n.grade); }
});
test('a shown total is cut, not rounded up', () => { assert.equal(C.cut(79.96), 79.9); assert.equal(C.cut(80), 80); assert.equal(C.cut(0.1 + 0.2 + 79.7), 80); });
test('a grade that needs a quiz replaced does not ask for more marks than are left', () => {
  const s = { earned: 25, open: 50, ceiling: 80, rows: [] }, a = C.needs(s).find(n => n.grade === 'A+'); assert.equal(a.state, 'swap');
  for (const n of C.needs(s)) if (n.state === 'open') assert.ok(n.percent <= 100 + 1e-9);
});
