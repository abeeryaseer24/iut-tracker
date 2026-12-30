import { state, set, clean, save, DEPTS, SPECS, semestersOf } from '../store.js';
import { h, fill, field, select, number, dialog, confirmBox, toast, download, fix, plural } from '../ui.js';
import { act, forecast, go, refresh, daysSinceBackup } from '../app.js';
import { termEditor, startAt, changeSetup } from './setup.js';
import { recordsPanel } from './records.js';
import { others } from '../records.js';
import { reminderFile, shortDate, today, validDate } from '../calendar.js';
import { pack } from '../share.js';
import { prompt, installed, steps } from '../install.js';
import { account, signOut, forgetOwner } from '../cloud.js';
import { accountPanel } from './section.js';
import { reportBox } from './report.js';

const home = () => location.href.split('#')[0];
export async function readBackup(file) {
  if (!file) return;
  let next = null; try { if (file.size < 8e6) next = clean(JSON.parse(await file.text())); } catch { /* handled below */ }
  if (!next) return toast('That is not a backup from this tracker.');
  const use = () => { set(next); go(''); refresh(); toast('Backup restored'); };
  if (state) confirmBox('Replace what is here?', `The backup has ${plural(next.courses.length, 'course')} and ${plural(next.log.length, 'marked class', 'marked classes')}. Everything now on this device will be replaced by it.`, 'Replace', use); else use();
}
const backup = () => { state.saved = Date.now(); save(); download(`iut-tracker-${today()}.json`, JSON.stringify(state, null, 1), 'application/json'); refresh(); };
async function shareRoutine() {
  const url = `${home()}#/join/${await pack(state)}`, text = `${state.profile.dept} semester ${state.profile.semester} courses and class days for the IUT Academic Tracker`;
  if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title: 'IUT Academic Tracker', text, url }); } catch { /* closed */ } return; }
  try { await navigator.clipboard.writeText(url); toast('Link copied. Paste it in your section’s group.'); } catch { dialog('Copy this link', h('textarea', { rows: 6, readonly: true, onfocus: e => e.target.select() }, url)); }
}
export async function install() { const r = await prompt(); if (r === null) dialog('Install the tracker', h('ol', null, steps('the tracker').map(s => h('li', null, s)))); }

