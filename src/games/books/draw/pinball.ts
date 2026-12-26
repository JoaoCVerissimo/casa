import { svg } from '../../../casa/dom';
import { APRON, BANKS, BUMPERS, DIVIDERS, FLIPPERS, GATE, GUIDES, LANE, LANES, NOOK, POSTS, RAILS, SIZE, SLINGS, SPINNER, STAR, START, TARGETS, TRACK, VIEW } from '../../pinball/board';
import { R, type Point, type Wall } from '../../pinball/physics';
import { played, type PinballFilm, RATE } from '../films/pinball';
import { BLUE, hatch, INK, OCHRE, PAPER, type Picture, RED } from './ink';

/** The board in centimetres, and up is up. */
const x = (v: number): number => Math.round(v * 10000) / 100;
const y = (v: number): number => Math.round((SIZE.long - v) * 10000) / 100;
const at = ([a, b]: Point): string => `${x(a)} ${y(b)}`;
const lines = (all: readonly Wall[]): string => all.map(({ from, to }) => `M${at(from)}L${at(to)}`).join('');

/** Where the marks go, and how large they are. */
const MID = LANE / 2;
const MARKS: Record<string, readonly [at: Point, r: number]> = {
  plunger: [[START[0], START[1] - 0.01], 0.036],
  flippers: [[MID, 0.158], 0.094],
  hole: [[MID, 0.1], 0.036],
  star: [STAR.at, 0.034],
  view: [VIEW.at, 0.034],
  ...Object.fromEntries(LANES.map((l) => [l.id, [l.at, 0.034] as const])),
  ...Object.fromEntries(TARGETS.map((t) => [t.id, [[t.x + t.out * 0.012, t.y] as Point, 0.026] as const])),
};
/** Where the points come up that something is worth. */
const PLACES: Record<string, Point> = { ...Object.fromEntries([...BUMPERS, ...LANES].map((b) => [b.id, b.at])), ...Object.fromEntries(TARGETS.map((t) => [t.id, [t.x + t.out * 0.05, t.y] as Point])), spinner: [SPINNER.at[0] + 0.07, SPINNER.at[1]], star: STAR.at, view: VIEW.at };

