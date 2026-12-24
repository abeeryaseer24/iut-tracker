import { state } from '../store.js';
import { h, rail, verdict, codeOf, fix, plural } from '../ui.js';
import { att, forecast } from '../app.js';
import { showPct } from '../calc.js';

const line = c => {
  const f = forecast(c), a = f.a;
  return h('tr', { class: `s-${a.state}` },
    h('th', { scope: 'row' }, h('a', { href: `#/course/${c.id}` }, h('strong', null, codeOf(c)), c.code && h('span', null, c.title))),
    h('td', { 'data-label': 'Credit' }, fix(c.credit, 2)),
    h('td', { class: 'wide', 'data-label': 'Attendance' }, a.held + a.left ? h('div', { class: 'cell-rail' }, h('b', null, showPct(a.attended, a.held)), rail(a, state.rules)) : h('span', { class: 'muted' }, 'Not tracked')),
    h('td', { class: 'say', 'data-label': 'Classes' }, a.held + a.left ? verdict(a, state.rules) : '–'),
    h('td', { 'data-label': 'Marks so far' }, f.s.done > 0 ? `${fix(f.s.earned)} of ${fix(100 - f.s.open)}` : '–'),
    h('td', { 'data-label': 'Heading for' }, f.auto || '–'));
};
const table = (title, list) => list.length > 0 && [h('h2', null, title), h('table', { class: 'grid stack' }, h('thead', null, h('tr', null, ['Course', 'Credit', 'Attendance', 'Classes', 'Marks so far', 'Heading for'].map(t => h('th', { scope: 'col' }, t)))), h('tbody', null, list.map(line)))];

export function coursesView() {
  const all = state.courses.map(att), held = all.reduce((s, a) => s + a.held, 0), got = all.reduce((s, a) => s + a.attended, 0), of = t => state.courses.filter(c => c.type === t);
  return [h('div', { class: 'head-row' }, h('h1', null, 'Courses'), h('a', { class: 'btn', href: '#/edit/new' }, 'Add a course')),
    state.courses.length ? h('p', { class: 'lead' }, `${plural(state.courses.length, 'course')}, ${fix(state.courses.reduce((s, c) => s + c.credit, 0), 2)} credits.${held ? ` You have attended ${fix(got)} of ${held} classes, ${showPct(got, held)} overall.` : ''}`) : h('div', { class: 'empty' }, h('p', null, 'No courses yet.')),
    table('Theory', of('theory')), table('Labs', of('lab')), table('Projects and training', of('project')),
    state.courses.length > 0 && h('p', { class: 'key' }, `The bar runs from 60% to 100%. The two lines mark ${state.rules.barred}%, needed to sit the final, and ${state.rules.scale === 'table' ? 95 : state.rules.full}%, for full attendance marks. The shaded part is where you can still finish.`)];
}