function finishSemester() {
  const rows = state.courses.map(c => ({ code: c.code, title: c.title, credit: c.credit, grade: forecast(c).grade || '' }));
  dialog('Finish this semester', [h('p', null, 'Check the grades against your published result. They are saved to your CGPA, then you set up the next semester. This semester’s attendance and marks are cleared, so a backup is downloaded first.'),
    h('table', { class: 'grid sem' }, h('tbody', null, rows.map(r => h('tr', null, h('th', { scope: 'row' }, r.code || r.title), h('td', null, fix(r.credit, 2)), h('td', null, select(r.grade, [['', 'No grade'], ...['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'D', 'F'].map(g => [g, g])], v => { r.grade = v; }, { 'aria-label': `Grade in ${r.code || r.title}` }))))))],
  [['Cancel', null, 'plain'], ['Save and continue', () => { backup(); const n = state.profile.semester, past = state.past.slice(0, n - 1); while (past.length < n - 1) past.push({ id: `s${past.length}`, name: `Semester ${past.length + 1}`, credits: '', gpa: '' }); past.push({ id: `s${n}-${Date.now() % 1e6}`, name: `Semester ${n}`, credits: '', gpa: '', courses: rows.filter(r => r.grade) }); const to = Math.min(semestersOf(state.profile.dept), n + 1); set(clean({ ...state, profile: { ...state.profile, semester: to }, past, courses: [], log: [], tasks: [] })); startAt(state.profile, to); }]]);
}

const theme = () => { try { return localStorage.getItem('iut-tracker-theme') || 'auto'; } catch { return 'auto'; } };
export function settingsView() {
  const R = state.rules, p = state.profile, custom = h('div'), keep = () => { save(); };
  const drawRules = () => fill(custom, R.scale === 'range' && h('div', { class: 'two' }, field('Full marks from (%)', number(R.full, v => { if (Number(v) > R.zero && Number(v) <= 100) { R.full = Number(v); keep(); } }, { max: 100 })), field('No marks at or below (%)', number(R.zero, v => { if (Number(v) < R.full) { R.zero = Number(v); keep(); } }, { max: 99 })))); drawRules();
  const from = h('input', { type: 'date', onchange: e => { hol.from = e.target.value; to.min = e.target.value; } }), to = h('input', { type: 'date', onchange: e => { hol.to = e.target.value; } }), hol = { name: '', from: '', to: '' }, b = daysSinceBackup();
  const own = state.term.breaks.concat(state.term.holidays.map(x => ({ ...x, from: x.date, to: x.date, day: true })));
  return [h('h1', null, 'Settings'),
    h('section', { class: 'panel' }, h('h2', null, 'You'), field('Name', h('input', { type: 'text', value: p.name, maxlength: 40, autocomplete: 'name', oninput: e => { p.name = e.target.value; keep(); } })),
      h('p', null, h('b', null, `${DEPTS[p.dept].name}, semester ${p.semester}`), p.spec ? `, ${SPECS.find(([k]) => k === p.spec)[1].toLowerCase()} specialization` : ''),
      h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn plain', onclick: changeSetup }, 'Change department or semester'), h('a', { class: 'btn plain', href: '#/routine' }, 'Edit routine'),
      h('button', { type: 'button', class: 'btn', onclick: finishSemester }, 'Finish this semester'))),
    recordsPanel(),
    h('section', { class: 'panel' }, h('h2', null, 'Appearance'), field('Colours', select(theme(), [['auto', 'Same as this device'], ['light', 'Light'], ['dark', 'Dark']], v => { try { if (v === 'auto') localStorage.removeItem('iut-tracker-theme'); else localStorage.setItem('iut-tracker-theme', v); } catch { /* storage closed */ } dispatchEvent(new Event('theme')); refresh(); }))),
    accountPanel(),
    h('section', { class: 'panel' }, h('h2', null, 'Semester dates'), termEditor(state.term, keep),
      h('h3', null, 'Days without classes'), own.length ? h('ul', { class: 'offs' }, own.sort((x, y) => x.from < y.from ? -1 : 1).map(x => h('li', null, h('span', null, h('b', null, x.name), ` ${x.from === x.to ? shortDate(x.from) : `${shortDate(x.from)} to ${shortDate(x.to)}`}`), h('button', { type: 'button', class: 'link', onclick: () => act('Classes are back on those days', () => { if (x.day) state.term.holidays = state.term.holidays.filter(y => y.date !== x.date); else state.term.breaks = state.term.breaks.filter(y => y.from !== x.from || y.name !== x.name); }) }, 'Remove')))) : h('p', { class: 'muted' }, 'None.'),
      h('div', { class: 'add-off' }, field('What', h('input', { type: 'text', maxlength: 40, placeholder: 'Sports week', oninput: e => { hol.name = e.target.value; } })), field('From', from), field('To', to), h('button', { type: 'button', class: 'btn plain', onclick: () => { const end = hol.to || hol.from; if (!validDate(hol.from) || end < hol.from) return toast('Choose the dates first.'); act('Days added', () => { if (end === hol.from) state.term.holidays.push({ date: hol.from, name: hol.name || 'No classes' }); else state.term.breaks.push({ name: hol.name || 'No classes', from: hol.from, to: end }); }); } }, 'Add'))),
    h('section', { class: 'panel' }, h('h2', null, 'Attendance rules'), h('div', { class: 'two' }, field('Attendance marks', select(R.scale, [['range', 'Even scale'], ['table', '2024 catalogue table']], v => { R.scale = v; keep(); drawRules(); })), field('Needed to sit the final (%)', number(R.barred, v => { if (Number(v) > 0 && Number(v) <= 100) { R.barred = Number(v); keep(); } }, { max: 100 })), field('Coming late counts as', select(R.late, [[1, 'Present'], [.5, 'Half'], [0, 'Absent']], v => { R.late = Number(v); keep(); }), 'You can set this for one course on its edit page.')), custom, h('p', null, h('a', { href: '#/rules' }, 'See the IUT rules'))),
    h('section', { class: 'panel' }, h('h2', null, 'Share with your section'), h('p', null, 'Send your courses, class days and semester dates as a link, so classmates do not have to set them up. Your name, attendance and marks are not in it.'), h('button', { type: 'button', class: 'btn', disabled: !state.courses.length, onclick: shareRoutine }, 'Share the routine'),
      h('h3', null, 'Section updates (optional)'), h('p', null, state.section ? 'You are in a section. Classes your CR calls off are marked for you.' : 'If your CR wants to, they can call off a class or post a quiz date once for everyone. The tracker works fully without it.'), h('a', { class: 'btn plain', href: '#/section' }, state.section ? 'Open your section' : 'Join or make a section')),
    h('section', { class: 'panel' }, h('h2', null, 'Backup'), h('p', null, `${account.user ? 'Your account keeps a copy of your record. A backup file is a second one that you hold yourself.' : 'Your records are kept only on this device, and clearing the browser’s data erases them. Sign in above, or download a backup now and then.'} ${b == null ? 'You have not made one yet.' : b === 0 ? 'Last backup: today.' : `Last backup: ${plural(b, 'day')} ago.`}`), h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn', onclick: backup }, 'Download a backup'), h('label', { class: 'btn plain file' }, 'Restore a backup', h('input', { type: 'file', accept: '.json,application/json', onchange: e => { readBackup(e.target.files[0]); e.target.value = ''; } })))),
    h('section', { class: 'panel' }, h('h2', null, 'Reminder'), h('p', null, 'Add an 8 pm reminder on class days to your phone’s own calendar. It stops when classes end.'), h('button', { type: 'button', class: 'btn plain', onclick: () => download('attendance-reminder.ics', reminderFile(state, '20:00', home()), 'text/calendar') }, 'Get the reminder')),
    !installed() && h('section', { class: 'panel' }, h('h2', null, 'Install'), h('p', null, 'Put the tracker on your home screen. It opens like an app and works without internet.'), h('button', { type: 'button', class: 'btn', onclick: install }, 'Install the tracker')),
    h('section', { class: 'panel' }, h('h2', null, 'Help'), h('p', null, 'Something wrong, confusing or missing? Say so and it can be fixed.'), h('button', { type: 'button', class: 'btn plain', onclick: reportBox }, 'Report a problem')),
    h('section', { class: 'panel' }, h('h2', null, 'Remove this record'), h('p', null, `Erase the open record from this device${others().length ? '. The other records here stay' : ' and start again'}.${account.user ? ' You are signed out, and the copy in your account stays.' : ''}`), h('button', { type: 'button', class: 'btn danger', onclick: () => confirmBox('Remove this record?', `Its courses, attendance, marks and past results will be deleted from this device. ${account.user ? 'The copy in your account stays, and comes back when you sign in.' : 'This cannot be undone.'}`, 'Remove this record', async () => { if (account.user) await signOut(); forgetOwner(); set(null); go('setup/0'); refresh(); }) }, 'Remove this record'))];
}
