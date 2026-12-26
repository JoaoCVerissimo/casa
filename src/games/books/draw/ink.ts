import { svg, unique } from '../../../casa/dom';
import type { Suit } from '../../patterns';

/** What the pictures in the books are printed with: one ink, the paper itself, and three colours that somebody has added by hand. */
export const INK = '#2a1a0e';
export const PAPER = '#f6ebd2';
export const [RED, GREEN, OCHRE, BLUE] = ['#a3331f', '#2f6a4c', '#d29a34', '#3a6a88'];

/** A drawing that can be asked what it looks like at any time. */
export interface Picture {
  el: SVGSVGElement;
  /** Its steps: what is said to each of them, how long it takes, and from when on nothing moves any more. All in seconds. */
  steps: readonly { say: string; long: number; still: number }[];
  /** Shows a step, so many seconds after it has begun. */
  at(step: number, seconds: number): void;
}

/** Lines next to each other, the way an engraver makes something darker. */
export function hatch(to: SVGSVGElement, colour: string, apart: number, thick: number, angle = 45): string {
  const id = unique('hatch');
  to.append(svg('defs', {}, svg('pattern', { id, width: apart, height: apart, patternUnits: 'userSpaceOnUse', patternTransform: `rotate(${angle})` }, svg('path', { d: `M0 ${apart / 2}H${apart}`, stroke: colour, 'stroke-width': thick }))));
  return `url(#${id})`;
}

/** An arrow, from one point to another. It stops a little before it gets there. */
export function arrow([ax, ay]: readonly [number, number], [bx, by]: readonly [number, number], size: number, short = size * 1.6): SVGGElement {
  const far = Math.hypot(bx - ax, by - ay) || 1;
  const [dx, dy] = [(bx - ax) / far, (by - ay) / far];
  const [ex, ey] = [bx - dx * short, by - dy * short];
  const [px, py] = [ex - dx * size * 2, ey - dy * size * 2];
  return svg('g', { fill: RED, stroke: RED, 'stroke-linecap': 'round' },
    svg('path', { d: `M${ax + dx * short} ${ay + dy * short}L${px} ${py}`, 'stroke-width': size * 0.62, fill: 'none' }),
    svg('path', { d: `M${ex} ${ey}L${px - dy * size} ${py + dx * size}L${px + dy * size} ${py - dx * size}Z`, stroke: 'none' }));
}

/** Spades, hearts, diamonds and clubs. Each of them is one unit high, with its middle at 0. */
export const SUIT: Record<Suit, string> = {
  0: 'M0-.5C.1-.28.44-.12.44.14.44.38.16.42.05.24.06.36.1.44.18.5H-.18C-.1.44-.06.36-.05.24-.16.42-.44.38-.44.14-.44-.12-.1-.28 0-.5Z',
  1: 'M0 .5C-.1.28-.46.06-.46-.2-.46-.5-.1-.54 0-.24.1-.54.46-.5.46-.2.46.06.1.28 0 .5Z',
  2: 'M0-.52C.1-.3.22-.14.38 0 .22.14.1.3 0 .52-.1.3-.22.14-.38 0-.22-.14-.1-.3 0-.52Z',
  3: 'M-.04.1C-.14.34-.46.3-.46.06-.46-.14-.26-.2-.14-.12-.32-.32-.18-.5 0-.5S.32-.32.14-.12C.26-.2.46-.14.46.06.46.3.14.34.04.1.06.32.1.44.18.5H-.18C-.1.44-.06.32-.04.1Z',
};
