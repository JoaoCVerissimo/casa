import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Heard as Written, Part } from '../src/reading/books/index.ts';
import { begins, blockAt, type Chapter, offsets, type Text } from '../src/reading/text/chapters.ts';
import { textOf } from '../src/reading/text/blocks.ts';
import { epub } from '../src/reading/text/epub.ts';
import { linesOf } from '../src/reading/text/sentences.ts';
import { type Heard, matched, packed } from './hear/match.ts';

/**
 * Writes down who reads a book aloud, where the recordings are, and which sentence is said when: `heard.json`.
 *
 *   pnpm hear <folder> [name of a book]…
 *
 * In the folder there is, for each book, what LibriVox says about its recording, as `librivox/id-<number>.json`:
 *   https://librivox.org/api/feed/audiobooks?id=<number>&format=json&extended=1
 * And for every part of it that a computer has listened to there are the words, as `heard/<book>-<number of the part>.json`.
 * `hear/hear.swift` makes those. It needs a Mac, and the recording, and nothing leaves the computer.
 *
 * A part without words is fine too. Then it is only known roughly where in the text somebody is.
 */

/** Which chapters are in which parts: every group of parts that belong together covers so many chapters. */
interface Recording {
  id: number;
  /** The first and the last chapter of each group, by their number in the book. `mark` counts what begins inside of a chapter. */
  covers: (text: Text) => { from: number; to: number }[];
  /** Parts that read something which is not in our copy. */
  not?: RegExp;
}
const each = (first: number, last: number) => (text: Text) => {
  const at = begins(text);
  return Array.from({ length: last - first + 1 }, (_, i) => ({ from: at[first + i]!, to: at[first + i + 1]! }));
};
const spans = (...all: [number, number][]) => (text: Text) => {
  const at = begins(text);
  return all.map(([a, b]) => ({ from: at[a]!, to: at[b + 1]! }));
};

const RECORDINGS: Record<string, Recording[]> = {
  'a-christmas-carol': [{ id: 685, covers: each(3, 7) }],
  // The last part ends with the epilogue.
  'the-time-machine': [{ id: 5618, covers: spans([2, 2], [3, 3], [4, 4], [5, 5], [6, 6], [7, 7], [8, 8], [9, 9], [10, 10], [11, 11], [12, 12], [13, 14]) }],
  'sherlock-holmes': [{ id: 4469, covers: each(2, 13) }],
  meditations: [{ id: 1095, covers: each(2, 13), not: /^(?:Introduction|M\. Aurelius|The Philosophy)/ }],
  franklin: [{ id: 1143, covers: spans([2, 2], ...Array.from({ length: 19 }, (_, i): [number, number] => [i + 4, i + 4])), not: /^Appendix/ }],
  // One part for the introduction, and then one for every rule. Nearly: two of the short ones are read in one go, and a long one is not.
  'money-getting': [{ id: 5295, covers: (text) => {
    const [at, rules] = [begins(text), text.chapters[3]!];
    const starts = offsets(rules);
    const cuts = rules.marks.filter((m) => !/^Depend Upon/.test(m.title)).map((m) => m.at);
    cuts.push(rules.blocks.findIndex((b) => /read the other side/i.test(textOf(b))));
    cuts.sort((a, b) => a - b)[0] = 0;
    return [{ from: at[2]!, to: at[3]! }, ...cuts.map((block, i) => ({ from: at[3]! + starts[block]!, to: at[3]! + starts[cuts[i + 1] ?? rules.blocks.length]! }))];
  } }],
  delusions: [
    { id: 1933, covers: spans([2, 2], [3, 5], [6, 6], [7, 7], [8, 47], [48, 48], [49, 49], [50, 50], [51, 51]) },
    { id: 12723, covers: spans([52, 57], [58, 63], [64, 64], [65, 65], [66, 66], [67, 67], [68, 70], [71, 71]) },
  ],
};

interface Section {
  section_number: string;
  title: string;
  listen_url: string;
  playtime: string;
  readers: { display_name: string }[];
}
/** "The Crusades, Part 3" belongs to "The Crusades". */
const group = (title: string) => title.replace(/&amp;/g, '&').replace(/,?\s+Part\s+\d+$/, '');
const read = <T>(path: string) => JSON.parse(readFileSync(path, 'utf8')) as T;

