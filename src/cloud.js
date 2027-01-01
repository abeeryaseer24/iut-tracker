// Accounts, optional. Signed in, the record is kept in the student's own document and brought together with
// the copy on this device. Google's library is downloaded only once a sign-in button is on the page.
import { state, set, clean, save, uid, slot, frozen } from './store.js';
import { others } from './records.js';
import { merge, applySection } from './merge.js';
import { pack } from './share.js';

const CONFIG = { apiKey: 'AIzaSyDDwi1s2sR0785lGck9T3hfClksLj4nHaE', authDomain: 'iut-tracker.firebaseapp.com', projectId: 'iut-tracker', appId: '1:56852660087:web:21ba84c8117789633c2b72' };
const BASE = 'iut-tracker-base', FLAG = 'iut-tracker-account', PEND = 'iut-tracker-join', SECTION = 'iut-tracker-section', OWNER = 'iut-tracker-owner';
const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const put = (k, v) => { if (frozen) return; try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* full: the next sync starts without it */ } };

export const account = { user: get(FLAG), busy: false, problem: '', at: 0 };
export let section = get(SECTION); // the section as last read: { code, owner, name, routine, notes, dates }
export const isCR = () => !!(section && account.user && section.owner === account.user.uid);
let redraw = () => {}, choose = null, mayMove = null, F = null, auth, db, ready, quiet = false, timer = 0, dirty = false, seen = 0;
const tell = () => redraw();

function lib() {
  return ready ||= (async () => {
    F = await import('../vendor/firebase.js');
    const app = F.initializeApp(CONFIG, slot === 'main' ? undefined : `record-${slot}`); // each record on the device keeps its own sign-in
    auth = F.initializeAuth(app, { persistence: [F.indexedDBLocalPersistence, F.browserLocalPersistence], popupRedirectResolver: F.browserPopupRedirectResolver });
    db = F.getFirestore(app); await auth.authStateReady();
  })().catch(e => { ready = null; throw e; });
}
// Browsers open a sign-in window only straight after a tap, so the library has to be here before the tap.
export const loaded = () => !!auth?.authStateReady && !!db;
export const warm = () => lib().then(() => true, e => { account.problem = explain(e); return false; });
const explain = e => {
  const c = String(e?.code || '');
  if (!navigator.onLine || c.includes('network') || c.includes('unavailable') || /import|fetch/i.test(e?.message || '')) return 'No internet. Your changes are safe on this device and will be saved to your account later.';
  if (c.includes('resource-exhausted')) return 'The free server has reached today’s limit. Your changes are safe on this device and will be saved tomorrow.';
  if (c.includes('popup-blocked')) return 'The browser blocked the sign-in window. Allow pop-ups for this site and try again.';
  if (c.includes('permission') || c.includes('unauthenticated')) return 'Your account could not be opened. Sign out and in again.';
  return 'Your account could not be reached. Try again in a minute.';
};
const keep = u => { account.user = { uid: u.uid, name: u.displayName || '', email: u.email || '' }; put(FLAG, account.user); };

