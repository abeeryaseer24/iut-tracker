// Accounts and sections: signing in, and what the CR tells the class.
import { state } from '../store.js';
import { h, dialog, field, select, codeOf, plural, toast, confirmBox } from '../ui.js';
import { act, go, refresh } from '../app.js';
import { codeKey, findCourse } from '../merge.js';
import { pack, unpack } from '../share.js';
import * as K from '../calendar.js';
import * as C from '../cloud.js';
import { useRoutine } from './setup.js';

const home = () => location.href.split('#')[0];
const linkOf = code => `${home()}#/section/${code}`;
export function google(label = 'Sign in with Google', then) {
  const b = h('button', { type: 'button', class: 'btn', onclick: async () => {
    if (!C.loaded()) { b.disabled = true; b.textContent = 'Please wait'; const ok = await C.warm(); b.disabled = false; b.textContent = label; if (!ok) toast(C.account.problem); return; }
    if (await C.signIn()) { toast('Signed in. Your record is saved to your account.'); then?.(); } else if (C.account.problem) toast(C.account.problem); } }, label);
  if (C.account.busy) { b.disabled = true; b.textContent = 'Please wait'; }
  else if (!C.loaded() && navigator.onLine) { b.disabled = true; C.warm().then(() => { b.disabled = false; }); }
  return b;
}
export function signInBox(done) { const d = dialog('Sign in', [h('p', null, 'Use the Google account you signed in with before. Your courses, attendance and marks come back to this device.'), h('p', null, h('a', { href: 'privacy.html' }, 'Privacy policy')), h('div', { class: 'actions' }, google('Continue with Google', () => { d.close(); done(); }))]); }
const problem = () => C.account.problem && h('p', { class: 'flag warn', role: 'status' }, C.account.problem);
// Run something on the server and say so plainly if it did not work.
export async function tryIt(work, done) { try { await work(); if (done) toast(done); return true; } catch (e) { toast(navigator.onLine ? e?.message === 'gone' ? 'This section was closed.' : 'That did not reach the server. Try again.' : 'No internet. This needs a connection.'); return false; } }
const ago = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? 'just now' : m < 60 ? `${plural(m, 'minute')} ago` : 'earlier today'; };

export function askWhich(theirs) {
  return new Promise(done => { let answer = null; const say = v => () => { answer = v; };
    dialog('Which record do you want to keep?', [h('p', null, `Your account already has a record: ${theirs.profile.dept} semester ${theirs.profile.semester}, ${plural(theirs.courses.length, 'course')} and ${plural(theirs.log.length, 'marked class', 'marked classes')}.`), h('p', null, `This device has a different one: ${state.profile.dept} semester ${state.profile.semester}, ${plural(state.courses.length, 'course')} and ${plural(state.log.length, 'marked class', 'marked classes')}.`), h('p', null, 'The one you do not keep is deleted. Close this to change nothing.')],
      [['Keep this device’s', say('device'), 'plain'], ['Keep my account’s', say('account')]]).addEventListener('close', () => done(answer)); });
}

// Signing in with a different account than the record was saved to would put one person's record in another's account.
export function askOwner(owner, user) {
  return new Promise(done => { let yes = false;
    dialog('Is this record yours?', [h('p', null, `It was saved to ${owner.email || 'another account'}. If you go on, it is copied into ${user.email || 'this account'}.`), h('p', null, 'If you are someone else, cancel and choose “Add another record” in Settings. Your record and theirs then stay apart.')],
      [['Cancel', null, 'plain'], ['It is mine, go on', () => { yes = true; }]]).addEventListener('close', () => done(yes)); });
}

export function accountPanel() {
  const a = C.account;
  return h('section', { class: 'panel' }, h('h2', null, 'Account'), a.user ? [
    h('p', null, 'Signed in as ', h('b', null, a.user.email || a.user.name), '. ', a.busy ? 'Saving to your account.' : a.at && !a.problem ? `Saved to your account ${ago(a.at)}.` : ''), problem(),
    h('div', { class: 'actions' }, a.problem.startsWith('You have been signed out') ? google() : h('button', { type: 'button', class: 'btn', disabled: a.busy, onclick: C.sync }, 'Save now'), h('button', { type: 'button', class: 'btn plain', disabled: a.busy, onclick: async () => { await C.signOut(); toast('Signed out. Your record is still on this device.'); } }, 'Sign out'),
      h('button', { type: 'button', class: 'link', onclick: () => confirmBox('Delete your account?', `The copy of your record on the server is deleted${C.isCR() ? `, and the section ${C.section.name} is closed for everyone` : ''}. What is on this device stays. Google will ask you to sign in once more to confirm. This cannot be undone.`, 'Delete account', () => { tryIt(C.deleteAccount, 'Account deleted'); }) }, 'Delete account'))]
    : [h('p', null, 'Sign in to keep your record safe if you lose this phone, and to use it on more than one device. It is optional. Your CR and classmates cannot open your record. It is stored on Google’s Firebase, where the student who runs this tracker could reach it, and you can delete it at any time. ', h('a', { href: 'privacy.html' }, 'Privacy policy')), problem(), h('div', { class: 'actions' }, google())]);
}

