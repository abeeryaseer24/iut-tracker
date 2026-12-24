// "Going home" planner: what a few days away costs in every course, before the ticket is bought.
import { state } from '../store.js';
import { h, fill, field, codeOf, fix, plural } from '../ui.js';
import { att } from '../app.js';
import { outlook, showPct } from '../calc.js';
import * as K from '../calendar.js';

let from = '', to = '';
export function leaveView() {
  const now = K.today(), R = state.rules, out = h('div', { class: 'stack-gap', 'aria-live': 'polite' });
  if (!from || from < now) { from = state.term.start > now ? state.term.start : now; to = K.addDays(from, 2); }
  const draw = () => {
    if (!K.validDate(from) || !K.validDate(to) || to < from) return fill(out, h('p', { class: 'flag bad' }, 'The last day must be on or after the first day.'));
    if (K.daysBetween(from, to) > 200) return fill(out, h('p', { class: 'flag bad' }, 'Choose dates within one semester.'));
    const rows = K.timeOff(state, from, to).map(({ course, miss }) => {
      const a = att(course), m = Math.min(miss, a.left), next = outlook({ held: a.held + m, attended: a.attended, left: a.left - m }, R), w = course.scheme.find(s => s.kind === 'att')?.weight || 0;
      return { course, miss: m, a, next, lost: (a.shareBest - next.shareBest) * w };
    }).filter(r => r.miss > 0);
    const bad = rows.filter(r => r.next.missSafe < 0), tight = rows.filter(r => r.next.missSafe === 0), total = rows.reduce((s, r) => s + r.miss, 0), unset = state.courses.filter(c => c.parts.some(p => p.perWeek > 0 && !p.days.length));
    const due = state.tasks.filter(t => !t.done && t.date >= from && t.date <= to);
    fill(out,
      !rows.length ? h('p', { class: 'flag good' }, 'No classes on your routine in these days, so it costs you nothing.')
        : bad.length ? h('p', { class: 'flag bad' }, `You would miss ${plural(total, 'class', 'classes')}. ${bad.map(r => codeOf(r.course)).join(', ')} could not finish on ${R.barred}%.`)
          : h('p', { class: `flag ${tight.length ? 'warn' : 'good'}` }, `You would miss ${plural(total, 'class', 'classes')} and can still sit every final.${tight.length ? ` After that you could not miss another class in ${tight.map(r => codeOf(r.course)).join(', ')}.` : ''}`),
      due.length > 0 && h('p', { class: 'flag warn' }, `Due in these days: ${due.map(t => `${taskName(t)} on ${K.shortDate(t.date)}`).join('; ')}.`),
      rows.length > 0 && h('table', { class: 'grid leave' }, h('thead', null, h('tr', null, ['Course', 'Missed', 'Best finish', 'Can miss after', 'Marks lost'].map(t => h('th', { scope: 'col' }, t)))),
        h('tbody', null, rows.map(r => h('tr', { class: r.next.missSafe < 0 ? 's-below' : r.next.missSafe === 0 ? 's-edge' : '' }, h('th', { scope: 'row' }, h('a', { href: `#/course/${r.course.id}` }, codeOf(r.course), r.course.code && h('span', null, r.course.title))),
          h('td', { 'data-label': 'Missed' }, r.miss), h('td', { 'data-label': 'Best finish' }, showPct(r.a.attended + r.a.left - r.miss, r.a.held + r.a.left)), h('td', { 'data-label': 'Can miss after' }, h('b', { class: 'say' }, r.next.missSafe < 0 ? `Below ${R.barred}%` : r.next.missSafe === 0 ? 'None' : r.next.missSafe)), h('td', { 'data-label': 'Marks lost' }, r.lost > .005 ? fix(r.lost) : 'None'))))),
      rows.length > 0 && h('p', { class: 'muted' }, 'This assumes you attend every other class left. Marks lost are attendance marks out of 100 in the course.'),
      unset.length > 0 && h('p', { class: 'muted' }, `Not counted, because no class days are set: ${unset.map(codeOf).join(', ')}.`));
  };
  const last = h('input', { type: 'date', value: to, min: from, onchange: e => { to = e.target.value; draw(); } });
  draw();
  return [h('h1', null, 'Plan time off'), h('p', { class: 'lead' }, 'Going home, or ill? Choose the days and see what they cost in each course.'),
    h('div', { class: 'two narrow' }, field('First day away', h('input', { type: 'date', value: from, min: now, onchange: e => { from = e.target.value; last.min = from; if (to < from) { to = from; last.value = to; } draw(); } })), field('Last day away', last)), out];
}
export const taskName = t => { const c = state.courses.find(x => x.id === t.course); return [t.title || t.kind, c && codeOf(c)].filter(Boolean).join(', '); };
