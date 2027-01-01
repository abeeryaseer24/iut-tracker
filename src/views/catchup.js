// Every past class without a mark, on one page. All start as present: change the few that were not, and save.
import { state, asMark, marksFor } from '../store.js';
import { h, codeOf, plural } from '../ui.js';
import { act, go } from '../app.js';
import * as K from '../calendar.js';

const ALL = marksFor({ type: 'lab' });
let picked = {}; // kept while the student moves around, dropped on save
export const missed = () => K.unmarked(state, K.addDays(K.today(), -1));

export function catchupView() {
  const list = missed(), days = [...new Set(list.map(s => s.date))].reverse();
  if (!list.length) return [h('h1', null, 'Catch up'), h('p', null, 'Every class up to yesterday is marked.'), h('div', { class: 'actions' }, h('a', { class: 'btn', href: '#/' }, 'Go to today'))];
  const of = s => picked[s.id] || 'present', sum = h('p', { class: 'sum', role: 'status' });
  const count = () => { const n = {}; for (const s of list) n[of(s)] = (n[of(s)] || 0) + 1; sum.textContent = ALL.filter(([v]) => n[v]).map(([v, t]) => `${n[v]} ${t.toLowerCase()}`).join(', '); }; count();
  const row = s => {
    const MARKS = marksFor(s.course), which = s.slot === 1 ? 'first class' : s.slot === 2 ? 'second class' : '', note = [s.part.name, which].filter(Boolean).join(', ');
    const box = h('div', { class: MARKS.length > 4 ? 'marks five' : 'marks', role: 'group', 'aria-label': `${codeOf(s.course)}${note ? `, ${note}` : ''} on ${K.longDate(s.date)}` }), draw = () => [...box.children].forEach((b, i) => b.setAttribute('aria-pressed', String(MARKS[i][0] === of(s))));
    box.append(...MARKS.map(([v, t]) => h('button', { type: 'button', class: `m-${v}`, onclick: () => { picked[s.id] = v; draw(); count(); } }, t))); draw();
    return h('li', { class: 'klass' }, h('div', { class: 'klass-name' }, h('strong', null, codeOf(s.course)), s.course.code && h('span', null, s.course.title), note && h('span', { class: 'muted' }, note)), box);
  };
  const store = () => {
    act(`${plural(list.length, 'class', 'classes')} saved`, () => { for (const s of list) state.log.push({ id: s.id, date: s.date, course: s.course.id, part: s.part.id, ...asMark(of(s)), count: s.part.count || 1 }); });
    picked = {}; go('');
  };
  return [h('h1', null, 'Catch up'), h('p', null, `${plural(list.length, 'class has', 'classes have')} passed without a mark. All are set to present. Change the ones you missed that were not held, or that were another group’s, then save.`),
    days.map(d => h('section', { class: 'catch' }, h('h2', null, K.longDate(d)), h('ul', { class: 'klasses' }, list.filter(s => s.date === d).map(row)))),
    h('div', { class: 'catch-foot glass' }, sum, h('button', { type: 'button', class: 'btn', onclick: store }, `Save ${plural(list.length, 'class', 'classes')}`))];
}
