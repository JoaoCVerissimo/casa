import { red, rank, RANKS, suit as suitOf } from '../../games/patience/rules';
import { suit, type Suit } from '../../games/suits';
import { dated } from '../../lib/written';
import { wrapped } from '../../lib/wrapped';
import { printing, type Edition, type Story } from './edition';
import { MARKS } from './marks';

/** The front page as it lies on the table. It imitates no paper there is. */

/** How large the page is, in points. Below it there is a strip for everything that is not printed: the backs, and the edges of many sheets. */
export const [W, H, STRIP] = [1024, 1434, 38];
const [INK, PALE] = ['#17110b', '#e8e2d3'];
const FONT = '"EB Garamond Variable", Garamond, serif';
const M = 54;

type Pen = CanvasRenderingContext2D;

/** Lines that look like print from far away. There is nothing to read as long as nobody has come closer. */
function grey(g: Pen, x: number, y: number, wide: number, to: number, seed: number): void {
  g.save();
  g.globalAlpha = 0.42;
  for (let i = 0; y + i * 19 < to; i++) g.fillRect(x, y + i * 19, wide * (i % 6 === 5 ? 0.35 + ((seed * 7 + i) % 5) / 10 : 1), 7);
  g.restore();
}

function story(g: Pen, it: Story, x: number, y: number, wide: number, low: number, size: number, small: number): void {
  const mark = size * 1.5;
  g.save();
  g.translate(x + wide - mark, y);
  g.scale(mark / 100, mark / 100);
  g.lineWidth = 4;
  g.lineCap = g.lineJoin = 'round';
  g.stroke(new Path2D(MARKS[it.from]));
  g.restore();
  g.font = `600 ${small * 0.8}px ${FONT}`;
  g.save();
  g.letterSpacing = '2px';
  g.fillText(it.about.toUpperCase(), x, (y += small * 0.8));
  g.restore();
  y += small * 0.2;
  g.font = `700 ${size}px ${FONT}`;
  wrapped(g, it.head, wide - mark * 1.15, 3).forEach((line) => g.fillText(line, x, (y += size * 1.02)));
  y += small * 0.3;
  if (it.cards) {
    const each = wide / 7;
    it.cards.forEach((card, i) => {
      const n = rank(card);
      g.fillStyle = red(card) ? '#8c2a1c' : INK;
      g.font = `600 ${small * 1.15}px ${FONT}`;
      const text = n && n < 10 ? String(n + 1) : RANKS[n]!.charAt(0).toUpperCase();
      g.fillText(text, x + i * each, y + small * 1.1);
      suit(g, suitOf(card) as Suit, x + i * each + g.measureText(text).width + small * 0.42, y + small * 0.78, small * 0.66);
    });
    g.fillStyle = INK;
    y += small * 1.45;
  }
  const rows = it.costs?.length ?? 0;
  const free = low - y - rows * small * 1.12;
  // Whoever has little to say gets larger letters.
  let [px, text] = [small * 1.3, [] as string[]];
  for (; px >= small; px--) {
    g.font = `500 ${px}px ${FONT}`;
    text = wrapped(g, it.text, wide, 99);
    if (text.length * px * 1.12 <= free) break;
  }
  px = Math.max(px, small);
  const room = Math.floor(free / (px * 1.12));
  if (text.length > room) text = wrapped(g, it.text, wide, Math.max(1, room));
  for (const line of text) g.fillText(line, x, (y += px * 1.12));
  it.costs?.forEach(([name, price, more]) => {
    y += small * 1.12;
    if (y > low + 4) return;
    g.font = `500 ${small}px ${FONT}`;
    g.fillText(name, x, y);
    g.textAlign = 'right';
    g.fillText(`${price}  ${more}`, x + wide, y);
    g.textAlign = 'left';
  });
}

/** Prints the page: all of it, or only what can be seen from the door. */
export function print(g: Pen, now: number, it: Edition | null): void {
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.fillStyle = PALE;
  g.fillRect(0, 0, W, H + STRIP);
  // The edges of the pages inside.
  g.fillStyle = '#c9bb9b';
  for (let y = H + 6; y < H + STRIP / 2; y += 4) g.fillRect(0, y, W, 1.5);
  g.fillStyle = g.strokeStyle = INK;
  const rule = (y: number, thick: number, from = M, to = W - M) => g.fillRect(from, y, to - from, thick);

  g.textAlign = 'center';
  g.font = `700 108px ${FONT}`;
  g.fillText('The Morning Paper', W / 2, 132);
  rule(166, 6);
  rule(177, 1.5);
  g.font = `italic 500 29px ${FONT}`;
  g.textAlign = 'left';
  g.fillText(`Lisbon, ${dated(now, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Lisbon' })}`, M, 212);
  g.textAlign = 'right';
  g.fillText(printing(now), W - M, 212);
  g.textAlign = 'left';
  rule(228, 1.5);

  const fold = H / 2;
  const wide = (W - M * 2 - 46) / 2;
  const [first, ...others] = it?.stories ?? [];
  if (first) story(g, first, M, 254, W - M * 2, fold - 30, 78, 38);
  else {
    grey(g, M, 262, (W - M * 2) * 0.86, 330, 1);
    for (const x of [M, W / 2 + 23]) grey(g, x, 356, wide, fold - 26, x);
  }
  rule(fold + 14, 1.5);
  g.fillRect(W / 2 - 0.75, fold + 32, 1.5, H - fold - 72);
  const each = (H - fold - 50) / 2;
  for (let i = 0; i < 4; i++) {
    const [x, y] = [i % 2 ? W / 2 + 23 : M, fold + 34 + Math.floor(i / 2) * each];
    if (i > 1) rule(y - 10, 1, x, x + wide);
    const one = others[i];
    if (one) story(g, one, x, y + 6, wide, y + each - 26, 42, 28);
    else grey(g, x, y + 10, wide, y + each - 26, i);
  }
}
