import { state, save, markOf, marksFor, remark } from '../store.js';
import { h, fill, rail, verdict, codeOf, fix, number, select, plural, icon, toast } from '../ui.js';
import { act, att, forecast, go, refresh, shareFor } from '../app.js';
import { standing, needs, projected, gradeOf, showPct, attShare, tooHigh, cut, GRADES, POINTS } from '../calc.js';
import { fits, keyOf, longDate, shortDate, slotOf, DAYS } from '../calendar.js';
import { strayMarks } from './routine.js';

let best = false, tryRate = null, tryFor = null;

function advice(a, R) {
  const full = R.scale === 'table' ? 95 : R.full;
  if (a.held + a.left === 0) return 'Attendance is not tracked for this course.';
  if (!a.held) return `${plural(a.left, 'class', 'classes')} planned. You can miss ${a.missSafe} and still sit the final, or ${Math.max(0, a.missFull)} and keep full attendance marks.`;
  if (a.state === 'barred') return a.left ? `Even with every class left you finish on ${a.best.toFixed(1)}%, below the ${R.barred}% needed to sit the final. IUT’s rules let the Vice-Chancellor excuse up to 10% for serious illness or another accepted reason, through your Head of Department.` : `Classes finished at ${showPct(a.attended, a.held)}, below the ${R.barred}% needed to sit the final.`;
  if (a.state === 'below') return `You are below ${R.barred}%. ${a.recover != null ? `Attend the next ${plural(a.recover, 'class', 'classes')} in a row to get back.` : ''} Over the rest of the semester you can miss ${a.missSafe}.`;
  if (!a.left) return `Classes finished at ${showPct(a.attended, a.held)}.`;
  return `You can miss ${a.missSafe} of the ${plural(a.left, 'class', 'classes')} left and still sit the final. ${a.missFull < 0 ? `Full attendance marks need ${full}%, which is out of reach.` : a.missFull === 0 ? 'To keep full attendance marks, miss none.' : `To keep full attendance marks, miss no more than ${a.missFull}.`}`;
}

function attendancePanel(c) {
  const a = att(c), R = state.rules, w = c.scheme.find(s => s.kind === 'att')?.weight || 0, split = a.parts.length > 1;
  const cols = split ? [...a.parts, { ...a, name: 'Together' }] : [a];
  const rows = [['Held', 'held'], ['Attended', 'attended'], ['Percentage', x => showPct(x.attended, x.held)], ['Late', 'lates'], ['Not held', 'cancelled'], ['Not my turn', 'turns'], ['Still to come', 'left'], ['Total this semester', 'total']];
  let miss = Math.max(0, Math.min(a.left, a.missSafe)); const said = h('p', { class: 'result', 'aria-live': 'polite' });
  const show = () => { const at = a.attended + a.left - miss, hd = a.held + a.left, p = showPct(at, hd); fill(said, h('b', null, p), ` at the end${w ? `, ${fix(attShare(at, hd, R) * w)} of ${w} attendance marks` : ''}. `, at * 100 >= R.barred * hd ? 'You can sit the final.' : `Below ${R.barred}%, so you could be barred from the final.`); };
  show();
  return h('section', { id: 'attendance', class: 'panel' }, h('h2', null, 'Attendance'),
    h('div', { class: `standing s-${a.state}` }, h('p', { class: 'figure' }, h('b', null, showPct(a.attended, a.held)), h('span', null, verdict(a, R))), rail(a, R, true)),
    h('p', null, advice(a, R)),
    a.held + a.left > 0 && [h('table', { class: 'grid facts' }, split && h('thead', null, h('tr', null, h('td'), cols.map(p => h('th', { scope: 'col' }, p.name || 'Main')))), h('tbody', null, rows.filter(([, k]) => !['lates', 'cancelled', 'turns'].includes(k) || a[k]).map(([t, k]) => h('tr', null, h('th', { scope: 'row' }, t), cols.map(p => h('td', null, typeof k === 'function' ? k(p) : fix(p[k])))))))],
    a.left > 0 && h('div', { class: 'try' }, h('label', { for: 'miss' }, 'If I miss ', h('output', { id: 'missn' }, miss), ` of the ${a.left} left`), h('input', { id: 'miss', type: 'range', min: 0, max: a.left, value: miss, oninput: e => { miss = Number(e.target.value); document.getElementById('missn').textContent = miss; show(); } }), said));
}

