import { state, cleanCourse, cleanPart, newCourse, defaultScheme } from '../store.js';
import { h, fill, field, select, number, stepper, confirmBox, fix, plural } from '../ui.js';
import { act, go } from '../app.js';
import { planned, SCHEMES, theoryScheme } from '../calc.js';
import { DAYS, WEEK, nextPair, shortDate, today } from '../calendar.js';
import { ELECTIVES, PLAN, POOL } from '../catalog.js';

// Class days, how often, and what has already happened. Used for a new profile and for editing one course.
export function partEditor(course, part, term, changed, { days = true, before = true, times = false, brief = false } = {}) {
  const box = h('div', { class: 'part' });
  const draw = () => {
    const set = fn => v => { fn(v); draw(); changed(); }, auto = planned({ ...part, total: undefined }, term.weeks), pair = part.every === 2 && part.days.length === 1 ? nextPair(term, part.days[0], today()) : [];
    fill(box, course.parts.length > 1 && h('h4', null, part.name),
      !brief && h('div', { class: 'line' }, h('span', null, 'Classes a week'), part.every === 2 ? h('b', null, 'One every other week') : stepper(part.perWeek, set(n => { part.perWeek = n; if (part.days.length > n) part.days = part.days.slice(0, n); }), { max: 7, label: 'classes a week' })),
      course.type !== 'theory' && h('div', { class: 'line' }, h('span', null, 'Meets'), h('div', { class: 'seg', role: 'group', 'aria-label': 'How often it meets' }, [[1, 'Every week'], [2, 'Every other week']].map(([v, t]) => h('button', { type: 'button', 'aria-pressed': String(part.every === v), onclick: () => { part.every = v; if (v === 2) { part.perWeek = 1; part.days = part.days.slice(0, 1); } draw(); changed(); } }, t)))),
      !brief && h('div', { class: 'line' }, h('span', null, `Total in ${term.weeks} weeks`), stepper(part.total ?? auto, set(n => { if (n === auto) delete part.total; else part.total = n; }), { max: 150, label: 'classes in the semester' })),
      days && [h('div', { class: 'line' }, h('span', null, 'Class days'), h('div', { class: 'days', role: 'group', 'aria-label': 'Class days' }, WEEK.map(d => h('button', { type: 'button', 'aria-pressed': String(part.days.includes(d)), 'aria-label': DAYS[d], onclick: () => { if (part.days.includes(d)) part.days = part.days.filter(x => x !== d); else part.days = part.every === 2 ? [d] : [...part.days, d]; if (part.every !== 2 && part.days.length > part.perWeek) part.perWeek = part.days.length; draw(); changed(); } }, DAYS[d].slice(0, 3))))),
        pair.length === 2 && h('div', { class: 'line' }, h('span', null, 'Your next one is on'), h('div', { class: 'seg', role: 'group', 'aria-label': 'Next lab date' }, pair.map(p => h('button', { type: 'button', 'aria-pressed': String(part.phase === p.phase), onclick: () => { part.phase = p.phase; draw(); changed(); } }, shortDate(p.date))))),
        times && part.days.length > 0 && h('div', { class: 'line' }, h('span', null, 'Starts at (optional)'), h('div', { class: 'times' }, WEEK.filter(d => part.days.includes(d)).map(d => h('label', null, DAYS[d].slice(0, 3), h('input', { type: 'time', value: part.times?.[d] || '', onchange: e => { part.times = { ...part.times, [d]: e.target.value }; changed(); } }))))),
        times && (!brief || part.days.length > 0) && h('label', { class: 'line' }, h('span', null, 'Room (optional)'), h('input', { type: 'text', class: 'room', maxlength: 30, value: part.room || '', oninput: e => { part.room = e.target.value; changed(); } })),
        !brief && h('div', { class: 'line' }, h('span', null, 'One sitting counts as'), select(part.count, [[1, 'one attendance'], [2, 'two attendances'], [3, 'three attendances']], set(v => { part.count = Number(v); }), { 'aria-label': 'Attendances in one sitting' }))],
      before && h('div', { class: 'line before' }, h('span', null, 'Before today'), h('span', { class: 'so-far' }, 'attended', number(part.base?.attended || '', v => { part.base = { held: part.base?.held || 0, attended: Number(v) || 0 }; if (part.base.attended > part.base.held) { part.base.held = part.base.attended; box.querySelector('.held').value = part.base.held; } changed(); }, { 'aria-label': 'Classes attended before today', placeholder: '0', max: 300 }), 'of', number(part.base?.held || '', v => { part.base = { held: Number(v) || 0, attended: part.base?.attended || 0 }; changed(); }, { 'aria-label': 'Classes held before today', placeholder: '0', class: 'held', max: 300 }), 'held')));
  }; draw(); return box;
}
export const twoParts = course => course.parts.length > 1;
export function splitParts(course, on) { // hardware and software labs are counted apart and marked together
  const p = course.parts[0];
  course.parts = on ? [cleanPart({ ...p, id: p.id, name: 'Hardware' }), cleanPart({ ...p, id: 'sw', name: 'Software', days: [], base: null, total: undefined })] : [cleanPart({ ...p, name: '' })];
}
export function tidy(course) { for (const p of course.parts) { if (p.base) { p.base.held = Math.max(p.base.held, p.base.attended); if (!p.base.held) delete p.base; } } return cleanCourse(course); }

