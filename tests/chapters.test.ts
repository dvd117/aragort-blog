// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountReading } from '../src/scripts/reading';
import { spread } from '../src/lib/spread';

/** One chapter named at a time: over the net on desktop, in the header's title slot on a phone. */
const post = readFileSync('src/styles/post.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const css = readFileSync('src/styles/global.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const rect = (top: number, height: number) => ({ top, bottom: top + height, left: 0, right: 600, width: 600, height, x: 0, y: top, toJSON: () => ({}) });
const box = (el: Element, top: number, height: number) => Object.defineProperty(el, 'getBoundingClientRect', { configurable: true, value: () => rect(top, height) });

let dispose = () => {};
function mount(desktop: boolean) {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: desktop && q.includes('min-width: 1000px'), addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('innerHeight', 800);
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { cb(0); return 1; });
  vi.stubGlobal('cancelAnimationFrame', () => {});
  document.body.innerHTML = `
    <header class="site"><span class="doc"><span class="doc-cap" data-cap><b></b> <span></span></span><span class="doc-title">El texto</span><span data-left></span></span></header>
    <article class="post"><div class="post-grid">
      <div class="rail"><nav class="rail-toc"><ol><li><a href="#a">01</a></li><li><a href="#b">02</a></li><li><a href="#c">03</a></li></ol></nav></div>
      <div class="prose"><h2 id="a">Uno</h2><h2 id="b">Dos</h2><h2 id="c">Tres</h2></div>
    </div></article><div class="progress"></div>`;
  box(document.querySelector('.post-grid')!, 0, 1000);
  box(document.querySelector('.prose')!, 0, 1000);
  [...document.querySelectorAll('.prose h2')].forEach((h, i) => box(h, [100, 400, 700][i]!, 40));
  const items = [...document.querySelectorAll<HTMLElement>('.rail-toc li')];
  items.forEach((li, i) => box(li, 100 + 100 * i, 32));
  dispose = mountReading(document.querySelector<HTMLElement>('.post')!, { minutes: 5 });
  const ticks = [...document.querySelectorAll<HTMLElement>('.site .tick')];
  ticks.forEach((t) => Object.defineProperty(t, 'setPointerCapture', { configurable: true, value: () => {} }));
  return { items, ticks, rail: document.querySelector<HTMLElement>('.rail')!, site: document.querySelector<HTMLElement>('.site')!, cap: document.querySelector<HTMLElement>('[data-cap]')! };
}
const pointer = (type: string, at: { x?: number; y?: number }, pointerType = 'mouse') => Object.defineProperties(new Event(type, { bubbles: true, cancelable: true }), {
  clientX: { value: at.x ?? 0 }, clientY: { value: at.y ?? 0 }, pointerId: { value: 1 }, pointerType: { value: pointerType },
});
beforeEach(() => { vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }); });
afterEach(() => { dispose(); vi.useRealTimers(); vi.unstubAllGlobals(); document.body.innerHTML = ''; });