// Says so when rounding is what earns the grade.
const rounds = t => { const min = GRADES.find(([g]) => g === gradeOf(t))[1]; return t < min - 1e-9 ? `, which rounds up to ${min}` : ''; };
const over = of => { const x = h('p', { class: 'over', role: 'status', hidden: true }, 'More than full marks. Check the numbers; it counts as full for now.'); x.of = of; return x; };
function marksPanel(c, live) {
  const change = () => { save(); live(); };
  const exam = s => h('div', { class: 'comp' }, h('div', { class: 'comp-head' }, h('h3', null, s.name), h('output', { 'data-comp': s.id })),
    h('div', { class: 'mark-row' }, h('span', null, 'Marks'), number(s.got, v => { s.got = v === '' ? '' : Math.max(0, Number(v)); change(); }, { 'aria-label': `${s.name}, marks obtained`, max: 1000 }), h('span', null, 'out of'), number(s.of, v => { if (Number(v) > 0) { s.of = Number(v); change(); } }, { 'aria-label': `${s.name}, out of`, min: 1 })), over(s));
  const items = s => {
    const box = h('div', { class: 'comp' }), draw = () => {
      while (s.items.length < s.plan) s.items.push({ name: '', got: '', of: s.items.at(-1)?.of || '', worth: '' });
      const own = s.items.some(i => Number(i.worth) > 0);
      fill(box, h('div', { class: 'comp-head' }, h('h3', null, s.name), h('output', { 'data-comp': s.id })),
        s.items.map((i, n) => [h('div', { class: 'mark-row' }, h('input', { type: 'text', value: i.name, placeholder: s.id === 'quiz' ? `Quiz ${n + 1}` : `Item ${n + 1}`, 'aria-label': `Name of item ${n + 1}`, maxlength: 40, oninput: e => { i.name = e.target.value; save(); } }),
          number(i.got, v => { i.got = v === '' ? '' : Math.max(0, Number(v)); if (i.got !== '' && !Number(i.of)) { i.of = 20; draw(); box.querySelectorAll('.mark-row')[n].querySelector('input[type=number]').focus(); } change(); }, { 'aria-label': `${i.name || `Item ${n + 1}`}, marks obtained` }), h('span', null, 'out of'), number(i.of, v => { i.of = v === '' ? '' : Number(v); change(); }, { 'aria-label': `${i.name || `Item ${n + 1}`}, out of` }),
          own && [h('span', null, 'worth'), number(i.worth, v => { i.worth = v === '' ? '' : Number(v); change(); }, { 'aria-label': `${i.name || `Item ${n + 1}`}, worth out of 100`, placeholder: 'even' })],
          s.items.length > 1 && h('button', { type: 'button', class: 'icon-btn', 'aria-label': `Remove item ${n + 1}`, onclick: () => { s.items.splice(n, 1); s.plan = Math.max(1, Math.min(s.plan, s.items.length)); draw(); change(); } }, icon('close', 18))), over(i)]),
        h('div', { class: 'mini' }, h('button', { type: 'button', class: 'link', onclick: () => { s.items.push({ name: '', got: '', of: s.items.at(-1)?.of || '', worth: '' }); s.plan = s.items.length; draw(); change(); } }, 'Add another'),
          !s.best && s.items.length > 1 && h('button', { type: 'button', class: 'link', onclick: () => { if (own) s.items.forEach(i => { i.worth = ''; }); else { const each = +(s.weight / s.items.length).toFixed(2); s.items.forEach(i => { i.worth = each; }); } draw(); change(); } }, own ? 'Count them equally' : 'They carry different marks')));
      live();
    }; setTimeout(draw); return box;
  };
  return h('section', { id: 'marks', class: 'panel' }, h('div', { class: 'head-row' }, h('h2', null, 'Marks'), h('a', { href: `#/edit/${c.id}` }, 'Change the marks split')),
    h('p', { id: 'heading', class: 'result', 'aria-live': 'polite' }),
    c.type === 'lab' && h('p', { class: 'muted' }, 'IUT does not publish one split for labs. Set yours to what your teacher announced.'),
    c.scheme.map(s => s.kind === 'att' ? h('div', { class: 'comp' }, h('div', { class: 'comp-head' }, h('h3', null, s.name), h('output', { 'data-comp': s.id })), h('p', { class: 'muted' }, 'Worked out from your attendance.')) : s.kind === 'exam' ? exam(s) : items(s)));
}

