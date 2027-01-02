/** The small figures next to every exercise. Each one stands still, until somebody looks at it. */
import { h } from '../../casa/dom';
import { axes, draw, INKS, type Inks, type Look } from '../coach/ink';
import { bodyAt, lengthOf, roomFor, type Move } from '../coach/move';
import { MOVES } from '../coach/moves/index';
import type { Muscle } from '../coach/body';
import { exercise, type Id } from '../training/exercises';

/** How hard each muscle has to work: those it is about, and those that only help. */
export function workOf(id: Id): Partial<Record<Muscle, number>> {
  const { works, helps = [] } = exercise(id);
  return { ...Object.fromEntries(helps.map((m) => [m, 0.4])), ...Object.fromEntries(works.map((m) => [m, 1])) };
}

/** These are drawn for the right side. All the others are for the left one. */
const RIGHT = new Set<Id>(['side-bend', 'thigh-stretch']);
/** True if it has to be shown the other way round for that side. */
export const otherWay = (id: Id, side?: 'left' | 'right'): boolean => !!side && (side === 'right') !== RIGHT.has(id);

/** Without WebGL there is no coach, only paper. */
export const alone = (): boolean => !document.documentElement.classList.contains('live');

/** When it looks most like itself, in seconds. Usually that is where the second step begins, but not for these. */
const PEAKS: Partial<Record<Id, number>> = {
  'knee-push-up': 1.9, 'close-knee-push-up': 1.9, 'explosive-push-up': 1.56, 'slide-out': 1.75,
  'jump-squat': 0, 'reverse-lunge': 1.6, 'jumping-lunge': 0, swing: 0.64,
  'jumping-jacks': 0.5, 'arm-circles': 1.2, inchworm: 2.7, 'lunge-and-turn': 2.4, 'elbow-bird-dog': 1.7,
};
export function peak(id: Id): number {
  const first = MOVES[id].steps[0]!;
  return PEAKS[id] ?? first.long + (first.hold ?? 0);
}

/** How to look at it, so that all of it fits. People are always about the same size, and stand on the same line. */
export function framed(move: Move, wide: number, high: number, turn = move.from, nod = move.above ?? 8): Look & { floor: number } {
  const { low, high: top } = roomFor(move);
  const [right, up] = axes({ turn, nod });
  let [x0, x1, y0, y1] = [Infinity, -Infinity, 0, -Infinity];
  for (let i = 0; i < 8; i++) {
    const p = [i & 1 ? top[0] : low[0], i & 2 ? top[1] : low[1], i & 4 ? top[2] : low[2]] as const;
    const [x, y] = [p[0] * right[0] + p[2] * right[2], p[0] * up[0] + p[1] * up[1] + p[2] * up[2]];
    [x0, x1, y0, y1] = [Math.min(x0, x), Math.max(x1, x), Math.min(y0, y), Math.max(y1, y)];
  }
  const scale = Math.min((wide * 0.94) / (x1 - x0), (high * 0.94) / (y1 - y0), high / 1.5);
  const floor = high * 0.965 + y0 * scale;
  return { turn, nod, scale, x: wide / 2 - ((x0 + x1) / 2) * scale, y: floor, floor };
}

/** A figure on paper. */
export class Inked {
  readonly el: HTMLCanvasElement;
  private pen: CanvasRenderingContext2D;
  private id!: Id;
  private move!: Move;
  private work: Partial<Record<Muscle, number>> = {};
  private look!: ReturnType<typeof framed>;
  private time = 0;
  /** From the end to the beginning. */
  private back = false;
  /** Until when it moves, in its own time. */
  private until = 0;

  constructor(id: Id, private wide: number, private high = wide, private inks: Inks = INKS) {
    this.el = h('canvas', { class: 'inked' });
    this.el.setAttribute('aria-hidden', 'true');
    this.el.style.width = `${wide}px`;
    this.el.style.height = `${high}px`;
    this.pen = this.el.getContext('2d')!;
    this.show(id);
  }

  show(id: Id, mirrored = false, back = false): void {
    this.id = id;
    this.back = back;
    this.move = MOVES[id];
    this.work = workOf(id);
    this.look = framed(this.move, this.wide, this.high);
    this.el.style.scale = mirrored ? '-1 1' : '';
    this.time = peak(id);
    this.until = 0;
    this.draw();
  }

  /** Uses other colours, for figures on something dark. */
  ink(inks: Inks): void {
    if (inks === this.inks) return;
    this.inks = inks;
    this.draw();
  }

  draw(): void {
    const { el, pen, wide, high, look } = this;
    const dense = Math.min(3, devicePixelRatio || 1);
    const [w, h] = [Math.round(wide * dense), Math.round(high * dense)];
    if (el.width !== w || el.height !== h) [el.width, el.height] = [w, h];
    pen.setTransform(dense, 0, 0, dense, 0, 0);
    pen.clearRect(0, 0, wide, high);
    draw(pen, bodyAt(this.move, this.back ? -this.time : this.time), look, this.work, this.move.props, this.inks);
  }

  /** Does it from now on, or only a few times. */
  play(times = Infinity): void {
    if (still.matches || this.move.steps.length < 2) return;
    const long = lengthOf(this.move) * (this.move.alternate ? 2 : 1);
    this.until = this.time + long * times;
    moving.add(this);
    wake();
  }
  /** Finishes what it is doing, and stops where it looks best. */
  rest(): void {
    if (!moving.has(this)) return;
    const long = lengthOf(this.move) * (this.move.alternate ? 2 : 1);
    this.until = Math.ceil((this.time - peak(this.id)) / long) * long + peak(this.id);
  }
  /** True while there is more to come. */
  step(dt: number): boolean {
    this.time = Math.min(this.until, this.time + dt);
    if (this.el.isConnected) this.draw();
    return this.time < this.until && this.el.isConnected;
  }
}

const still = matchMedia('(prefers-reduced-motion: reduce)');
const moving = new Set<Inked>();
let before = 0;
let frame = 0;
function wake(): void {
  frame ||= requestAnimationFrame(tick);
}
function tick(now: number): void {
  frame = 0;
  // Thirty pictures a second are plenty for something this small.
  if (before && now - before < 28) return wake();
  const dt = before ? Math.min(0.1, (now - before) / 1000) : 0.033;
  before = now;
  for (const it of moving) if (!it.step(dt)) moving.delete(it);
  if (moving.size) wake();
  else before = 0;
}