describe('on the rail', () => {
  const open = (items: HTMLElement[]) => items.map((li) => li.classList.contains('is-open'));

  it('opens the title nearest the pointer and no other, and closes it on the way out', () => {
    const { items, rail } = mount(true);
    rail.dispatchEvent(pointer('pointermove', { y: 190 }));
    expect(open(items)).toEqual([false, true, false]);
    rail.dispatchEvent(pointer('pointermove', { y: 305 }));
    expect(open(items)).toEqual([false, false, true]);
    rail.dispatchEvent(pointer('pointerleave', {}));
    expect(open(items)).toEqual([false, false, false]);
  });

  it('opens the one with the keyboard on it, and goes back to it when the pointer leaves', () => {
    const { items, rail } = mount(true);
    items[0]!.querySelector('a')!.focus();
    expect(open(items)).toEqual([true, false, false]);
    rail.dispatchEvent(pointer('pointermove', { y: 305 }));
    expect(open(items)).toEqual([false, false, true]);
    rail.dispatchEvent(pointer('pointerleave', {}));
    expect(open(items)).toEqual([true, false, false]);
    items[0]!.querySelector('a')!.blur();
    expect(open(items)).toEqual([false, false, false]);
  });

  it('follows the last input used: Tab takes the title from a parked pointer, and moving takes it back', () => {
    const { items, rail } = mount(true);
    rail.dispatchEvent(pointer('pointermove', { y: 305 }));
    items[0]!.querySelector('a')!.focus();
    expect(open(items)).toEqual([true, false, false]);
    items[1]!.querySelector('a')!.focus();
    expect(open(items)).toEqual([false, true, false]);
    // The page scrolling under a still mouse is not the reader moving it.
    rail.dispatchEvent(pointer('pointermove', { y: 305 }));
    expect(open(items)).toEqual([false, true, false]);
    rail.dispatchEvent(pointer('pointermove', { y: 304 }));
    expect(open(items)).toEqual([false, false, true]);
  });

  it('never opens them all from the stylesheet, and keeps the names for a screen reader', () => {
    expect(post).not.toMatch(/\.rail:(hover|focus-within)/);
    const rest = post.match(/\.rail-toc \.ttl \{([^}]*)\}/)?.[1] ?? '';
    expect(rest).toMatch(/clip-path: inset\(50%\)/);
    expect(rest).not.toMatch(/display: none|visibility: hidden/);
    expect(post).toMatch(/\.rail-toc \.is-open \.ttl \{[^}]*-webkit-line-clamp: 2/);
  });

  it('leaves the chapters to the list under the title when nothing can place the numbers', () => {
    expect(post).toContain('html:not(.js) .rail-toc { display: none; }');
    expect(post).toContain('.js .post[data-has-rail-toc] .toc { display: none; }');
  });
});

describe('numbers that begin close together', () => {
  it('stay where they are when there is room', () => {
    expect(spread([20, 100, 300], 0, 500, 44)).toEqual([20, 100, 300]);
  });
  it('are set apart in order, inside the rail', () => {
    expect(spread([100, 100, 101], 0, 500, 44)).toEqual([100, 144, 188]);
    expect(spread([490, 495, 498], 0, 500, 44)).toEqual([412, 456, 500]);
    expect(spread([-30, 5], 0, 500, 44)).toEqual([0, 44]);
  });
  it('share what there is when there is not room for all', () => {
    expect(spread([0, 0, 0, 0, 0], 0, 100, 44)).toEqual([0, 25, 50, 75, 100]);
  });
});