/** Where a paragraph begins, as close as possible to a letter of the book. */
function paragraph(chapters: Chapter[], at: number[], letter: number): number {
  const c = blockAt(at, letter);
  const starts = offsets(chapters[c]!);
  const b = blockAt(starts, letter - at[c]!);
  const [before, after] = [at[c]! + starts[b]!, at[c]! + starts[b + 1]!];
  return letter - before < after - letter ? before : after;
}

const [folder, ...only] = process.argv.slice(2);
if (!folder) {
  console.log('pnpm hear <folder with what was heard> [name of a book]…');
  process.exit(1);
}
for (const [id, recordings] of Object.entries(RECORDINGS)) {
  if (only.length && !only.includes(id)) continue;
  const text = await epub(readFileSync(`src/reading/books/${id}/book.epub`));
  const at = begins(text);
  const lines = text.chapters.map((c) => linesOf(c));
  const parts: Part[] = [];
  const names: string[] = [];
  const from: string[] = [];
  let sure = 0;
  for (const { id: number, covers, not } of recordings) {
    const book = read<{ books: { url_librivox: string; sections: Section[] }[] }>(join(folder, `librivox/id-${number}.json`)).books[0]!;
    from.push(book.url_librivox);
    const sections = book.sections.filter((s) => !not?.test(s.title));
    const groups: Section[][] = [];
    for (const s of sections) {
      const same = groups.at(-1);
      if (same && group(same[0]!.title) === group(s.title)) same.push(s);
      else groups.push([s]);
    }
    const ranges = covers(text);
    if (ranges.length !== groups.length) throw new Error(`${id}: ${groups.length} groups of parts, but ${ranges.length} places in the book`);
    groups.forEach((some, g) => {
      const range = ranges[g]!;
      const long = some.reduce((sum, s) => sum + Number(s.playtime), 0);
      let gone = 0;
      const cuts = some.map((s) => {
        const letter = range.from + ((range.to - range.from) * gone) / long;
        gone += Number(s.playtime);
        return gone === Number(s.playtime) ? range.from : paragraph(text.chapters, at, letter);
      });
      some.forEach((s, i) => {
        names.push(...s.readers.map((r) => r.display_name));
        const part: Part = { file: s.listen_url.replace(/^https?:\/\/(?:www\.)?archive\.org\/download\//, ''), seconds: Number(s.playtime), from: cuts[i]!, to: cuts[i + 1] ?? range.to };
        const words = join(folder, `heard/${id}-${s.section_number.padStart(2, '0')}.json`);
        if (existsSync(words)) {
          const heard = read<{ seconds: number; words: Heard[] }>(words);
          const [a, b] = [blockAt(at, range.from), blockAt(at, range.to - 1)];
          const all = lines.slice(a, b + 1).flatMap((some, c) => some.map((l) => ({ say: l.say, letter: at[a + c]! + l.from, end: at[a + c]! + l.to })));
          const it = matched(all, heard.words);
          if (!it) throw new Error(`${id}, ${s.title}: this is not what is in the book`);
          part.seconds = Math.round(heard.seconds * 10) / 10;
          part.from = all[it.from]!.letter;
          part.to = all[it.to - 1]!.end;
          part.says = packed([...it.at.map((time, k) => [all[it.from + k]!.letter, time] as const), [part.to, it.end]]);
          sure += part.seconds;
          console.log(`${id}, ${s.title}: lines ${it.from + 1} to ${it.to} of ${all.length}, ${(it.sure * 100).toFixed(1)} % of the words were heard, ${it.guessed.length} lines guessed${it.guessed.length ? `: ${it.guessed.slice(0, 5).map((l) => JSON.stringify(all[l]!.say.slice(0, 40))).join(', ')}` : ''}`);
        }
        parts.push(part);
      });
    });
  }
  const readers = [...new Set(names)];
  const heard: Written = { by: readers.length === 1 ? readers[0]! : `${readers.length} volunteers`, from, parts };
  writeFileSync(`src/reading/books/${id}/heard.json`, `${JSON.stringify(heard).replace(/\{"file"/g, '\n  $&').replace(/\]\}$/, '\n]}')}\n`);
  const all = parts.reduce((sum, p) => sum + p.seconds, 0);
  console.log(`${id}: ${parts.length} parts, ${(all / 3600).toFixed(1)} hours, ${Math.round((sure / all) * 100)} % of it with times`);
}
