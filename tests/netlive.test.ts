// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { nets } from '../src/assets/net/geometry';

const draw = (name: 'hero' | 'mark' | 'rail', attrs: string) => {
  const g = nets[name];
  return `<svg class="net" viewBox="0 0 ${g.w} ${g.h}" ${attrs}>${attrs.includes('respond') ? '<g class="cast"><path></path><path></path><path></path><path></path></g>' : ''}${g.edges.map(([a, b]) => `<line data-a="${a}" data-b="${b}"></line>`).join('')}${g.nodes.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${g.r}"></circle>`).join('')}</svg>`;
};

let frames: FrameRequestCallback[] = [];
let clock = 0;
let calm = false;
/** Run frames until the loop stops asking for more; returns how many it took. */
const settle = (max = 600) => {
  let n = 0;
  while (frames.length && n < max) { n++; clock += 34; frames.splice(0).forEach((f) => f(clock)); }
  return n;
};
const at = (svg: Element, i: number) => { const c = svg.querySelectorAll('circle')[i]!; return [Number(c.getAttribute('cx')), Number(c.getAttribute('cy'))]; };

beforeEach(() => {
  frames = []; clock = 1000; calm = false;
  vi.resetModules();
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => { frames.push(f); return 0; });
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') ? calm : true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  vi.stubGlobal('IntersectionObserver', class {
    constructor(private cb: (e: unknown[]) => void) {}
    observe(target: Element) { this.cb([{ target, isIntersecting: true }]); }
  });
  document.body.innerHTML = draw('mark', 'data-logo') + draw('rail', 'data-progress') + draw('hero', 'data-respond="3.5" data-pin="2"');
  // happy-dom has no SVG viewBox geometry.
  document.querySelectorAll('svg').forEach((svg) => {
    const [, , width, height] = svg.getAttribute('viewBox')!.split(' ').map(Number);
    Object.defineProperty(svg, 'viewBox', { configurable: true, value: { baseVal: { width, height } } });
    Object.defineProperty(svg, 'getScreenCTM', { configurable: true, value: () => null });
  });
});
afterEach(() => { vi.unstubAllGlobals(); document.body.innerHTML = ''; });

it('sways once on arrival, comes to rest on the drawing, and stops the loop', async () => {
  const { initNetLive } = await import('../src/scripts/netlive');
  const [mark, rail, hero] = [...document.querySelectorAll('svg')];
  const before = [mark!.outerHTML, rail!.outerHTML];
  initNetLive();
  frames.splice(0).forEach((f) => f((clock += 34)));
  expect(at(hero!, 14)).not.toEqual([...nets.hero.nodes[14]!]);
  expect(settle()).toBeLessThan(300);
  expect(frames).toHaveLength(0);
  nets.hero.nodes.forEach(([x, y], i) => {
    expect(at(hero!, i)[0]).toBeCloseTo(x, 0);
    expect(at(hero!, i)[1]).toBeCloseTo(y, 0);
  });
  // The mark is a signature and the rail is painted by reading: neither ever moves.
  expect([mark!.outerHTML, rail!.outerHTML]).toEqual(before);
});

it('takes its shadow along when it moves', async () => {
  const { initNetLive } = await import('../src/scripts/netlive');
  const shadow = () => [...document.querySelectorAll('svg[data-respond] .cast path')].map((p) => p.getAttribute('d'));
  initNetLive();
  frames.splice(0).forEach((f) => f((clock += 34)));
  const moving = shadow();
  settle();
  expect(moving.every(Boolean)).toBe(true);
  expect(shadow()).not.toEqual(moving);
});

it('turns to face a text, rests there, and hangs straight again', async () => {
  const { face, initNetLive } = await import('../src/scripts/netlive');
  const hero = document.querySelector('svg[data-respond]')!;
  initNetLive();
  settle();
  const right = at(hero, 38)[0]!;
  face(hero, 0); // the node at the far left comes forward, so the right side goes back
  expect(settle()).toBeLessThan(300);
  expect(at(hero, 38)[0]).toBeLessThan(right - 15);
  expect(at(hero, 2)).toEqual([...nets.hero.nodes[2]!]); // the thread's node holds still
  face(hero, null);
  settle();
  expect(at(hero, 38)[0]).toBeCloseTo(right, 0);
});

it('does nothing under reduced motion', async () => {
  calm = true;
  const { face, initNetLive } = await import('../src/scripts/netlive');
  const hero = document.querySelector('svg[data-respond]')!;
  const before = hero.outerHTML;
  initNetLive();
  face(hero, 0);
  settle();
  expect(hero.outerHTML).toBe(before);
});

it('gives depth to the nets that are objects, and to no other', () => {
  const uses = (file: string) => [...readFileSync(file, 'utf8').matchAll(/<Net [^>]*>/g)].map(([tag]) => /\brespond\b/.test(tag));
  expect(uses('src/components/Header.astro')).toEqual([false]);
  expect(uses('src/components/Footer.astro')).toEqual([false]);
  expect(uses('src/pages/escritos/[slug].astro')).toEqual([false]);
  expect(uses('src/pages/index.astro')).toEqual([true]);
  expect(uses('src/components/Lost.astro')).toEqual([true]);
  expect(uses('src/components/AboutContent.astro')).toEqual([true, true]);
});

it('arrives gently: the push grows, and swings as far as a single blow did', async () => {
  const { initNetLive } = await import('../src/scripts/netlive');
  const hero = document.querySelector('svg[data-respond]')!;
  initNetLive();
  const off = () => Math.max(...nets.hero.nodes.map(([x, y], i) => Math.hypot(at(hero, i)[0]! - x, at(hero, i)[1]! - y)));
  const seen: number[] = [];
  while (frames.length && seen.length < 300) { frames.splice(0).forEach((f) => f((clock += 34))); seen.push(off()); }
  expect(seen[0]).toBeLessThan(0.5);
  expect(Math.max(...seen)).toBeCloseTo(14.8, 0);
});

it('gives way to a quick tap, even one lifted before the next frame, and not to a drag', async () => {
  const { initNetLive } = await import('../src/scripts/netlive');
  const hero = document.querySelector('svg[data-respond]')!;
  Object.defineProperty(hero, 'getScreenCTM', { configurable: true, value: () => ({ a: 1, inverse: () => null }) });
  vi.stubGlobal('DOMPoint', class { constructor(public x: number, public y: number) {} matrixTransform() { return this; } });
  initNetLive();
  settle();
  const [x, y] = nets.hero.nodes[14]!;
  const touch = (type: string, clientX: number) => {
    const e = new Event(type);
    Object.assign(e, { pointerType: 'touch', pointerId: 1, clientX, clientY: y + 20 });
    dispatchEvent(e);
  };
  const swing = () => {
    let most = 0;
    for (let n = 0; frames.length && n < 300; n++) { frames.splice(0).forEach((f) => f((clock += 34))); most = Math.max(most, Math.hypot(at(hero, 14)[0]! - x, at(hero, 14)[1]! - y)); }
    expect(frames).toHaveLength(0);
    return most;
  };
  touch('pointerdown', x); touch('pointerup', x);
  const tapped = swing();
  touch('pointerdown', x); touch('pointermove', x + 30); touch('pointerup', x + 30);
  expect(tapped).toBeGreaterThan(1);
  expect(swing()).toBeLessThan(0.2);
});
