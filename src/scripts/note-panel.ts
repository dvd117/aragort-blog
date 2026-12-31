/**
 * Notes off the margin: below 1100px a tapped number opens its note in a panel at the
 * bottom, so nothing sits between the paragraphs and the text does not move. The list at
 * the end of the text holds every note, at every width. Both are copies of the notes the
 * build placed in the page, which stay inline, under their paragraph, without JS.
 */
import { reduced } from './motion';

export interface Note { marker: HTMLAnchorElement; target: string; n: string; body: HTMLElement[] }

/** Each note once, in reading order, with the paragraphs that belong to it. */
export function collectNotes(markers: HTMLAnchorElement[]): Note[] {
  const notes = new Map<string, Note>();
  for (const marker of markers) {
    const target = decodeURIComponent(marker.hash.slice(1));
    const first = document.getElementById(target);
    if (!first || notes.has(target)) continue;
    const body: HTMLElement[] = [];
    // A second paragraph of a note carries no id; the next note's first one does.
    for (let p: Element | null = first; p && (p === first || !p.id); p = p.nextElementSibling) {
      const copy = p.cloneNode(true) as HTMLElement;
      copy.removeAttribute('id');
      copy.querySelector('.n')?.remove();
      if (copy.firstChild instanceof Text) copy.firstChild.data = copy.firstChild.data.trimStart();
      body.push(copy);
    }
    notes.set(target, { marker, target, n: marker.textContent ?? '', body });
  }
  return [...notes.values()];
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = ''): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};
const copies = (note: Note) => note.body.map((p) => p.cloneNode(true));

/** Every note, listed after the text and closed until asked for. Each number leads back. */
export function noteList(notes: Note[]): HTMLElement {
  const list = el('details', 'refs');
  list.dataset.pane = 'read';
  const ol = el('ol', '');
  for (const note of notes) {
    note.marker.id ||= `ref-${note.n}`;
    const back = el('a', 'n', note.n);
    back.href = `#${note.marker.id}`;
    back.setAttribute('aria-label', `Nota ${note.n}: volver al texto`);
    const body = el('div', '');
    body.append(...copies(note));
    const li = el('li', '');
    li.append(back, body);
    ol.append(li);
  }
  // The same way back as at the end of the page (ToStart.astro); totop.ts answers both.
  const up = el('a', 'to-start');
  up.href = '#contenido';
  up.dataset.toStart = '';
  const arrow = el('span', '', '↑');
  arrow.setAttribute('aria-hidden', 'true');
  up.append(arrow, ' Volver al principio');
  list.append(el('summary', 'sec-k', `Notas (${notes.length})`), ol, up);
  return list;
}

export interface NotePanel { element: HTMLElement; open(marker: HTMLAnchorElement): void; close(focus?: boolean): void; dispose(): void }

export function notePanel(notes: Note[]): NotePanel {
  const panel = el('section', 'nota-panel');
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  const head = el('div', 'nota-head');
  const label = el('p', 'nota-n');
  label.tabIndex = -1;
  const button = (className: string, text: string, name: string) => {
    const b = el('button', className, text);
    b.type = 'button';
    b.setAttribute('aria-label', name);
    return b;
  };
  const prev = button('nota-step', '‹', 'Nota anterior');
  const next = button('nota-step', '›', 'Nota siguiente');
  const x = button('nota-x', 'Cerrar', 'Cerrar la nota');
  const body = el('div', 'nota-body');
  body.setAttribute('aria-live', 'polite');
  head.append(label, prev, next, x);
  panel.append(head, body);

  let at = 0;
  let active: HTMLAnchorElement | null = null;

  const release = () => {
    active?.classList.remove('is-active');
    active?.removeAttribute('aria-expanded');
  };

  /** The cited line stays in sight, between the header and the panel. */
  const reveal = (marker: HTMLElement) => {
    const top = (document.querySelector('.site')?.getBoundingClientRect().bottom ?? 0) + 8;
    const bottom = innerHeight - panel.offsetHeight - 16;
    const r = marker.getBoundingClientRect();
    if (r.top >= top && r.bottom <= bottom) return;
    const by = (r.top + r.bottom) / 2 - (top + bottom) / 2;
    scrollBy({ top: by, behavior: reduced() || Math.abs(by) > innerHeight ? 'auto' : 'smooth' });
  };

  const show = (i: number, marker: HTMLAnchorElement) => {
    release();
    at = i;
    active = marker;
    marker.classList.add('is-active');
    marker.setAttribute('aria-expanded', 'true');
    label.textContent = `Nota ${notes[i]!.n} de ${notes.length}`;
    panel.setAttribute('aria-label', label.textContent);
    body.replaceChildren(...copies(notes[i]!));
    prev.setAttribute('aria-disabled', String(i === 0));
    next.setAttribute('aria-disabled', String(i === notes.length - 1));
    panel.hidden = false;
    panel.scrollTop = 0;
    reveal(marker);
  };
  const step = (by: number) => {
    const note = notes[at + by];
    if (note) show(at + by, note.marker);
  };

  const close = (focus = true) => {
    if (panel.hidden) return;
    panel.hidden = true;
    release();
    if (focus) active?.focus({ preventScroll: true });
    active = null;
  };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  const onOutside = (e: Event) => {
    if (!(e.target as Element).closest('.nota-panel, .nref')) close(false);
  };

  prev.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));
  x.addEventListener('click', () => close());
  document.addEventListener('keydown', onKey);
  document.addEventListener('click', onOutside);

  return {
    element: panel,
    open(marker) {
      const i = notes.findIndex((note) => note.target === decodeURIComponent(marker.hash.slice(1)));
      if (i === -1) return;
      if (active === marker) { close(); return; }
      document.dispatchEvent(new CustomEvent('nota:open'));
      show(i, marker);
      label.focus({ preventScroll: true });
    },
    close,
    dispose() {
      close(false);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('click', onOutside);
      panel.remove();
    },
  };
}
