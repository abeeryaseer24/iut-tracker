// The list of records on this device, in Settings and on the first page of setup.
import { state } from '../store.js';
import { h, toast } from '../ui.js';
import { MOST, addRecord, openRecord, others } from '../records.js';

const attempt = work => () => { try { work(); } catch { toast('This browser has no room for another record. Nothing was changed.'); } };
const line = (s, account) => h('span', null, h('b', null, [s.profile.name, `${s.profile.dept}, semester ${s.profile.semester}`].filter(Boolean).join(': ')), h('small', null, account?.email ? `Saved to ${account.email}` : 'Only on this device'));
const rows = list => list.map(r => h('li', null, line(r.state, r.account), h('button', { type: 'button', class: 'btn plain', onclick: attempt(() => openRecord(r.id)) }, 'Open')));
export function recordList() { const list = others(); return list.length > 0 && h('div', null, h('h3', null, 'Records on this device'), h('ul', { class: 'recs' }, rows(list))); }
export function recordsPanel() {
  const list = others();
  return h('section', { class: 'panel' }, h('h2', null, 'Records on this device'), h('p', null, 'Sharing this device, or want to try another department? Add a record. Each one has its own courses, attendance and account. Anyone using this device can open them.'),
    list.length > 0 && h('ul', { class: 'recs' }, h('li', null, line(state, null).firstChild, h('span', { class: 'muted' }, 'Open now')), rows(list)),
    h('button', { type: 'button', class: 'btn plain', disabled: list.length + 1 >= MOST, onclick: attempt(addRecord) }, 'Add another record'));
}
