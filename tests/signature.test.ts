import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const signature = readFileSync('src/components/Signature.astro', 'utf8');
const landing = readFileSync('src/pages/index.astro', 'utf8');
const post = readFileSync('src/pages/escritos/[slug].astro', 'utf8');
const footer = readFileSync('src/components/Footer.astro', 'utf8');

it('signs every page without a mark: the header and footer carry it', () => {
  expect(signature).not.toContain('<Net');
  expect(signature).toMatch(/<p class="who-k" id="who-k">Quién escribe<\/p>/);
  expect(signature).toContain('aria-labelledby="who-k"');
  expect(footer).toContain('<Net name="mark" logo />');
});

it('says who writes at the first station of the landing, and at the end of every post', () => {
  const intro = landing.slice(landing.indexOf('<section class="entry intro"'), landing.indexOf('posts.length === 0'));
  expect(intro).toMatch(/<h2 class="sec-k" id="who-k"><span class="node"/);
  expect(intro).toMatch(/<a href="\/sobre-mi\/">Sobre mí<\/a>\s*<p><b>David Aragort\.<\/b> \{WHO\}<\/p>/);
  expect(landing).not.toContain('<Signature');
  expect(post).toContain('<Signature>');
});
