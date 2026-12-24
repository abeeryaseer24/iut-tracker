import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAN, POOL, TOTALS, ELECTIVES, planFor } from '../src/catalog.js';
test('each semester adds up to the credits IUT prints', () => {
  // TVE prints a rounded figure for its specialization courses, which are chosen from POOL.
  const chosen = [7.5, 7.5, 11.5, 11.5, 10.5, 10.5];
  for (const d in PLAN) PLAN[d].forEach((rows, i) => {
    const sum = rows.reduce((s, r) => s + r[3], 0);
    // The BTM handbook's own rows for semester 7 come to 19.5, not the 20.25 it prints.
    assert.equal(sum, d === 'BTM' && i === 6 ? 19.5 : TOTALS[d][i] - (d === 'TVE' ? chosen[i] : 0), `${d} semester ${i + 1}`);
  });
});
test('every semester present, sensible rows, no repeated codes', () => {
  for (const d in PLAN) {
    assert.equal(PLAN[d].length, d === 'TVE' ? 6 : 8); assert.equal(TOTALS[d].length, PLAN[d].length); const codes = PLAN[d].flat().map(r => r[0]).filter(Boolean);
    assert.equal(new Set(codes).size, codes.length, d);
    for (const [code, title, type, credit, hours] of PLAN[d].flat()) { assert.ok(title.length > 3 && title.length < 90 && !/  |\*|Semester/.test(title), title); assert.ok(['theory', 'lab', 'project'].includes(type)); assert.ok(credit > 0 && credit <= 9 && hours > 0, code + title); }
  }
});
test('odd codes are theory, even codes are practical (projects aside)', () => {
  const odd = []; for (const d in PLAN) for (const [code, title, type] of PLAN[d].flat()) { const n = code.match(/\d{4}/)?.[0]; if (n && type !== 'project' && (n % 2 === 1) !== (type === 'theory')) odd.push(code + ' ' + title); }
  assert.deepEqual(odd, []);
});
test('electives', () => { for (const d in ELECTIVES) for (const r of ELECTIVES[d]) assert.match(r[0], /^[A-Za-z]+ \d{4}$/); });
test('TVE specialization courses', () => {
  for (const k in POOL) {
    assert.equal(POOL[k].length, 6); const all = POOL[k].flat(); assert.equal(new Set(all.map(r => r[0])).size, all.length);
    POOL[k].forEach((rows, i) => {
      const theory = rows.filter(r => r[2] === 'theory'), labs = rows.filter(r => r[2] === 'lab'); assert.ok(theory.length >= 2, `${k} ${i + 1}`);
      for (const [code, title] of rows) assert.ok(code.startsWith(`${k} 4${i + 1}`), code + title);
      for (const [code, title] of labs) { const n = Number(code.split(' ')[1]); assert.ok(theory.some(t => t[0] === `${k} ${n - 1}` && title === `${t[1]} Lab`), code); }
      assert.equal(rows.filter(r => r[2] === 'project').length, i > 3 ? 1 : 0);
    });
  }
  const p = planFor('TVE', 5, 'EEE'); assert.deepEqual(p.filter(x => x.on && x.row[0].startsWith('EEE')).map(x => x.row[0]), ['EEE 4500']);
  assert.equal(planFor('TVE', 5).length, 6); assert.equal(planFor('EEE', 3, 'CSE').length, PLAN.EEE[2].length); assert.deepEqual(planFor('ME', 9), []);
});
