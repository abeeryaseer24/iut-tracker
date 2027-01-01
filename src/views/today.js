import { changeSetup } from './setup.js';
import { state, uid, MARKS, markOf, marksFor } from '../store.js';
import { h, icon, dialog, select, verdict, plural, codeOf } from '../ui.js';
import { act, att, setMark, go, refresh, daysSinceBackup, ended } from '../app.js';
import * as K from '../calendar.js';
import { comingUp } from './tasks.js';
import { startAt } from './setup.js';
import { sectionExtras } from '../merge.js';
import { account, section, isCR } from '../cloud.js';
import { crButton, postExtra, sectionDates } from './section.js';

let day = null; // the date being looked at; null follows the clock
export const showDay = d => { day = d === K.today() ? null : d; go(''); };
const move = n => { day = K.addDays(day || K.today(), n); if (day === K.today()) day = null; refresh(); };

// A lab held for the other group. If it is on the routine, the weeks are probably the wrong way round.
function notMyTurn(course, part, date, id) {
  const other = course.parts.find(p => p !== part), pair = other && part.every === 2 && other.every === 2 && part.phase !== other.phase;
  setMark(date, course, part, 'turn', id);
  if (!part.days.length || K.partIn(id) !== part.id || !K.meetsOn(part, state.term, date)) return;
  const swap = () => act('Your weeks are changed', () => { const c = state.courses.find(x => x.id === course.id); state.log = state.log.filter(r => r.id !== id); K.swapWeeks(c, c.parts.find(p => p.id === part.id), state.term, date); });
  dialog('Not your turn this week', [h('p', null, 'Saved. It does not count as held or missed for you.'), h('p', null, pair ? `Is it ${other.name || 'the other lab'} for you this week instead? Swap them and the following weeks change too.` : part.every === 2 ? 'Is your lab in the other weeks? Swap them and the routine follows your group from now on.' : 'Does your group have this lab every other week? Then the weeks that are not yours stop appearing.')],
    [['Only this time', null, 'plain'], [part.every === 2 ? 'Swap my weeks' : 'Mine is every other week', swap]]);
}
function row({ course, part, id, date, record, time, posted, slot }) {
  const a = att(course), which = slot === 1 ? 'first class' : slot === 2 || K.slotOf(id) === 2 ? 'second class' : '', name = `${codeOf(course)}${part.name ? `, ${part.name}` : ''}${which ? `, ${which}` : ''}`, marks = marksFor(course);
  return h('li', { class: `klass s-${a.state}` },
    h('div', { class: 'klass-name' }, h('a', { href: `#/course/${course.id}` }, h('strong', null, codeOf(course)), course.code && h('span', null, course.title)),
      (time || part.room) && h('span', { class: 'at' }, [time && K.clock(time), part.room && `Room ${part.room.replace(/^room\s+/i, '')}`].filter(Boolean).join(', ')),
      (part.name || which || record?.extra || posted || (part.count > 1)) && h('span', { class: 'muted' }, [part.name, which, (record?.extra || posted) && 'extra class', part.count > 1 && `counts as ${part.count}`].filter(Boolean).join(', '))),
    h('div', { class: marks.length > 4 ? 'marks five' : 'marks', role: 'group', 'aria-label': `Attendance for ${name}` }, marks.map(([v, t]) => h('button', { type: 'button', class: `m-${v}`, 'aria-pressed': String(!!record && markOf(record) === v), 'data-focus': `${id}/${v}`, onclick: () => v === 'turn' && !(record && markOf(record) === v) ? notMyTurn(course, part, date, id) : setMark(date, course, part, v, id) }, t))),
    h('p', { class: 'klass-foot' }, a.held ? `${fixed(a.attended)} of ${a.held} attended` : 'Nothing marked yet', a.held + a.left > 0 && a.held > 0 && h('b', null, verdict(a, state.rules)), record?.by === 'cr' && h('span', null, 'Your CR says this was not held'), crButton({ course, part, id, date })));
}
const fixed = n => Number.isInteger(n) ? n : n.toFixed(1);

