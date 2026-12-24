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

const app = document.getElementById('app');
const VIEWS = { '': todayView, courses: coursesView, course: courseView, edit: editView, cgpa: cgpaView, calendar: calendarView, leave: leaveView, routine: routineView, rules: rulesView, settings: settingsView };
const NAV = [['', 'Today', 'today'], ['courses', 'Courses', 'courses'], ['cgpa', 'CGPA', 'cgpa'], ['calendar', 'Calendar', 'calendar'], ['rules', 'IUT rules', 'rules'], ['settings', 'Settings', 'settings']];
const TITLES = { '': 'Today', courses: 'Courses', course: 'Course', edit: 'Edit course', cgpa: 'CGPA', calendar: 'Calendar', leave: 'Plan time off', routine: 'Your routine', rules: 'IUT rules', settings: 'Settings', setup: 'Set up' };

function shell(page, content) {
  const T = state.term, now = today(), week = classWeek(T, now), brk = breakOn(T, now), at = page === 'course' || page === 'edit' ? 'courses' : page === 'leave' || page === 'routine' ? 'calendar' : page;
  return [h('a', { class: 'skip', href: '#main', onclick: e => { e.preventDefault(); document.getElementById('main').focus(); } }, 'Skip to content'),
    h('div', { class: 'shell' },
      h('header', { class: 'nav' },
        h('a', { class: 'brand', href: '#/' }, h('img', { src: 'img/iut.png', width: 40, height: 58, alt: '' }), h('span', null, h('b', null, 'IUT Tracker'), `${state.profile.dept}, semester ${state.profile.semester}`)),
        h('nav', { class: 'menu', 'aria-label': 'Main' }, NAV.map(([p, t, i]) => h('a', { href: `#/${p}`, class: p === 'rules' ? 'wide-only' : '', 'aria-current': at === p ? 'page' : null }, icon(i, 24), h('span', null, t)))),
        h('p', { class: 'when' }, h('b', null, brk ? brk.name : week ? `Week ${week} of ${T.weeks}` : now < T.start ? 'Classes not started' : 'Classes finished'), h('span', { class: 'term' }, T.name))),
      h('div', null, h('main', { id: 'main', class: `wrap v-${page || 'today'}`, tabindex: -1 }, content),
        h('footer', null, h('div', { class: 'wrap' }, h('p', null, 'Made by an IUT student. Not an official IUT service: your official record is in the SIS.'), h('p', null, h('a', { href: '#/rules' }, 'IUT rules'), h('a', { href: 'https://sis.iutoic-dhaka.edu/login', target: '_blank', rel: 'noopener' }, 'Open the SIS'), h('a', { href: 'https://github.com/abeeryaseer24/iut-tracker', target: '_blank', rel: 'noopener' }, 'Source code'))))))];
}

let shown = null;
function draw(moved) {
  let [page = '', arg = ''] = location.hash.replace(/^#\/?/, '').split('/');
  if (page === 'join') { join(arg).then(ok => { history.replaceState(null, '', ok ? '#/setup' : '#/'); draw(true); }); return; }
  if (!state) page = 'setup'; else if (page === 'setup' && !inSetup()) page = ''; else if (page !== 'setup' && inSetup() && state.courses.length) cancelSetup(); else if (inSetup() && !state.courses.length) page = 'setup';
  if (page !== 'setup' && !(page in VIEWS)) page = '';
  const same = shown === `${page}/${arg}` && moved !== true, y = scrollY, focus = document.activeElement?.dataset?.focus;
  shown = `${page}/${arg}`;
  if (page === 'setup') { fill(app, setupView()); document.title = 'IUT Academic Tracker'; }
  else { document.documentElement.dataset.dept = state.profile.dept; const c = VIEWS[page](decodeURIComponent(arg)); if (location.hash.replace(/^#\/?/, '').split('/')[0] !== page && page) return; fill(app, shell(page, c)); document.title = `${TITLES[page]} | IUT Academic Tracker`; }
  document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--head').trim();
  if (same) { scrollTo(0, y); if (focus) document.querySelector(`[data-focus="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true }); } else { scrollTo(0, 0); }
}
load(); onDraw(draw); follow(() => draw());
addEventListener('hashchange', () => draw(true));
addEventListener('saved', () => { if (saveFailed()) toast('This browser is not letting the tracker save. Leave private browsing or free some space.'); });
let last = today(); document.addEventListener('visibilitychange', () => { if (!document.hidden && today() !== last) { last = today(); draw(); } });
draw(true);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
