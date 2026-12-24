// The tracker's address changed. Someone opening the old one is sent to the new one, with the record kept in this
// browser carried in the link after the #, which is never sent to any server.
import { state, set, clean } from './store.js';
import { merge } from './merge.js';
import { zip, unzip } from './share.js';

const OLD = 'abeeryaseer24.github.io', NEW = 'https://iut-tracker.web.app/', SENT = 'iut-tracker-moved';
export async function leave(place = location, to = NEW, from = OLD) {
  if (place.host !== from || !navigator.onLine) return false;
  let hash = place.hash; const now = state && JSON.stringify(state);
  try { if (now && localStorage.getItem(SENT) !== now) { hash = `#/move/${await zip(state)}`; localStorage.setItem(SENT, now); } } catch { /* storage closed: go without it */ }
  place.replace(to + hash); return true;
}
export async function arrive(code) {
  let theirs = null; try { theirs = clean(await unzip(code)); } catch { /* damaged */ }
  if (!theirs) return 'Your record did not come across. Open the old address again, or restore a backup.';
  if (!state) { set(theirs); return 'The tracker has a new address. Your record came with you.'; }
  if (!theirs.courses.some(c => state.courses.some(x => x.id === c.id))) return 'This device already has a record here, so the old one was left where it was.';
  set(clean(merge(null, state, theirs))); return 'Your record from the old address was added.';
}
