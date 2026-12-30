// First run: the questions on a glass sheet over the campus.
import { DEPTS, SPECS, clean, newCourse, semestersOf, set, state } from '../store.js';
import { h, fill, field, select, stepper, number, plural, fix, toast, confirmBox } from '../ui.js';
import { TERMS, suggestTerm, today, countWeeks, validDate, shortDate, monthName } from '../calendar.js';
import { DEFAULT_RULES } from '../calc.js';
import { planFor } from '../catalog.js';
import { MEETINGS, classEditor, meeting, setMeeting, splitParts, tidy } from './edit.js';
import { go, refresh } from '../app.js';
import { unpack } from '../share.js';
import { readBackup } from './settings.js';
import { signInBox } from './section.js';
import { codeKey } from '../merge.js';
import { recordList } from './records.js';

let draft = null;
const fresh = () => ({ dept: '', spec: '', name: '', semester: 0, term: suggestTerm(today()), courses: null, from: '' });
const sameAs = d => d.redo && state && d.dept === state.profile.dept && d.semester === state.profile.semester && (d.spec || '') === (state.profile.spec || '');
const fromPlan = d => {
  if (sameAs(d)) return state.courses.map(c => ({ ...structuredClone(c), on: true }));
  return planFor(d.dept, d.semester, d.spec).map(({ row: [code, title, type, credit], on }) => {
    const old = d.redo && code && state?.courses.find(c => codeKey(c) === codeKey({ code }) && c.title === title); // in both lists: keep its marks. Departments reuse codes, so the title counts too
    return old ? { ...structuredClone(old), on: true } : { ...newCourse(type, credit, { code, title }), on };
  });
};

export function useRoutine(r) { draft = { ...fresh(), ...r, name: state?.profile.name || '', courses: r.courses.map(c => ({ ...c, on: true })), from: 'link' }; }
// Each step has its own address, so the browser's Back button and the swipe on a phone go back one step.
export function setupView(arg) {
  draft ||= fresh(); const d = draft, box = h('div', { class: 'setup-body' }), step = Math.min(Math.max(0, parseInt(arg, 10) || 0), d.courses ? 3 : d.dept ? 1 : 0);
  const next = () => go(`setup/${step + 1}`), back = () => go(`setup/${step - 1}`);
  document.documentElement.dataset.dept = d.dept || 'IUT'; fill(box, STEPS[step](d, next, back));
  if (step) setTimeout(() => box.querySelector('h2')?.focus({ preventScroll: true }));
  const bar = [step > 0 && !(step === 1 && d.next) && h('button', { type: 'button', class: 'link', onclick: back }, step === 1 ? 'Change department' : 'Go back'), state?.courses.length > 0 && h('button', { type: 'button', class: 'link', onclick: () => { cancelSetup(); go(''); } }, 'Cancel, keep my record as it is')].filter(Boolean);
  const view = h('div', { class: 'setup' }, h('div', { class: 'setup-side glass' }, h('p', { class: 'setup-head' }, h('img', { src: 'img/iut.png', width: 40, height: 58, alt: 'Islamic University of Technology' }), 'IUT Academic Tracker'), bar.length > 0 && h('p', { class: 'setup-bar' }, bar), box));
  return [view];
}
const top = (n, title, text) => [n > 0 && h('p', { class: 'stepno' }, `Step ${n} of 4`), h('h2', { tabindex: -1 }, title), text && h('p', { class: 'muted' }, text)];
const foot = (back, label, next, ready = true) => h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn', disabled: !ready, onclick: next }, label), back && h('button', { type: 'button', class: 'btn plain', onclick: back }, 'Back'));

