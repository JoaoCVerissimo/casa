import { svg } from '../../../casa/dom';
import { CROSS, HEADS, HORSE, PROFILES, type Profile } from '../../chess/profiles';
import { BISHOP, KING, KNIGHT, PAWN, QUEEN, ROOK } from '../../chess/rules';
import { ease } from '../film';
import { type ChessFilm, type Man, played } from '../films/chess';
import { arrow, hatch, INK, OCHRE, PAPER, type Picture, RED } from './ink';

/** A square is ten units wide, and the letters and numbers around the board need a little room. */
const Q = 10;
const [LEFT, TOP] = [5, 1.5];
const WHOLE = [Q * 8 + LEFT + 1.5, Q * 8 + TOP + 5] as const;
/** How large each of them is drawn. On paper the small ones would get lost next to the king. */
const LARGE: Record<number, number> = { [PAWN]: 128, [KNIGHT]: 118, [BISHOP]: 112, [ROOK]: 124, [QUEEN]: 106, [KING]: 100 };
const FAT = 1.22;

const mirrored = (it: Profile): Profile => [...it, ...it.filter(([r]) => r > 0).map(([r, y]): [number, number] => [-r, y]).reverse()];
/** A piece from the side. It stands at 0, and goes up. Black ones are filled with ink, and their lines are what is left of the paper. */
export function piece(it: number): SVGGElement {
  const which = Math.abs(it);
  const [k, wide] = [LARGE[which]!, LARGE[which]! * FAT];
  const p = ([x, y]: readonly [number, number]) => `${(x * wide).toFixed(2)} ${(-y * k).toFixed(2)}`;
  const line = (points: Profile, closed = true) => `M${points.map(p).join('L')}${closed ? 'Z' : ''}`;
  const all = [line(mirrored(PROFILES[which]!))];
  if (which === KNIGHT) all.push(line(HORSE));
  if (which === KING) all.push(line(CROSS));
  // The teeth of the rook, with two gaps between them.
  if (which === ROOK) all.push(line([[-0.0116, 0.0398], [-0.0116, 0.0455], [-0.0066, 0.0455], [-0.0066, 0.0422], [-0.0028, 0.0422], [-0.0028, 0.0455], [0.0028, 0.0455], [0.0028, 0.0422], [0.0066, 0.0422], [0.0066, 0.0455], [0.0116, 0.0455], [0.0116, 0.0398]]));
  const head = HEADS[which];
  const [fill, thin] = it > 0 ? [PAPER, INK] : [INK, PAPER];
  const waist = (y: number, r: number) => `M${p([-r, y])}L${p([r, y])}`;
  const details = which === KNIGHT
    ? `${waist(0.0086, 0.0136)}M${p([0.0044, 0.0386])}L${p([0.0062, 0.0372])}M${p([-0.0078, 0.0216])}L${p([-0.0072, 0.03])}L${p([-0.004, 0.0368])}`
    : waist(0.0082, 0.0118) + waist(0.0128, 0.0084) + (which === ROOK ? waist(0.0362, 0.0106) : which === BISHOP ? `${waist(0.0376, 0.009)}M${p([0.0018, 0.0496])}L${p([0.0062, 0.0452])}` : which === PAWN ? '' : waist(which === KING ? 0.0528 : 0.0482, 0.0108));
  return svg('g', { 'stroke-linejoin': 'round', 'stroke-linecap': 'round' },
    // A hair of paper around it, so that nobody gets lost on a dark square.
    svg('path', { d: all.join(''), fill: PAPER, stroke: PAPER, 'stroke-width': 1.3 }),
    ...(head ? [svg('circle', { cx: 0, cy: -head[1] * k, r: head[0] * k * 1.1, fill, stroke: INK, 'stroke-width': 0.42 })] : []),
    svg('path', { d: all.join(''), fill, stroke: INK, 'stroke-width': 0.42 }),
    svg('path', { d: details, fill: 'none', stroke: thin, 'stroke-width': 0.3 }));
}

const [x, y] = [(at: number) => LEFT + ((at & 7) + 0.5) * Q, (at: number) => TOP + (7.5 - (at >> 4)) * Q];

