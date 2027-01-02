import type { Sheet } from '../../reading/text/print.ts';

/** What was on a page, once somebody has read it. All of it is counted in the dots of the picture that got straightened. */
export interface Word {
  text: string;
  x: number;
  y: number;
  wide: number;
  high: number;
  /** How sure it is, from 0 to 100. */
  sure: number;
}
export interface Line {
  words: Word[];
  x: number;
  y: number;
  wide: number;
  high: number;
  /** What the letters stand on. */
  foot: number;
  /** How high its letters are, from the lowest to the highest. */
  size: number;
}
export interface Read {
  wide: number;
  high: number;
  paragraphs: Line[][];
  /** How sure it is on the whole. 0 if there is nothing. */
  sure: number;
  /** So many lines looked like writing, and made no sense. They are not in here. */
  lost: number;
  /** How far the page had to be turned, in degrees. */
  turned: number;
}

/** Below that, somebody should have a look at the word. */
export const DOUBT = 80;
/** A line below that is a stain, a drawing, or somebody's handwriting. What comes out of it has nothing to do with what is there. */
const NONSENSE = 35;

/** The part of Tesseract's own answer that matters here. */
interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
export interface Answer {
  blocks?: { paragraphs?: { lines?: { bbox: Box; baseline?: Box; rowAttributes?: { rowHeight: number }; words?: { text: string; confidence: number; bbox: Box }[] }[] }[] }[];
}

/** How sure somebody is of many words. Long ones count for more. */
export function sureOf(words: readonly Word[]): number {
  const all = words.reduce((n, w) => n + w.text.length, 0);
  return all ? words.reduce((n, w) => n + w.sure * w.text.length, 0) / all : 0;
}

/** Makes sense of the answer. */
export function understood({ blocks = [] }: Answer, { wide, high }: { wide: number; high: number }, degrees: number): Read {
  let lost = 0;
  const paragraphs = blocks.flatMap((b) => b.paragraphs ?? []).map((p) => (p.lines ?? []).flatMap((l): Line[] => {
    const words = (l.words ?? []).filter((w) => w.text.trim()).map(({ text, confidence, bbox: b }): Word => ({ text: text.trim(), x: b.x0, y: b.y0, wide: b.x1 - b.x0, high: b.y1 - b.y0, sure: Math.round(confidence) }));
    if (!words.length) return [];
    // A speck of dust is a full stop to somebody who looks for letters.
    if (sureOf(words) < NONSENSE || !words.some((w) => /[\p{L}\p{N}]/u.test(w.text))) {
      lost += words.some((w) => w.text.length > 2) ? 1 : 0;
      return [];
    }
    const { x0, y0, x1, y1 } = l.bbox;
    return [{ words, x: x0, y: y0, wide: x1 - x0, high: y1 - y0, foot: l.baseline ? (l.baseline.y0 + l.baseline.y1) / 2 : y1, size: l.rowAttributes?.rowHeight || y1 - y0 }];
  })).filter((p) => p.length);
  return { wide, high, paragraphs, sure: sureOf(paragraphs.flat(2).flatMap((l) => l.words)), lost, turned: degrees };
}

/** A word that somebody should look at: where it is in the text, and where on the page. */
export interface Doubt {
  at: number;
  word: Word;
}
export interface Written {
  text: string;
  doubts: Doubt[];
}

/**
 * The page as a text. If its lines flow, a paragraph is one long line, and a word that was broken in two is whole again.
 * If not, every line stays where it was: for poems, receipts and lists.
 */
export function written({ paragraphs }: Read, flows: boolean): Written {
  let text = '';
  const doubts: Doubt[] = [];
  for (const p of paragraphs) {
    if (text) text += '\n\n';
    for (const [i, line] of p.entries()) {
      for (const [n, word] of line.words.entries()) {
        let gap = n ? ' ' : i ? (flows ? ' ' : '\n') : '';
        // “some-” and “body” belong together, and “twenty-” and “Five” do not.
        if (flows && !n && i && /\p{Ll}[-‐]$/u.test(text) && /^\p{Ll}/u.test(word.text)) {
          text = text.slice(0, -1);
          gap = '';
          // The first half may have been the doubtful one.
          const last = doubts.at(-1);
          if (last && last.at + last.word.text.length > text.length) last.word = { ...last.word, text: last.word.text.slice(0, -1) };
        }
        text += gap;
        if (word.sure < DOUBT) doubts.push({ at: text.length, word });
        text += word.text;
      }
    }
  }
  return { text, doubts };
}

/** Somebody has changed the text. Doubts move along with their words, and whatever they have touched is not in doubt any more. */
export function kept(doubts: readonly Doubt[], before: string, after: string): Doubt[] {
  let from = 0;
  while (from < before.length && from < after.length && before[from] === after[from]) from++;
  let back = 0;
  while (back < before.length - from && back < after.length - from && before[before.length - 1 - back] === after[after.length - 1 - back]) back++;
  const [end, by] = [before.length - back, after.length - before.length];
  return doubts.flatMap((d) => {
    const last = d.at + d.word.text.length;
    if (last <= from) return [d];
    return d.at >= end ? [{ ...d, at: d.at + by }] : [];
  });
}

const middle = (all: number[]): number => all.sort((a, b) => a - b)[all.length >> 1] ?? 0;
/** Below that, a picture of the page says more than what was read from it. */
const POOR = 55;

/**
 * The same for the bindery, in the measures of a printed page: it puts the lines back together to paragraphs and chapters.
 * A page where hardly anything could be read stays a picture.
 */
export function sheetsOf(reads: readonly Read[]): Sheet[] {
  const all = middle(reads.flatMap((r) => r.paragraphs.flat().map((l) => l.size / r.wide)));
  return reads.map((read, i): Sheet => {
    const lines = read.paragraphs.flat();
    // Somebody holds the phone closer to one page than to the next, and the letters are still the same.
    const own = lines.length > 7 ? middle(lines.map((l) => l.size)) : all * read.wide;
    const scale = 10 / (own || 1);
    const sheet = { wide: read.wide * scale, high: read.high * scale };
    if (!lines.length || read.sure < POOR) return { ...sheet, ink: [], pictures: [{ x: 0, y: 0, ...sheet, src: String(i + 1) }] };
    return {
      ...sheet,
      ink: lines.map((l) => {
        const size = l.size * scale;
        // No two lines are measured the same, and a title is a good deal larger than that.
        return { text: l.words.map((w) => w.text).join(' '), x: l.x * scale, y: (read.high - l.foot) * scale, wide: l.wide * scale, size: Math.abs(size - 10) < 2.2 ? 10 : size, font: '' };
      }),
    };
  });
}
