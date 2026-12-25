import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PAGES, page } from '../tools/pages.js';

const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').replace(/\r/g, '');
test('the privacy and terms pages match their documents', () => {
  for (const [md, file, about] of PAGES) assert.equal(read(file), page(read(md), file, about), `${file} is out of date: run npm run pages`);
});
test('the privacy and terms pages are served and work offline', () => {
  for (const [, file] of PAGES) for (const f of ['tools/site.js', 'sw.js', 'sitemap.xml']) assert.ok(read(f).includes(file), `${file} is missing from ${f}`);
});
