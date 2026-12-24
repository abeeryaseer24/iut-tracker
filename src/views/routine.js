// The whole week on one page: the student sets the days here, and Today, Calendar and Plan time off follow them.
import { state, save } from '../store.js';
import { h, codeOf } from '../ui.js';
import { go } from '../app.js';
import { partEditor } from './edit.js';

export function routineView() {
  if (!state.courses.length) { go('courses'); return []; }
  return [h('p', { class: 'crumb' }, h('a', { href: '#/calendar' }, 'Calendar')), h('h1', null, 'Your routine'),
    h('p', { class: 'lead' }, 'Tap the days each course meets. Times and rooms are optional. Changes are saved as you make them.'),
    h('div', { class: 'form week' }, state.courses.map(c => h('section', null, h('h2', null, codeOf(c), c.code && h('span', null, c.title)), c.parts.map(p => partEditor(c, p, state.term, save, { before: false, times: true, brief: true }))))),
    h('div', { class: 'actions' }, h('a', { class: 'btn', href: '#/' }, 'Done'), h('a', { class: 'btn plain', href: '#/settings' }, 'Share it with your section'))];
}