// ---- The CR's tools, also used on the Today page -----------------------------
const onKey = (n, s) => n.date === s.date && n.course === codeKey(s.course) && (n.part || '') === (s.part.name || '');
export const calledOff = s => !!C.section && !!state.section && C.section.notes.some(n => n.kind === 'off' && onKey(n, s));
export function crButton(s) {
  if (!C.isCR() || !state.section) return null; const off = calledOff(s), extra = s.id.includes('/s') && C.section.notes.find(n => n.kind === 'extra' && s.id.endsWith(`/s${n.id}`));
  if (s.id.split('/')[2] !== s.part.id && !extra) return null; // the CR's own extra class, not posted
  const run = (change, done) => async e => { e.currentTarget.disabled = true; if (!await tryIt(() => C.changeSection(change), done)) refresh(); };
  if (extra) return h('button', { type: 'button', class: 'link', onclick: run(n => { n.notes = n.notes.filter(x => x.id !== extra.id); }, 'Extra class taken back') }, 'Take back for the section');
  return h('button', { type: 'button', class: 'link', onclick: off ? run(n => { n.notes = n.notes.filter(x => !(x.kind === 'off' && onKey(x, s))); }, 'The section sees it as held again')
    : run(n => { if (!n.notes.some(x => x.kind === 'off' && onKey(x, s))) n.notes.push({ id: C.noteId(), date: s.date, course: codeKey(s.course), part: s.part.name || '', kind: 'off' }); }, 'The section will see it as not held') }, off ? 'Held after all, for the section' : 'Not held, for the section');
}
export const postExtra = (date, course, part) => tryIt(() => C.changeSection(n => { n.notes.push({ id: C.noteId(), date, course: codeKey(course), part: part.name || '', kind: 'extra', count: part.count || 1 }); }), 'Extra class posted to the section');

function postDate() {
  const t = { date: K.today(), course: '', text: '' };
  dialog('Post a date to the section', [field('What', h('input', { type: 'text', maxlength: 80, placeholder: 'Quiz 2, chapters 3 and 4', oninput: e => { t.text = e.target.value; } })), field('Course', select('', [['', 'No course'], ...state.courses.map(c => [codeKey(c), `${c.code} ${c.title}`.trim()])], v => { t.course = v; })), field('Date', h('input', { type: 'date', value: t.date, onchange: e => { t.date = e.target.value; } }))],
    [['Cancel', null, 'plain'], ['Post', () => { if (!t.text.trim() || !K.validDate(t.date)) { toast('Write what it is and choose a date.'); return false; } tryIt(() => C.changeSection(n => { n.dates.push({ ...t, text: t.text.trim(), id: C.noteId() }); }), 'Posted to the section'); }]]);
}
const courseName = key => { const c = findCourse(state, key); return c ? codeOf(c) : ''; };
export const sectionDates = () => !state.section || !C.section ? [] : C.section.dates.filter(d => d.date >= K.today()).sort((a, b) => a.date < b.date ? -1 : 1).map(d => ({ ...d, name: [d.text, courseName(d.course)].filter(Boolean).join(', ') }));

