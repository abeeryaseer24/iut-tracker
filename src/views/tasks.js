// Quizzes, assignments and other dates the student writes down.
import { state, uid, TASKS } from '../store.js';
import { h, dialog, field, select, codeOf, plural, icon, toast, download } from '../ui.js';
import { act } from '../app.js';
import * as K from '../calendar.js';
import { taskName } from './leave.js';

export function editTask(old, date) {
  const t = old ? { ...old } : { id: uid(), date: date || K.today(), kind: 'Quiz', title: '', course: state.courses[0]?.id || '', done: false };
  dialog(old ? 'Change this date' : 'Add a quiz or deadline', [
    field('What', select(t.kind, TASKS.map(k => [k, k]), v => { t.kind = v; })),
    field('Course', select(t.course, [['', 'No course'], ...state.courses.map(c => [c.id, `${c.code} ${c.code ? c.title : c.title}`.trim()])], v => { t.course = v; })),
    field('Date', h('input', { type: 'date', value: t.date, onchange: e => { t.date = e.target.value; } })),
    field('Note (optional)', h('input', { type: 'text', value: t.title, maxlength: 60, placeholder: 'Quiz 2, chapters 3 and 4', oninput: e => { t.title = e.target.value; } }))],
  [old && ['Delete', () => act('Date deleted', () => { state.tasks = state.tasks.filter(x => x.id !== old.id); }), 'danger'], ['Cancel', null, 'plain'],
    [old ? 'Save' : 'Add', () => { if (!K.validDate(t.date)) { toast('Choose a date first.'); return false; } t.title = t.title.trim(); act(old ? 'Date saved' : 'Date added', () => { if (old) Object.assign(old, t); else state.tasks.push(t); }); }]].filter(Boolean));
}
const when = n => n < 0 ? `${plural(-n, 'day')} ago` : n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`;
let all = false;
export function comingUp(date) {
  const now = K.today(), list = state.tasks.filter(t => !t.done).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0), shown = all ? list : list.slice(0, 6);
  return h('section', { class: 'coming' }, h('h2', null, 'Quizzes and deadlines'),
    list.length ? h('ul', { class: 'tasks' }, shown.map(t => { const n = K.daysBetween(now, t.date); return h('li', { class: n < 0 ? 'late' : n <= 2 ? 'soon' : '' },
      h('input', { type: 'checkbox', 'aria-label': `Done: ${taskName(t)}`, onchange: () => act('Marked as done', () => { t.done = true; }) }),
      h('button', { type: 'button', class: 'task', onclick: () => editTask(t) }, h('strong', null, taskName(t)), h('span', null, `${K.longDate(t.date)}, ${when(n)}`)),
      t.course && ['Quiz', 'Assignment'].includes(t.kind) && n <= 0 && h('a', { href: `#/course/${t.course}` }, 'Enter marks')); }))
      : h('p', { class: 'muted' }, 'Write down a quiz or a submission date and it is counted down here.'),
    h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn plain', onclick: () => editTask(null, date) }, icon('plus', 20), 'Add a quiz or deadline'),
      list.length > 6 && h('button', { type: 'button', class: 'link', onclick: () => { all = !all; act(null, () => {}); } }, all ? 'Show fewer' : `Show all ${list.length}`),
      list.length > 0 && h('button', { type: 'button', class: 'link', onclick: () => download('iut-dates.ics', K.taskFile(list.map(t => ({ ...t, name: taskName(t) }))), 'text/calendar') }, 'Put these in my phone’s calendar')));
}
