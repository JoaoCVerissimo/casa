import { h, svg } from './dom';
import { dated } from '../lib/written';

/** A line on a chart. Null is where it has nothing to say. */
export interface Line {
  colour: string;
  values: readonly (number | null)[];
  /** The one it is about. */
  main?: boolean;
}

interface Options {
  /** What is on it, for whoever can't see it. */
  label: string;
  /** Its height, in pixels. */
  high: number;
  /** How to write a value next to the axis. */
  axis(value: number): string;
  /** What there is to say about one moment. */
  say(i: number): string;
  /** The same for a screen reader, if a table next to the chart has the rest of it. Nobody hears that change. */
  tell?(i: number): string;
  /** Somebody points at a moment, or stops doing so. */
  pick?(i: number | null): void;
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Where dates go below the chart: how far apart, and how to write them. */
const STEPS: [apart: number, falls: (d: Date) => boolean, write: Intl.DateTimeFormatOptions][] = [
  [3 * HOUR, (d) => d.getHours() % 3 === 0, { hour: '2-digit', minute: '2-digit' }],
  [6 * HOUR, (d) => d.getHours() % 6 === 0, { hour: '2-digit', minute: '2-digit' }],
  [12 * HOUR, (d) => d.getHours() % 12 === 0, { hour: '2-digit', minute: '2-digit' }],
  [DAY, (d) => d.getHours() === 0, { weekday: 'short', day: 'numeric' }],
  [2 * DAY, (d) => d.getHours() === 0 && d.getDate() % 2 === 1 && d.getDate() < 30, { day: 'numeric', month: 'short' }],
  [7 * DAY, (d) => d.getHours() === 0 && [1, 8, 15, 22].includes(d.getDate()), { day: 'numeric', month: 'short' }],
  [15 * DAY, (d) => d.getHours() === 0 && [1, 15].includes(d.getDate()), { day: 'numeric', month: 'short' }],
  [30 * DAY, (d) => d.getHours() === 0 && d.getDate() === 1, { month: 'short' }],
  [91 * DAY, (d) => d.getHours() === 0 && d.getDate() === 1 && d.getMonth() % 3 === 0, { month: 'short', year: 'numeric' }],
  [182 * DAY, (d) => d.getHours() === 0 && d.getDate() === 1 && d.getMonth() % 6 === 0, { month: 'short', year: 'numeric' }],
  [365 * DAY, (d) => d.getHours() === 0 && d.getDate() === 1 && d.getMonth() === 0, { year: 'numeric' }],
  [730 * DAY, (d) => d.getHours() === 0 && d.getDate() === 1 && d.getMonth() === 0 && d.getFullYear() % 2 === 0, { year: 'numeric' }],
  [1826 * DAY, (d) => d.getHours() === 0 && d.getDate() === 1 && d.getMonth() === 0 && d.getFullYear() % 5 === 0, { year: 'numeric' }],
  [3652 * DAY, (d) => d.getHours() === 0 && d.getDate() === 1 && d.getMonth() === 0 && d.getFullYear() % 10 === 0, { year: 'numeric' }],
  [7305 * DAY, (d) => d.getHours() === 0 && d.getDate() === 1 && d.getMonth() === 0 && d.getFullYear() % 20 === 0, { year: 'numeric' }],
];

/** The moments between two others that deserve a date. */
export function dates(from: number, to: number, most: number): { at: number; text: string }[] {
  const step = STEPS.findIndex(([a]) => (to - from) / a <= most);
  const out = every(from, to, STEPS.at(step)!);
  // A single date says nothing about how much time there is.
  return out.length < 2 && step > 0 ? every(from, to, STEPS[step - 1]!) : out;
}

function every(from: number, to: number, [apart, falls, write]: (typeof STEPS)[number]): { at: number; text: string }[] {
  const out: { at: number; text: string }[] = [];
  const d = new Date(from);
  d.setMinutes(0, 0, 0);
  if (apart >= DAY) d.setHours(0);
  if (apart >= 30 * DAY) d.setDate(1);
  while (+d <= to) {
    if (+d >= from && falls(d)) out.push({ at: +d, text: dated(d, write) });
    if (apart < DAY) d.setHours(d.getHours() + 1);
    else if (apart < 30 * DAY) d.setDate(d.getDate() + 1);
    else d.setMonth(d.getMonth() + 1);
  }
  return out;
}

/** Round numbers between two others. */
export function rounds(low: number, high: number, about: number, log = false): number[] {
  if (log) {
    const out: number[] = [];
    const decades = Math.log10(high / low);
    const steps = decades > about * 0.75 ? [1] : decades > about * 0.4 ? [1, 3] : [1, 2, 5];
    // When there are too many decades, every other one will do.
    const skip = decades > about * 1.6 ? 2 : 1;
    for (let e = Math.floor(Math.log10(low)); e <= Math.ceil(Math.log10(high)); e++) for (const s of e % skip ? [] : steps) if (s * 10 ** e >= low && s * 10 ** e <= high) out.push(Number((s * 10 ** e).toPrecision(3)));
    // Within a decade, ordinary round numbers do better.
    return out.length < 3 ? rounds(low, high, about) : out;
  }
  const raw = (high - low) / about;
  const size = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((s) => s * size).find((s) => s >= raw * 0.8)!;
  const out: number[] = [];
  for (let v = Math.ceil(low / step) * step; v <= high + step * 1e-6; v += step) out.push(Number(v.toPrecision(12)));
  return out;
}

/** Which points to draw when there are more than pixels: of every column the first, the lowest, the highest and the last. */
export function thin(values: readonly (number | null)[], columns: number): number[] {
  const n = values.length;
  if (n <= columns * 3) return values.map((_, i) => i);
  const out: number[] = [];
  for (let c = 0; c < columns; c++) {
    const [from, to] = [Math.floor((c * n) / columns), Math.floor(((c + 1) * n) / columns)];
    let [low, high] = [from, from];
    for (let i = from; i < to; i++) {
      const v = values[i] ?? null;
      if (v === null) continue;
      if (values[low] === null || v < values[low]!) low = i;
      if (values[high] === null || v > values[high]!) high = i;
    }
    out.push(...[...new Set([from, low, high, to - 1])].sort((a, b) => a - b));
  }
  return out;
}

/** Lines over time. */
export class Chart {
  readonly el: HTMLElement;
  private picture = svg('svg', { 'aria-hidden': 'true' });
  /** Only for the eyes. The slider says the same, and a screen reader would read it twice. */
  private flag = h('span', { class: 'flag', 'aria-hidden': 'true' });
  private slider: HTMLInputElement;
  private times: readonly number[] = [];
  private lines: readonly Line[] = [];
  private log = false;
  private wide = 0;
  private at: number | null = null;
  private x = (_: number) => 0;
  private y = (_: number) => 0;
  private hair?: SVGGElement;

