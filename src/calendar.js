// Semester dates and the weekly routine. Dates are plain 'YYYY-MM-DD' strings throughout.
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const WEEK = [1, 2, 3, 4, 5, 6, 0]; // IUT weeks start on Monday
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const utc = d => { const [y, m, n] = d.split('-').map(Number); return Date.UTC(y, m - 1, n); };
export const addDays = (d, n) => new Date(utc(d) + n * 864e5).toISOString().slice(0, 10);
export const daysBetween = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);
export const dow = d => new Date(utc(d)).getUTCDay();
export const mondayOf = d => addDays(d, -((dow(d) + 6) % 7));
export const today = (now = new Date()) => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
export const validDate = d => /^\d{4}-\d\d-\d\d$/.test(d || '') && !Number.isNaN(utc(d)) && new Date(utc(d)).toISOString().slice(0, 10) === d;
export const longDate = d => `${DAYS[dow(d)]}, ${Number(d.slice(8))} ${MONTHS[d.slice(5, 7) - 1]}`;
export const shortDate = d => `${Number(d.slice(8))} ${MONTHS[d.slice(5, 7) - 1].slice(0, 3)}`;
export const monthName = d => `${MONTHS[d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;

// From the Registrar's notification ACD/01.10/39 of 15 October 2026. Starred holidays depend on the moon.
export const TERMS = [
  { id: 'winter-2526', name: 'Winter semester 2025–26', start: '2026-10-26', end: '2027-02-12', weeks: 14,
    breaks: [{ name: 'Mid-semester exams', from: '2026-12-14', to: '2026-12-25', exam: true }],
    finals: { from: '2027-02-15', to: '2027-02-26' },
    holidays: [{ date: '2026-12-16', name: 'Victory Day' }] },
  { id: 'summer-2526', name: 'Summer semester 2025–26', start: '2027-03-22', end: '2027-07-30', weeks: 15,
    breaks: [{ name: 'Eid-ul-Adha vacation', from: '2027-05-10', to: '2027-05-21' }, { name: 'Mid-semester exams', from: '2027-05-24', to: '2027-06-04', exam: true }],
    finals: { from: '2027-08-02', to: '2027-08-13' },
    holidays: [{ date: '2027-03-26', name: 'Independence Day' }, { date: '2027-04-14', name: 'Bangla New Year' }, { date: '2027-06-15', name: 'Ashura (by the moon)' }] },
];
export const suggestTerm = date => structuredClone(TERMS.find(t => date <= t.finals.to) || TERMS.at(-1));

export const breakOn = (term, d) => term.breaks.find(b => d >= b.from && d <= b.to) || null;
export const holidayOn = (term, d) => term.holidays.find(h => h.date === d) || null;
export const isClassDay = (term, d) => d >= term.start && d <= term.end && !breakOn(term, d) && !holidayOn(term, d);

// Class weeks only: a week swallowed by exams or a vacation is not counted, which keeps alternate-week labs in step.
export function classWeek(term, d) {
  if (d < term.start || d > term.end || breakOn(term, d)) return null;
  let n = 0;
  for (let m = mondayOf(term.start); m <= d; m = addDays(m, 7)) {
    const open = [0, 1, 2, 3, 4].some(i => { const x = addDays(m, i); return x >= term.start && x <= term.end && !breakOn(term, x); });
    if (open) n++;
  }
  return n || null;
}
export const countWeeks = term => { let n = 0; for (let m = mondayOf(term.start); m <= term.end; m = addDays(m, 7)) if ([0, 1, 2, 3, 4].some(i => { const x = addDays(m, i); return x >= term.start && x <= term.end && !breakOn(term, x); })) n++; return n; };

// A routine can change part way through: `old` holds what it was, each up to and including its last day.
export const partOn = (part, d) => part.old?.find(o => d <= o.to) || part;
export function meetsOn(part, term, d) { const p = partOn(part, d); return (p.days || []).includes(dow(d)) && isClassDay(term, d) && (p.every !== 2 || classWeek(term, d) % 2 === (p.phase ?? 1)); }
// Some sections have a course twice in a day, often with two teachers. `double` lists those days; each class is marked by itself.
const slotsOn = (part, term, d) => meetsOn(part, term, d) ? partOn(part, d).double?.includes(dow(d)) ? 2 : 1 : 0;
export const slotOf = id => id.endsWith('~2') ? 2 : 1;
export const partIn = id => (id.split('/')[2] || '').split('~')[0];
export const fits = (part, term, r) => slotOf(r.id) <= slotsOn(part, term, r.date);
const when = p => ({ perWeek: p.perWeek ?? 1, ...(p.double?.length && { double: [...p.double].sort() }), ...(p.second && { second: p.second }), days: [...(p.days || [])].sort(), every: p.every === 2 ? 2 : 1, phase: p.phase === 0 ? 0 : 1, ...(p.times && { times: p.times }) });
const alike = (a, b) => JSON.stringify([a.days, a.every, a.every === 2 && a.phase, a.times || {}, a.double || [], a.second || {}]) === JSON.stringify([b.days, b.every, b.every === 2 && b.phase, b.times || {}, b.double || [], b.second || {}]);
// `before` is the course's parts as they were. With a date, the weeks before it keep them; without one, the edit corrects the routine.
export function stampParts(before, parts, from) {
  for (const p of parts) {
    const b = before.find(x => x.id === p.id), was = b?.old; if (was) p.old = structuredClone(was); else delete p.old;
    if (!from) continue;
    const last = addDays(from, -1), then = b ? when(partOn(b, last)) : { perWeek: 0, days: [], every: 1, phase: 1 }; if (alike(then, when(p))) continue;
    p.old = [...(was || []).filter(o => o.to < last).map(o => structuredClone(o)), { to: last, ...structuredClone(then) }];
  }
}
// Marks on a day the routine does not have, each with the unmarked class of that week it can move to.
export function strays(state, course, until) {
  const known = new Set(state.log.map(r => r.id)), out = [];
  for (const r of state.log.filter(r => r.course === course.id && !r.extra && r.by !== 'cr').sort((a, b) => a.date < b.date ? -1 : 1)) {
    const part = course.parts.find(p => p.id === r.part); if (!part || fits(part, state.term, r)) continue;
    const monday = mondayOf(r.date), open = [];
    for (let i = 0; i < 7; i++) { const d = addDays(monday, i); if (d <= until) for (const p of course.parts) for (let n = 1; n <= slotsOn(p, state.term, d); n++) { const id = keyOf(d, course.id, p.id, n); if (!known.has(id)) open.push({ date: d, part: p, id }); } }
    const far = o => Math.abs(daysBetween(o.date, r.date)) * 2 + (o.part.id === part.id ? 0 : 1), to = open.sort((a, b) => far(a) - far(b))[0];
    if (to) { known.add(to.id); out.push({ record: r, to }); }
  }
  return out;
}
export function moveMarks(log, moves) { const at = new Map(moves.map(m => [m.record.id, m.to])); return log.map(r => { const to = at.get(r.id); return to ? { ...r, id: to.id, date: to.date, part: to.part.id } : r; }); }

export const keyOf = (date, course, part, slot = 1) => `${date}/${course}/${part}${slot === 2 ? '~2' : ''}`;
export function scheduleOn(state, d) {
  const out = [];
  for (const c of state.courses) for (const p of c.parts) for (let n = 1, all = slotsOn(p, state.term, d); n <= all; n++) out.push({ course: c, part: p, id: keyOf(d, c.id, p.id, n), ...(all > 1 && { slot: n }), time: partOn(p, d)[n === 2 ? 'second' : 'times']?.[dow(d)] || '' });
  return out.sort((a, b) => (a.time || '99') < (b.time || '99') ? -1 : (a.time || '99') > (b.time || '99') ? 1 : 0);
}
// Classes on the routine that have passed without being marked.
export function unmarked(state, until) {
  const known = new Set(state.log.map(r => r.id)), out = [], last = until < state.term.end ? until : state.term.end;
  for (let d = state.since > state.term.start ? state.since : state.term.start; d <= last; d = addDays(d, 1)) for (const s of scheduleOn(state, d)) if (!known.has(s.id)) out.push({ ...s, date: d });
  return out;
}
export const clock = t => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
// The first day after `d` with something on the routine.
export function nextClasses(state, d) {
  for (let x = addDays(d < state.term.start ? addDays(state.term.start, -1) : d, 1); x <= state.term.end; x = addDays(x, 1)) { const list = scheduleOn(state, x); if (list.length) return { date: x, list }; }
  return null;
}
// Attendances each course would lose if the student were away from one date to another.
export function timeOff(state, from, to) {
  const known = new Set(state.log.map(r => r.id)), miss = new Map(state.courses.map(c => [c, 0]));
  for (let d = from; d <= to; d = addDays(d, 1)) for (const s of scheduleOn(state, d)) if (!known.has(s.id)) miss.set(s.course, miss.get(s.course) + (s.part.count || 1));
  return [...miss].map(([course, n]) => ({ course, miss: n }));
}
// The next two dates a weekday falls on, so an alternate-week lab can be set by picking the right one.
export function nextPair(term, day, from) {
  const out = []; for (let d = from < term.start ? term.start : from; d <= term.end && out.length < 2; d = addDays(d, 1)) if (dow(d) === day && classWeek(term, d) && !out.some(o => o.phase === classWeek(term, d) % 2)) out.push({ date: d, phase: classWeek(term, d) % 2 });
  return out;
}

// The week the student is in, or the next one with classes. At a weekend that is the week ahead.
export function weekAhead(term, from) {
  for (let d = from < term.start ? term.start : from; d <= term.end; d = addDays(d, 1)) { const n = dow(d) % 6 && classWeek(term, d); if (n) return { monday: mondayOf(d), phase: n % 2, now: mondayOf(d) === mondayOf(from) }; }
  return null;
}
export function nextOn(part, term, from) { for (let d = from < term.start ? term.start : from; d <= term.end; d = addDays(d, 1)) if (meetsOn(part, term, d)) return d; return null; }

// The lab on `date` is another group's: from that week on, this student's weeks are the other ones.
export function swapWeeks(course, part, term, date) {
  const before = structuredClone(course.parts), odd = classWeek(term, date) % 2, pair = course.parts.length === 2 && course.parts.every(p => p.every === 2) && course.parts[0].phase !== course.parts[1].phase;
  for (const p of pair ? course.parts : [part]) {
    if (p.every !== 2) { const d = dow(date), twice = p.double?.includes(d); p.every = 2; p.days = [d]; if (twice) p.double = [d]; else { delete p.double; delete p.second; } p.perWeek = twice ? 2 : 1; delete p.total; p.phase = 1 - odd; }
    else p.phase = 1 - (p.phase ?? 1);
  }
  const from = mondayOf(date); stampParts(before, course.parts, from > term.start ? from : null);
}
// Class weeks wholly over by `d`, for counting what an earlier routine held.
export function weeksBy(term, d) { let n = 0; for (let m = mondayOf(term.start); addDays(m, 4) <= d && m <= term.end; m = addDays(m, 7)) if ([0, 1, 2, 3, 4].some(i => { const x = addDays(m, i); return x >= term.start && x <= term.end && !breakOn(term, x); })) n++; return n; }

// An evening reminder on class days, as a file any phone calendar can open.
export function reminderFile(state, time = '20:00', url = '') {
  const days = [...new Set(state.courses.flatMap(c => c.parts.flatMap(p => p.days || [])))].sort();
  const use = days.length ? days : [1, 2, 3, 4, 5]; let first = state.term.start; const now = today(); if (now > first) first = now;
  while (!use.includes(dow(first))) first = addDays(first, 1);
  const stamp = d => d.replaceAll('-', ''), t = time.replace(':', '') + '00', code = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//IUT Academic Tracker//EN', 'BEGIN:VEVENT', `UID:mark-${stamp(state.term.start)}@iut-tracker`, `DTSTAMP:${stamp(now)}T000000Z`, `DTSTART:${stamp(first)}T${t}`, 'DURATION:PT5M', `RRULE:FREQ=WEEKLY;BYDAY=${use.map(d => code[d]).join(',')};UNTIL=${stamp(state.term.end)}T235959`, 'SUMMARY:Mark today’s attendance', ...(url ? [`URL:${url}`] : []), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Mark today’s attendance', 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}

// Quizzes and deadlines as all-day events, each with an alert at 6 pm the evening before.
const plain = s => s.replace(/[\\;,]/g, c => `\\${c}`).replace(/\s+/g, ' ');
export const taskFile = list => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//IUT Academic Tracker//EN', ...list.flatMap(t => ['BEGIN:VEVENT', `UID:${t.id}@iut-tracker`, `DTSTAMP:${today().replaceAll('-', '')}T000000Z`, `DTSTART;VALUE=DATE:${t.date.replaceAll('-', '')}`, `DTEND;VALUE=DATE:${addDays(t.date, 1).replaceAll('-', '')}`, `SUMMARY:${plain(t.name)}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${plain(t.name)}`, 'TRIGGER:-PT6H', 'END:VALARM', 'END:VEVENT']), 'END:VCALENDAR', ''].join('\r\n');
