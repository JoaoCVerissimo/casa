import { describe, expect, it } from 'vitest';
import { calmed, evened, grain, type Grey, slant, turned } from './light';
import { seems, surprise } from './scan';
import { type Answer, DOUBT, kept, type Read, sheetsOf, understood, written } from './words';

/** A page with rows of something like letters: dark boxes that stand on lines. */
function page(wide: number, high: number, light: (x: number, y: number) => number = () => 1): Grey {
  const dots = new Uint8Array(wide * high);
  let seed = 5;
  const dice = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const ink = new Uint8Array(wide * high);
  for (let y = Math.round(high * 0.15); y < high * 0.85; y += 34) for (let x = Math.round(wide * 0.14); x < wide * 0.86; x += 15) {
    if (dice() < 0.17) continue;
    const tall = dice() < 0.3 ? 20 : 13;
    for (let b = 0; b < tall; b++) for (let a = 0; a < 9; a++) if (a < 3 || b < 3 || b > tall - 4) ink[(y - b) * wide + x + a] = 1;
  }
  for (let y = 0; y < high; y++) for (let x = 0; x < wide; x++) dots[y * wide + x] = (ink[y * wide + x] ? 45 : 235) * light(x / wide, y / high);
  return { wide, high, dots };
}
const at = ({ wide, dots }: Grey, x: number, y: number) => dots[y * wide + x]!;
const DEG = Math.PI / 180;

describe('the light on a page', () => {
  it('is the same everywhere afterwards, however deep the shadow was', () => {
    const before = page(700, 900, (x, y) => 1 - 0.8 * Math.min(1, (x + y) / 1.6));
    const after = evened(before);
    // Two places where there is only paper.
    expect(at(before, 20, 20) / at(before, 680, 880)).toBeGreaterThan(3);
    for (const [x, y] of [[20, 20], [680, 20], [20, 880], [680, 880]] as const) expect(at(after, x, y)).toBeGreaterThan(235);
    // And the ink is still black.
    expect(Math.min(...after.dots.subarray(700 * 600, 700 * 700))).toBeLessThan(25);
  });
  it('has no grain any more, and a clean page stays as it is', () => {
    let seed = 3;
    const noisy = page(500, 600, () => 0.3);
    for (let i = 0; i < noisy.dots.length; i++) noisy.dots[i] = Math.max(0, Math.min(255, noisy.dots[i]! + ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 50));
    expect(grain(noisy)).toBeGreaterThan(0.08);
    expect(grain(calmed(noisy))).toBeLessThan(0.05);
    const clean = page(500, 600);
    expect(calmed(clean)).toBe(clean);
  });
});

describe('a crooked page', () => {
  it.each([0, 1.3, -4, 9, -14])('knows that it is turned by %f degrees', (deg) => {
    // Turning it back by less than nothing turns it.
    const it = turned(page(800, 1000), -deg * DEG);
    expect(slant(it) / DEG).toBeCloseTo(deg, 0);
    expect(Math.abs(slant(it) / DEG - deg)).toBeLessThan(0.3);
  });
  it('knows that it lies on its side', () => {
    expect(Math.abs(slant(turned(page(800, 1000), -93 * DEG)) / DEG) % 180).toBeCloseTo(93, 0);
  });
  it('is level once it has been turned back, and nothing is cut off', () => {
    const it = turned(page(800, 1000), -6 * DEG);
    const back = turned(it, slant(it));
    expect(Math.abs(slant(back) / DEG)).toBeLessThan(0.15);
    expect(back.wide).toBeGreaterThan(800);
  });
});

const box = (x0: number, y0: number, x1: number, y1: number) => ({ x0, y0, x1, y1 });
/** Lines the way Tesseract answers: the words, and how sure it is of each. */
const answer = (...paragraphs: [text: string, sure?: number][][][]): Answer => {
  let y = 100;
  return {
    blocks: [{
      paragraphs: paragraphs.map((lines) => ({
        lines: lines.map((words) => {
          y += 40;
          let x = 100;
          return { bbox: box(100, y - 30, 800, y + 8), baseline: box(100, y, 800, y), rowAttributes: { rowHeight: 40 }, words: words.map(([text, confidence = 95]) => ({ text, confidence, bbox: box(x, y - 30, (x += text.length * 18), y) })) };
        }),
      })),
    }],
  };
};
const reads = (...p: Parameters<typeof answer>): Read => understood(answer(...p), { wide: 1000, high: 1400 }, 0);

