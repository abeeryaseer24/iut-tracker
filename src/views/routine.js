// The whole week on one page: the student sets the days here, and Today, Calendar and Plan time off follow them.
import { state, rehome, save } from '../store.js';
import { h, codeOf, dialog, plural, toast } from '../ui.js';
import { act, go } from '../app.js';
import { classEditor } from './edit.js';
import { DAYS, WEEK, addDays, longDate, shortDate, moveMarks, stampParts, strays, today, validDate } from '../calendar.js';

// What the routine was when the page was opened, so a change can start from a date and the weeks before it stay as they were.
let visit = null;
addEventListener('hashchange', () => { if (!location.hash.startsWith('#/routine')) visit = null; });

const past = p => p.old.map(o => `Until ${shortDate(o.to)}: ${o.days.length ? WEEK.filter(d => o.days.includes(d)).map(d => DAYS[d].slice(0, 3)).join(', ') : 'no days'}${o.every === 2 ? ', every other week' : ''}`).join('. ');
const nameOf = (c, r) => c.parts.find(p => p.id === r.part)?.name;

// Marks sitting on a day the routine does not have: made before a mistake was corrected, or before a lab was split.
export function strayMarks(course) {
  const moves = strays(state, course, today()); if (!moves.length) return null;
  const say = ({ record: r, to }) => `${longDate(r.date)}${nameOf(course, r) ? `, ${nameOf(course, r)}` : ''}, goes to ${to.date === r.date ? '' : longDate(to.date)}${to.date !== r.date && to.part.name ? ', ' : ''}${to.part.name || ''}`;
  return h('div', { class: 'stray' }, h('p', null, `${plural(moves.length, 'mark does', 'marks do')} not fit this routine.`),
    h('button', { type: 'button', class: 'btn plain', onclick: () => dialog('Move these marks?', [h('p', null, `Each one keeps its mark and moves to the ${codeOf(course)} class of the same week.`), h('ul', { class: 'moves' }, moves.map(m => h('li', null, say(m))))],
      [['Cancel', null, 'plain'], ['Move them', () => act(`${plural(moves.length, 'mark')} moved`, () => { state.log = moveMarks(state.log, moves); })]]) }, 'See and move them'));
}

export function routineView() {
  if (!state.courses.length) { go('courses'); return []; }
  const T = state.term, now = today();
  visit ||= { parts: new Map(state.courses.map(c => [c.id, structuredClone(c.parts)])), touched: new Set(), changed: false, from: now };
  const V = visit, set = state.courses.some(c => (V.parts.get(c.id) || c.parts).some(p => p.days.length)), begun = now > T.start && now <= T.end;
  const stamp = id => { const c = state.courses.find(x => x.id === id), before = V.parts.get(id); if (c && before) stampParts(before, c.parts, V.changed ? V.from : null); };
  const keep = c => { V.touched.add(c.id); stamp(c.id); state.log = rehome(state.log, state.courses); save(); notes.get(c.id)(); };
  const all = () => { V.touched.forEach(stamp); save(); notes.forEach(f => f()); };
  const notes = new Map(), from = h('input', { type: 'date', value: V.from, min: addDays(T.start, 1), max: T.end, onchange: e => { const d = e.target.value; if (!validDate(d) || d <= T.start || d > T.end) { e.target.value = V.from; toast('Choose a date inside the semester.'); return; } V.from = d; all(); } });
  const when = h('label', { class: 'line' }, h('span', null, 'The new routine starts on'), from), why = h('p', { class: 'muted' });
  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Why are you editing it?' });
  const choose = () => { seg.replaceChildren(...[[false, 'Fix a mistake'], [true, 'The routine changed']].map(([v, t]) => h('button', { type: 'button', 'aria-pressed': String(V.changed === v), onclick: () => { V.changed = v; choose(); all(); } }, t)));
    when.hidden = !V.changed; why.textContent = V.changed ? 'Classes before that date stay on the old routine.' : 'What you change here counts for the whole semester so far.'; };
  choose();
  const section = c => {
    const note = h('div'), draw = () => { const old = c.parts.filter(p => p.old?.length);
      note.replaceChildren(...[old.length > 0 && h('p', { class: 'muted' }, old.map(p => `${p.name ? `${p.name}. ` : ''}${past(p)}.`).join(' '), ' ', h('button', { type: 'button', class: 'link', onclick: () => act('Old routine removed', () => { for (const p of c.parts) delete p.old; V.parts.set(c.id, structuredClone(c.parts)); V.touched.delete(c.id); }) }, 'Use the new one for the whole semester')), strayMarks(c)].filter(Boolean)); };
    notes.set(c.id, draw); draw();
    return h('section', null, h('h2', null, codeOf(c), c.code && h('span', null, c.title)), classEditor(c, T, () => keep(c), { before: false, times: true, brief: true }), note);
  };
  return [h('p', { class: 'crumb' }, h('a', { href: '#/calendar' }, 'Calendar')), h('h1', null, set ? 'Edit routine' : 'Your routine'),
    h('p', { class: 'lead' }, 'Tap the days each course meets. If a lab has hardware and software on different days or weeks, tick that first. Times and rooms are optional. Changes are saved as you make them.'),
    set && begun && h('div', { class: 'reason' }, h('div', { class: 'line' }, h('span', null, 'Why are you editing it?'), seg), when, why),
    h('div', { class: 'form week' }, state.courses.map(section)),
    h('div', { class: 'actions' }, h('a', { class: 'btn', href: '#/' }, 'Done'), h('a', { class: 'btn plain', href: '#/settings' }, 'Share it with your section'))];
}
