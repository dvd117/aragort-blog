/**
 * Taking a post with you: save the file it was written in, share it, copy its link, save it as a PDF, or select a sentence
 * and copy it with a link that opens on it. Each button is in the page, hidden, and appears
 * only where the browser can do what it says.
 */
import { citation, quoteOf, type Quote } from '../lib/quote';

/** Copy, and say so on the button itself for two seconds. */
export async function copyFrom(button: HTMLElement, text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); } catch { return false; }
  const label = button.querySelector<HTMLElement>('[aria-live]')!;
  button.dataset.label ??= label.textContent ?? '';
  button.dataset.state = 'done';
  label.textContent = button.dataset.done ?? 'Copiado';
  clearTimeout(Number(button.dataset.timer));
  button.dataset.timer = String(window.setTimeout(() => { delete button.dataset.state; label.textContent = button.dataset.label!; }, 2000));
  return true;
}

// Closing the share sheet rejects the promise; there is nothing to say about it.
const share = (data: ShareData) => { navigator.share(data).catch(() => {}); };

/**
 * "Guardar el original (.md)" is a link that downloads the served file. With JS it gives the
 * same bytes from the source text already in the page, so it works with no signal: the local
 * copy does not keep the .md. If the text is not the file to the byte, the link does its job.
 */
export function offerOriginal(link: HTMLAnchorElement, text: string): void {
  link.addEventListener('click', (e) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const file = new Blob([text], { type: 'text/markdown;charset=utf-8' });
    if (file.size !== Number(link.dataset.bytes)) return;
    e.preventDefault();
    const save = document.createElement('a');
    save.href = URL.createObjectURL(file);
    save.download = link.download;
    save.click();
    // The browser reads it after this turn; a phone may ask the reader first.
    setTimeout(() => URL.revokeObjectURL(save.href), 60_000);
  });
}

export function initShare(post: HTMLElement): void {
  const title = post.querySelector('h1')?.textContent ?? document.title;
  const url = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href ?? location.href.split('#')[0]!;
  const canShare = typeof navigator.share === 'function';
  const canCopy = typeof navigator.clipboard?.writeText === 'function';

  const act = (name: string, able: boolean, run: (button: HTMLButtonElement) => void) => {
    const button = post.querySelector<HTMLButtonElement>(`[data-act="${name}"]`);
    if (!button || !able) return;
    button.hidden = false;
    button.addEventListener('click', () => run(button));
  };
  act('share', canShare, () => share({ title, url }));
  act('link', canCopy, (button) => { void copyFrom(button, url); });
  act('pdf', typeof window.print === 'function', () => window.print());

  // On paper the notes are at the end, all of them, whether or not they were open.
  let closed: HTMLDetailsElement | null = null;
  addEventListener('beforeprint', () => {
    closed = post.querySelector<HTMLDetailsElement>('.refs:not([open])');
    if (closed) closed.open = true;
  });
  addEventListener('afterprint', () => { if (closed) closed.open = false; closed = null; });

  if (canCopy || canShare) quoteBar(post, title, url, canCopy, canShare);
}

function quoteBar(post: HTMLElement, title: string, url: string, canCopy: boolean, canShare: boolean): void {
  const prose = post.querySelector<HTMLElement>('.prose');
  if (!prose) return;
  const above = post.querySelector('.post-head')?.textContent ?? '';
  const bar = document.createElement('div');
  bar.className = 'cita';
  bar.hidden = true;
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', 'Citar la selección');
  let quote: Quote | null = null;

  const add = (text: string, run: (q: Quote, button: HTMLButtonElement) => void) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.done = 'Copiada';
    const label = document.createElement('span');
    label.setAttribute('aria-live', 'polite');
    label.textContent = text;
    button.append(label);
    button.addEventListener('click', () => { if (quote) run(quote, button); });
    bar.append(button);
  };
  if (canCopy) add('Copiar cita', (q, button) => { void copyFrom(button, citation(q.text, title, url + q.fragment)); });
  if (canShare) add('Compartir cita', (q) => share({ title, text: `«${q.text}»`, url: url + q.fragment }));
  // Pressing the bar must not drop the selection it is about.
  bar.addEventListener('pointerdown', (e) => e.preventDefault());
  post.append(bar);

  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const place = (range: Range) => {
    bar.style.removeProperty('left');
    bar.style.removeProperty('top');
    bar.classList.toggle('by-text', fine.matches);
    if (!fine.matches) return; // at the foot of the screen, clear of the phone's own menu
    const r = range.getBoundingClientRect();
    const roof = (document.querySelector('.site')?.getBoundingClientRect().bottom ?? 0) + 8;
    const up = r.top - bar.offsetHeight - 10;
    const top = up >= roof ? up : Math.min(r.bottom + 10, innerHeight - bar.offsetHeight - 16);
    const left = Math.max(8, Math.min(r.left + r.width / 2 - bar.offsetWidth / 2, document.documentElement.clientWidth - bar.offsetWidth - 8));
    bar.style.left = `${Math.round(left + scrollX)}px`;
    bar.style.top = `${Math.round(top + scrollY)}px`;
  };

  let pressed = false;
  let timer = 0;
  const update = () => {
    const selection = getSelection();
    const range = selection && !selection.isCollapsed && selection.rangeCount ? selection.getRangeAt(0) : null;
    quote = range && prose.contains(range.startContainer) && range.intersectsNode(prose) ? quoteOf(prose, range, above) : null;
    bar.hidden = !quote;
    if (quote && range) place(range);
  };
  // Once the selection rests: not on every letter it grows by, nor while the mouse is down.
  const later = () => { clearTimeout(timer); timer = window.setTimeout(() => { if (!pressed) update(); }, 250); };
  document.addEventListener('selectionchange', later);
  addEventListener('pointerdown', (e) => { pressed = e.pointerType === 'mouse'; });
  addEventListener('pointerup', () => { if (pressed) { pressed = false; later(); } });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') bar.hidden = true; });
}
