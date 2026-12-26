import { svg } from '../../../casa/dom';
import { CARD, next, spot, SPOTS } from '../../patience/layout';
import { rank, red, suit, type Card } from '../../patience/rules';
import type { Suit } from '../../patterns';
import { ease } from '../film';
import { type PatienceFilm, type PatienceFrame, played } from '../films/patience';
import { hatch, INK, OCHRE, PAPER, type Picture, RED, SUIT } from './ink';

/** The table in millimetres. */
const [W, H] = [CARD.wide * 1000, CARD.high * 1000];
const NAMES = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const [LEFT, TOP] = [-338, -352];
const mm = ([x, z]: readonly [number, number]): [number, number] => [x * 1000, z * 1000];

export function draw(film: PatienceFilm): Picture {
  const frames = played(film);
  const low = Math.max(-60, ...frames.flatMap((f) => f.cards.map((c) => c.z * 1000))) + H / 2 + 10;
  const el = svg('svg', { viewBox: `${LEFT} ${TOP} ${-LEFT * 2} ${low - TOP}` });
  const back = hatch(el, RED, 7, 1.7);
  const cross = hatch(el, RED, 7, 1.7, -45);
  const card = { x: -W / 2, y: -H / 2, width: W, height: H, rx: 6 };
  const sign = (which: number, size: number, x: number, y: number) => svg('path', { d: SUIT[which as Suit], transform: `translate(${x} ${y})scale(${size})` });
  const faces = (c: Card): [face: SVGGElement, back: SVGGElement] => [
    svg('g', { fill: red(c) ? RED : INK },
      svg('rect', { ...card, fill: PAPER, stroke: INK, 'stroke-width': 1.5 }),
      svg('text', { x: -W / 2 + 6, y: -H / 2 + 25, 'font-size': 28, 'font-weight': 600, 'letter-spacing': -1.5 }, NAMES[rank(c)]!),
      sign(suit(c), 21, W / 2 - 16, -H / 2 + 16),
      sign(suit(c), rank(c) > 9 ? 25 : 40, 0, rank(c) > 9 ? 38 : 15),
      rank(c) > 9 && svg('text', { y: 18, 'font-size': 44, 'text-anchor': 'middle', 'font-family': '"Besley Variable", serif', 'font-weight': 700 }, NAMES[rank(c)]!)),
    svg('g', {},
      svg('rect', { ...card, fill: PAPER, stroke: INK, 'stroke-width': 1.5 }),
      ...[back, cross].map((fill) => svg('rect', { x: -W / 2 + 6, y: -H / 2 + 6, width: W - 12, height: H - 12, rx: 3, fill, stroke: RED, 'stroke-width': 1.2 }))),
  ];

  const under = svg('g');
  const cards = svg('g');
  const over = svg('g', { fill: 'none', stroke: OCHRE, 'stroke-width': 6 });
  el.append(under, cards, over);
  const made = Array.from({ length: 52 }, (_, c) => {
    const [face, behind] = faces(c);
    return { el: svg('g', {}, face, behind), face, behind };
  });
  /** Where something goes, or where there is nothing yet. */
  const place = ([x, y]: readonly [number, number], more: Record<string, string | number> = {}) => svg('rect', { ...card, transform: `translate(${x} ${y})`, ...more });
  const nothing = (f: PatienceFrame) => SPOTS.filter((s) => !s.startsWith('pile') || Number(s[5]) < Math.max(4, f.table.piles.findLastIndex((p) => p.cards.length) + 1));

  let shown = -1;
  const show = (n: number) => {
    if (n === shown) return;
    shown = n;
    const f = frames[n]!;
    under.replaceChildren(...nothing(f).flatMap((s) => {
      const at = mm(spot(s));
      return [place(at, { fill: 'none', stroke: INK, 'stroke-width': 1.3, 'stroke-dasharray': '6 6', opacity: 0.45 }), ...(s.startsWith('home') ? [svg('g', { opacity: 0.2, fill: INK }, sign(Number(s[5]), 40, ...at))] : [])];
    }));
    // Whoever is on the move is in front of everybody else.
    const lifts = (it: PatienceFrame['cards'][number]) => Number(!!f.back?.cards.includes(it.card) || (!!it.was && it.was.spot !== it.spot));
    cards.replaceChildren(...[...f.cards].sort((a, b) => lifts(a) - lifts(b) || a.over - b.over).map((it) => made[it.card]!.el));
    over.replaceChildren(
      ...f.marks.map((c) => f.cards.find((it) => it.card === c)!).map((it) => place(mm([it.x, it.z]))),
      ...f.places.map((s) => place(mm(spot(s)))),
    );
  };

  /** A step can be many cards long, when all of them go home. */
  const steps: { say: string; first: number; long: number; still: number }[] = [];
  const starts: number[] = [];
  frames.forEach((f, n) => {
    if (steps.at(-1)?.say !== f.say) steps.push({ say: f.say, first: n, long: 0, still: 0 });
    const it = steps.at(-1)!;
    starts.push(it.long);
    it.still = it.long + f.moves + (f.moves ? 0.25 : 0);
    it.long += f.long;
  });

  return {
    el,
    steps,
    at(step, seconds) {
      let n = steps[step]!.first;
      while (n + 1 < (steps[step + 1]?.first ?? frames.length) && seconds >= starts[n + 1]!) n++;
      show(n);
      const { moves, back: held, cards: all, table } = frames[n]!;
      const s = seconds - starts[n]!;
      const goal = held && next(table, held.to);
      for (const it of all) {
        const { was } = it;
        // At the beginning they come one after the other, from where the stock is.
        const wait = was ? 0 : it.spot === 'stock' ? 0 : (Number(it.spot[5] ?? 0) * 0.05 + it.over * 0.03);
        const t = moves ? ease(was ? s / moves : (s - wait) / 0.35) : 1;
        const from = was ? mm([was.x, was.z]) : mm(spot('stock'));
        let [x, y] = mm([it.x, it.z]);
        [x, y] = [from[0] + (x - from[0]) * t, from[1] + (y - from[1]) * t];
        if (goal && held.cards.includes(it.card)) {
          // Nearly there, for a moment. And then back again.
          const far = s < moves * 0.4 ? ease(s / (moves * 0.4)) : s < moves * 0.62 ? 1 : 1 - ease((s - moves * 0.62) / (moves * 0.38));
          const [gx, gy] = mm(goal);
          [x, y] = [x + (gx - x) * far * 0.86, y + (gy - y) * far * 0.86];
        }
        // A card that turns over gets narrow in the middle of it. What was under another one waits until that is gone.
        const turns = moves > 0 && !!was && was.up !== it.up;
        const flip = turns ? (was.spot === it.spot ? ease((s - moves * 0.55) / (moves * 0.45)) : t) : 1;
        const up = turns && flip < 0.5 ? was.up : it.up;
        const wide = turns ? Math.max(0.04, Math.abs(flip * 2 - 1)) : 1;
        const { el: g, face, behind } = made[it.card]!;
        g.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})${wide < 1 ? `scale(${wide.toFixed(3)} 1)` : ''}`);
        g.setAttribute('opacity', was || !moves ? '1' : Math.min(1, t * 4).toFixed(2));
        face.setAttribute('display', up ? 'inline' : 'none');
        behind.setAttribute('display', up ? 'none' : 'inline');
      }
      over.setAttribute('opacity', moves ? ease((s - moves) / 0.25).toFixed(2) : '1');
    },
  };
}
