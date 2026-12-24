/** Somebody from the front and from the back, with every muscle on its own, like on the chart on the wall. */
import { h, svg } from '../../casa/dom';
import { MUSCLES, solve, type Muscle } from '../coach/body';
import { draw, INKS, type Pen } from '../coach/ink';
import type { Move } from '../coach/move';
import { arm, foot, pose, still, two } from '../coach/moves/base';

/** Arms a little away from the body, and the palms ahead. */
const FACING = pose({ arms: two(arm(19, 84, 62, 7)), legs: two(foot(0.135, 0.12, 0, 16)) });
export const OPEN = solve(FACING);
/** The same for the coach, to show where a muscle is. */
export const EASY: Move = { from: 0, steps: still(FACING) };
/** Pixels per metre, and how big all of it is. */
const [SCALE, WIDE, HIGH] = [150, 330, 292];
/** Where the two of them stand. */
const AT = [{ turn: 0, x: 84 }, { turn: 180, x: 246 }] as const;
export const REST = '#8d6a4f';

/** What a muscle looks like that has had some of what it needs. Paper to red, in one line. */
export function red(share: number): string {
  const [a, b] = [[205, 174, 138], [147, 26, 19]] as const;
  const t = Math.min(1, Math.max(0, share)) ** 0.8;
  return `rgb(${a.map((v, i) => Math.round(v + (b[i]! - v) * t)).join(' ')})`;
}

export class People {
  readonly el: HTMLElement;
  private muscles = new Map<Muscle, SVGPathElement[]>();

  constructor(pick?: (muscle: Muscle) => void) {
    const all = svg('svg', { viewBox: `0 0 ${WIDE} ${HIGH}` });
    for (const { turn, x } of AT) {
      const g = svg('g');
      let muscle: Muscle | undefined;
      let d = '';
      const pen: Pen = {
        fillStyle: '', strokeStyle: '', lineWidth: 1, lineJoin: 'round',
        mark: (it) => (muscle = it),
        beginPath: () => (d = ''),
        moveTo: (px, py) => (d += `M${px.toFixed(1)} ${py.toFixed(1)}`),
        lineTo: (px, py) => (d += `L${px.toFixed(1)} ${py.toFixed(1)}`),
        closePath: () => (d += 'Z'),
        stroke: () => g.append(svg('path', { d, fill: 'none', stroke: INKS.paper, 'stroke-width': pen.lineWidth, 'stroke-linejoin': 'round' })),
        fill: () => {
          const it = svg('path', { d, fill: muscle ? REST : String(pen.fillStyle) });
          g.append(it);
          if (!muscle) return;
          const name = muscle;
          it.dataset.muscle = name;
          this.muscles.set(name, [...(this.muscles.get(name) ?? []), it]);
          if (pick) it.addEventListener('click', () => pick(name));
        },
      };
      draw(pen, OPEN, { turn, nod: 0, scale: SCALE, x, y: HIGH - 10 }, Object.fromEntries(MUSCLES.map((m) => [m, 1])), [], { ...INKS, far: INKS.body });
      all.append(g);
    }
    this.el = h('div', { class: pick ? 'people picks' : 'people', 'aria-hidden': 'true' }, all);
    if (pick) {
      const over = (e: PointerEvent, on: boolean) => {
        const name = (e.target as SVGElement).dataset.muscle as Muscle | undefined;
        if (name) for (const it of this.muscles.get(name)!) it.classList.toggle('over', on);
      };
      all.addEventListener('pointerover', (e) => over(e, true));
      all.addEventListener('pointerout', (e) => over(e, false));
    }
  }

  /** Colours the muscles, each the way it says. */
  paint(colour: (muscle: Muscle) => string): void {
    for (const [name, paths] of this.muscles) for (const it of paths) it.setAttribute('fill', colour(name));
  }
}
