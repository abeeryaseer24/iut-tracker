import { state, uid, save } from '../store.js';
import { h, fill, number, select, fix, plural, dialog } from '../ui.js';
import { act, forecast, refresh } from '../app.js';
import { GRADES, gpa, semesterGpa, cgpa, neededGpa, standingClass } from '../calc.js';
import { TOTALS, planFor } from '../catalog.js';

const two = n => n == null ? '–' : (Math.floor(n * 100 + 1e-6) / 100).toFixed(2);
const grades = [['', '–'], ...GRADES.map(([g]) => [g, g])];

// A past semester entered course by course. The GPA is worked out from the grades.
function semesterCourses(s, n) {
  if (!s.courses) { s.courses = planFor(state.profile.dept, n + 1, state.profile.spec).map(({ row: [code, title, , credit] }) => ({ code, title, credit, grade: '' })); if (!s.courses.length) s.courses = Array.from({ length: 6 }, () => ({ code: '', title: '', credit: 3, grade: '' })); }
  const body = h('div'), out = h('p', { class: 'result' }), tell = () => { const g = semesterGpa(s); fill(out, h('b', null, two(g.gpa)), ` over ${fix(g.credits, 2)} credits`); };
  const draw = () => { fill(body, h('table', { class: 'grid sem' }, h('thead', null, h('tr', null, ['Course', 'Credit', 'Grade', ''].map(t => h('th', { scope: 'col' }, t)))), h('tbody', null, s.courses.map((c, i) => h('tr', null, h('td', null, h('input', { type: 'text', value: [c.code, c.title].filter(Boolean).join(' '), 'aria-label': 'Course', oninput: e => { c.code = ''; c.title = e.target.value; } })), h('td', null, number(c.credit, v => { c.credit = Number(v) || 0; tell(); }, { 'aria-label': 'Credits' })), h('td', null, select(c.grade, grades, v => { c.grade = v; tell(); }, { 'aria-label': 'Grade' })), h('td', null, h('button', { type: 'button', class: 'link', onclick: () => { s.courses.splice(i, 1); draw(); } }, 'Remove')))))), h('button', { type: 'button', class: 'link', onclick: () => { s.courses.push({ code: '', title: '', credit: 3, grade: '' }); draw(); } }, 'Add a course')); tell(); }; draw();
  dialog(s.name, [body, out], [['Use only the total', () => act(null, () => { const g = semesterGpa(s); s.credits = g.credits || s.credits; s.gpa = g.gpa == null ? s.gpa : Number(g.gpa.toFixed(4)); delete s.courses; }), 'plain'], ['Save grades', () => { if (!semesterGpa(s).credits) delete s.courses; save(); refresh(); }]]).addEventListener('close', () => { if (s.courses && !semesterGpa(s).credits) delete s.courses; save(); refresh(); });
}

