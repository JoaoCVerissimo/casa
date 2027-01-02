import { plain } from '../../lib/numbers.ts';
import { DOUBT, type Read, sheetsOf } from '../../lib/scan/words.ts';
import type { Words } from '../own/store.ts';
import type { Block } from './blocks.ts';
import { chaptered, headings } from './chapters.ts';
import { complete } from './open.ts';
import { printed } from './print.ts';

/** How well it went. */
export interface Went {
  words: number;
  /** So many of them I am not sure of. */
  doubts: number;
  /** Pages that are in the book as pictures, because nobody could read them. */
  pictures: number[];
}

const line = (text: string): Block => ({ kind: 'p', runs: [{ text }] });

function says({ words, doubts }: Went): string {
  if (!words) return 'A computer has tried to read this book from pictures of its pages, and found no words that made sense to it.';
  const sure = doubts ? `it was not sure of ${plain(doubts)}, and it may have been wrong about others` : 'it was sure of every one, and it may have been wrong all the same';
  return `A computer has read this book from pictures of its pages, and nobody has corrected it. Of its ${plain(words)} words, ${sure}. Whoever needs to quote from it should look at the original.`;
}

/**
 * Makes a book out of pages that somebody has read from pictures. What was read is a guess, and whoever opens the book in
 * ten years has no other way to know that. So it says so itself, before it begins.
 */
export function bookOf(reads: readonly Read[], { title, author }: { title: string; author: string }, name: string): { words: Words; went: Went } {
  const sheets = sheetsOf(reads);
  const strip = printed(sheets);
  const pictures = sheets.flatMap((s, i) => (s.pictures ? [i + 1] : []));
  const all = reads.filter((_, i) => !sheets[i]!.pictures).flatMap((r) => r.paragraphs.flat()).flatMap((l) => l.words);
  const went = { words: all.length, doubts: all.filter((w) => w.sure < DOUBT).length, pictures };
  const { picture: _, cover: __, ...words } = complete({ title, author, lang: '', ...chaptered(strip, headings(strip.blocks)) }, name);
  const about = {
    title: 'About this text',
    marks: [],
    blocks: [
      line(says(went)),
      ...(pictures.length ? [line(`${pictures.length === 1 ? 'One page is' : `${plain(pictures.length)} pages are`} in here as a picture, because it could not read ${pictures.length === 1 ? 'it' : 'them'}.`)] : []),
    ],
  };
  return {
    words: { ...words, chapters: [about, ...words.chapters], start: words.start + 1, places: new Map([...words.places].map(([id, [chapter, block]]) => [id, [chapter + 1, block] as const])) },
    went,
  };
}