function addClass(date) {
  if (!state.courses.length) return go('edit/new');
  let course = state.courses[0], part = course.parts[0], status = 'present', all = false; const cr = isCR() && state.section;
  const partBox = h('div'), draw = () => partBox.replaceChildren(...(course.parts.length > 1 ? [h('label', { class: 'field' }, h('span', { class: 'label' }, 'Part'), select(part.id, course.parts.map(p => [p.id, p.name || 'Main']), v => { part = course.parts.find(p => p.id === v); }))] : []));
  draw();
  dialog('Add an extra class', [h('p', null, `For a make-up or additional class on ${K.longDate(date)}. It adds one more class to the semester.`),
    h('label', { class: 'field' }, h('span', { class: 'label' }, 'Course'), select(course.id, state.courses.map(c => [c.id, `${c.code} ${c.title}`.trim()]), v => { course = state.courses.find(c => c.id === v); part = course.parts[0]; draw(); })), partBox,
    h('label', { class: 'field' }, h('span', { class: 'label' }, 'You were'), select(status, MARKS.slice(0, 3), v => { status = v; })), cr && h('label', { class: 'check' }, h('input', { type: 'checkbox', onchange: e => { all = e.target.checked; } }), h('span', null, 'Post it to the section, so everyone can mark it'))],
  [['Cancel', null, 'plain'], ['Add class', () => all ? void postExtra(date, course, part) : act('Extra class added', () => { state.log.push({ id: `${date}/${course.id}/x${uid()}`, date, course: course.id, part: part.id, status, count: part.count || 1, extra: true }); })]]);
}

