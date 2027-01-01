/**
 * The net, hung (DESIGN.md, "Three roles"). Only the nets that are objects move: the ones
 * with data-respond (landing, Sobre mí, 404). They hang still, and every movement has a cause:
 * - arriving: one short sway that settles;
 * - a text: the landing asks the net to face that text's node (face(), from netnav.ts);
 * - the cursor over the net: it turns a little and the wires give way under it, each
 *   pulling the ones it is joined to. A finger on the net pushes it too;
 * - scrolling on a phone: the point of view passes over it.
 * One loop at 30fps, running only until everything is at rest again. Nothing runs under
 * reduced motion, off screen, or on a post. The geometry and the wire are net3d.ts.
 */
import { reduced } from './motion';
import { cast, mesh, nodeRadius, project, step, wireWidth, type Mesh, type V3 } from '../lib/net3d';

interface Live {
  svg: SVGSVGElement; m: Mesh; r: number; pinned: Set<number>; drawn: [number, number][];
  circles: SVGCircleElement[]; lines: SVGLineElement[]; shadow: SVGPathElement[];
  pos: V3[]; vel: V3[]; yaw: number; pitch: number; visible: boolean; met: boolean;
  /** Frames of the arriving push already given; PUSH when there is none left. */
  pushed: number;
}

const FRAME = 1000 / 30;
const rad = (d: number) => (d * Math.PI) / 180;
const TURN = rad(16);          // toward a text at the net's edge; less for one near its middle
const LEAN = rad(7), NOD = rad(3); // the cursor
const PASS = rad(6);           // scrolling past, on a phone
const PUSH = 8;                // frames the arriving push grows over, so the sway has no jolt
const TAP = 5;                 // frames a quick tap holds, or lifting the finger at once moves nothing
const TAP_MS = 200, TAP_SLOP = 8; // longer than this, or further in px, and it is not a tap
const REACH = 40;              // px around the net where a hand counts as on it

const nets: Live[] = [];
const facing = new Map<Element, number>();
let hand: { x: number; y: number } | null = null;
/** The finger that is down, or a tap still being held for it (`up`). */
let press: { id: number; x: number; y: number; at: number; frames: number; up: boolean } | null = null;
let passing = 0;
let scheduled = false, last = 0;

function register(svg: SVGSVGElement): Live {
  const vb = svg.viewBox.baseVal;
  const circles = [...svg.querySelectorAll<SVGCircleElement>('circle')];
  const lines = [...svg.querySelectorAll<SVGLineElement>('line')];
  const drawn = circles.map((c) => [Number(c.getAttribute('cx')), Number(c.getAttribute('cy'))] as [number, number]);
  const pinned = (svg.dataset.pin ?? '').split(',').filter(Boolean).map(Number);
  const m = mesh({ w: vb.width, h: vb.height, nodes: drawn, edges: lines.map((l) => [Number(l.dataset.a), Number(l.dataset.b)] as const) }, pinned);
  const n: Live = {
    svg, m, r: Number(svg.dataset.respond), pinned: new Set(pinned), drawn, circles, lines,
    shadow: [...svg.querySelectorAll<SVGPathElement>('.cast path')],
    pos: m.rest.map((p) => [...p]), vel: m.rest.map(() => [0, 0, 0]), yaw: 0, pitch: 0, visible: false, met: false, pushed: PUSH,
  };
  nets.push(n);
  return n;
}

const set = (el: Element, name: string, value: string) => { if (el.getAttribute(name) !== value) el.setAttribute(name, value); };

function draw(n: Live, seen: V3[]): void {
  // The pinned node holds still on screen: the thread leaves from it.
  const at = seen.map(([x, y, z], i) => (n.pinned.has(i) ? [...n.drawn[i]!, z] : [x, y, z]) as V3);
  n.circles.forEach((c, i) => {
    const [x, y, z] = at[i]!;
    set(c, 'cx', x.toFixed(1)); set(c, 'cy', y.toFixed(1)); set(c, 'r', nodeRadius(n.m, n.r, z).toFixed(1));
  });
  n.lines.forEach((l, j) => {
    const [a, b] = n.m.edges[j]!, p = at[a]!, q = at[b]!;
    set(l, 'x1', p[0].toFixed(1)); set(l, 'y1', p[1].toFixed(1)); set(l, 'x2', q[0].toFixed(1)); set(l, 'y2', q[1].toFixed(1));
    set(l, 'stroke-width', wireWidth(n.m, (p[2] + q[2]) / 2).toFixed(1));
  });
  const fallen = cast(n.m, at);
  n.shadow.forEach((p, i) => set(p, 'd', fallen[i]!));
}

const view = (n: Live) => n.pos.map((p) => project(n.m, p, n.yaw, n.pitch));

/** Back to the drawing itself. */
function still(n: Live): void {
  n.pos = n.m.rest.map((p) => [...p]); n.vel = n.m.rest.map(() => [0, 0, 0]); n.yaw = n.pitch = 0; n.pushed = PUSH;
  draw(n, view(n));
}

