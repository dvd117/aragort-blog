/**
 * Back to the start. Where the margin beside the content can hold it, a floating arrow that
 * appears after about one and a half screens of scroll; elsewhere, a link in the flow of the
 * page, at the end of the open notes and of the page itself (global.css decides which).
 * Smooth only when motion is allowed. Focus goes to the start of the content, so keyboard
 * readers land where they asked to go.
 */
import { reduced } from './motion';

/** Screens of scroll before going back is worth a control. */
const FAR = 1.5;

export function initToTop(): void {
  const btn = document.querySelector<HTMLButtonElement>('[data-to-top]');
  const main = document.getElementById('contenido');
  if (!btn || !main) return;
  const root = document.documentElement;
  let queued = false;
  const update = () => {
    queued = false;
    btn.hidden = scrollY < innerHeight * FAR;
  };
  // The link is offered on the pages where the arrow could appear. Notes, Buscar and Ajustes
  // all change how long a page is.
  const measure = () => { root.classList.toggle('long-page', root.scrollHeight >= innerHeight * (1 + FAR)); };
  const toStart = () => {
    scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' });
    main.tabIndex = -1;
    main.focus({ preventScroll: true });
  };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
  addEventListener('resize', measure);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(measure).observe(document.body);
  btn.addEventListener('click', toStart);
  // Delegated: the link inside the notes is built later (note-panel.ts).
  document.addEventListener('click', (e) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (!(e.target as Element).closest?.('[data-to-start]')) return;
    e.preventDefault();
    toStart();
  });
  measure();
  update();
}
