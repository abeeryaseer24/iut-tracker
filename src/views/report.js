// "Report a problem": a short note to the student who runs the tracker.
import { h, dialog, field, toast } from '../ui.js';
import * as C from '../cloud.js';
import { google, tryIt } from './section.js';

let text = ''; // kept if the box is closed or a sign-in comes in between
export function reportBox() {
  const page = location.hash.replace(/^#\/?/, '').split('/')[0] || 'today', signedIn = !!C.account.user;
  const box = h('textarea', { rows: 5, maxlength: 1500, placeholder: 'What did you do, and what happened? For example: my attendance in EEE 4301 shows 80% but I missed only one class.', oninput: e => { text = e.target.value; } }); box.value = text;
  const send = () => { if (text.trim().length < 5) { toast('Write what went wrong first.'); return false; } tryIt(() => C.sendReport(text.trim(), page), 'Sent. Thank you.').then(ok => { if (ok) text = ''; }); };
  const copy = async () => { if (!text.trim()) return toast('Write what went wrong first.'); try { await navigator.clipboard.writeText(`IUT Tracker problem (${page} page): ${text.trim()}`); toast('Copied. Send it to whoever gave you the link.'); } catch { toast('Select the text and copy it.'); box.select(); } };
  const d = dialog('Report a problem', [field('What went wrong, or what is missing?', box),
    h('p', { class: 'hint' }, 'Sent with it: your account’s ID, which page you were on and your browser’s name, so it can be looked into. Your attendance and marks are not attached.'),
    !signedIn && h('p', null, 'Sending needs a sign-in, which keeps out spam. You can also copy the text and send it yourself.'),
    !signedIn && h('div', { class: 'actions' }, google('Sign in with Google', () => { d.close(); reportBox(); }), h('button', { type: 'button', class: 'btn plain', onclick: copy }, 'Copy the text'))],
  signedIn ? [['Cancel', null, 'plain'], ['Send', send]] : []);
}