function gradesPanel(c, body) {
  const a = att(c), s = standing(c, shareFor(a, best)), hasAtt = c.scheme.some(x => x.kind === 'att');
  const open = s.rows.filter(r => r.open > 1e-9 && r.kind !== 'att'), only = open.length === 1 ? open[0] : null, full = open.length === 1 && only.kind === 'exam' ? c.scheme.find(x => x.id === only.id) : null;
  const base = projected(s), list = needs(s), top = list.find(n => n.state === 'open' || n.state === 'swap'), sure = list.find(n => n.state === 'done');
  const inFinal = n => full ? `${fix(Math.ceil(n.marks / only.weight * full.of * 10 - 1e-6) / 10)} of ${fix(full.of)}` : `${fix(Math.ceil(n.marks * 10 - 1e-6) / 10)} of ${fix(s.open)}`;
  if (tryFor !== c.id) { tryFor = c.id; tryRate = null; }
  const written = s.rows.filter(r => r.kind !== 'att').reduce((t, r) => t + r.earned, 0);
  const rate = tryRate ?? (s.done ? written / s.done * 100 : 70), said = h('p', { class: 'result', 'aria-live': 'polite' });
  const show = r => { const t = projected(s, r / 100); fill(said, h('b', null, `${fix(cut(t))}, ${gradeOf(t)}`), ` with a grade point of ${POINTS[gradeOf(t)].toFixed(2)}.`); }; show(rate);
  const barred = a.state === 'barred';
  fill(body, h('h2', null, 'What each grade needs'),
    barred && h('p', { class: 'flag bad' }, `Your attendance cannot reach ${state.rules.barred}%. Unless it is excused you cannot sit the final, whatever your marks.`),
    h('p', null, `You have ${fix(cut(s.earned))} of the ${fix(100 - s.open)} marks decided so far, with ${fix(s.open)} still open${only ? ` in the ${only.name.toLowerCase()}` : ''}. `, sure ? `${/^[AF]/.test(sure.grade) ? 'An' : 'A'} ${sure.grade} is already certain. ` : '', top ? `The highest grade you can still reach is ${top.grade}.` : s.open < 1e-9 ? h('b', null, `Final grade: ${gradeOf(s.earned)}.`) : ''),
    hasAtt && a.left > 0 && h('label', { class: 'inline' }, 'Count attendance marks ', select(best ? 'best' : 'now', [['now', `at today’s level (${fix(a.shareNow * (c.scheme.find(x => x.kind === 'att').weight))})`], ['best', `as if I attend everything left (${fix(a.shareBest * (c.scheme.find(x => x.kind === 'att').weight))})`]], v => { best = v === 'best'; gradesPanel(c, body); })),
    h('table', { class: 'grid needs' }, h('thead', null, h('tr', null, ['Grade', 'Total', full ? `Marks needed in the ${only.name.toLowerCase()}` : 'Marks needed from what is left', 'That is'].map(t => h('th', { scope: 'col' }, t)))),
      h('tbody', null, list.map(n => h('tr', { class: `n-${n.state}${n === top ? ' top' : ''}` }, h('th', { scope: 'row' }, n.grade, h('small', null, n.point.toFixed(2))), h('td', null, n.min), n.state === 'open' ? [h('td', null, inFinal(n)), h('td', null, `${Math.ceil(n.percent - 1e-6)}%`)] : h('td', { colspan: 2 }, n.state === 'done' ? 'Already certain' : n.state === 'swap' ? 'Only if a later quiz also replaces a lower one' : 'Out of reach'))))),
    h('p', { class: 'muted' }, 'Totals are rounded up, so 79.1 counts as 80. IUT does not print this rule, so aim a little higher where you can.'),
    s.open > 1e-9 && h('div', { class: 'try' }, h('label', { for: 'rate' }, 'If I average ', h('output', { id: 'raten' }, `${fix(rate)}%`), ' in what is left, I finish on'), h('input', { id: 'rate', type: 'range', min: 0, max: 100, value: rate, oninput: e => { tryRate = Number(e.target.value); document.getElementById('raten').textContent = `${tryRate}%`; show(tryRate); } }), said));
  const f = forecast(c), head = document.getElementById('heading'); // the same sum as the CGPA page
  if (head) fill(head, f.auto == null ? 'Enter a mark to see the grade you are heading for.' : s.open < 1e-9 ? [h('b', null, `Final total ${fix(cut(f.total))}, ${f.auto}`), `${rounds(f.total)}.`] : ['Heading for ', h('b', null, f.auto), `, about ${fix(cut(f.total))} of 100${rounds(f.total)}, if the rest goes like your marks so far.`]);
  for (const x of document.querySelectorAll('#marks .over')) x.hidden = !tooHigh(x.of);
  for (const r of s.rows) { const o = document.querySelector(`[data-comp="${r.id}"]`); if (o) o.textContent = r.open < r.weight - 1e-9 || r.kind === 'att' ? `${fix(r.earned, 2)} of ${fix(r.weight - r.open, 2)}${r.open > 1e-9 ? `, ${fix(r.open, 2)} to come` : ''}` : `${fix(r.weight, 2)} to come`; }
  return base;
}