export function draw(film: ChessFilm): Picture {
  const frames = played(film);
  const el = svg('svg', { viewBox: `0 0 ${WHOLE[0]} ${WHOLE[1]}` });
  const dark = hatch(el, INK, 1.18, 0.27);
  const squares = Array.from({ length: 64 }, (_, i) => [i % 8, i >> 3] as const).filter(([a, b]) => (a + b) % 2);
  const board = squares.map(([a, b]) => `M${LEFT + a * Q} ${TOP + b * Q}h${Q}v${Q}h-${Q}z`).join('');
  const under = svg('g');
  const pieces = svg('g');
  const over = svg('g');
  el.append(
    svg('rect', { x: LEFT, y: TOP, width: Q * 8, height: Q * 8, fill: '#fbf3df' }),
    svg('path', { d: board, fill: '#e2c997' }),
    under,
    svg('path', { d: board, fill: dark, opacity: 0.62 }),
    svg('rect', { x: LEFT, y: TOP, width: Q * 8, height: Q * 8, fill: 'none', stroke: INK, 'stroke-width': 0.7 }),
    svg('g', { fill: INK, 'font-size': 3.5, 'text-anchor': 'middle' }, Array.from({ length: 8 }, (_, i) => [
      svg('text', { x: LEFT + (i + 0.5) * Q, y: TOP + Q * 8 + 4 }, 'abcdefgh'[i]),
      svg('text', { x: LEFT - 2.4, y: TOP + (7.5 - i) * Q + 1.2 }, i + 1),
    ])),
    pieces, over,
  );
  const tint = (at: number, colour: string, strong: number) => svg('rect', { x: x(at) - Q / 2, y: y(at) - Q / 2, width: Q, height: Q, fill: colour, opacity: strong });

  /** Everybody who is on the board in this step, and what they are drawn with. */
  let men: { man: Man; el: SVGGElement; shapes: SVGGElement[] }[] = [];
  let shown = -1;
  const show = (step: number) => {
    if (step === shown) return;
    shown = step;
    const { men: all, goes, marks, arrows, last, check } = frames[step]!;
    // Whoever moves is in front, and further down on the board is closer.
    men = [...all].sort((a, b) => Number(a.at !== a.was) - Number(b.at !== b.was) || (b.at >> 4) - (a.at >> 4)).map((man) => {
      const shapes = [piece(man.before ?? man.piece), ...(man.before ? [piece(man.piece)] : [])];
      return { man, shapes, el: svg('g', {}, shapes) };
    });
    pieces.replaceChildren(...men.map((m) => m.el));
    under.replaceChildren(...(last ?? []).map((at) => tint(at, OCHRE, 0.5)), ...marks.map((at) => tint(at, OCHRE, 0.62)), ...(check === null ? [] : [tint(check, RED, 0.6)]));
    over.replaceChildren(
      ...goes.map(({ at, takes }) => (takes ? svg('circle', { cx: x(at), cy: y(at), r: 4.4, fill: 'none', stroke: RED, 'stroke-width': 0.8 }) : svg('circle', { cx: x(at), cy: y(at), r: 1.45, fill: RED }))),
      ...arrows.map(([a, b]) => arrow([x(a), y(a)], [x(b), y(b)], 1.5, 3)),
    );
  };
  return {
    el,
    steps: frames.map(({ say, long, moves }) => ({ say, long, still: moves + (moves ? 0.2 : 0) })),
    at(step, seconds) {
      show(step);
      const { moves } = frames[step]!;
      const t = moves ? ease(seconds / moves) : 1;
      for (const { man, el: g, shapes } of men) {
        // Whoever gets taken stays until the other one is nearly there.
        const seen = man.gone ? (man.at === man.was && frames[step]!.last ? 1 - ease((seconds / moves - 0.7) / 0.3) : 1 - t) : man.comes ? t : 1;
        g.setAttribute('transform', `translate(${(x(man.was) + (x(man.at) - x(man.was)) * t).toFixed(2)} ${(y(man.was) + (y(man.at) - y(man.was)) * t + 4.1).toFixed(2)})`);
        g.setAttribute('opacity', seen.toFixed(2));
        if (shapes[1]) {
          shapes[0]!.setAttribute('opacity', String(t < 1 ? 1 : 0));
          shapes[1].setAttribute('opacity', String(t < 1 ? 0 : 1));
        }
      }
      over.setAttribute('opacity', moves ? ease((seconds - moves) / 0.2).toFixed(2) : '1');
    },
  };
}