/** The hand in the net's own units, if it is on it. */
function handOn(n: Live): { x: number; y: number } | null {
  const c = hand && n.svg.getScreenCTM();
  if (!hand || !c) return null;
  const p = new DOMPoint(hand.x, hand.y).matrixTransform(c.inverse()), pad = REACH / (c.a || 1);
  return p.x > -pad && p.x < n.m.w + pad && p.y > -pad && p.y < n.m.h + pad ? { x: p.x, y: p.y } : null;
}

/** Advance one net; true while it still has somewhere to go. */
function advance(n: Live): boolean {
  const on = handOn(n), node = facing.get(n.svg);
  let yaw = 0, pitch = passing;
  if (node !== undefined && n.m.rest[node]) {
    const x = n.m.rest[node][0];
    yaw = -Math.sign(x) * TURN * Math.min(1, Math.sqrt(Math.abs(x) / (0.483 * n.m.w)));
  } else if (on) {
    yaw = (on.x / n.m.w - 0.5) * 2 * LEAN;
    pitch = -(on.y / n.m.h - 0.5) * 2 * NOD;
  }
  if (n.pushed < PUSH) {
    // Together the eight swing it as far as one blow of 3.5 and -9 would.
    const k = ++n.pushed / 34.6;
    n.m.rest.forEach(([, y], i) => { const low = (y / n.m.h + 0.5) * n.m.u * k; n.vel[i]![0] += 3.5 * low; n.vel[i]![2] -= 9 * low; });
  }
  const turn = (yaw - n.yaw) * 0.075, nod = (pitch - n.pitch) * 0.06;
  n.yaw += turn; n.pitch += nod;
  step(n.m, n.pos, n.vel, turn, on && { ...on, seen: view(n) });
  const moving = n.pushed < PUSH || Math.abs(turn) + Math.abs(nod) > 1e-4 || n.vel.some((v) => Math.hypot(...v) > 0.04 * n.m.u);
  if (!moving) {
    n.yaw = yaw; n.pitch = pitch;
    if (!on) { n.pos = n.m.rest.map((p) => [...p]); n.vel = n.m.rest.map(() => [0, 0, 0]); }
  }
  draw(n, view(n));
  return moving;
}

function wake(): void { if (!scheduled && nets.length) { scheduled = true; requestAnimationFrame(frame); } }

function frame(now: number): void {
  scheduled = false;
  if (reduced() || document.hidden) return;
  if (now - last < FRAME - 2) { wake(); return; }
  last = now;
  let moving = false;
  for (const n of nets) if (n.visible && advance(n)) moving = true;
  if (press && ++press.frames >= TAP && press.up) { press = hand = null; moving = true; }
  if (moving || press?.up) wake();
}

/** Turn a net so that one of its nodes comes toward the reader; null lets it hang straight. */
export function face(svg: Element, node: number | null): void {
  if (node === null) facing.delete(svg); else facing.set(svg, node);
  wake();
}

export function initNetLive(): void {
  const svgs = document.querySelectorAll<SVGSVGElement>('svg.net[data-respond]');
  if (!svgs.length) return;
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const n = nets.find((x) => x.svg === e.target);
      if (!n) continue;
      n.visible = e.isIntersecting;
      if (!n.visible || n.met) continue;
      n.met = true;
      if (!reduced()) n.pushed = 0;
    }
    wake();
  });
  svgs.forEach((svg) => io.observe(register(svg).svg));

  const hold = (e: PointerEvent) => { hand = { x: e.clientX, y: e.clientY }; wake(); };
  const drop = () => { press = null; if (hand) { hand = null; wake(); } };
  addEventListener('pointermove', (e) => {
    // A finger that travels is scrolling, not tapping.
    if (press && e.pointerId === press.id && Math.hypot(e.clientX - press.x, e.clientY - press.y) > TAP_SLOP) press.at = -Infinity;
    if (e.pointerType === 'mouse' || (hand && !press?.up)) hold(e);
  }, { passive: true });
  addEventListener('pointerdown', (e) => {
    press = e.pointerType === 'mouse' ? null : { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, frames: 0, up: false };
    hold(e);
  }, { passive: true });
  addEventListener('pointerup', (e) => {
    if (e.pointerType === 'mouse') return;
    if (press && !reduced() && press.frames < TAP && e.timeStamp - press.at <= TAP_MS) { press.up = true; wake(); } else drop();
  }, { passive: true });
  addEventListener('pointercancel', drop, { passive: true });
  document.documentElement.addEventListener('mouseleave', drop);

  const hovers = matchMedia('(hover: hover)');
  addEventListener('scroll', () => {
    passing = hovers.matches ? 0 : -PASS * Math.min(1, scrollY / (innerHeight * 0.5));
    wake();
  }, { passive: true });
  document.addEventListener('visibilitychange', wake);
  document.addEventListener('ajustes:change', () => { if (reduced()) { drop(); nets.forEach(still); } else wake(); });
}