  constructor(private how: Options) {
    this.slider = h('input', { type: 'range', class: 'aside', 'aria-label': how.label, min: '0', step: '1', oninput: () => (this.point(Number(this.slider.value)), this.tell()), onblur: () => this.point(null) });
    this.el = h('div', { class: 'chart', style: `height:${how.high}px` }, this.picture, this.slider, this.flag);
    this.picture.addEventListener('pointermove', (e) => this.point(this.near(e.offsetX)));
    this.picture.addEventListener('pointerdown', (e) => this.point(this.near(e.offsetX)));
    this.picture.addEventListener('pointerleave', () => this.point(null));
    new ResizeObserver(() => {
      if (this.el.clientWidth === this.wide || !this.el.clientWidth) return;
      this.wide = this.el.clientWidth;
      this.draw();
    }).observe(this.el);
  }

  show(times: readonly number[], lines: readonly Line[], log = false): void {
    [this.times, this.lines, this.log] = [times, lines, log];
    this.slider.max = String(Math.max(0, times.length - 1));
    if (document.activeElement !== this.slider) {
      this.slider.value = this.slider.max;
      this.slider.setAttribute('aria-label', this.sum());
    }
    this.tell();
    this.el.classList.remove('waiting');
    this.draw();
  }

  /** Keeps what is there, but shows that something newer is on its way. */
  wait(): void {
    this.el.classList.add('waiting');
  }

  /** Says what there is where the slider stands, which is not always where somebody points. Otherwise it would only be a number, like 364. */
  private tell(): void {
    const i = Number(this.slider.value);
    if (this.times[i] === undefined) this.slider.removeAttribute('aria-valuetext');
    else this.slider.setAttribute('aria-valuetext', (this.how.tell ?? this.how.say)(i));
  }

  /** What the line does, for whoever can't see it: where it begins and ends, and how far down and up it goes. */
  private sum(): string {
    const { times, lines, how } = this;
    const { values } = lines.find((l) => l.main) ?? lines[0] ?? { values: [] };
    let [first, last, low, high] = [-1, -1, Infinity, -Infinity];
    values.forEach((v, i) => {
      if (v === null) return;
      if (first < 0) first = i;
      last = i;
      low = Math.min(low, v);
      high = Math.max(high, v);
    });
    if (first < 0) return how.label;
    const day = (i: number) => dated(times[i]!, times[last]! - times[first]! > 730 * DAY ? { month: 'long', year: 'numeric' } : { day: 'numeric', month: 'long', year: 'numeric' });
    return `${how.label}. From ${day(first)} to ${day(last)} it goes from ${how.axis(values[first]!)} to ${how.axis(values[last]!)}. The lowest is ${how.axis(low)}, and the highest ${how.axis(high)}.`;
  }