export function cgpaView() {
  while (state.past.length < state.profile.semester - 1) state.past.push({ id: uid(), name: `Semester ${state.past.length + 1}`, credits: TOTALS[state.profile.dept]?.[state.past.length] ?? '', gpa: '' });
  const live = h('div'), summary = h('div', { class: 'tally' }), goal = h('div');
  const calc = () => {
    const now = state.courses.map(c => ({ c, ...forecast(c) })), sure = now.filter(x => x.point != null), done = cgpa(state.past), sem = gpa(sure.map(x => ({ credit: x.c.credit, point: x.point })));
    const all = gpa([{ credit: done.credits, point: done.gpa ?? 0 }, { credit: sem.credits, point: sem.gpa ?? 0 }].filter(x => x.credit));
    return { now, sure, done, sem, all };
  };
  const drawSummary = () => { const { sure, done, sem, all, now } = calc();
    fill(summary, h('dl', null, h('div', null, h('dt', null, 'CGPA so far'), h('dd', null, two(done.gpa)), h('dd', null, done.credits ? `${fix(done.credits, 2)} credits` : 'Enter your past results below')), h('div', null, h('dt', null, 'This semester, heading for'), h('dd', null, two(sem.gpa)), h('dd', null, sure.length ? sure.length === now.length ? 'all courses' : `${sure.length} of ${plural(now.length, 'course')}` : 'Enter marks or choose grades')), h('div', { class: 'main' }, h('dt', null, 'Projected CGPA'), h('dd', null, two(all.gpa)), h('dd', null, all.gpa != null ? standingClass(all.gpa) : ''))));
    drawGoal(); };
  const drawGoal = () => { const { done } = calc(), t = Number(state.target), sem = state.courses.reduce((s, c) => s + c.credit, 0), totals = TOTALS[state.profile.dept], left = totals ? Math.max(0, totals.reduce((a, b) => a + b, 0) - done.credits) : 0, n = neededGpa(t, done, sem), rest = neededGpa(t, done, left), say = v => v > 4 ? 'above 4.00, so it is not possible' : v <= 0 ? 'any passing result' : (Math.ceil(v * 100 - 1e-6) / 100).toFixed(2);
    fill(goal, t > 0 && sem > 0 && h('table', { class: 'grid facts' }, h('tbody', null, h('tr', null, h('th', { scope: 'row' }, 'GPA needed this semester to be there by its end'), h('td', null, say(n))), left > sem && h('tr', null, h('th', { scope: 'row' }, `Average GPA needed over the ${fix(left, 2)} credits to graduation`), h('td', null, say(rest)))))); };
  const drawNow = () => { const { now } = calc();
    fill(live, state.courses.length ? h('table', { class: 'grid now' }, h('thead', null, h('tr', null, ['Course', 'Credit', 'From your marks', 'Count it as', 'Points'].map(t => h('th', { scope: 'col' }, t)))), h('tbody', null, now.map(({ c, auto, point }) => h('tr', null, h('th', { scope: 'row' }, h('a', { href: `#/course/${c.id}` }, c.code || c.title), c.code && h('span', null, c.title)), h('td', null, fix(c.credit, 2)), h('td', null, auto || '–'), h('td', null, select(c.expect || '', [['', auto ? `From marks (${auto})` : 'Not set'], ...GRADES.map(([g]) => [g, g])], v => { if (v) c.expect = v; else delete c.expect; save(); drawNow(); drawSummary(); }, { 'aria-label': `Grade to count for ${c.code || c.title}` })), h('td', null, point == null ? '–' : point.toFixed(2)))))) : h('p', null, 'Add your courses first.')); };
  const past = h('table', { class: 'grid past' }, h('thead', null, h('tr', null, ['Semester', 'Credits', 'GPA', ''].map(t => h('th', { scope: 'col' }, t)))), h('tbody', null, state.past.map((s, i) => { const g = semesterGpa(s); return h('tr', null, h('th', { scope: 'row' }, s.name || `Semester ${i + 1}`), s.courses ? [h('td', null, fix(g.credits, 2)), h('td', null, two(g.gpa))] : [h('td', null, number(s.credits, v => { s.credits = v === '' ? '' : Math.min(60, Number(v)); save(); drawSummary(); }, { 'aria-label': `${s.name} credits`, max: 60 })), h('td', null, number(s.gpa, (v, el) => { s.gpa = v === '' ? '' : Math.min(4, Number(v)); if (Number(v) > 4) el.value = 4; save(); drawSummary(); }, { 'aria-label': `${s.name} GPA`, max: 4, placeholder: '0.00' }))], h('td', null, h('button', { type: 'button', class: 'link', onclick: () => semesterCourses(s, i) }, s.courses ? 'See grades' : 'Enter by course'))); })));
  drawNow(); drawSummary();
  return [h('h1', null, 'CGPA'), summary,
    h('h2', null, 'This semester'), h('p', null, 'Each grade follows the marks you have entered, as if the rest goes the same way. Pick a grade yourself to try something else.'), live,
    h('h2', null, 'Past semesters'), state.past.length ? past : h('p', null, 'You are in your first semester, so there is nothing to add yet.'),
    h('h2', null, 'Aim for a CGPA'), h('label', { class: 'inline' }, 'I want to reach ', number(state.target, v => { state.target = v === '' ? '' : Math.min(4, Number(v)); save(); drawGoal(); }, { max: 4, placeholder: '3.75', 'aria-label': 'Target CGPA' })), goal,
    h('p', { class: 'muted' }, 'GPA is grade points times credits, divided by credits. 3.75 and above is First Class with Honours; 3.00 and above is First Class.')];
}
