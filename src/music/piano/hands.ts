import { svg } from '../../casa/dom';

/** Two hands from above, with the numbers of the fingers: where each finger begins, and where it ends. */
const FINGERS = [[[74, 196], [30, 150]], [[84, 152], [73, 64]], [[106, 146], [104, 42]], [[128, 150], [136, 58]], [[147, 164], [169, 96]]] as const;
const PALM = 'M74 196L84 152L106 146L128 150L147 164L140 214L128 246H92Z';

function one(left: boolean): SVGGElement {
  const x = (v: number) => (left ? 200 - v : v);
  // First everything a bit too thick in ink, and then again in the colour of the paper. What is left of the ink is a line.
  const layer = (kind: string, more: number) => svg('g', { class: kind, ...(left && { transform: 'translate(200 0) scale(-1 1)' }) },
    svg('path', { d: PALM, 'stroke-width': 22 + more }),
    ...FINGERS.map(([[a, b], [c, d]], i) => svg('line', { x1: a, y1: b, x2: c, y2: d, 'stroke-width': (i ? 25 : 29) + more })));
  return svg('g', {}, layer('ink', 4), layer('skin', 0), ...FINGERS.map(([, [c, d]], i) => svg('text', { x: x(c), y: d + 7 }, String(i + 1))), svg('text', { x: x(112), y: 212, class: 'which' }, left ? 'left' : 'right'));
}
export function hands(): SVGSVGElement {
  const right = one(false);
  right.setAttribute('transform', 'translate(210 0)');
  return svg('svg', { class: 'hands', viewBox: '8 18 394 240', role: 'img', 'aria-label': 'Two hands from above. The thumbs are 1, then come 2, 3 and 4, and the little fingers are 5.' }, one(true), right);
}