export async function signIn() {
  if (account.busy) return false; account.busy = true; account.problem = ''; tell();
  try {
    if (!loaded()) await lib(); const provider = new F.GoogleAuthProvider(); provider.setCustomParameters({ prompt: 'select_account' });
    const { user } = await F.signInWithPopup(auth, provider); const owner = get(OWNER), refuse = async why => { await F.signOut(auth).catch(() => {}); account.busy = false; account.problem = why; tell(); return false; };
    if (others().some(r => r.account?.uid === user.uid)) return refuse('That account is already used by another record on this device. Open that record in Settings, under Records on this device.');
    if (state && owner && owner.uid !== user.uid && !await mayMove?.(owner, user)) return refuse('');
    if (get(BASE)?.uid !== user.uid) put(BASE, null); keep(user);
  } catch (e) { account.busy = false; if (!/popup-closed|cancelled/.test(e?.code || '')) account.problem = explain(e); tell(); return false; }
  account.busy = false; return sync();
}
// Leaves the record on this device; only the link to the account goes.
export async function signOut() { clearTimeout(timer); if (dirty) await sync(); try { await lib(); await F.signOut(auth); } catch { /* offline: forgotten here anyway */ } forget(); tell(); }
export function forget() { clearTimeout(timer); dirty = false; if (account.user) put(OWNER, { uid: account.user.uid, email: account.user.email }); for (const k of [FLAG, BASE, SECTION, PEND]) put(k, null); account.user = null; account.problem = ''; account.at = 0; section = null; }
export const forgetOwner = () => put(OWNER, null);
// Deletes the account's copy and the account itself.
export async function deleteAccount() {
  await lib(); if (!auth.currentUser) throw new Error('signed out');
  await F.reauthenticateWithPopup(auth, new F.GoogleAuthProvider()); // Google asks for a fresh sign-in before an account can go
  clearTimeout(timer); if (isCR()) await F.deleteDoc(F.doc(db, 'sections', section.code));
  await F.deleteDoc(F.doc(db, 'users', auth.currentUser.uid)); await F.deleteUser(auth.currentUser);
  forget(); put(OWNER, null); if (state?.section) { quiet = true; delete state.section; save(); quiet = false; } tell();
}

const adopt = next => { quiet = true; set(next); quiet = false; };
let running = null;
export const sync = () => frozen ? Promise.resolve(false) : running ||= doSync().finally(() => { running = null; if (dirty && !account.problem) later(); });
async function doSync() {
  if (!account.user) return false; account.busy = true; clearTimeout(timer);
  try {
    await lib(); const user = auth.currentUser; if (!user || user.uid !== account.user.uid) { account.busy = false; account.problem = 'You have been signed out. Sign in again to keep saving to your account.'; tell(); return false; }
    keep(user); const ref = F.doc(db, 'users', user.uid), stored = get(BASE), base = stored?.uid === user.uid ? stored.data : null;
    let theirs = null; const first = await F.getDoc(ref); if (first.exists()) try { theirs = clean(JSON.parse(first.data().data)); } catch { /* unreadable: this device's copy replaces it */ }
    if (state && theirs && !base && !theirs.courses.some(c => state.courses.some(x => x.id === c.id))) { // two unrelated records: only the student can say
      const pick = await choose?.(theirs); if (!pick) { account.busy = false; forget(); await F.signOut(auth).catch(() => {}); tell(); return false; }
      if (pick === 'account') adopt(theirs); else theirs = null;
    }
    dirty = false; const sent = state && JSON.stringify(state), next = state ? clean(merge(base, JSON.parse(sent), theirs)) : theirs;
    if (next) {
      const text = JSON.stringify(next);
      if (text !== JSON.stringify(theirs)) await F.setDoc(ref, { data: text, at: F.serverTimestamp() });
      // Marked while it was being sent: keep that too.
      const now = state && JSON.stringify(state), final = now === sent ? next : clean(merge(JSON.parse(sent), JSON.parse(now), next));
      put(BASE, { uid: user.uid, data: next }); if (JSON.stringify(final) !== now) adopt(final);
    }
    await readSection(); account.at = Date.now(); account.problem = '';
  } catch (e) { dirty = true; account.problem = explain(e); }
  account.busy = false; seen = Date.now(); tell(); return !account.problem;
}
function later() { dirty = true; clearTimeout(timer); if (account.user) timer = setTimeout(sync, 6000); }