describe('what was read', () => {
  it('becomes paragraphs, and a word that was broken in two is whole again', () => {
    const it = reads([[['Nobody'], ['had'], ['some-']], [['thing'], ['to'], ['say.']]], [[['Twenty-']], [['Five']]]);
    expect(written(it, true).text).toBe('Nobody had something to say.\n\nTwenty- Five');
    expect(written(it, false).text).toBe('Nobody had some-\nthing to say.\n\nTwenty-\nFive');
  });
  it('knows where in the text the words are that it is not sure of', () => {
    const { text, doubts } = written(reads([[['The'], ['c1ock', 41], ['stopped.']], [['Then'], ['it', DOUBT - 1], ['rang.']]]), true);
    expect(doubts.map(({ at, word }) => text.slice(at, at + word.text.length))).toEqual(['c1ock', 'it']);
  });
  it('leaves out what makes no sense, and says how often', () => {
    const it = reads([[['A'], ['line.']]], [[['~~#', 12], ['Ee|', 20]]], [[['.', 90]]]);
    expect(written(it, true).text).toBe('A line.');
    expect(it.lost).toBe(1);
  });
  it('is not sure of anything if there is nothing', () => {
    expect(understood({}, { wide: 10, high: 10 }, 0)).toMatchObject({ paragraphs: [], sure: 0, lost: 0 });
  });
  it('forgets a doubt once somebody has corrected the word, and takes the others along', () => {
    const { text, doubts } = written(reads([[['The'], ['c1ock', 41], ['stopped'], ['tw1ce.', 50]]]), true);
    const after = text.replace('c1ock', 'old clock');
    const left = kept(doubts, text, after);
    expect(left).toHaveLength(1);
    expect(after.slice(left[0]!.at)).toBe('tw1ce.');
    // Something new in front of them, or behind, touches neither.
    expect(kept(doubts, text, `${text} Yes.`)).toEqual(doubts);
    expect(kept(doubts, text, `So. ${text}`).map((d) => d.at)).toEqual(doubts.map((d) => d.at + 4));
  });
  it('goes to the bindery with letters of the same size, unless they are a title, and stays a picture where nobody could read it', () => {
    const good = reads(...Array.from({ length: 3 }, () => Array.from({ length: 4 }, () => [['words'], ['on'], ['a'], ['line']] as [string][])));
    good.paragraphs[0]![0]!.size = 75;
    good.paragraphs[1]![1]!.size = 44;
    const poor = reads([[['what', 45], ['is', 40], ['this', 50]]]);
    const [one, two] = sheetsOf([good, poor]);
    expect(one!.ink.map((i) => i.size).slice(0, 7)).toEqual([18.75, 10, 10, 10, 10, 10, 10]);
    expect(one!.ink[0]!.y).toBeGreaterThan(one!.ink[1]!.y);
    expect(one!.pictures).toBeUndefined();
    expect(two).toMatchObject({ ink: [], pictures: [{ src: '2' }] });
  });
});

describe('the language', () => {
  it('can be told from a few lines, and even if all the accents are wrong', () => {
    expect(seems('A casa ficava no fim de uma rua estreita, e ninguem abria as janelas desde o outono. Margarida pousou a mala e procurou a chave.')).toBe('pt');
    expect(seems('The house stood at the end of a narrow lane, and nobody had opened its shutters since the autumn.')).toBe('en');
    expect(seems('La casa estaba al final de una calle estrecha, y nadie abría las ventanas desde el otoño. Margarita dejó la maleta y buscó la llave.')).toBe('');
    expect(seems('Das Haus stand am Ende einer engen Gasse, und niemand hatte seit dem Herbst die Fenster geöffnet.')).toBe('');
    expect(seems('Total 14,90')).toBe('');
  });
  it('is only a surprise if nobody expected it', () => {
    expect(surprise('pt', 'eng+por')).toBeNull();
    expect(surprise('en-GB', 'eng')).toBeNull();
    expect(surprise('', 'eng')).toBeNull();
    expect(surprise('pt', 'eng')).toMatchObject({ better: 'por' });
    expect(surprise('es', 'eng+por')!.better).toBeUndefined();
    expect(surprise('es', 'eng+por')!.says).toContain('Spanish');
  });
});
