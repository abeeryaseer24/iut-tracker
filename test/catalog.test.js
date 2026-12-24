import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAN, TOTALS, ELECTIVES } from '../src/catalog.js';
test('each semester adds up to the credits IUT prints', () => {
  for (const d in PLAN) PLAN[d].forEach((rows, i) => {
    const sum = rows.reduce((s, r) => s + r[3], 0);
    // The BTM handbook's own rows for semester 7 come to 19.5, not the 20.25 it prints.
    assert.equal(sum, d === 'BTM' && i === 6 ? 19.5 : TOTALS[d][i], `${d} semester ${i + 1}`);
  });
});
test('eight semesters each, sensible rows, no repeated codes', () => {
  for (const d in PLAN) {
    assert.equal(PLAN[d].length, 8); const codes = PLAN[d].flat().map(r => r[0]).filter(Boolean);
    assert.equal(new Set(codes).size, codes.length, d);
    for (const [code, title, type, credit, hours] of PLAN[d].flat()) { assert.ok(title.length > 3 && title.length < 90 && !/  |\*|Semester/.test(title), title); assert.ok(['theory', 'lab', 'project'].includes(type)); assert.ok(credit > 0 && credit <= 6 && hours > 0, code + title); }
  }
});
test('odd codes are theory, even codes are practical (projects aside)', () => {
  const odd = []; for (const d in PLAN) for (const [code, title, type] of PLAN[d].flat()) { const n = code.match(/\d{4}/)?.[0]; if (n && type !== 'project' && (n % 2 === 1) !== (type === 'theory')) odd.push(code + ' ' + title); }
  assert.deepEqual(odd, []);
});
test('electives', () => { for (const d in ELECTIVES) for (const r of ELECTIVES[d]) assert.match(r[0], /^[A-Za-z]+ \d{4}$/); });