// What the student should know, worst first.
export function notices() {
  const out = [], now = K.today(), R = state.rules;
  for (const c of state.courses) {
    const a = att(c), link = `course/${c.id}`, name = codeOf(c);
    if (a.state === 'barred') out.push([0, 'bad', a.left ? `${name}: ${R.barred}% is out of reach` : `${name} finished below ${R.barred}%`, a.left ? `The best you can finish on is ${a.best.toFixed(1)}%. Speak to your department about it now.` : 'You may be barred from the final in this course.', link]);
    else if (a.state === 'below') out.push([1, 'bad', `${name} is below ${R.barred}%`, a.recover != null ? `Attend the next ${plural(a.recover, 'class', 'classes')} to get back above it.` : '', link]);
    else if (a.state === 'edge') out.push([2, 'warn', a.missSafe === 0 ? `${name}: do not miss another class` : `${name}: you can miss one more class`, `One absence too many takes you below ${R.barred}%.`, link]);
    else if (a.held && a.shareNow === 1 && a.missFull === 0 && a.left) out.push([4, 'warn', `${name}: full attendance marks are at risk`, 'Missing the next class costs you marks.', link]);
  }
  const unset = state.courses.filter(c => c.parts.some(p => p.perWeek > 0 && !p.days.length));
  if (unset.length) out.push([3.5, '', unset.length === state.courses.length ? 'Set your class days' : `${plural(unset.length, 'course')} without class days`, 'Put in your routine once and each day’s classes appear here by themselves.', 'routine']);
  if (account.problem.startsWith('You have been')) out.push([1.5, 'warn', 'You are signed out', 'Sign in again in Settings to keep saving to your account.', 'settings']);
  for (const d of sectionDates().slice(0, 4)) { const n = K.daysBetween(now, d.date); out.push([2.6, n < 3 ? 'warn' : '', d.name, `${K.longDate(d.date)}${n > 0 ? `, in ${plural(n, 'day')}` : ', today'}. From your CR.`, 'section']); }
  if (section && state.section) for (const e of sectionExtras(state, section.notes).filter(e => e.date >= K.addDays(now, -7) && e.date !== now)) out.push([2.7, 'warn', `${codeOf(e.course)}: extra class`, `${K.longDate(e.date)}. Mark it when it has been held.`, () => showDay(e.date)]);
  const T = state.term, coming = [...T.breaks.map(b => [b.from, b.to, b.name]), ...(T.finals ? [[T.finals.from, T.finals.to, 'Semester final exams']] : []), ...T.holidays.map(x => [x.date, x.date, x.name]), [T.end, T.end, 'Last day of classes']].filter(([, to]) => to >= now).sort((a, b) => a[0] < b[0] ? -1 : 1).slice(0, 3);
  for (const [from, to, name] of coming) { const n = K.daysBetween(now, from); out.push([6, '', name, `${from === to ? K.shortDate(from) : `${K.shortDate(from)} to ${K.shortDate(to)}`}${n > 0 ? `, in ${plural(n, 'day')}` : n === 0 ? ', today' : ', now'}`, 'calendar']); }
  if (ended()) out.push([2.5, 'warn', 'This semester’s classes are over', 'Save its results and start the next one in Settings.', 'settings']);
  const b = daysSinceBackup(); if (!account.user && state.log.length > 20 && (b == null || b > 30)) out.push([5, '', 'Keep a backup', b == null ? 'Your records are only on this device. Sign in or download a backup.' : `Your last one was ${b} days ago.`, 'settings']);
  return out.sort((a, b) => a[0] - b[0]);
}
let every = false;
export function noticeBoard() {
  const list = notices(), shown = every || list.length < 8 ? list : list.slice(0, 6);
  return h('aside', { class: 'board', 'aria-label': 'Notices' }, h('h2', null, 'Notices'),
  h('ul', null, shown.map(([, tone, title, text, to]) => h('li', { class: tone }, h('a', { href: typeof to === 'string' ? `#/${to}` : '#/', onclick: typeof to === 'function' ? e => { e.preventDefault(); to(); } : null }, title), text && h('p', null, text)))),
  list.length >= 8 && h('button', { type: 'button', class: 'link', onclick: () => { every = !every; refresh(); } }, every ? 'Show fewer' : `Show ${list.length - 6} more`));
}

