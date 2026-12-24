// Small building blocks. Text always goes in as text, never as HTML.
export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else if (['value', 'checked', 'selected', 'disabled', 'open', 'hidden'].includes(k)) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  add(el, kids); return el;
}
export function add(el, kids) { for (const k of [kids].flat(9)) if (k != null && k !== false && k !== '') el.append(k instanceof Node ? k : String(k)); return el; }
export const fill = (el, ...kids) => { el.replaceChildren(); return add(el, kids); };
const PATHS = {
  today: 'M4 5h16v15H4zM4 9.5h16M8 3v4M16 3v4M8.5 14.5l2.5 2.5 4.5-5', courses: 'M5 4h10l4 4v12H5zM15 4v4h4M8.5 12h7M8.5 16h7', cgpa: 'M2.5 9.5L12 5l9.5 4.5L12 14zM6.5 11.6V16c1.5 1.6 3.4 2.4 5.5 2.4s4-.8 5.5-2.4v-4.4M21.5 9.5V15', calendar: 'M4 5h16v15H4zM4 9.5h16M8 3v4M16 3v4M9.3 9.5V20M14.7 9.5V20M4 14.8h16', section: 'M9 11a3.2 3.2 0 1 0 0-6.4A3.2 3.2 0 0 0 9 11zM3 19.5c0-3.6 2.6-5.6 6-5.6s6 2 6 5.6M16 5a3.1 3.1 0 0 1 0 5.8M17.6 14.2c2.1.7 3.4 2.5 3.4 5.3', settings: 'M4 7h9M17 7h3M4 12h3M11 12h9M4 17h8M16 17h4M15 5v4M9 10v4M14 15v4',
  rules: 'M12 6.5C10 5 7 4.5 3.5 4.5v13.5c3.5 0 6.5.5 8.5 2 2-1.5 5-2 8.5-2V4.5C17 4.5 14 5 12 6.5zM12 6.5V20',
  left: 'M14.5 5.5L8 12l6.5 6.5', right: 'M9.5 5.5L16 12l-6.5 6.5', plus: 'M12 5v14M5 12h14', close: 'M6 6l12 12M18 6L6 18',
};
export function icon(name, size = 24) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) s.setAttribute(k, v);
  p.setAttribute('d', PATHS[name]); s.append(p); return s;
}
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const fix = (n, d = 1) => Number.isInteger(+n.toFixed(d)) ? String(+n.toFixed(d)) : n.toFixed(d);
export const codeOf = c => c.code || c.title;

let timer;
export function toast(message, undo) {
  const box = document.getElementById('toast'); clearTimeout(timer);
  fill(box, h('span', null, message), undo && h('button', { type: 'button', onclick: () => { box.hidden = true; undo(); } }, 'Undo'));
  box.hidden = false; timer = setTimeout(() => { box.hidden = true; }, undo ? 7000 : 4000);
}
export function dialog(title, body, actions = []) {
  const d = h('dialog', { 'aria-label': title }, h('div', { class: 'dlg-head' }, h('h2', null, title), h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Close', onclick: () => d.close() }, icon('close', 22))), h('div', { class: 'dlg-body' }, body),
    actions.length > 0 && h('div', { class: 'dlg-foot' }, actions.map(([label, fn, cls]) => h('button', { type: 'button', class: `btn ${cls || ''}`, onclick: () => { if (fn?.() !== false) d.close(); } }, label))));
  d.addEventListener('click', e => { if (e.target === d) d.close(); }); d.addEventListener('close', () => d.remove());
  document.body.append(d); d.showModal(); return d;
}
export const confirmBox = (title, text, label, fn) => dialog(title, h('p', null, text), [['Cancel', null, 'plain'], [label, fn, 'danger']]);

export const field = (label, control, hint) => h('label', { class: 'field' }, h('span', { class: 'label' }, label), control, hint && h('span', { class: 'hint' }, hint));
export const select = (value, options, onchange, attrs) => { const s = h('select', { ...attrs, onchange: e => onchange(e.target.value) }, options.map(([v, t]) => h('option', { value: v }, t))); s.value = String(value); return s; };
export const number = (value, oninput, attrs) => h('input', { type: 'number', inputmode: 'decimal', step: 'any', min: 0, ...attrs, value: value ?? '', oninput: e => oninput(e.target.value, e.target) });
export function stepper(value, onchange, { min = 0, max = 20, label, step = 1 } = {}) {
  const out = h('output', null, fix(value, 2)), go = d => { const n = Math.min(max, Math.max(min, +(value + d).toFixed(2))); if (n === value) return; value = n; out.textContent = fix(n, 2); less.disabled = n <= min; more.disabled = n >= max; onchange(n); };
  const less = h('button', { type: 'button', 'aria-label': `Fewer: ${label}`, disabled: value <= min, onclick: () => go(-step) }, '−'), more = h('button', { type: 'button', 'aria-label': `More: ${label}`, disabled: value >= max, onclick: () => go(step) }, '+');
  return h('span', { class: 'stepper', role: 'group', 'aria-label': label }, less, out, more);
}

// The attendance rail: where you are now, and the range you can still finish in.
const LO = 60, at = p => Math.min(100, Math.max(0, (p - LO) / (100 - LO) * 100));
export function rail(a, rules, big) {
  if (a.held + a.left === 0) return h('span', { class: 'muted' }, 'No classes');
  const full = rules.scale === 'table' ? 95 : rules.full, now = a.now ?? 100;
  const label = a.held ? `Now ${now.toFixed(1)}%. You can still finish anywhere from ${a.worst.toFixed(1)}% to ${a.best.toFixed(1)}%.` : 'No classes marked yet.';
  return h('div', { class: `rail ${big ? 'big' : ''} s-${a.state}`, role: 'img', 'aria-label': label },
    h('span', { class: 'track' }), h('span', { class: 'range', style: `left:${at(a.worst ?? LO)}%;right:${100 - at(a.best ?? 100)}%` }),
    [rules.barred, full].map(t => h('span', { class: 'tick', style: `left:${at(t)}%` }, big && h('b', null, `${t}%`))),
    a.held > 0 && h('span', { class: 'pin', style: `left:${at(now)}%` }));
}
export function verdict(a, rules) {
  const left = a.left;
  if (a.state === 'none') return left ? 'Nothing marked yet' : 'No classes set';
  if (a.state === 'barred') return left ? `Cannot reach ${rules.barred}% any more` : `Finished below ${rules.barred}%`;
  if (a.state === 'below') return a.recover != null ? `Attend the next ${a.recover} without a miss` : `Below ${rules.barred}%`;
  if (!left) return 'Classes finished';
  if (a.missSafe === 0) return 'Cannot miss any more';
  return `Can miss ${a.missSafe} more`;
}
export function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type })); h('a', { href: url, download: name }).click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
}
