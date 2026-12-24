import test from 'node:test';
import assert from 'node:assert/strict';
const box = new Map(); globalThis.localStorage = { getItem: k => box.get(k) ?? null, setItem: (k, v) => box.set(k, v), removeItem: k => box.delete(k) };
globalThis.dispatchEvent ??= () => {}; if (globalThis.navigator?.onLine === undefined) Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });
const S = await import('../src/store.js'), { leave, arrive } = await import('../src/move.js');
const make = more => S.clean({ profile: { dept: 'EEE', semester: 3, name: 'A' }, courses: [S.newCourse('theory', 3, { id: 'th', code: 'EEE 4301', parts: [{ id: 'main', perWeek: 2 }] })], log: [], ...more });
const mark = (date, status) => ({ id: `${date}/th/main`, date, course: 'th', part: 'main', status, count: 1 });
const visit = async (hash = '#/courses', host = 'old') => { let to = null; const left = await leave({ host, hash, replace: u => { to = u; } }, 'https://new/', 'old'); return { left, to }; };
test('the record goes to the new address once, and again only if it changed', async () => {
  const mine = make({ log: [mark('2026-12-28', 'present')] }); S.set(mine);
  assert.equal((await visit('#/', 'elsewhere')).left, false);
  const a = await visit(); assert.match(a.to, /^https:\/\/new\/#\/move\/1/); assert.equal((await visit()).to, 'https://new/#/courses');
  S.set(null); assert.match(await arrive(a.to.split('/move/')[1]), /came with you/); assert.deepEqual(S.state, mine);
});
test('arriving never replaces what is already there', async () => {
  S.set(make({ log: [mark('2026-12-28', 'late')] })); box.delete('iut-tracker-moved'); const code = (await visit()).to.split('/move/')[1];
  S.set(make({ log: [mark('2026-12-28', 'present'), mark('2026-12-30', 'absent')] })); await arrive(code);
  assert.deepEqual(S.state.log.map(r => r.status).sort(), ['absent', 'present']);
  const other = make(); other.courses[0].id = 'zz'; S.set(other); await arrive(code); assert.equal(S.state.courses.length, 1); assert.equal(S.state.courses[0].id, 'zz');
  const before = JSON.stringify(S.state); assert.match(await arrive('1damaged'), /did not come/); assert.equal(JSON.stringify(S.state), before);
});