function recordPanel(c) {
  const log = state.log.filter(r => r.course === c.id).sort((a, b) => a.date < b.date ? 1 : -1), base = c.parts.filter(p => p.base);
  return h('section', { id: 'record', class: 'panel' }, h('h2', null, 'Class record'), strayMarks(c),
    log.length ? h('table', { class: 'grid record' }, h('thead', null, h('tr', null, ['Date', 'Marked as', ''].map(t => h('th', { scope: 'col' }, t)))), h('tbody', null, log.map(r => { const part = c.parts.find(p => p.id === r.part), note = [r.extra && 'extra class', r.count > 1 && `counts as ${r.count}`, slotOf(r.id) === 2 && 'second class', !r.extra && part.days.length > 0 && !fits(part, state.term, r) && 'not on your routine'].filter(Boolean).join(', '); return h('tr', { class: `r-${markOf(r)}` }, h('th', { scope: 'row' }, `${DAYS[new Date(`${r.date}T12:00`).getDay()].slice(0, 3)} ${shortDate(r.date)}`, note && h('small', null, note)), h('td', null, select(markOf(r), marksFor(c), v => act('Record changed', () => { remark(r, v); }), { 'aria-label': `Attendance on ${longDate(r.date)}` }), c.parts.length > 1 && select(r.part, c.parts.map(p => [p.id, p.name || 'Main']), v => act('Record changed', () => { const n = slotOf(r.id), to = keyOf(r.date, c.id, v, n); if (!r.extra && r.id === keyOf(r.date, c.id, r.part, n)) { if (state.log.some(x => x.id === to)) { toast(`${c.parts.find(p => p.id === v).name} is already marked on that day.`); refresh(); return false; } r.id = to; } r.part = v; }), { 'aria-label': `Lab on ${longDate(r.date)}` })), h('td', null, h('button', { type: 'button', class: 'link', onclick: () => act('Record removed', () => { state.log = state.log.filter(x => x !== r); }) }, 'Remove'))); }))) : h('p', null, 'Classes you mark on the Today page are listed here.'),
    base.length > 0 && h('p', { class: 'muted' }, `Also counted: ${base.map(p => `${fix(p.base.attended)} of ${p.base.held}${c.parts.length > 1 ? ` in ${p.name}` : ''}`).join(' and ')} from before you started using the tracker. `, h('a', { href: `#/edit/${c.id}` }, 'Change')));
}

export function courseView(id) {
  const c = state.courses.find(x => x.id === id); if (!c) { go('courses'); return []; }
  const grades = h('section', { id: 'grades', class: 'panel' }), live = () => { if (grades.isConnected || !grades.childNodes.length) gradesPanel(c, grades); };
  const marks = marksPanel(c, live); setTimeout(live);
  const jump = (to, t) => h('a', { href: `#${to}`, onclick: e => { e.preventDefault(); document.getElementById(to).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } }, t);
  return [h('p', { class: 'crumb' }, h('a', { href: '#/courses' }, 'Courses')), h('h1', null, c.code ? `${c.code} ` : '', h('span', { class: c.code ? 'sub' : '' }, c.title)),
    h('p', { class: 'lead' }, `${{ theory: 'Theory', lab: 'Lab', project: 'Project' }[c.type]}, ${fix(c.credit, 2)} ${c.credit === 1 ? 'credit' : 'credits'}`),
    h('div', { class: 'with-menu' }, h('nav', { class: 'side', 'aria-label': 'On this page' }, jump('attendance', 'Attendance'), jump('marks', 'Marks'), jump('grades', 'What each grade needs'), jump('record', 'Class record'), h('a', { href: '#/routine' }, 'Edit routine'), h('a', { href: `#/edit/${c.id}` }, 'Edit course')),
      h('div', null, attendancePanel(c), marks, grades, recordPanel(c)))];
}