const ordinal = n => `${n}${['st', 'nd', 'rd'][n - 1] || 'th'}`;
const STEPS = [
  (d, next) => [...top(1, 'Which department are you in?'),
    h('div', { class: 'depts' }, Object.entries(DEPTS).map(([k, v]) => h('button', { type: 'button', 'data-dept': k, onclick: () => { if (d.dept !== k) { d.courses = null; d.spec = ''; if (d.semester > semestersOf(k)) d.semester = 0; } d.dept = k; next(); } }, h('b', null, k), h('span', null, v.name)))),
    !state && recordList(),
    h('p', { class: 'muted' }, 'Track attendance, marks and CGPA by IUT’s rules. Free, and it works without an account.'),
    h('p', null, 'Used the tracker before? ', h('button', { type: 'button', class: 'link', onclick: () => signInBox(() => { if (state) { cancelSetup(); refresh(); } else toast('Signed in. This account has no record yet, so set it up here.'); }) }, 'Sign in with Google')),
    h('label', { class: 'link file' }, 'Restore from a backup file', h('input', { type: 'file', accept: '.json,application/json', onchange: e => readBackup(e.target.files[0]) })),
    h('p', { class: 'muted' }, 'By using the tracker you accept the ', h('a', { href: 'terms.html' }, 'terms'), '. The ', h('a', { href: 'privacy.html' }, 'privacy policy'), ' says what is stored and where.')],
  (d, next, back) => {
    const picks = h('div'), dates = h('details', { class: 'dates-box' }), nav = h('div'), body = h('div');
    const tve = d.dept === 'TVE', years = semestersOf(d.dept) / 2, ready = () => d.semester > 0 && (!tve || d.spec) && d.term.end > d.term.start;
    const pick = n => { if (d.semester !== n) d.courses = null; d.semester = n; draw(); };
    const said = h('span'), draw = () => {
      fill(picks, h('div', { class: 'years' }, Array.from({ length: years }, (_, i) => i + 1).map(y => h('div', { role: 'group', 'aria-label': `Year ${y}` }, h('span', null, `Year ${y}`), [2 * y - 1, 2 * y].map(n => h('button', { type: 'button', 'aria-pressed': String(d.semester === n), 'data-sem': n, onclick: () => pick(n) }, ordinal(n)))))),
        tve && h('div', { class: 'spec' }, h('h3', { id: 'spec' }, 'Your specialization'), h('div', { class: 'seg', role: 'group', 'aria-labelledby': 'spec' }, SPECS.map(([k, name]) => h('button', { type: 'button', 'aria-pressed': String(d.spec === k), 'data-spec': k, onclick: () => { if (d.spec !== k) d.courses = null; d.spec = k; draw(); } }, name)))));
      fill(said, `${d.term.name}: ${shortDate(d.term.start)} to ${shortDate(d.term.end)}, ${d.term.weeks} weeks`);
      fill(nav, foot(back, 'Continue', () => { d.courses ||= fromPlan(d); next(); }, ready()), !ready() && h('p', { class: 'muted' }, !d.semester ? 'Tap your semester to continue.' : tve && !d.spec ? 'Tap your specialization to continue.' : 'Check the class dates to continue.'));
    };
    fill(body, termEditor(d.term, draw)); fill(dates, h('summary', null, h('b', null, 'Class dates'), said), body); draw();
    return [...top(2, 'Which semester are you in?', `Your semester at IUT, from 1st to ${ordinal(semestersOf(d.dept))}.`), picks, dates,
      h('label', { class: 'field' }, h('span', { class: 'label' }, 'Your name (optional)'), h('input', { type: 'text', value: d.name, maxlength: 40, autocomplete: 'name', oninput: e => { d.name = e.target.value; } })), nav]; },
  (d, next, back) => { const box = h('div'); const draw = () => {
    const on = d.courses.filter(c => c.on), group = (t, type) => { const l = d.courses.filter(c => c.type === type); return [l.length > 0 && h('h3', null, t), l.length > 0 && h('ul', { class: 'pick' }, l.map(c => pick(d, c, draw)))]; };
    const blank = type => { d.courses.push({ ...newCourse(type, type === 'lab' ? 1.5 : 3), title: '', on: true }); draw(); box.querySelectorAll('.pick input[type=text]').forEach(i => { if (!i.value) i.focus(); }); };
    fill(box, !d.courses.length && h('div', { class: 'counts' }, (() => { const n = { theory: 6, lab: 4 }; return [h('div', { class: 'line' }, h('span', null, 'Theory courses'), stepper(6, v => { n.theory = v; }, { max: 12, label: 'theory courses' })), h('div', { class: 'line' }, h('span', null, 'Labs'), stepper(4, v => { n.lab = v; }, { max: 12, label: 'labs' })), h('button', { type: 'button', class: 'btn', onclick: () => { for (const t of ['theory', 'lab']) for (let i = 1; i <= n[t]; i++) d.courses.push({ ...newCourse(t, t === 'lab' ? .75 : 3), title: `${t === 'lab' ? 'Lab' : 'Course'} ${i}`, on: true }); draw(); } }, 'Set them up')]; })()),
      group('Theory', 'theory'), group('Labs', 'lab'), group('Projects and training', 'project'),
      d.courses.length > 0 && h('div', { class: 'mini' }, h('button', { type: 'button', class: 'link', onclick: () => blank('theory') }, 'Add a theory course'), h('button', { type: 'button', class: 'link', onclick: () => blank('lab') }, 'Add a lab')),
      d.courses.length > 0 && h('p', { class: 'sum' }, `${plural(on.length, 'course')}, ${fix(on.reduce((s, c) => s + c.credit, 0), 2)} credits`), foot(back, 'Continue', next, on.length > 0));
  }; draw();
    return [...top(3, 'Check your courses', d.from ? 'These came with the link.' : d.dept === 'TVE' ? `This is semester ${d.semester} in the published three-year BSc curriculum. Tick the specialization courses and labs you are taking; the rest are ticked for you.` : planFor(d.dept, d.semester).length ? `This is semester ${d.semester} in the published ${d.dept} curriculum. Untick what you are not taking, and change how often each one meets if yours is different.` : `How many courses do you have? You can name them now or later.`), box]; },
  (d, next, back) => { const on = d.courses.filter(c => c.on && c.parts.some(p => p.perWeek)); const started = today() > d.term.start;
    return [...top(4, 'Class days and attendance so far', `Both are optional. Set your class days and each day’s classes appear by themselves.${started ? ' If you know how many classes you have already had, enter them so your percentage starts right.' : ''}`),
      on.map((c, i) => h('details', { class: 'course-box', open: i === 0 }, h('summary', null, h('b', null, c.code || c.title), c.code && h('span', null, c.title)), classEditor(c, d.term, () => {}, { before: started }))),
      foot(back, 'Start tracking', () => finish(d))]; },
];
function pick(d, c, draw) {
  const p = c.parts[0], sets = c.parts.length > 1;
  return h('li', { class: c.on ? '' : 'off' }, h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: c.on, 'aria-label': `Taking ${c.code || c.title || 'this course'}`, onchange: e => { c.on = e.target.checked; draw(); } }),
    c.code ? h('span', null, h('b', null, c.code), h('small', null, c.title)) : h('input', { type: 'text', value: c.title, placeholder: 'Course code or title', 'aria-label': 'Course code or title', maxlength: 90, oninput: e => { c.title = e.target.value; } })),
    c.on && h('div', { class: 'pick-set' }, h('label', null, 'Credits', number(c.credit, v => { c.credit = Number(v) || 0; }, { max: 20, step: .25, onchange: draw })),
      c.type === 'lab' ? [sets ? select(meeting(c), meeting(c) === 'own' ? [...MEETINGS, ['own', 'Set separately']] : MEETINGS, v => { if (v !== 'own') setMeeting(c, v); }, { class: 'meet', 'aria-label': 'How the hardware and software labs meet' }) : select(p.every, [[1, 'every week'], [2, 'every other week']], v => { p.every = Number(v); p.perWeek = 1; p.days = p.days.slice(0, 1); }, { 'aria-label': 'How often it meets' }), h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: sets, onchange: e => { splitParts(c, e.target.checked); draw(); } }), h('span', null, 'Hardware and software'))]
        : c.type === 'theory' && h('span', { class: 'per' }, stepper(p.perWeek, v => { p.perWeek = v; }, { max: 7, label: `classes a week, ${c.code || c.title}` }), 'a week')));
}
export function termEditor(term, changed) {
  const box = h('div', { class: 'term' }), draw = () => { const date = (k, label) => field(label, h('input', { type: 'date', value: term[k], onchange: e => { if (!validDate(e.target.value)) return; term[k] = e.target.value; term.id = 'own'; if (term.end > term.start) term.weeks = countWeeks(term); draw(); changed?.(); } }));
    fill(box, field('Dates to use', select(term.id, [...TERMS.map(t => [t.id, `${t.name}, from ${monthName(t.start)}`]), ['own', 'My own dates']], v => { const t = TERMS.find(x => x.id === v); if (t) Object.assign(term, structuredClone(t)); else { term.id = 'own'; term.name = 'Semester'; } draw(); changed?.(); })),
      h('div', { class: 'two' }, date('start', 'First day of classes'), date('end', 'Last day of classes')),
      h('div', { class: 'line' }, h('span', null, 'Weeks of classes'), h('div', { class: 'seg', role: 'group', 'aria-label': 'Weeks of classes' }, [...new Set([14, 15, 16, term.weeks])].sort((a, b) => a - b).map(n => h('button', { type: 'button', 'aria-pressed': String(term.weeks === n), onclick: () => { term.weeks = n; draw(); changed?.(); } }, n)))),
      term.end <= term.start && h('p', { class: 'flag bad' }, 'The last day must come after the first.')); }; draw(); return box;
}
function finish(d, sure) {
  const courses = d.courses.filter(c => c.on).map(({ on, ...c }) => tidy(c)), now = today(), ids = new Set(courses.map(c => c.id));
  const old = d.redo && state, log = old ? old.log.filter(r => ids.has(r.course)) : [], lost = old ? old.log.length - log.length : 0, kept = old && old.courses.some(c => ids.has(c.id));
  if (lost && !sure) return confirmBox('Change your courses?', `${plural(lost, 'marked class belongs', 'marked classes belong')} to courses that are not in the new list, and will be deleted. Courses in both lists keep theirs.`, 'Change them', () => finish(d, true));
  const past = old && !old.past.some(p => p.gpa !== '' || p.courses) ? [] : (state?.past || []).slice(0, d.semester - 1);
  set(clean({ profile: { name: d.name.trim(), dept: d.dept, semester: d.semester, spec: d.spec }, term: d.term, rules: d.rules || DEFAULT_RULES, since: kept ? old.since : now > d.term.start ? now : d.term.start, courses, log, tasks: old ? old.tasks : [], past, target: state?.target ?? '', saved: old ? old.saved : 0, ...(sameAs(d) && old.section && { section: old.section }) }));
  navigator.storage?.persist?.().catch(() => {}); draft = null; go('');
}
// Chose the wrong department or semester: go through setup again. Nothing changes until the last step.
export function changeSetup() { const p = state.profile; draft = { ...fresh(), dept: p.dept, spec: p.spec || '', name: p.name, semester: p.semester, term: structuredClone(state.term), rules: state.rules, redo: true }; go('setup/0'); }
// Next semester: keep the student and their past results, choose courses again.
export function startAt(profile, semester) { draft = { ...fresh(), dept: profile.dept, spec: profile.spec || '', name: profile.name, semester, next: true }; go('setup/1'); }
export async function join(code) {
  try { useRoutine(await unpack(code)); return true; } catch { toast('That link is damaged. Ask for it to be sent again.'); return false; }
}
export const inSetup = () => !!draft;
export const cancelSetup = () => { draft = null; };
