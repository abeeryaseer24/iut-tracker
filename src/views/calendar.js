import { state } from '../store.js';
import { h, icon, codeOf } from '../ui.js';
import { refresh } from '../app.js';
import * as K from '../calendar.js';
import { showDay } from './today.js';

let month = null;
export function calendarView() {
  const now = K.today(), T = state.term, first = `${(month || now).slice(0, 7)}-01`, start = K.mondayOf(first), step = n => { const [y, m] = first.split('-').map(Number), t = new Date(Date.UTC(y, m - 1 + n, 1)); month = t.toISOString().slice(0, 10); refresh(); };
  const cells = []; for (let d = start; d.slice(0, 7) <= first.slice(0, 7); d = K.addDays(d, 1)) cells.push(d); while (cells.length % 7) cells.push(K.addDays(cells.at(-1), 1));
  const cell = d => {
    const other = d.slice(0, 7) !== first.slice(0, 7), log = state.log.filter(r => r.date === d), plan = K.scheduleOn(state, d), known = new Set(log.map(r => r.id)), brk = K.breakOn(T, d), hol = K.holidayOn(T, d), fin = T.finals && d >= T.finals.from && d <= T.finals.to;
    const due = state.tasks.filter(t => t.date === d && !t.done).length, c = s => log.filter(r => s.includes(r.status)).length, missed = c(['absent']), here = c(['present', 'late']), open = d < now && d >= state.since ? plan.filter(p => !known.has(p.id)).length : 0;
    const note = hol ? hol.name : brk ? brk.exam ? 'Mid exams' : brk.name : fin ? 'Finals' : '', said = [here && `${here} attended`, missed && `${missed} missed`, open && `${open} not marked`, !log.length && d >= now && plan.length && `${plan.length} planned`, due && `${due} due`].filter(Boolean).join(', ');
    return h('button', { type: 'button', class: `cell ${other ? 'other' : ''} ${d === now ? 'now' : ''} ${brk?.exam || fin ? 'exam' : brk || hol ? 'off' : ''}`, 'aria-label': `${K.longDate(d)}${note ? `, ${note}` : ''}${said ? `, ${said}` : ''}`, onclick: () => showDay(d) }, h('span', { class: 'n' }, Number(d.slice(8))), note && h('small', null, note), h('span', { class: 'tags' }, here > 0 && h('i', { class: 't-here' }, here), missed > 0 && h('i', { class: 't-miss' }, missed), open > 0 && h('i', { class: 't-open' }, open), !log.length && d >= now && plan.length > 0 && h('i', { class: 't-plan' }, plan.length), due > 0 && h('i', { class: 't-due' }, due)));
  };
  const dates = [[T.start, T.start, 'Classes begin'], ...T.breaks.map(b => [b.from, b.to, b.name]), ...T.holidays.map(x => [x.date, x.date, x.name]), [T.end, T.end, 'Classes end'], ...(T.finals ? [[T.finals.from, T.finals.to, 'Semester final exams']] : [])].sort((a, b) => a[0] < b[0] ? -1 : 1);
  return [h('div', { class: 'head-row' }, h('h1', null, K.monthName(first)), h('div', { class: 'pager' }, month && month.slice(0, 7) !== now.slice(0, 7) && h('button', { type: 'button', class: 'link', onclick: () => { month = null; refresh(); } }, 'This month'), h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Previous month', onclick: () => step(-1) }, icon('left')), h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Next month', onclick: () => step(1) }, icon('right')))),
    h('div', { class: 'cal' }, K.WEEK.map(d => h('b', { class: 'dow' }, K.DAYS[d].slice(0, 3))), cells.map(cell)),
    h('p', { class: 'legend' }, h('span', null, h('i', { class: 't-here' }, 'n'), 'attended'), h('span', null, h('i', { class: 't-miss' }, 'n'), 'missed'), h('span', null, h('i', { class: 't-open' }, 'n'), 'not marked'), h('span', null, h('i', { class: 't-plan' }, 'n'), 'planned'), h('span', null, h('i', { class: 't-due' }, 'n'), 'quiz or deadline')),
    h('div', { class: 'actions' }, h('a', { class: 'btn plain', href: '#/leave' }, 'Plan time off')),
    routine(),
    h('div', { class: 'head-row' }, h('h2', null, T.name), h('a', { href: '#/settings' }, 'Change the dates')),
    h('table', { class: 'grid dates' }, h('tbody', null, dates.map(([a, b, t]) => h('tr', { class: b < now ? 'gone' : '' }, h('th', { scope: 'row' }, t), h('td', null, a === b ? K.longDate(a) : `${K.shortDate(a)} to ${K.shortDate(b)}`))))),
    K.TERMS.some(t => t.id === T.id) && h('p', { class: 'muted' }, 'Dates from the Registrar’s academic calendar of 15 October 2026. Holidays that follow the moon can move.')];
}

function routine() {
  const at = K.today() < state.term.start ? state.term.start : K.today(), ahead = [...new Set(state.courses.flatMap(c => c.parts.flatMap(p => (p.old || []).filter(o => o.to >= at).map(o => K.addDays(o.to, 1)))))].sort();
  const days = K.WEEK.map(d => [d, state.courses.flatMap(c => c.parts.map(p => ({ p, n: K.partOn(p, at) })).filter(({ n }) => n.days.includes(d)).map(({ p, n }) => ({ c, p, n, t: n.times?.[d] || '' }))).sort((a, b) => (a.t || '99').localeCompare(b.t || '99'))]).filter(([, l]) => l.length);
  return state.courses.length > 0 && [h('div', { class: 'head-row' }, h('h2', null, 'Weekly routine'), h('a', { href: '#/routine' }, days.length ? 'Edit routine' : 'Set your routine')), !days.length ? h('p', { class: 'muted' }, 'No class days yet. Only you can set these.') : h('table', { class: 'grid routine' }, h('tbody', null, days.map(([d, l]) => h('tr', null, h('th', { scope: 'row' }, K.DAYS[d]), h('td', null, h('ul', null, l.map(({ c, p, n: r, t }) => h('li', null, h('a', { href: `#/course/${c.id}` }, codeOf(c)), [p.name, r.double?.includes(d) && 'two classes', [t, r.double?.includes(d) && r.second?.[d]].filter(Boolean).map(K.clock).join(' and '), p.room && `Room ${p.room.replace(/^room\s+/i, '')}`, r.every === 2 && (n => n ? `every other week, next on ${K.shortDate(n)}` : 'every other week')(K.nextOn(p, state.term, K.today()))].filter(Boolean).map(x => h('span', null, x)))))))))), ahead.length > 0 && h('p', { class: 'muted' }, `The routine changes on ${ahead.map(K.longDate).join(' and ')}.`)];
}
