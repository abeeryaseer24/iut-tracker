import { state, load, follow, saveFailed } from './store.js';
import { h, fill, icon, toast } from './ui.js';
import { onDraw } from './app.js';
import { today, classWeek, breakOn } from './calendar.js';
import { todayView } from './views/today.js';
import { coursesView } from './views/courses.js';
import { courseView } from './views/course.js';
import { editView } from './views/edit.js';
import { cgpaView } from './views/cgpa.js';
import { calendarView } from './views/calendar.js';
import { leaveView } from './views/leave.js';
import { routineView } from './views/routine.js';
import { rulesView } from './views/rules.js';
import { settingsView } from './views/settings.js';
import { setupView, join, inSetup, cancelSetup } from './views/setup.js';
import { sectionView, welcomeView, askWhich, askOwner } from './views/section.js';
import { leave, arrive } from './move.js';
import { reportBox } from './views/report.js';
import { catchupView } from './views/catchup.js';
import { startCloud, cleanCode, account } from './cloud.js';

const app = document.getElementById('app');
const VIEWS = { '': todayView, courses: coursesView, course: courseView, edit: editView, cgpa: cgpaView, calendar: calendarView, leave: leaveView, routine: routineView, rules: rulesView, section: sectionView, catchup: catchupView, settings: settingsView };
const NAV = [['', 'Today', 'today'], ['courses', 'Courses', 'courses'], ['cgpa', 'CGPA', 'cgpa'], ['calendar', 'Calendar', 'calendar'], ['rules', 'IUT rules', 'rules'], ['settings', 'Settings', 'settings']];
const TITLES = { '': 'Today', courses: 'Courses', course: 'Course', edit: 'Edit course', cgpa: 'CGPA', calendar: 'Calendar', leave: 'Plan time off', routine: 'Your routine', rules: 'IUT rules', settings: 'Settings', section: 'Your section', catchup: 'Catch up', setup: 'Set up' };

function shell(page, content) {
  const T = state.term, now = today(), week = classWeek(T, now), brk = breakOn(T, now), at = page === 'course' || page === 'edit' ? 'courses' : page === 'leave' || page === 'routine' ? 'calendar' : page === 'section' ? 'settings' : page === 'catchup' ? '' : page;
  return [h('a', { class: 'skip', href: '#main', onclick: e => { e.preventDefault(); document.getElementById('main').focus(); } }, 'Skip to content'),
    h('div', { class: 'shell' },
      h('header', { class: 'nav' },
        h('a', { class: 'brand', href: '#/' }, h('img', { src: 'img/iut.png', width: 40, height: 58, alt: '' }), h('span', null, h('b', null, 'IUT Tracker'), `${state.profile.dept}, semester ${state.profile.semester}`)),
        h('nav', { class: 'menu', 'aria-label': 'Main' }, NAV.map(([p, t, i]) => h('a', { href: `#/${p}`, class: p === 'rules' ? 'wide-only' : '', 'aria-current': at === p ? 'page' : null }, icon(i, 24), h('span', null, t)))),
        h('p', { class: 'when' }, h('b', null, brk ? brk.name : week ? `Week ${week} of ${T.weeks}` : now < T.start ? 'Classes not started' : 'Classes finished'), h('span', { class: 'term' }, T.name))),
      h('div', null, h('main', { id: 'main', class: `wrap v-${page || 'today'}`, tabindex: -1 }, content),
        h('footer', null, h('div', { class: 'wrap' }, h('p', null, 'Made by an IUT student. Not an official IUT service: your official record is in the SIS.'), h('p', null, h('a', { href: '#/rules' }, 'IUT rules'), h('button', { type: 'button', class: 'link', onclick: reportBox }, 'Report a problem'), h('a', { href: 'https://sis.iutoic-dhaka.edu/login', target: '_blank', rel: 'noopener' }, 'Open the SIS'), h('a', { href: 'https://github.com/abeeryaseer24/iut-tracker', target: '_blank', rel: 'noopener' }, 'Source code'), h('a', { href: 'privacy.html' }, 'Privacy'), h('a', { href: 'terms.html' }, 'Terms'))))))];
}

let shown = null;
function draw(moved) {
  let [page = '', arg = ''] = location.hash.replace(/^#\/?/, '').split('/');
  if (page === 'move') { arrive(arg).then(said => { history.replaceState(null, '', '#/'); draw(true); toast(said); }); return; }
  if (page === 'join') { join(arg).then(ok => { history.replaceState(null, '', ok ? '#/setup/2' : '#/'); draw(true); }); return; }
  const invited = !state && page === 'section' && cleanCode(arg);
  if (invited) { shown = null; document.documentElement.dataset.dept = 'IUT'; fill(app, welcomeView(arg)); document.title = 'Join your section | IUT Academic Tracker'; return; }
  if (!state) page = 'setup'; else if (page === 'setup' && !inSetup()) page = ''; else if (page !== 'setup' && inSetup() && state.courses.length) cancelSetup(); else if (inSetup() && !state.courses.length) page = 'setup';
  if (page !== 'setup' && !(page in VIEWS)) page = '';
  const same = shown === `${page}/${arg}` && moved !== true, y = scrollY, focus = document.activeElement?.dataset?.focus;
  shown = `${page}/${arg}`;
  if (page === 'setup') { fill(app, setupView(arg)); document.title = 'IUT Academic Tracker'; }
  else { document.documentElement.dataset.dept = state.profile.dept; const c = VIEWS[page](decodeURIComponent(arg)); if (location.hash.replace(/^#\/?/, '').split('/')[0] !== page && page) return; fill(app, shell(page, c)); document.title = `${TITLES[page]} | IUT Academic Tracker`; }
  document.querySelector('meta[name=theme-color]').content = document.documentElement.dataset.theme === 'dark' ? '#14191c' : getComputedStyle(document.documentElement).getPropertyValue('--head').trim();
  if (same) { scrollTo(0, y); if (focus) document.querySelector(`[data-focus="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true }); } else { scrollTo(0, 0); }
}
load(); const gone = leave(); onDraw(draw); follow(() => draw());
addEventListener('hashchange', () => draw(true)); addEventListener('themed', () => draw());
addEventListener('saved', () => { if (saveFailed()) toast('This browser is not letting the tracker save. Leave private browsing or free some space.'); });
let last = today(); document.addEventListener('visibilitychange', () => { if (!document.hidden && today() !== last) { last = today(); draw(); } });
draw(true);
// The account answers in its own time: do not redraw over an open dialog or something being typed.
const calm = () => { const f = document.activeElement; if (document.querySelector('dialog[open]') || (f && f.matches('main input:not([type=checkbox]), main textarea, main select'))) return; if (!inSetup()) draw(); };
gone.then(left => { if (!left) startCloud(calm, askWhich, askOwner); });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