async function share() {
  const url = linkOf(C.section.code), text = `Join ${C.section.name} on the IUT Academic Tracker`;
  if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title: 'IUT Academic Tracker', text, url }); } catch { /* closed */ } return; }
  try { await navigator.clipboard.writeText(url); toast('Link copied. Paste it in your section’s group.'); } catch { dialog('Copy this link', h('textarea', { rows: 3, readonly: true, onfocus: e => e.target.select() }, url)); }
}
async function takeRoutine() {
  let r; try { r = await unpack(C.section.routine); } catch { return toast('The routine could not be read. Ask the CR to post it again.'); }
  const days = r.courses.map(c => [c, state.courses.find(x => codeKey(x) === codeKey(c))]), found = days.filter(([, x]) => x), extra = days.filter(([, x]) => !x).map(([c]) => c);
  dialog('Use the CR’s routine?', [h('p', null, `The class days, times and rooms of ${plural(found.length, 'course')} are replaced by the CR’s. Your attendance and marks stay.`), extra.length > 0 && h('p', null, `Added to your courses: ${extra.map(codeOf).join(', ')}.`)], [['Cancel', null, 'plain'], ['Use it', () => act('Routine updated', () => {
    for (const [c, mine] of found) for (const p of c.parts) { const q = mine.parts.find(x => (x.name || '') === (p.name || '')) || (mine.parts.length === 1 && c.parts.length === 1 && mine.parts[0]); if (!q) continue; for (const k of ['days', 'perWeek', 'every', 'phase', 'count', 'times', 'room']) if (p[k] === undefined) delete q[k]; else q[k] = structuredClone(p[k]); }
    state.courses.push(...extra);
  })]]);
}