function schemeEditor(c, changed) {
  const box = h('div'), draw = () => {
    const sum = h('p', { class: 'sum' }), total = () => { const t = c.scheme.reduce((s, x) => s + Number(x.weight || 0), 0); sum.className = `sum ${Math.abs(t - 100) < .01 ? '' : 'bad'}`; sum.textContent = Math.abs(t - 100) < .01 ? 'Adds up to 100.' : `Adds up to ${fix(t, 2)}. It must be 100.`; changed(); };
    fill(box, c.type === 'theory' && h('div', { class: 'presets' }, Object.entries(SCHEMES).map(([k, s]) => h('button', { type: 'button', class: 'preset', onclick: () => { const old = c.scheme; c.scheme = theoryScheme(k).map(n => { const o = old.find(x => x.id === n.id && x.kind === n.kind); return !o ? n : n.kind === 'items' ? { ...n, items: o.items, plan: Math.max(n.plan, o.items.length) } : n.kind === 'exam' ? { ...n, got: o.got, of: o.got === '' ? n.of : o.of } : n; }); draw(); } }, h('b', null, s.name), h('span', null, s.note)))),
      h('table', { class: 'grid scheme' }, h('thead', null, h('tr', null, ['Part of the marks', 'Out of 100', 'How many', ''].map(t => h('th', { scope: 'col' }, t)))), h('tbody', null, c.scheme.map((s, i) => h('tr', null, h('td', null, h('input', { type: 'text', value: s.name, maxlength: 40, 'aria-label': 'Name', oninput: e => { s.name = e.target.value; } })), h('td', null, number(s.weight, v => { const was = s.weight; s.weight = Math.min(100, Number(v) || 0); if (s.kind === 'exam' && s.got === '' && s.of === was) s.of = s.weight || 1; total(); }, { 'aria-label': `${s.name}, marks out of 100`, max: 100 })),
        h('td', { class: 'how' }, s.kind === 'items' ? [number(s.plan, v => { s.plan = Math.max(1, Math.round(Number(v)) || 1); while (s.items.length > s.plan && !s.items.at(-1).got && s.items.at(-1).got !== 0) s.items.pop(); changed(); }, { 'aria-label': `${s.name}, how many`, min: 1, max: 20 }), select(s.best || 0, [[0, 'all count'], ...[1, 2, 3, 4, 5, 6].map(n => [n, `best ${n}`])], v => { s.best = Number(v); changed(); }, { 'aria-label': 'Which ones count' })] : s.kind === 'att' ? 'From attendance' : 'One'),
        h('td', null, h('button', { type: 'button', class: 'link', onclick: () => { c.scheme.splice(i, 1); draw(); } }, 'Remove')))))),
      sum, h('div', { class: 'mini' }, h('button', { type: 'button', class: 'link', onclick: () => { c.scheme.push({ id: `x${Date.now() % 1e7}`, name: 'Another part', kind: 'items', weight: 0, plan: 1, best: 0, items: [] }); draw(); } }, 'Add a part'), !c.scheme.some(s => s.kind === 'att') && h('button', { type: 'button', class: 'link', onclick: () => { c.scheme.unshift({ id: 'att', name: 'Attendance', kind: 'att', weight: 10 }); draw(); } }, 'Add attendance marks')));
    total();
  }; draw(); return box;
}

