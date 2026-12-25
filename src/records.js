// Several records on one device: a shared tablet, or one student trying another department. The open record
// lives under the usual keys; the others wait together, each with its own account, so nothing mixes.
import { SLOT, KEY, clean, freeze, slot, uid } from './store.js';

const OTHERS = `${KEY}-others`, WITH = ['account', 'base', 'section', 'join', 'owner'];
const read = () => { try { const v = JSON.parse(localStorage.getItem(OTHERS)); return Array.isArray(v) ? v.filter(r => r && typeof r.id === 'string' && r.data) : []; } catch { return []; } };
export const others = () => read().filter(r => r.id !== slot).map(r => ({ id: r.id, state: clean(r.data), account: r.account || null })).filter(r => r.state);
export const MOST = 8;

// Puts the open record away and opens another, or an empty one. Each step leaves every record saved somewhere.
function change(next) {
  const now = localStorage.getItem(KEY), all = read().filter(r => r.id !== slot), json = k => JSON.parse(localStorage.getItem(`${KEY}-${k}`) || 'null');
  if (now) all.push({ id: slot, data: JSON.parse(now), ...Object.fromEntries(WITH.map(k => [k, json(k)])) });
  localStorage.setItem(OTHERS, JSON.stringify(all)); // throws when the browser is full, before anything has changed
  freeze(); const to = next.id;
  localStorage.setItem(SLOT, to); // other open tabs see this first and reload
  for (const k of WITH) if (next[k]) localStorage.setItem(`${KEY}-${k}`, JSON.stringify(next[k])); else localStorage.removeItem(`${KEY}-${k}`);
  if (next.data) localStorage.setItem(KEY, JSON.stringify(next.data)); else localStorage.removeItem(KEY);
  localStorage.setItem(OTHERS, JSON.stringify(all.filter(r => r.id !== to)));
  history.replaceState(null, '', next.data ? '#/' : '#/setup'); location.reload();
}
export function openRecord(id) { const r = read().find(x => x.id === id); if (r) change(r); }
export function addRecord() { change({ id: uid() }); }
