// @vitest-environment happy-dom
import { readFile, readdir } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { offerOriginal } from '../src/scripts/share';
import { servedMarkdown, rawMarkdown, sizeLabel } from '../src/lib/raw';

/** "Guardar el original (.md)": the file the site serves, from the page's own source text. */
const POSTS = 'src/content/posts';
const page = readFileSync('src/pages/escritos/[slug].astro', 'utf8');
const end = page.slice(page.indexOf('<section class="post-end'), page.indexOf('</section>', page.indexOf('<section class="post-end')));

function mount(text: string, bytes = new TextEncoder().encode(text).length) {
  const link = document.createElement('a');
  link.href = '/escritos/uno.md';
  link.download = '2026-01-01-uno.md';
  link.dataset.bytes = String(bytes);
  document.body.append(link);
  const saved: Array<{ name: string; href: string }> = [];
  const blobs: Blob[] = [];
  vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => { blobs.push(b as Blob); return 'blob:uno'; });
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { saved.push({ name: this.download, href: this.href }); });
  offerOriginal(link, text);
  const press = (init: MouseEventInit = {}) => { const e = new MouseEvent('click', { bubbles: true, cancelable: true, ...init }); link.dispatchEvent(e); return e; };
  return { press, saved, blobs };
}
afterEach(() => { vi.restoreAllMocks(); document.body.innerHTML = ''; });

describe('saving the original', async () => {
  const files = (await readdir(POSTS)).filter((f) => f.endsWith('.md'));

  it.each(files)('gives the exact bytes the site serves for %s, once they have been through the page', async (name) => {
    const year = name.slice(0, 4);
    const source = await servedMarkdown(`${POSTS}/${name}`, year);
    const pre = document.createElement('pre');
    pre.innerHTML = source.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const { press, blobs } = mount(pre.textContent!);
    expect(press().defaultPrevented).toBe(true);
    const served = Buffer.from(await (await rawMarkdown(`${POSTS}/${name}`, year)).arrayBuffer());
    expect(Buffer.compare(Buffer.from(await blobs[0]!.arrayBuffer()), served)).toBe(0);
    expect(served.toString('utf8')).toContain('CC BY-SA 4.0');
    expect(served.includes('\r')).toBe(false); // the HTML parser would drop it: the link then gives the file
    expect(await readFile(`${POSTS}/${name}`)).toBeTruthy();
  });

  it('keeps the original file name, and leaves nothing behind in the page', () => {
    const { press, saved } = mount('Hola, año.\n');
    const before = document.body.childElementCount;
    press();
    expect(saved).toEqual([{ name: '2026-01-01-uno.md', href: 'blob:uno' }]);
    expect(document.body.childElementCount).toBe(before);
  });

  it('is the plain link when the text is not the file, byte for byte, or the click asks for more', () => {
    const { press, saved } = mount('uno\n', 5);
    expect(press().defaultPrevented).toBe(false);
    document.body.innerHTML = '';
    const other = mount('uno\n');
    expect(other.press({ metaKey: true }).defaultPrevented).toBe(false);
    expect([...saved, ...other.saved]).toEqual([]);
  });
});

describe('"Este texto"', () => {
  it('has one main action, a real link to the .md with its name and its size beside it', () => {
    expect(end).toMatch(/<a class="original" href=\{`\/escritos\/\$\{post\.slug\}\.md`\} download=\{filename\} data-bytes=\{bytes\}[^>]*>Guardar el original \(\.md\)<\/a>/);
    expect(end.match(/class="original"/g)).toHaveLength(1);
    expect(end).toMatch(/id="original-file">\{filename\} [\s\S]*\{sizeLabel\(bytes\)\}/);
    expect(end.indexOf('class="original"')).toBeLessThan(end.indexOf('data-act="share"'));
  });
  it('leaves the source view beside the last edition', () => {
    expect(end).toMatch(/<div class="edition">\s*<a [^>]*data-view="md">Ver en Markdown<\/a>\s*\{version && <p>\{version\}<\/p>\}\s*<\/div>/);
  });
  it('says a size in kB', () => {
    expect([sizeLabel(29313), sizeLabel(8911), sizeLabel(200)]).toEqual(['29\u00a0kB', '9\u00a0kB', '1\u00a0kB']);
  });
});
