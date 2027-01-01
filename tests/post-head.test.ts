import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const page = readFileSync('src/pages/escritos/[slug].astro', 'utf8');
const head = page.slice(page.indexOf('<header class="post-head">'), page.indexOf('</header>'));
const end = page.slice(page.indexOf('<section class="post-end'), page.indexOf('<section class="voz"'));

it('keeps the version and the Markdown view out of the way of the first line', () => {
  expect(head).toContain('<h1 ');
  expect(head).toContain('class="encorto"');
  expect(head).not.toMatch(/\{version|data-view|class="view"/);
});

it('offers them once the text is read, as a real link that works without JS', () => {
  expect(end).toContain('{version');
  expect(end).toMatch(/<a [^>]*href=\{`\/escritos\/\$\{post\.slug\}\.md`\}[^>]*data-view="md"/);
});

it('gives the Markdown view its own way back', () => {
  expect(page).toMatch(/<div class="source"[\s\S]*?data-view="read"[\s\S]*?<pre>/);
});

it('puts Escuchar and Capítulos in one row under the title, with its player on the page', () => {
  const acts = head.slice(head.indexOf('<div class="acts">'));
  expect(head.indexOf('<h1>')).toBeLessThan(head.indexOf('<div class="acts">'));
  expect(acts).toMatch(/data-escuchar[\s\S]*<details class="toc"/);
  expect(page).toContain('<section class="voz" data-voz');
});

it('closes with one labelled section per thing', () => {
  const labels = [...end.matchAll(/<h2 class="sec-k" id="([\w-]+)">([^<]+)</g)];
  expect(labels.map((m) => m[2])).toEqual(['Este texto', 'Sigue leyendo']);
  for (const [, id] of labels) expect(end).toContain(`aria-labelledby="${id}"`);
  // Writing to David belongs with who he is, not with what to read next.
  expect(end).toMatch(/<Signature>[\s\S]*<Mail[\s\S]*<\/Signature>/);
});
