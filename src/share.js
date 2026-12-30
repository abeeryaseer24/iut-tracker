// A section's routine as a link. The data sits after the #, which browsers never send to any server.
// It holds the courses, class days and semester dates only: no names, marks or attendance.
import { cleanCourse, cleanTerm, cleanRules, cleanSpec, isDept, semestersOf } from './store.js';

const to64 = b => { let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, ''); };
const from64 = s => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

export function routineOf(state) {
  return { dept: state.profile.dept, semester: state.profile.semester, spec: state.profile.spec, term: state.term, rules: state.rules,
    courses: state.courses.map(c => ({ ...c, expect: undefined, parts: c.parts.map(p => ({ ...p, base: undefined, old: undefined })), scheme: c.scheme.map(s => ({ ...s, ...(s.kind !== 'att' && { got: undefined }), ...(s.items && { items: [] }) })) })) };
}
export async function zip(value) {
  const raw = new TextEncoder().encode(JSON.stringify(value));
  return typeof CompressionStream === 'function' ? `1${to64(await pipe(raw, new CompressionStream('deflate-raw')))}` : `0${to64(raw)}`;
}
export async function unzip(code, most = 5e6) {
  const body = from64(code.slice(1)), raw = code[0] === '1' ? await pipe(body, new DecompressionStream('deflate-raw')) : body;
  if (raw.length > most) throw new Error('too long');
  return JSON.parse(new TextDecoder().decode(raw));
}
export const pack = state => zip(routineOf(state));
export async function unpack(code) {
  if (code.length > 80000) throw new Error('too long'); const d = await unzip(code, 600000);
  if (!isDept(d?.dept) || !Array.isArray(d.courses) || !d.courses.length) throw new Error('not a routine');
  return { dept: d.dept, semester: Math.min(semestersOf(d.dept), Math.max(1, Number(d.semester) || 1)), ...cleanSpec(d.dept, d.spec), term: cleanTerm(d.term), rules: cleanRules(d.rules), courses: d.courses.slice(0, 40).map(cleanCourse) };
}
