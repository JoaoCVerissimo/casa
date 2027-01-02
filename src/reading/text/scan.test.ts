import { describe, expect, it } from 'vitest';
import type { Line, Read } from '../../lib/scan/words';
import { textOf } from './blocks';
import { bookOf } from './scan';

/** A page the way it comes back once somebody has read it. Every line is a text, and how large it is. */
function read(lines: readonly (readonly [text: string, size?: number, x?: number])[], sure = 95): Read {
  let y = 200;
  const all = lines.map(([text, size = 40, x = 150]): Line => {
    y += size * 1.45;
    let at = x;
    const words = text.split(' ').map((t) => ({ text: t, x: (at += 12), y: y - size, wide: (at += t.length * size * 0.45) - at + t.length * size * 0.45, high: size, sure }));
    return { words, x, y: y - size, wide: Math.min(1700, text.length * size * 0.47), high: size, foot: y, size };
  });
  return { wide: 2000, high: 2800, paragraphs: [all], sure, lost: 0, turned: 0 };
}
const filler = (n: number) => Array.from({ length: n }, (_, i) => [`and so the story went on and on, line after line, as stories do, ${'abcdefghij'[i % 10]}`] as const);
const named = { title: 'Old book', author: 'Nobody' };

describe('a book that was read from pictures', () => {
  const pages = [
    read([['Chapter One', 78], ...filler(14), ['It began with a word that was bro-']]),
    read([['ken in two at the end of a page.'], ...filler(12)]),
    read([['~~ ,, |', 40]], 20),
    read([['Chapter Two', 78], ...filler(14)]),
  ];
  const { words, went } = bookOf(pages, named, 'old book');
  const text = words.chapters.flatMap((c) => c.blocks).map(textOf).join('\n');

  it('has chapters, and words that go on over the page', () => {
    expect(words.chapters.map((c) => c.title)).toEqual(['About this text', 'Chapter One', 'Chapter Two']);
    expect(text).toContain('a word that was broken in two at the end of a page.');
    expect(words.lang).toMatch(/^en/);
  });
  it('says at its beginning that it is a guess, and the story still begins where it begins', () => {
    expect(textOf(words.chapters[0]!.blocks[0]!)).toContain('nobody has corrected it');
    expect(words.chapters[words.start]!.title).toBe('Chapter One');
  });
  it('says how sure it was, and never that it was right', () => {
    const says = (pages: Read[]) => textOf(bookOf(pages, named, 'old book').words.chapters[0]!.blocks[0]!);
    expect(says(pages)).toContain('it was sure of every one, and it may have been wrong all the same');
    expect(says([read(filler(10), 70)])).toMatch(/it was not sure of \d+, and it may have been wrong about others/);
    expect(says([read([['~~ ,, |', 40]], 20)])).toContain('found no words');
  });
  it('keeps a picture of a page that nobody could read, and says which', () => {
    expect(went.pictures).toEqual([3]);
    expect(words.chapters.flatMap((c) => c.blocks).filter((b) => b.kind === 'picture').map((b) => b.src)).toEqual(['3']);
    expect(text).not.toContain('~~');
    expect(went.doubts).toBe(0);
  });
});
