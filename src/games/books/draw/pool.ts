import { svg } from '../../../casa/dom';
import { BALL, BED, EDGES, POCKETS } from '../../pool/physics';
import { type PoolFilm, played, RATE } from '../films/pool';
import { arrow, hatch, INK, PAPER, type Picture, RED } from './ink';

/** What everybody paints them with. From nine on they only have a stripe of it. */
const COLOURS = [PAPER, '#dfa72c', '#2c5a94', '#b3301f', '#5d3c78', '#d2662a', '#2f7350', '#7c2a26', '#241a14'];
/** The table in centimetres, and the wood around it. */
const [X, Y, R] = [BED.long * 50, BED.wide * 50, BALL * 100];
const WOOD = 9;
/** Two points on paper: up is up. */
const at = (x: number, y: number): string => `${(x * 100).toFixed(2)} ${(-y * 100).toFixed(2)}`;

export function draw(film: PoolFilm): Picture {
  const frames = played(film);
  // If nothing happens on the left, there is no need to show it. That makes everything else larger.
  const left = frames.every(({ start, tracks, still, hit }) => start.every(([, x]) => x > -0.12) && tracks.every(({ way }) => way.subarray(0, Math.ceil((still - hit) * RATE) * 3).every((v, i) => i % 3 || v > -0.16))) ? -28 : -X - WOOD;
  const [w, h] = [X + WOOD - left, (Y + WOOD) * 2];
  const el = svg('svg', { viewBox: `${left} ${-Y - WOOD} ${w} ${h}` });
  const [wood, cloth] = [hatch(el, INK, 1.5, 0.34, 0), hatch(el, '#2f6a4c', 1.7, 0.24, 90)];
  const lines = svg('g', { fill: 'none', stroke: INK, 'stroke-width': 0.55, 'stroke-linecap': 'round' });
  const balls = svg('g');
  const over = svg('g');
  el.append(
    svg('rect', { x: -X - WOOD, y: -Y - WOOD, width: (X + WOOD) * 2, height: h, fill: '#b98a52' }),
    svg('rect', { x: -X - WOOD, y: -Y - WOOD, width: (X + WOOD) * 2, height: h, fill: wood, opacity: 0.6 }),
    svg('rect', { x: -X - 5, y: -Y - 5, width: (X + 5) * 2, height: (Y + 5) * 2, fill: '#7fa287', stroke: INK, 'stroke-width': 0.4 }),
    svg('rect', { x: -X, y: -Y, width: X * 2, height: Y * 2, fill: '#b9cdaa' }),
    svg('rect', { x: -X, y: -Y, width: X * 2, height: Y * 2, fill: cloth, opacity: 0.42 }),
    svg('g', { fill: '#1b110b' }, POCKETS.map(({ at: [px, py], r }) => svg('circle', { cx: px * 100, cy: -py * 100, r: r * 100 }))),
    svg('path', { d: EDGES.map(([a, b]) => `M${at(...a)}L${at(...b)}`).join(''), stroke: INK, 'stroke-width': 0.7, fill: 'none', 'stroke-linecap': 'round' }),
    lines, balls, over,
  );

  const ballOf = (id: number): SVGGElement => {
    const colour = COLOURS[id > 8 ? id - 8 : id]!;
    const r = R - 0.2;
    return svg('g', {},
      svg('circle', { r, fill: id > 8 ? PAPER : colour, stroke: INK, 'stroke-width': 0.4 }),
      id > 8 && svg('path', { d: `M${-r * 0.86} -1.3A${r} ${r} 0 0 1 ${r * 0.86} -1.3V1.3A${r} ${r} 0 0 1 ${-r * 0.86} 1.3Z`, fill: colour }),
      id > 0 && svg('circle', { r: 1.5, fill: PAPER }),
      id > 0 && svg('text', { y: 0.86, 'font-size': 2.5, 'text-anchor': 'middle', fill: INK, 'font-weight': 600 }, id),
    );
  };

  let shown = -1;
  let all: { id: number; el: SVGGElement; trail: SVGPathElement }[] = [];
  const dot = svg('circle', { r: 0.62, fill: RED });
  const cue = svg('g', { 'stroke-linecap': 'round' }, svg('path', { d: 'M0 0H-62', stroke: INK, 'stroke-width': 2.1 }), svg('path', { d: 'M0 0H-62', stroke: '#c79a5b', 'stroke-width': 1.3 }), svg('path', { d: 'M0 0H-1.4', stroke: '#3a6a88', 'stroke-width': 1.5 }));
  const plan = svg('g');
  const show = (step: number) => {
    if (step === shown) return;
    shown = step;
    const { start, tracks, ghost, side, high } = frames[step]!;
    all = start.map(([id]) => {
      const it = { id, el: ballOf(id), trail: svg('path', { stroke: id ? INK : RED, 'stroke-width': 0.62, 'stroke-dasharray': '0.1 1.7', fill: 'none' }) };
      if (!id) it.el.append(dot);
      return it;
    });
    balls.replaceChildren(...all.map((b) => b.el));
    // With all fifteen of them on the way, nobody could tell the lines apart.
    lines.replaceChildren(plan, ...(tracks.length > 4 ? [] : all.map((b) => b.trail)));
    const [, wx, wy] = start.find(([id]) => !id)!;
    plan.replaceChildren(
      svg('path', { d: `M${at(wx, wy)}L${at(ghost.x, ghost.y)}`, 'stroke-dasharray': '1.6 1.3' }),
      ...(ghost.to ? [
        svg('circle', { cx: ghost.x * 100, cy: -ghost.y * 100, r: R - 0.2, stroke: RED, 'stroke-width': 0.6 }),
        arrow([ghost.x * 100, -ghost.y * 100], [ghost.x * 100 + ghost.to[0] * 25, -ghost.y * 100 - ghost.to[1] * 25], 1.4, 2 * R + 1),
      ] : []),
    );
    // Where the tip meets it, the same way it can be chosen on the sheet.
    over.replaceChildren(cue, ...(side || high ? [svg('g', { transform: `translate(${left + (left > -X ? 13 : 24)} ${-Y + 15})` },
      svg('circle', { r: 9, fill: PAPER, stroke: INK, 'stroke-width': 0.6 }),
      svg('path', { d: 'M-9 0H9M0-9V9', stroke: INK, 'stroke-width': 0.2, 'stroke-dasharray': '0.8 0.8' }),
      svg('circle', { cx: side * 7, cy: -high * 7, r: 1.7, fill: '#3a6a88', stroke: INK, 'stroke-width': 0.35 }))] : []));
  };
  return {
    el,
    steps: frames.map(({ say, long, still }) => ({ say, long, still })),
    at(step, seconds) {
      show(step);
      const { hit, still, start, tracks, turns, way } = frames[step]!;
      const time = Math.min(seconds, still) - hit;
      const rolls = tracks.length > 0 && time > 0;
      // Which moment that is, and how far on the way to the next.
      const n = rolls ? Math.min(tracks[0]!.way.length / 3 - 1, time * RATE) : 0;
      const [i, rest] = [Math.floor(n), n % 1];
      const now = (from: Float32Array, k: number) => from[i * 3 + k]! + ((from[(i + 1) * 3 + k] ?? from[i * 3 + k]!) - from[i * 3 + k]!) * rest;
      all.forEach((b, k) => {
        const t = tracks[k]?.way;
        const [x, y, seen] = t ? [now(t, 0), now(t, 1), now(t, 2)] : [start[k]![1], start[k]![2], 1];
        b.el.setAttribute('transform', `translate(${at(x, y)})scale(${(0.6 + 0.4 * seen).toFixed(3)})`);
        b.el.setAttribute('opacity', seen.toFixed(2));
        if (tracks.length > 4 || !t) return;
        // Every third moment is enough for a dotted line.
        let d = rolls ? `M${at(t[0]!, t[1]!)}` : '';
        for (let j = 3; j <= i; j += 3) d += `L${at(t[j * 3]!, t[j * 3 + 1]!)}`;
        b.trail.setAttribute('d', d);
      });
      if (turns.length) {
        const [x, y, z] = [now(turns, 0), now(turns, 1), now(turns, 2)];
        dot.setAttribute('transform', `translate(${(x * R * 0.84).toFixed(2)} ${(-y * R * 0.84).toFixed(2)})`);
        dot.setAttribute('opacity', z > 0 ? '1' : '0');
      }
      plan.setAttribute('opacity', rolls ? '0.35' : '1');
      // Somebody draws the cue back, and lets go.
      const back = seconds < hit ? 2 + Math.min(1, Math.max(0, (seconds - hit + 1.1) / 0.8)) * 11 * (seconds > hit - 0.14 ? (hit - seconds) / 0.14 : 1) : 1;
      const [, wx, wy] = start.find(([id]) => !id)!;
      cue.setAttribute('transform', `translate(${at(wx, wy)})rotate(${((-way * 180) / Math.PI).toFixed(2)})translate(${(-R - back).toFixed(2)} 0)`);
      cue.setAttribute('opacity', String(!tracks.length || seconds < hit ? 1 : Math.max(0, 1 - (seconds - hit) / 0.3)));
    },
  };
}