let code = '', name = '';
export function sectionView(arg) {
  const wanted = C.cleanCode(arg), S = state.section && C.section, a = C.account;
  if (wanted && wanted !== state.section) return [h('h1', null, 'Join a section'), h('section', { class: 'panel' }, h('p', null, 'Your CR sent you this link. After you join, classes the CR calls off are marked for you, and extra classes and quiz dates show up by themselves. The CR cannot see your attendance or marks.'), state.section && h('p', { class: 'flag warn' }, 'You are already in a section. Joining this one leaves it.'), problem(),
    h('div', { class: 'actions' }, a.user ? h('button', { type: 'button', class: 'btn', disabled: a.busy, onclick: () => joinWith(wanted) }, 'Join') : google('Sign in with Google and join', () => joinWith(wanted)), h('a', { class: 'btn plain', href: '#/' }, 'Not now')))];
  if (!a.user) return [h('h1', null, 'Your section'), h('section', { class: 'panel' }, h('p', null, 'The CR marks a class as not held once, and it is marked for the whole section. Extra classes and quiz dates reach everyone the same way. You can always correct your own record, and your CR and classmates cannot see it.'), h('p', null, 'Sections need an account, so that only the CR can post.'), problem(), h('div', { class: 'actions' }, google()))];
  if (!S) return [h('h1', null, 'Your section'), problem(), state.section ? h('p', null, a.busy ? 'Opening your section.' : 'Your section could not be opened yet. It will be tried again when you are online.') : [
    h('section', { class: 'panel' }, h('h2', null, 'Join your section'), h('p', null, 'Open the link your CR sent, or type the code at the end of it.'), h('div', { class: 'inline' }, h('input', { type: 'text', class: 'code', 'aria-label': 'Section code', placeholder: '10 letters and numbers', maxlength: 120, value: code, oninput: e => { code = e.target.value; } }), h('button', { type: 'button', class: 'btn', onclick: () => { const c = C.cleanCode(code); if (c) joinWith(c); else toast('A section code has 10 letters and numbers.'); } }, 'Join'))),
    h('section', { class: 'panel' }, h('h2', null, 'Are you the CR?'), h('p', null, 'Make a section and send its link to your class. Your courses and class days go with it, so set your routine first. Your attendance and marks do not.'), h('div', { class: 'inline' }, h('input', { type: 'text', 'aria-label': 'Section name', placeholder: `${state.profile.dept} semester ${state.profile.semester}, section A`, maxlength: 60, value: name, oninput: e => { name = e.target.value; } }), h('button', { type: 'button', class: 'btn', disabled: !state.courses.length, onclick: async e => { if (!name.trim()) return toast('Give the section a name.'); e.currentTarget.disabled = true; if (await tryIt(() => C.createSection(name.trim()), 'Section made. Send the link to your class.')) name = ''; } }, 'Make a section')))]];
  const cr = C.isCR(), upcoming = sectionDates(), notes = S.notes.filter(n => n.date >= K.addDays(K.today(), -14)).sort((x, y) => x.date < y.date ? 1 : -1);
  const drop = (kind, id) => () => tryIt(() => C.changeSection(n => { n[kind] = n[kind].filter(x => x.id !== id); }), 'Taken back');
  const rows = (list, line, kind) => h('ul', { class: 'offs' }, list.map(x => h('li', null, line(x), cr && h('button', { type: 'button', class: 'link', onclick: drop(kind, x.id) }, 'Take back'))));
  return [h('h1', null, S.name), h('p', { class: 'muted' }, cr ? 'You are the CR of this section.' : 'Your CR keeps this section up to date.'), problem(),
    cr && h('section', { class: 'panel' }, h('h2', null, 'Tell the class'), h('p', null, 'To call off a class or add an extra one, open its day on the Today page.'), h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn', onclick: share }, 'Send the section link'), h('button', { type: 'button', class: 'btn plain', onclick: postDate }, 'Post a quiz or deadline'), h('button', { type: 'button', class: 'btn plain', onclick: () => tryIt(async () => { const r = await pack(state); await C.changeSection(n => { n.routine = r; }); }, 'Routine posted to the section') }, 'Post my routine again')), h('p', { class: 'hint' }, `Section code: ${S.code}. Anyone with it can join, so share it only with your class.`)),
    h('section', { class: 'panel' }, h('h2', null, 'Quizzes and deadlines'), upcoming.length ? rows(upcoming, d => h('span', null, h('b', null, d.name), ` ${K.longDate(d.date)}`), 'dates') : h('p', { class: 'muted' }, 'Nothing posted for the coming days.')),
    h('section', { class: 'panel' }, h('h2', null, 'Changes to classes'), notes.length ? rows(notes, n => h('span', null, h('b', null, `${courseName(n.course) || n.course.toUpperCase()}${n.part ? `, ${n.part}` : ''}`), ` ${n.kind === 'off' ? 'not held' : 'extra class'}, ${K.longDate(n.date)}`), 'notes') : h('p', { class: 'muted' }, 'No classes called off or added in the last two weeks.')),
    !cr && h('section', { class: 'panel' }, h('h2', null, 'Routine'), h('p', null, 'Copy the class days, times and rooms the CR has posted.'), h('button', { type: 'button', class: 'btn plain', onclick: takeRoutine }, 'Use the CR’s routine')),
    h('section', { class: 'panel' }, cr ? h('button', { type: 'button', class: 'btn danger', onclick: () => confirmBox('Close this section?', 'It is deleted for everyone. Your classmates keep their own attendance and marks. This cannot be undone.', 'Close section', () => { tryIt(C.closeSection, 'Section closed'); }) }, 'Close this section') : h('button', { type: 'button', class: 'btn plain', onclick: () => confirmBox('Leave this section?', 'Classes the CR called off go back to unmarked. What you marked yourself stays.', 'Leave', () => { C.leaveSection(); toast('You left the section'); }) }, 'Leave this section'))];
}
async function joinWith(c) { let found = false; if (await tryIt(async () => { if (C.isCR()) throw new Error('cr'); found = await C.joinSection(c); })) { if (!found) return toast('No section has that code. Check it with your CR.'); code = ''; toast(`You joined ${C.section.name}`); go('section'); } }

// The same link, opened by someone who has not set the tracker up yet.
export function welcomeView(arg) {
  const wanted = C.cleanCode(arg), a = C.account;
  const next = async () => {
    if (state) return joinWith(wanted); // the account already had a record
    let r = null; const ok = await tryIt(async () => { if (await C.joinSection(wanted)) r = await unpack(C.section.routine); });
    if (!ok) return; if (!r) return toast('No section has that code. Check it with your CR.');
    C.joinLater(wanted); useRoutine(r); go('setup/2');
  };
  return h('div', { class: 'setup' }, h('div', { class: 'setup-side glass' }, h('p', { class: 'setup-head' }, h('img', { src: 'img/iut.png', width: 40, height: 58, alt: 'Islamic University of Technology' }), 'IUT Academic Tracker'), h('div', { class: 'setup-body' },
    h('h2', { tabindex: -1 }, 'Join your section'), h('p', null, 'Your courses and class days are filled in for you, and what the CR posts reaches you by itself: classes that are not held, extra classes and quiz dates.'), h('p', null, 'The CR and your classmates cannot see your attendance or marks.'), problem(),
    h('div', { class: 'actions' }, a.user ? h('button', { type: 'button', class: 'btn', disabled: a.busy, onclick: next }, 'Continue') : google('Continue with Google', next), h('button', { type: 'button', class: 'btn plain', onclick: () => go('setup/0') }, 'Set up without joining')))));
}