// ---- Section ----------------------------------------------------------------
const LETTERS = 'abcdefghijkmnpqrstuvwxyz23456789';
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), n => LETTERS[n % LETTERS.length]).join('');
export const cleanCode = v => { const c = String(v || '').split('/').pop().toLowerCase().replace(/[^a-z2-9]/g, ''); return c.length === 10 ? c : ''; };
export const pending = () => get(PEND);
export const joinLater = code => put(PEND, code);
const list = t => { try { const v = JSON.parse(t); return Array.isArray(v) ? v.filter(x => x && typeof x === 'object').slice(0, 1000) : []; } catch { return []; } };
const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', isDate = d => /^\d{4}-\d\d-\d\d$/.test(d);
function hold(code, d) {
  section = { code, owner: str(d.owner, 128), name: str(d.name, 60), routine: str(d.routine, 6e4),
    notes: list(d.notes).filter(n => isDate(n.date) && ['off', 'extra'].includes(n.kind) && /^[\w-]{1,24}$/.test(n.id)).map(n => ({ id: n.id, date: n.date, course: str(n.course, 90), part: str(n.part, 30), kind: n.kind, count: Math.min(4, Math.max(1, Math.round(Number(n.count)) || 1)), ...(n.slot === 2 && { slot: 2 }) })),
    dates: list(d.dates).filter(n => isDate(n.date) && /^[\w-]{1,24}$/.test(n.id)).map(n => ({ id: n.id, date: n.date, course: str(n.course, 90), text: str(n.text, 80) })) };
  put(SECTION, section);
}
function lay() { if (!state?.section || !section) return; const before = JSON.stringify(state.log); applySection(state, section.notes); if (JSON.stringify(state.log) !== before) save(); }
async function fetchSection(code) { const s = await F.getDoc(F.doc(db, 'sections', code)); return s.exists() ? s.data() : null; }
async function readSection() {
  const wanted = pending(); if (wanted) { const d = await fetchSection(wanted); if (!d) put(PEND, null); else { hold(wanted, d); if (state) { state.section = wanted; put(PEND, null); save(); } } }
  else if (state?.section) { const d = await fetchSection(state.section); if (d) hold(state.section, d); else { delete state.section; section = null; put(SECTION, null); applySection(state, []); save(); } }
  else { section = null; put(SECTION, null); }
  lay();
}
// Everything the CR does goes through here: read the newest copy, change it, write it back.
export async function changeSection(change) {
  await lib(); const code = section.code, ref = F.doc(db, 'sections', code);
  const next = await F.runTransaction(db, async t => { const s = await t.get(ref); if (!s.exists()) throw new Error('gone'); const d = s.data(), n = { notes: list(d.notes), dates: list(d.dates), name: d.name, routine: d.routine }; await change(n); const out = { owner: d.owner, name: n.name, routine: n.routine, notes: JSON.stringify(n.notes), dates: JSON.stringify(n.dates), at: F.serverTimestamp() }; t.set(ref, out); return out; });
  hold(code, next); lay(); tell();
}
export async function createSection(name) {
  await lib(); const code = newCode(), d = { owner: auth.currentUser.uid, name, routine: await pack(state), notes: '[]', dates: '[]' };
  await F.setDoc(F.doc(db, 'sections', code), { ...d, at: F.serverTimestamp() }); hold(code, d); state.section = code; save(); await sync(); tell();
}
export async function joinSection(code) { await lib(); const d = await fetchSection(code); if (!d) return false; hold(code, d); if (state) { state.section = code; lay(); save(); await sync(); } tell(); return true; }
export function leaveSection() { delete state.section; section = null; put(SECTION, null); applySection(state, []); save(); tell(); }
export async function closeSection() { await lib(); await F.deleteDoc(F.doc(db, 'sections', section.code)); leaveSection(); }
export const noteId = uid;
// Only the person who runs the tracker can read these, in the Firebase console.
export async function sendReport(text, page) { await lib(); await F.setDoc(F.doc(db, 'reports', newCode() + newCode()), { uid: auth.currentUser.uid, text, page, browser: navigator.userAgent.slice(0, 250), at: F.serverTimestamp() }); }

// ---- Start ------------------------------------------------------------------
export function startCloud(draw, ask, askOwner) {
  redraw = draw; choose = ask; mayMove = askOwner;
  addEventListener('saved', () => { if (quiet) return; if (!state) return; later(); });
  addEventListener('online', () => { if (account.user) sync(); });
  document.addEventListener('visibilitychange', () => { if (!account.user) return; if (document.hidden ? dirty : Date.now() - seen > 3e5) sync(); });
  if (account.user) sync();
}