  private near(px: number): number | null {
    const n = this.times.length;
    if (!n) return null;
    let [a, b] = [0, n - 1];
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (this.x(this.times[m]!) < px) a = m;
      else b = m;
    }
    return px - this.x(this.times[a]!) < this.x(this.times[b]!) - px ? a : b;
  }

  private point(i: number | null): void {
    this.at = i;
    this.how.pick?.(i);
    this.cross();
  }

  /** The line under the pointer, with a dot on everything it crosses. */
  private cross(): void {
    this.hair?.remove();
    const i = this.at;
    this.flag.hidden = i === null || !this.times.length;
    if (i === null || !this.times[i]) return;
    const x = this.x(this.times[i]!);
    this.hair = svg('g', {}, svg('line', { class: 'hair', x1: x, x2: x, y1: 24, y2: this.how.high - 26 }));
    for (const { colour, values } of this.lines) {
      const v = values[i] ?? null;
      if (v !== null && !(this.log && v <= 0)) this.hair.append(svg('circle', { class: 'dot', cx: x, cy: this.y(v), r: 5, fill: colour }));
    }
    this.picture.append(this.hair);
    this.flag.textContent = this.how.say(i);
    const half = this.flag.offsetWidth / 2;
    this.flag.style.left = `${Math.min(this.wide - half, Math.max(half, x))}px`;
  }

  private draw(): void {
    const { times, lines, log, wide } = this;
    this.picture.replaceChildren();
    this.hair = undefined;
    if (!wide || times.length < 2) return;
    const { high } = this.how;
    const all = lines.flatMap((l) => l.values).filter((v): v is number => v !== null && (!log || v > 0));
    let low = Infinity;
    let top = -Infinity;
    for (const v of all) {
      if (v < low) low = v;
      if (v > top) top = v;
    }
    if (low === top) [low, top] = [low * 0.99, top * 1.01];
    const air = log ? (top / low) ** 0.04 : (top - low) * 0.07;
    [low, top] = log ? [low / air, top * air] : [low - air, top + air];
    const marks = rounds(low, top, Math.max(3, high / 58), log);
    const words = marks.map((v) => this.how.axis(v));
    const gutter = Math.max(...words.map((w) => w.length)) * 8.2 + 12;
    const [first, last] = [times[0]!, times.at(-1)!];
    const span = wide - gutter - 6;
    this.x = (t) => 3 + ((t - first) / (last - first)) * span;
    const to = log ? Math.log : (v: number) => v;
    this.y = (v) => 26 + (1 - (to(v) - to(low)) / (to(top) - to(low))) * (high - 54);
    const { x, y } = this;

    marks.forEach((v, i) => {
      this.picture.append(svg('line', { class: 'grid', x1: 0, x2: wide - gutter + 4, y1: y(v), y2: y(v) }), svg('text', { x: wide, y: y(v) + 5, 'text-anchor': 'end' }, words[i]));
    });
    // Not too close to the ends, or a date would hang over the edge.
    const inside = (px: number) => first + (px / span) * (last - first);
    for (const { at, text } of dates(inside(28), inside(span - 16), Math.max(2, span / 86))) this.picture.append(svg('text', { x: x(at), y: high - 5, 'text-anchor': 'middle' }, text));
    for (const { colour, values, main } of lines) {
      let d = '';
      let down = false;
      for (const i of thin(values, Math.round(span))) {
        const v = values[i] ?? null;
        if (v === null || (log && v <= 0)) {
          down = false;
          continue;
        }
        d += `${down ? 'L' : 'M'}${x(times[i]!).toFixed(1)} ${y(v).toFixed(1)}`;
        down = true;
      }
      if (lines.length === 1 && d) this.picture.append(svg('path', { d: `${d}L${x(last).toFixed(1)} ${high - 28}L3 ${high - 28}Z`, fill: colour, 'fill-opacity': 0.1 }));
      this.picture.append(svg('path', { class: 'line', d, stroke: colour, 'stroke-width': main && lines.length > 1 ? 2.5 : 2 }));
      const end = values.at(-1) ?? null;
      if (end !== null) this.picture.append(svg('circle', { class: 'dot', cx: x(last), cy: y(end), r: 4.5, fill: colour }));
    }
    this.cross();
  }
}
