// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { initToTop } from '../src/scripts/totop';
import { noteList } from '../src/scripts/note-panel';

/** The way back to the start: an arrow where the margin holds it, a line of the page where not. */
const read = (f: string) => readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const css = read('src/styles/global.css');

const offs: Array<() => void> = [];
let resized: () => void = () => {};
function mount(height: number) {
  document.body.innerHTML = '<main id="contenido"><p><a href="#contenido" class="to-start" data-to-start>↑ Volver al principio</a></p></main><button data-to-top hidden></button>';
  vi.stubGlobal('innerHeight', 800);
  vi.stubGlobal('scrollY', 0);
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { cb(0); return 1; });
  vi.stubGlobal('ResizeObserver', class { constructor(cb: () => void) { resized = cb; } observe() {} });
  const page = { height };
  Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, get: () => page.height });
  const scrollTo = vi.fn();
  vi.stubGlobal('scrollTo', scrollTo);
  const listen = vi.spyOn(document, 'addEventListener');
  initToTop();
  for (const [type, fn] of listen.mock.calls) offs.push(() => document.removeEventListener(type, fn as EventListener));
  listen.mockRestore();
  return { page, scrollTo, link: document.querySelector<HTMLAnchorElement>('.to-start')! };
}
const press = (el: HTMLElement, init: MouseEventInit = {}) => {
  const e = new MouseEvent('click', { bubbles: true, cancelable: true, ...init });
  el.dispatchEvent(e);
  return e;
};
afterEach(() => { for (const off of offs.splice(0)) off(); vi.unstubAllGlobals(); document.body.innerHTML = ''; delete document.documentElement.dataset.motion; });

it('goes to the start and takes the focus there, smoothly only if motion is allowed', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  const { link, scrollTo } = mount(9000);
  expect(press(link).defaultPrevented).toBe(true);
  expect(scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: 'smooth' });
  expect(document.activeElement).toBe(document.getElementById('contenido'));
  document.documentElement.dataset.motion = 'reduce';
  press(link);
  expect(scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: 'auto' });
});

it('works for a link that arrives later, as the one in the notes does, and leaves a modified click alone', () => {
  const { link, scrollTo } = mount(9000);
  link.closest('main')!.append(link.cloneNode(true));
  press(document.querySelectorAll<HTMLElement>('.to-start')[1]!);
  expect(scrollTo).toHaveBeenCalledTimes(1);
  expect(press(link, { ctrlKey: true }).defaultPrevented).toBe(false);
  expect(scrollTo).toHaveBeenCalledTimes(1);
});

it('is offered on a page as long as the arrow needs, and follows the page as it grows', () => {
  const { page } = mount(1200);
  const long = () => document.documentElement.classList.contains('long-page');
  expect(long()).toBe(false);
  page.height = 2100;
  resized();
  expect(long()).toBe(true);
});

it('floats the arrow only where the margin beside the content holds it and its gaps, scrollbar included', () => {
  const at = Number(css.match(/@media \(max-width: (\d+)(?:\.\d+)?px\) \{ \.to-top \{ display: none; \} \}/)?.[1]) + 1;
  const wrap = Number(css.match(/\.wrap \{ max-width: (\d+)px/)?.[1]);
  const content = wrap - 2 * 40;
  // 16px from the edge, the 44px circle, and 16px before the text; a media query
  // counts a classic scrollbar, up to 17px, as if it were page.
  expect(at).toBe(content + 2 * (16 + 44 + 16) + 17);
  expect(css).toContain(`@media (min-width: ${at}px) { .js .to-start { display: none; } }`);
});

it('ends the open notes, the post and every other page with the link', () => {
  const list = noteList([]);
  expect(list.lastElementChild?.textContent).toBe('↑ Volver al principio');
  expect(list.querySelector('a[data-to-start]')?.getAttribute('href')).toBe('#contenido');
  const post = read('src/pages/escritos/[slug].astro');
  expect(post).toMatch(/<section class="onward[\s\S]*?<\/section>\s*<ToStart \/>/);
  expect(read('src/pages/lector/[...path].astro')).toContain('<ToStart />');
  expect(read('src/layouts/Base.astro')).toMatch(/<slot \/>[\s\S]*<ToStart \/>[\s\S]*<\/main>/);
  expect(read('src/components/ToStart.astro')).toContain('↑</span> Volver al principio</a>');
});
