import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ratio } from '../src/lib/contrast';

/** One ink for the edge of what can be pressed, another for what only divides (DESIGN.md, "Controls"). */
const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const css = strip(readFileSync('src/styles/global.css', 'utf8'));
const files = globSync('src/**/*.{astro,css}').map((f) => [f, strip(readFileSync(f, 'utf8'))] as const);

const THEMES = {
  dark: /:root\s*\{([^}]*)\}/,
  light: /:root\[data-theme="light"\]\s*\{([^}]*)\}/,
  'light, from the system': /@media \(prefers-color-scheme: light\)\s*\{\s*:root:not\(\[data-theme\]\)\s*\{([^}]*)\}/,
  sepia: /:root\[data-theme="sepia"\]\s*\{([^}]*)\}/,
  contrast: /:root\[data-theme="contrast"\]\s*\{([^}]*)\}/,
};

describe('the edge of a control', () => {
  for (const [name, selector] of Object.entries(THEMES)) it(`${name}: is 3:1 against the page, a panel and what floats`, () => {
    const block = css.match(selector)?.[1] ?? '';
    const token = (t: string) => block.match(new RegExp(`${t}:\\s*(#[0-9a-f]{6})`))?.[1] ?? 'missing';
    for (const side of ['--bg', '--panel', '--up']) expect(ratio(token('--ctl'), token(side)), side).toBeGreaterThanOrEqual(3);
  });

  const rules = files.flatMap(([f, text]) => [...text.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ f, selector: m[1]!.trim(), body: m[2]! })));

  it('never uses the dividers\' ink on something that is pressed or typed in', () => {
    const faint = rules.filter((r) => /border(-color)?:[^;]*var\(--rule\)/.test(r.body) && (/cursor: pointer/.test(r.body) || /(input|textarea|button)\b/.test(r.selector)));
    expect(faint.map((r) => `${r.f}: ${r.selector}`)).toEqual([]);
  });

  it('covers the boxes that hold a group of controls, and the card that turns over', () => {
    const edge = (file: string, selector: string) => rules.some((r) => r.f.endsWith(file) && r.selector.endsWith(selector) && /border(-color)?:[^;]*var\(--ctl\)/.test(r.body));
    for (const [file, selector] of [
      ['Header.astro', 'nav'], ['ReadingSettings.astro', '.size'], ['ReadingSettings.astro', '.opts'], ['post.css', '.view'], ['BusinessCard.astro', '.face'],
    ] as const) expect(edge(file, selector), `${file} ${selector}`).toBe(true);
  });

  it('leaves the lines that only divide faint', () => {
    expect(rules.find((r) => r.selector === '.end-sec, .refs')?.body).toContain('var(--rule)');
    expect(rules.find((r) => r.selector === '.site-foot::before')?.body).toContain('var(--rule)');
  });
});