export function todayView() {
  const now = K.today(), date = day || now, T = state.term, brk = K.breakOn(T, date), hol = K.holidayOn(T, date), week = K.classWeek(T, date);
  const planned = K.scheduleOn(state, date).map(s => ({ ...s, date, record: state.log.find(r => r.id === s.id) }));
  const extra = state.log.filter(r => r.date === date && !planned.some(p => p.id === r.id)).map(r => { const course = state.courses.find(c => c.id === r.course); return { course, part: course.parts.find(p => p.id === r.part), id: r.id, date, record: r }; });
  const floating = K.isClassDay(T, date) ? state.courses.flatMap(c => c.parts.filter(p => !p.days.length && p.perWeek > 0).map(p => ({ course: c, part: p, id: K.keyOf(date, c.id, p.id), date }))).filter(f => !extra.some(x => x.id === f.id)) : [];
  for (const s of section && state.section ? sectionExtras(state, section.notes, date) : []) extra.push({ ...s, record: null, posted: true });
  const list = [...planned, ...extra], open = planned.filter(p => !p.record).length;
  const status = brk ? brk.name : hol ? `${hol.name}, no classes` : date < T.start ? `Classes start on ${K.longDate(T.start)}` : date > T.end ? 'Classes have ended' : `Class week ${week} of ${T.weeks}`;
  const next = !list.length && state.courses.length ? K.nextClasses(state, date) : null;
  const behind = date === now ? K.unmarked(state, K.addDays(now, -1)).length : 0;
  const mine = hol && !K.TERMS.some(t => t.holidays.some(x => x.date === hol.date));
  return [
    h('section', { class: 'hero' },
      h('div', { class: 'hero-text glass' }, h('div', { class: 'day-nav' }, h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Previous day', onclick: () => move(-1) }, icon('left')), h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Next day', onclick: () => move(1) }, icon('right')), date !== now && h('button', { type: 'button', class: 'link', onclick: () => { day = null; refresh(); } }, 'Back to today')),
        h('h1', null, K.longDate(date)), h('p', null, date === now ? `Today. ${status}` : status))),
    h('div', { class: 'cols' },
      h('section', null,
        behind > 0 && h('p', { class: 'behind' }, h('span', null, `${plural(behind, 'earlier class is', 'earlier classes are')} not marked.`), h('a', { class: 'btn plain', href: '#/catchup' }, 'Catch up')),
        !state.log.length && h('p', { class: 'muted' }, `You are set up as ${state.profile.dept}, semester ${state.profile.semester}. `, h('button', { type: 'button', class: 'link', onclick: changeSetup }, 'Change')),
        h('h2', null, 'Classes'),
        date > now && list.length > 0 && h('p', { class: 'muted' }, 'This day has not come yet. Mark it only if you already know, for example a class called off in advance.'),
        list.length > 0 && h('ul', { class: 'klasses' }, list.map(row)),
        floating.length > 0 && [list.length > 0 && h('h3', null, 'Courses without set days'), h('p', { class: 'muted' }, 'Mark the ones that met on this date. Set your routine and each day’s classes will appear here by themselves.'), h('ul', { class: 'klasses' }, floating.map(row))],
        !list.length && !floating.length && h('div', { class: 'empty' }, h('p', null, !state.courses.length ? 'Add your courses to start marking attendance.' : brk || hol || !week ? `No classes on this date.` : 'Nothing on your routine for this day.'), next && h('p', null, h('button', { type: 'button', class: 'link', onclick: () => showDay(next.date) }, `Next classes: ${K.longDate(next.date)}`), h('span', { class: 'next-list' }, next.list.map(s => `${codeOf(s.course)}${s.time ? ` at ${K.clock(s.time)}` : ''}`).join(', '))), state.courses.length > 0 && !next && !ended() && !state.courses.some(c => c.parts.some(p => p.days.length)) && h('a', { class: 'btn', href: '#/routine' }, 'Set your routine'), !state.courses.length && h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn', onclick: () => startAt(state.profile, state.profile.semester) }, 'Set up this semester'), h('a', { class: 'btn plain', href: '#/edit/new' }, 'Add one course'))),
        h('div', { class: 'actions' },
          open > 1 && date <= now && h('button', { type: 'button', class: 'btn', onclick: () => act(`${open} classes marked present`, () => { for (const p of planned) if (!p.record) state.log.push({ id: p.id, date, course: p.course.id, part: p.part.id, status: 'present', count: p.part.count || 1 }); }) }, open === planned.length ? 'Present in all' : 'Present in the rest'),
          state.courses.length > 0 && h('button', { type: 'button', class: 'btn plain', onclick: () => addClass(date) }, 'Add an extra class'),
          state.courses.length > 0 && h('a', { class: 'btn plain', href: '#/leave' }, 'Plan time off'),
          state.courses.some(c => c.parts.some(p => p.days.length)) && h('a', { class: 'btn plain', href: '#/routine' }, 'Edit routine'),
          planned.length > 0 && h('button', { type: 'button', class: 'btn plain', onclick: () => act('No classes on this day', () => { T.holidays.push({ date, name: 'No classes' }); state.log = state.log.filter(r => !planned.some(p => p.id === r.id)); }) }, 'No classes this day'),
          mine && h('button', { type: 'button', class: 'btn plain', onclick: () => act('Classes are back on this day', () => { T.holidays = T.holidays.filter(x => x.date !== date); }) }, 'Classes were held after all')),
        state.courses.length > 0 && comingUp(date > now ? date : now)),
      noticeBoard())];
}
