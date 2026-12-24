import { describe, expect, it } from 'vitest';
import { settle, type Word } from './settle';

const face = { font: 'some', rise: 21, colour: '#000' };
/** Letters of different width, like real ones. */
const WIDE: Record<string, number> = { ' ': 4.2, i: 5.13, m: 16.47, w: 14.91, '.': 4.77 };
const wide = (text: string) => [...text].reduce((sum, c) => sum + (WIDE[c] ?? 9.31), 0);

/** A line of text the way it really is, and the way Safari tells it: every edge on the next whole pixel, only the last one is exact. */
function line(text: string, from: number, more: number, top = 100): { real: number[]; words: Word[] } {
  let at = from;
  const real: number[] = [];
  const all = text.split(' ');
  const words = all.map((it, i): Word => {
    if (i) at += wide(' ') + more;
    real.push(at);
    const [left, right] = [Math.floor(at), at + wide(it)];
    at = right;
    return { text: it, more: '', left, right: i === all.length - 1 ? right : Math.ceil(right), top, face, gap: i > 0 };
  });
  return { real, words };
}
const off = (words: Word[], real: number[]) => Math.max(...words.map((w, i) => Math.abs(w.left - real[i]!)));

describe('words that are only known to a pixel', () => {
  it('get back to where they really are, however wide the gaps in their line are', () => {
    for (const more of [0, 0.37, 2.61, 7.9]) {
      const { real, words } = line('it was the middle of the night, and nobody was awake in the village', 222.4, more);
      expect(off(words, real)).toBeGreaterThan(0.6);
      settle(words, wide);
      expect(off(words, real)).toBeLessThan(0.25);
    }
  });

  it('get there line by line', () => {
    const [a, b] = [line('all of this is one line', 222, 3.3), line('and this is the one below it', 251.4, 1.1, 129)];
    const words = [...a.words, ...b.words];
    settle(words, wide);
    expect(off(words, [...a.real, ...b.real])).toBeLessThan(0.25);
  });

  it('stay where they are if they do not share their gaps, like in a table', () => {
    const cells = [40, 173.5, 391.25].map((from, i) => line(['gold', 'silver', 'copper'][i]!, from, 0));
    const words = cells.flatMap((c) => c.words).map((w, i) => ({ ...w, gap: i > 0 }));
    settle(words, wide);
    expect(off(words, cells.flatMap((c) => c.real))).toBeLessThan(0.6);
  });
});