export function editView(id) {
  const old = state.courses.find(c => c.id === id), c = old ? structuredClone(old) : newCourse('theory', 3), problem = h('p', { class: 'flag bad', role: 'alert', hidden: true });
  if (!old && id !== 'new') { go('courses'); return []; }
  const parts = h('div'), marks = h('div'), nothing = () => {};
  const drawParts = () => fill(parts, c.type === 'lab' && h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: twoParts(c), onchange: e => { splitParts(c, e.target.checked); drawParts(); } }), h('span', null, 'Has separate hardware and software labs', h('small', null, 'Each keeps its own count. Attendance marks use both together.'))), c.parts.map(p => partEditor(c, p, state.term, nothing, { times: true })));
  const drawMarks = () => fill(marks, schemeEditor(c, nothing)); drawParts(); drawMarks();
  const known = [...(PLAN[state.profile.dept] || []).flat(), ...(ELECTIVES[state.profile.dept] || []), ...(state.profile.dept === 'TVE' && POOL[state.profile.spec] || []).flat()].filter(r => r[0]);
  const title = h('input', { type: 'text', value: c.title === 'Untitled course' ? '' : c.title, maxlength: 90, oninput: e => { c.title = e.target.value; } }), credit = number(c.credit, v => { c.credit = Number(v) || 0; }, { max: 20 });
  const setType = v => { c.type = v; if (!old) { c.scheme = defaultScheme(v); c.parts = newCourse(v, c.credit).parts; } drawParts(); drawMarks(); };
  const type = select(c.type, [['theory', 'Theory'], ['lab', 'Lab'], ['project', 'Project or training']], setType);
  const code = h('input', { type: 'text', value: c.code, maxlength: 30, list: 'codes', placeholder: 'EEE 4301', oninput: e => { c.code = e.target.value; const k = known.find(r => r[0].toLowerCase() === c.code.trim().toLowerCase()); if (k && !old) { [c.code, c.title] = k; c.credit = k[3]; title.value = k[1]; credit.value = k[3]; type.value = k[2]; setType(k[2]); } } });
  return [h('p', { class: 'crumb' }, h('a', { href: old ? `#/course/${id}` : '#/courses' }, old ? c.code || c.title : 'Courses')), h('h1', null, old ? 'Edit course' : 'Add a course'),
    h('form', { class: 'form', onsubmit: e => { e.preventDefault();
      const t = c.scheme.reduce((s, x) => s + Number(x.weight || 0), 0), wrong = !(c.code.trim() || (c.title.trim() && c.title !== 'Untitled course')) ? 'Give the course a code or a title.' : !(c.credit > 0) ? 'Set the credits.' : Math.abs(t - 100) > .01 ? `The marks split adds up to ${fix(t, 2)}. It must be 100.` : '';
      problem.hidden = !wrong; problem.textContent = wrong; if (wrong) { problem.scrollIntoView({ block: 'center' }); return; }
      if (c.title === 'Untitled course') c.title = c.code; const next = tidy(c); act(old ? 'Course saved' : 'Course added', () => { if (old) { Object.assign(old, next); if (!next.expect) delete old.expect; if (next.late == null) delete old.late; const keep = new Set(next.parts.map(p => p.id)); state.log = state.log.filter(r => r.course !== id || keep.has(r.part)); } else state.courses.push(next); }); go(`course/${next.id}`); } },
      h('div', { class: 'two' }, field('Course code', code), field('Title', title), field('Credits', credit), field('Type', type)), h('datalist', { id: 'codes' }, known.map(r => h('option', { value: r[0] }, r[1]))),
      h('h2', null, 'Classes'), parts,
      h('div', { class: 'line' }, h('span', null, 'Coming late counts as'), select(c.late ?? 'same', [['same', 'the same as other courses'], [1, 'present'], [.5, 'half'], [0, 'absent']], v => { if (v === 'same') delete c.late; else c.late = Number(v); })),
      h('h2', null, 'Marks split'), marks, problem,
      h('div', { class: 'actions' }, h('button', { class: 'btn' }, old ? 'Save course' : 'Add course'), h('a', { class: 'btn plain', href: old ? `#/course/${id}` : '#/courses' }, 'Cancel'),
        old && h('button', { type: 'button', class: 'btn danger', onclick: () => confirmBox('Delete this course?', `${c.code || c.title}, its marks and its ${plural(state.log.filter(r => r.course === id).length, 'marked class', 'marked classes')} will be removed.`, 'Delete course', () => { act('Course deleted', () => { state.courses = state.courses.filter(x => x.id !== id); state.log = state.log.filter(r => r.course !== id); }); go('courses'); }) }, 'Delete course')))];
}