describe('in the header', () => {
  const shown = (site: HTMLElement, cap: HTMLElement) => site.classList.contains('previewing') ? cap.textContent : null;

  it('names the pressed notch for as long as it is pressed and a moment after', () => {
    const { ticks, site, cap } = mount(false);
    ticks[1]!.dispatchEvent(pointer('pointerdown', { x: 240 }, 'touch'));
    expect(shown(site, cap)).toBe('02 Dos');
    vi.advanceTimersByTime(3000);
    expect(shown(site, cap)).toBe('02 Dos');
    ticks[1]!.dispatchEvent(pointer('pointerup', { x: 240 }, 'touch'));
    expect(shown(site, cap)).toBe('02 Dos');
    vi.advanceTimersByTime(1000);
    expect(shown(site, cap)).toBeNull();
  });

  it('follows a scrub and lets go with it', () => {
    const { ticks, site, cap } = mount(false);
    const strip = document.querySelector<HTMLElement>('.scrub-strip')!;
    box(strip, 0, 24);
    Object.defineProperty(strip, 'setPointerCapture', { configurable: true, value: () => {} });
    vi.stubGlobal('scrollTo', () => {});
    strip.dispatchEvent(pointer('pointerdown', { x: 100 }, 'touch'));
    strip.dispatchEvent(pointer('pointermove', { x: 300 }, 'touch'));
    expect(shown(site, cap)).toBe('02 Dos');
    strip.dispatchEvent(pointer('pointermove', { x: 550 }, 'touch'));
    expect(shown(site, cap)).toBe('03 Tres');
    strip.dispatchEvent(pointer('pointerup', { x: 550 }, 'touch'));
    expect(shown(site, cap)).toBeNull();
    expect(ticks).toHaveLength(3);
  });

  it('names the focused notch, and the one under a mouse but not under a finger', () => {
    const { ticks, site, cap } = mount(false);
    ticks[0]!.focus();
    expect(shown(site, cap)).toBe('01 Uno');
    ticks[0]!.blur();
    expect(shown(site, cap)).toBeNull();
    ticks[2]!.dispatchEvent(pointer('pointermove', { x: 1 }, 'touch'));
    expect(shown(site, cap)).toBeNull();
    ticks[2]!.dispatchEvent(pointer('pointermove', { x: 2 }));
    expect(shown(site, cap)).toBe('03 Tres');
    document.querySelector('.ticks')!.dispatchEvent(pointer('pointerleave', {}));
    expect(shown(site, cap)).toBeNull();
  });

  it('follows the last input used, whichever way they are mixed', () => {
    const { ticks, site, cap } = mount(false);
    const strip = document.querySelector<HTMLElement>('.scrub-strip')!;
    box(strip, 0, 24);
    Object.defineProperty(strip, 'setPointerCapture', { configurable: true, value: () => {} });
    vi.stubGlobal('scrollTo', () => {});
    // hover, then Tab, then the mouse again on the same notch
    ticks[2]!.dispatchEvent(pointer('pointermove', { x: 1 }));
    ticks[0]!.focus();
    expect(shown(site, cap)).toBe('01 Uno');
    ticks[2]!.dispatchEvent(pointer('pointermove', { x: 1 }));
    expect(shown(site, cap)).toBe('01 Uno');
    ticks[2]!.dispatchEvent(pointer('pointermove', { x: 2 }));
    expect(shown(site, cap)).toBe('03 Tres');
    // a tap still naming its chapter, then Tab
    ticks[1]!.dispatchEvent(pointer('pointerdown', { x: 240 }, 'touch'));
    ticks[1]!.dispatchEvent(pointer('pointerup', { x: 240 }, 'touch'));
    expect(shown(site, cap)).toBe('02 Dos');
    ticks[2]!.focus();
    expect(shown(site, cap)).toBe('03 Tres');
    // a tap still naming its chapter, then the mouse on another
    ticks[1]!.dispatchEvent(pointer('pointerdown', { x: 240 }));
    ticks[1]!.dispatchEvent(pointer('pointerup', { x: 240 }));
    ticks[0]!.dispatchEvent(pointer('pointermove', { x: 5 }));
    expect(shown(site, cap)).toBe('01 Uno');
    // a scrub, Tab in the middle of it, and the scrub going on
    strip.dispatchEvent(pointer('pointerdown', { x: 100 }, 'touch'));
    strip.dispatchEvent(pointer('pointermove', { x: 300 }, 'touch'));
    expect(shown(site, cap)).toBe('02 Dos');
    ticks[0]!.focus();
    expect(shown(site, cap)).toBe('01 Uno');
    strip.dispatchEvent(pointer('pointermove', { x: 310 }, 'touch'));
    expect(shown(site, cap)).toBe('02 Dos');
    strip.dispatchEvent(pointer('pointerup', { x: 310 }, 'touch'));
    expect(shown(site, cap)).toBe('01 Uno');
  });

  it('has no label floating over the text, and gives the slot back when disposed', () => {
    expect(css).not.toContain('.tt');
    const { ticks, site } = mount(false);
    expect(ticks[0]!.textContent).toBe('Uno');
    ticks[0]!.focus();
    dispose();
    expect(site.classList.contains('previewing')).toBe(false);
  });

  it('puts the title in two lines at most, with the minutes under it', () => {
    const header = readFileSync('src/components/Header.astro', 'utf8');
    expect(header).toMatch(/data-cap[\s\S]*data-left/);
    expect(header).toMatch(/\.site\.previewing \.doc-cap \{[^}]*-webkit-line-clamp: 2/);
    expect(header).toContain('.site.previewing .doc-title { display: none; }');
  });
});