export function draw(film: PinballFilm): Picture {
  const frames = played(film);
  const [x0, y0, x1, y1] = film.shows;
  const el = svg('svg', { viewBox: `${x(x0) - 1.2} ${y(y1) - 1.2} ${x(x1) - x(x0) + 2.4} ${y(y0) - y(y1) + 2.4}` });
  const [rubber, wood] = [hatch(el, RED, 0.8, 0.26), hatch(el, INK, 1.1, 0.16, 90)];
  const small = { 'text-anchor': 'middle', fill: INK, 'font-weight': 600 } as const;

  /* What can be lit. */
  const hills = BUMPERS.map(({ at: [a, b], r }) => svg('circle', { cx: x(a), cy: y(b), r: r * 100 - 1.05, stroke: INK, 'stroke-width': 0.22 }));
  const lanes = LANES.map(({ at: [a, b] }) => svg('circle', { cx: x(a), cy: y(b), r: 1.25, stroke: INK, 'stroke-width': 0.24 }));
  const letters = TARGETS.map((t) => svg('rect', { x: x(t.x) - (t.out > 0 ? 0.35 : 0.45), y: y(t.y) - 1.5, width: 0.8, height: 3, stroke: INK, 'stroke-width': 0.24 }));
  const boxes = TARGETS.map((t) => svg('circle', { cx: x(t.x) + t.out * 3, cy: y(t.y), r: 1.45, stroke: INK, 'stroke-width': 0.22 }));
  const points = Array.from({ length: 10 }, (_, i) => (i % 2 ? 0.78 : 1.85)).map((r, i) => `${(x(STAR.at[0]) + Math.sin((i * Math.PI) / 5) * r).toFixed(2)} ${(y(STAR.at[1]) - Math.cos((i * Math.PI) / 5) * r).toFixed(2)}`).join('L');
  const star = svg('path', { d: `M${points}Z`, stroke: INK, 'stroke-width': 0.24, 'stroke-linejoin': 'round' });
  const times = svg('text', { x: x(MID), y: y(0.948), 'font-size': 2.7, ...small, fill: RED });
  const sign = svg('path', { stroke: BLUE, 'stroke-width': 0.8, 'stroke-linecap': 'round' });
  const big = svg('text', { x: x((x0 + Math.min(x1, LANE)) / 2), y: y(y0 + (y1 - y0) * 0.44), 'font-size': 5.4, ...small, fill: RED, stroke: PAPER, 'stroke-width': 1.4, 'paint-order': 'stroke', 'font-family': '"Besley Variable", serif' });

  const [, , W, H] = [0, 0, x(SIZE.wide), y(0)];
  const arch = `M0 ${H}V${x(0.25)}A25 25 0 0 1 ${W} ${x(0.25)}V${H}Z`;
  const flippers = FLIPPERS.map(({ at: [a, b], long, thick: [p, q] }) => {
    const [l, m, n] = [long * 100, p * 100, q * 100];
    return { x: x(a), y: y(b), el: svg('path', { d: `M0 ${-m}L${l} ${-n}A${n} ${n} 0 0 1 ${l} ${n}L0 ${m}A${m} ${m} 0 0 1 0 ${-m}Z`, fill: PAPER, stroke: INK, 'stroke-width': 0.36, 'stroke-linejoin': 'round' }) };
  });
  const plunger = svg('path', { stroke: INK, 'stroke-width': 0.7, 'stroke-linecap': 'round', fill: 'none' });
  const trail = svg('path', { fill: 'none', stroke: RED, 'stroke-width': 0.42, 'stroke-dasharray': '0.05 1.05', 'stroke-linecap': 'round' });
  const ball = svg('g', {}, svg('circle', { r: R * 100, fill: '#aeb4b4', stroke: INK, 'stroke-width': 0.34 }), svg('circle', { cx: -0.42, cy: -0.46, r: 0.36, fill: '#fff' }));
  const marks = svg('g', { fill: 'none', stroke: RED, 'stroke-width': 0.6 });
  const worth = svg('g', { 'font-size': 3, ...small, fill: RED, stroke: PAPER, 'stroke-width': 0.9, 'paint-order': 'stroke' });

  el.append(
    svg('path', { d: arch, fill: '#e6cf9e' }),
    svg('path', { d: arch, fill: wood, opacity: 0.5 }),
    ...lanes, ...boxes, star,
    svg('g', { 'font-size': 1.9, ...small }, TARGETS.map((t) => svg('text', { x: x(t.x) + t.out * 3, y: y(t.y) + 0.64 }, t.letter))),
    svg('circle', { cx: x(VIEW.at[0]), cy: y(VIEW.at[1]), r: 2, fill: BLUE, stroke: INK, 'stroke-width': 0.24 }),
    svg('circle', { cx: x(VIEW.at[0]), cy: y(VIEW.at[1]), r: 1.35, fill: '#1b110b' }),
    // The river, and the way out.
    svg('path', { d: `M0 ${y(0.17)}L16.5 ${y(0.005)}V${H}H0Z M${x(LANE)} ${y(0.17)}L${x(LANE - 0.165)} ${y(0.005)}V${H}H${x(LANE)}Z`, fill: '#a9bfc4', stroke: INK, 'stroke-width': 0.3 }),
    svg('path', { d: SLINGS.map((s) => `M${s.map(at).join('L')}Z`).join(''), fill: rubber, stroke: RED, 'stroke-width': 0.62, 'stroke-linejoin': 'round' }),
    svg('path', { d: lines(BANKS), stroke: INK, 'stroke-width': 0.4 }),
    ...letters,
    svg('path', { d: lines([...GUIDES, ...RAILS.slice(-2), ...APRON, TRACK]), stroke: INK, 'stroke-width': 0.6, 'stroke-linecap': 'round' }),
    svg('path', { d: lines([GATE]), stroke: INK, 'stroke-width': 0.3, 'stroke-dasharray': '0.7 0.6' }),
    svg('path', { d: lines(DIVIDERS), stroke: INK, 'stroke-width': 1, 'stroke-linecap': 'round' }),
    svg('path', { d: lines(NOOK), stroke: RED, 'stroke-width': 0.8, 'stroke-linecap': 'round' }),
    svg('path', { d: arch, fill: 'none', stroke: INK, 'stroke-width': 0.8 }),
    ...POSTS.map(({ at: [a, b], r }) => svg('circle', { cx: x(a), cy: y(b), r: r * 100, fill: RED, stroke: INK, 'stroke-width': 0.18 })),
    ...BUMPERS.map(({ at: [a, b], r }) => svg('circle', { cx: x(a), cy: y(b), r: r * 100, fill: PAPER, stroke: INK, 'stroke-width': 0.36 })),
    ...hills, sign, plunger, trail, ...flippers.map((f) => f.el), ball, times, worth, marks, big,
  );
  const light = (it: SVGElement, on: boolean) => it.setAttribute('fill', on ? OCHRE : PAPER);

  let shown = -1;
  const show = (step: number) => {
    if (step === shown) return;
    shown = step;
    marks.replaceChildren(...frames[step]!.marks.map((m) => {
      const [[a, b], r] = MARKS[m]!;
      return svg('circle', { cx: x(a), cy: y(b), r: r * 100 });
    }));
  };
  return {
    el,
    steps: frames.map(({ say, long, still }) => ({ say, long, still })),
    at(step, seconds) {
      show(step);
      const { goes, still, way, flippers: angles, scores, lost } = frames[step]!;
      const time = Math.max(0, Math.min(seconds, still) - goes);
      const last = way.length / 2 - 1;
      const n = Math.min(last, time * RATE);
      const [i, rest] = [Math.floor(n), n % 1];
      const between = (from: Float32Array, k: number) => from[i * 2 + k]! + ((from[(i + 1) * 2 + k] ?? from[i * 2 + k]!) - from[i * 2 + k]!) * rest;
      const [bx, by] = [between(way, 0), between(way, 1)];
      ball.setAttribute('transform', `translate(${x(bx)} ${y(by)})`);
      ball.setAttribute('display', way[0]! < 0 || (lost && n >= last) ? 'none' : 'inline');
      // Where it has been for the last second. In the end, all of it.
      const first = seconds >= still ? 0 : Math.max(0, i - RATE);
      let d = '';
      if (way[0]! >= 0) for (let k = first; k <= i; k += 3) d += `${d ? 'L' : 'M'}${x(way[k * 2]!)} ${y(way[k * 2 + 1]!)}`;
      trail.setAttribute('d', d);
      flippers.forEach((f, k) => f.el.setAttribute('transform', `translate(${f.x} ${f.y})rotate(${((-between(angles, k) * 180) / Math.PI).toFixed(1)})`));

      let now = scores[0]!;
      for (const s of scores) if (s.at <= time) now = s;
      const { score } = now;
      hills.forEach((h) => light(h, score.lit));
      light(star, score.lit);
      lanes.forEach((l, k) => light(l, score.lanes[k]!));
      [...letters, ...boxes].forEach((l, k) => light(l, score.letters[k % 6]!));
      times.textContent = score.times > 1 ? `× ${score.times}` : '';
      big.textContent = score.tilt ? 'TILT' : score.again ? 'Once more!' : '';
      // The little sign turns for a while after the ball has gone past.
      const spun = Math.min(...scores.filter((s) => s.id === 'spinner' && s.at <= time).map((s) => time - s.at), 9);
      const half = 2.1 * Math.abs(Math.cos(Math.max(0, 1.1 - spun) ** 2 * 26));
      sign.setAttribute('d', `M${x(SPINNER.at[0]) - 2.1} ${y(SPINNER.at[1]) - half * 0.55}h4.2v${half * 1.1}h-4.2z`);
      // Before it is played, the ball lies on the plunger. After that nobody pulls it any more.
      const pull = way[0]! > LANE && seconds < goes ? 2.6 * Math.min(1, seconds / (goes * 0.9)) * ((film.scenes[step]!.ball?.[3] ?? 0) / 2.4) ** 3 : 0;
      plunger.setAttribute('d', `M${x(START[0])} ${y(0.054) + pull}V${H - 0.4 + pull}m-1 0h2`);
      worth.replaceChildren(...scores.filter((s) => s.more > 0 && PLACES[s.id] && (seconds >= still ? s === now : time >= s.at && time - s.at < 0.8)).map((s) => {
        const [a, b] = PLACES[s.id]!;
        return svg('text', { x: x(a), y: y(b) - 3 - Math.min(0.8, time - s.at) * 3 }, s.more.toLocaleString('en-GB'));
      }));
    },
  };
}
