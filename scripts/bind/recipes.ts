import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { zipSync } from 'fflate';
import { type Block, blocksOf, LOOK, type Strip, textOf } from '../../src/reading/text/blocks.ts';
import { chaptered, headings, type Mark, type Text } from '../../src/reading/text/chapters.ts';
import { epub } from '../../src/reading/text/epub.ts';
import { type El, every, first, markup, tidy, wordsOf } from '../../src/reading/text/markup.ts';
import { paragraphs } from '../../src/reading/text/plain.ts';
import { sheetOf } from '../../src/reading/text/styles.ts';
import { type Imprint, lettersIn } from '../../src/reading/bindery/write.ts';

/**
 * How the first books in the reading room were made. Each of them starts from what somebody else has already typed,
 * and leaves out what belongs to that one copy: covers, small print, page numbers, somebody's own notes.
 *
 * The sources are not in here. `pnpm bind --first <folder>` wants to have them in one folder:
 *   se/<name>/src        https://github.com/standardebooks/<name>
 *   gutenberg/60979.htm  https://www.gutenberg.org/ebooks/60979
 *   gutenberg/24518.htm  https://www.gutenberg.org/ebooks/24518
 *   pessoa.wiki          https://pt.wikisource.org/wiki/O_Banqueiro_Anarquista
 */

export type Bound = [Pick<Text, 'chapters' | 'places' | 'start'>, Imprint];
export type Recipe = (folder: string) => Promise<Bound>;

const FREE = 'Whoever wrote it died more than seventy years ago, and it was printed before 1931. So it belongs to everybody now.';
const BOUND = 'This copy was bound for the reading room of a house. It only has the words: the cover, the page numbers and the small print of the copy it was made from were left out.';

/** What Standard Ebooks puts around every book. */
const AROUND = /\/(?:titlepage|imprint|halftitlepage|colophon|uncopyright)\.xhtml$/;

/** A book the volunteers of Standard Ebooks have made. They give all of their work away. */
const standard = (name: string, more: Partial<Imprint> & Pick<Imprint, 'title' | 'author'>, change: (text: Text) => void = () => {}): Recipe => async (folder) => {
  const root = join(folder, 'se', name, 'src');
  const files: Record<string, Uint8Array> = {};
  const walk = (dir: string) => {
    for (const it of readdirSync(dir)) {
      const path = join(dir, it);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.(?:xhtml|xml|opf|css|ncx)$/.test(it)) files[relative(root, path)] = readFileSync(path);
    }
  };
  walk(root);
  const text = await epub(zipSync(files, { level: 0 }));
  // Sometimes the page with the title on it is the first one of a chapter. That one stays.
  const small = (c: number) => lettersIn({ chapters: [text.chapters[c]!] }) < 3000;
  const gone = new Set([...text.places].filter(([place, [c]]) => AROUND.test(place) && small(c)).map(([, [c]]) => c));
  // The title of the part a chapter is in is the title of the book.
  const kept = text.chapters.map((c, i) => ({ ...c, i, part: undefined })).filter(({ i }) => !gone.has(i));
  const now = new Map(kept.map(({ i }, at) => [i, at]));
  text.start = now.get(text.start) ?? 0;
  text.places = new Map([...text.places].flatMap(([place, [c, b]]) => (now.has(c) ? [[place, [now.get(c)!, b] as const] as const] : [])));
  text.chapters = kept.map(({ title, blocks, marks }) => ({ title, blocks, marks }));
  change(text);
  const source = `https://standardebooks.org/ebooks/${name.replaceAll('_', '/')}`;
  return [text, { id: `${source}#casa`, lang: text.lang, source, about: [FREE, `It was made from the edition of Standard Ebooks, whose volunteers have typed, corrected and set it, and given all of that away: ${source}`, BOUND], ...more }];
};

const read = (folder: string, name: string) => readFileSync(join(folder, name), 'utf8');
const gutenberg = (n: number) => `https://www.gutenberg.org/ebooks/${n}`;
const TYPED = 'The words were typed and compared with the printed book by volunteers. This is not their edition, only the words of it, which are free.';

/** Leaves out whatever somebody points at. */
function without(el: El, gone: (el: El) => boolean): El {
  return { ...el, kids: el.kids.filter((kid) => typeof kid === 'string' || !gone(kid)).map((kid) => (typeof kid === 'string' ? kid : without(kid, gone))) };
}
const has = (el: El, name: string) => ` ${el.attrs.class ?? ''} `.includes(` ${name} `);
const cssOf = (root: El) => sheetOf([...every(root, 'style')].map(({ kids }) => kids.map(String).join('')).join('\n'));
/** A poem in which every line is a paragraph is one paragraph with many lines, and there is one for every stanza. */
function verse(el: El): El {
  const kids = el.kids.map((kid) => (typeof kid === 'string' ? kid : verse(kid)));
  if (!has(el, 'poem') && !has(el, 'stanza')) return { ...el, kids };
  const out: El[] = [];
  let lines: El['kids'] | null = null;
  for (const kid of kids) {
    if (typeof kid === 'string') continue;
    if (kid.name !== 'p' || has(kid, 'source')) {
      lines = null;
      out.push(kid);
    } else if (lines) lines.push({ name: 'br', attrs: {}, kids: [] }, ...kid.kids);
    else out.push({ ...kid, kids: (lines = [...kid.kids]) });
  }
  return { ...el, name: has(el, 'poem') ? 'blockquote' : 'div', kids: out };
}

/** Without what comes before the first of these, and without everything from the second one on. */
function between({ blocks, places }: Strip, from: number, to: number): Strip {
  return { blocks: blocks.slice(from, to), places: new Map([...places].flatMap(([place, at]) => (at >= from && at < to ? [[place, at - from] as const] : []))) };
}
const says = (block: Block | undefined, what: RegExp) => !!block && block.kind === 'h' && what.test(tidy(textOf(block)));

export const RECIPES: Record<string, Recipe> = {
  'the-time-machine': standard('h-g-wells_the-time-machine', { title: 'The Time Machine', author: 'H. G. Wells' }),
  'a-christmas-carol': standard('charles-dickens_a-christmas-carol', { title: 'A Christmas Carol', author: 'Charles Dickens' }),
  'money-getting': standard('p-t-barnum_the-art-of-money-getting', { title: 'The Art of Money Getting', author: 'P. T. Barnum' }),
  meditations: standard('marcus-aurelius_meditations_george-long', { title: 'Meditations', author: 'Marcus Aurelius', translator: 'George Long' }),
  franklin: standard('benjamin-franklin_the-autobiography-of-benjamin-franklin', { title: 'The Autobiography of Benjamin Franklin', author: 'Benjamin Franklin' }),
  'sherlock-holmes': standard('arthur-conan-doyle_the-adventures-of-sherlock-holmes', { title: 'The Adventures of Sherlock Holmes', author: 'Arthur Conan Doyle' }),

  async 'stock-operator'(folder) {
    const root = markup(read(folder, 'gutenberg/60979.htm'));
    const body = without(first(root, 'body')!, (el) => has(el, 'pagenum') || has(el, 'transnote'));
    const all = blocksOf(body, 'book', cssOf(root));
    const from = all.blocks.findIndex((b) => says(b, /^I$/));
    const to = all.blocks.findIndex((b) => says(b, /^Transcriber/));
    const strip = between(all, from, to);
    for (const b of strip.blocks) if (b.kind === 'h') b.runs = [{ text: `Chapter ${tidy(textOf(b))}` }];
    while (strip.blocks.at(-1)?.kind === 'rule') strip.blocks.pop();
    return [chaptered(strip, headings(strip.blocks)), { id: `${gutenberg(60979)}#casa`, title: 'Reminiscences of a Stock Operator', author: 'Edwin Lefèvre', lang: 'en-US', source: gutenberg(60979), about: [FREE, TYPED, BOUND] }];
  },

  async delusions(folder) {
    const root = markup(read(folder, 'gutenberg/24518.htm'));
    const body = without(first(root, 'body')!, (el) => has(el, 'pagenum') || has(el, 'caption') || has(el, 'returnTOC') || has(el, 'returnFN') || el.name === 'img');
    const all = blocksOf(verse(body), 'book', cssOf(root));
    const heads = all.blocks.flatMap((b, i) => (b.kind === 'h' ? [i] : []));
    const find = (what: RegExp, after = 0) => heads.find((i) => i >= after && says(all.blocks[i], what))!;
    const [preface, notes, second] = [find(/^Preface/), find(/^Footnotes/), find(/^THE CRUSADES/)];
    const [more, index] = [find(/^Footnotes/, second), find(/^INDEX/)];
    // Two volumes in one, with the notes of both at the end.
    const parts = [between(all, preface, notes - 1), between(all, second, more), between(all, notes, second), between(all, more + 1, index)];
    // The notes of the first volume are over where the title of the second one begins.
    const title = parts[2]!.blocks.findIndex((b, i) => i > 0 && b.kind !== 'li' && b.kind !== 'p');
    if (title > 0) parts[2] = between(parts[2]!, 0, title);
    const strip: Strip = { blocks: [], places: new Map() };
    for (const part of parts) {
      for (const [place, at] of part.places) strip.places.set(place, at + strip.blocks.length);
      strip.blocks.push(...part.blocks);
    }
    let number = 0;
    for (const b of strip.blocks) {
      if (b.kind === 'h') b.runs = [{ text: called(tidy(textOf(b).replace(/\n/g, ' '))) }];
      if (b.kind === 'h' && textOf(b) === 'Notes') number = 1;
      else if (number && b.kind === 'li') b.mark = `${number++}.`;
    }
    // The second volume had begun to count from 1 again.
    for (const { runs } of strip.blocks) for (const r of runs) {
      const note = r.to?.startsWith('note:') && strip.blocks[strip.places.get(r.to.slice(5)) ?? -1];
      if (note) r.text = note.mark!.replace('.', '');
    }
    // This one has a second title below the first.
    const alchymists = strip.blocks.findIndex((b) => says(b, /^THE ALCHYMISTS; OR /));
    strip.blocks[alchymists]!.runs = [{ text: 'The Alchymists' }];
    strip.blocks[alchymists + 1]!.kind === 'p' && strip.blocks.splice(alchymists + 1, 0, { kind: 'p', align: 'center', runs: [{ text: 'or, Searchers for the Philosopher’s Stone and the Water of Life', look: LOOK.italic }] });
    for (const [place, at] of strip.places) if (at > alchymists) strip.places.set(place, at + 1);
    return [chaptered(strip, headings(strip.blocks)), { id: `${gutenberg(24518)}#casa`, title: 'Extraordinary Popular Delusions and the Madness of Crowds', author: 'Charles Mackay', lang: 'en-GB', source: gutenberg(24518), about: [FREE, `${TYPED} The engravings and the index are not in here.`, BOUND] }];
  },

  async 'banqueiro-anarquista'(folder) {
    const wiki = read(folder, 'pessoa.wiki').replace(/\{\{[^]*?\}\}/g, '').replace(/\[\[[^\]]*\]\]/g, '').replace(/'{3}/g, '**').replace(/'{2}/g, '_');
    const text = tidyPessoa(wordsOf(markup(wiki)));
    const blocks = paragraphs(text);
    const marks: Mark[] = [{ title: 'O Banqueiro Anarquista', at: 0, level: 1 }];
    blocks.unshift({ kind: 'h', level: 2, runs: [{ text: 'O Banqueiro Anarquista' }] });
    const source = 'https://pt.wikisource.org/wiki/O_Banqueiro_Anarquista';
    return [chaptered({ blocks, places: new Map() }, marks), { id: `${source}#casa`, title: 'O Banqueiro Anarquista', author: 'Fernando Pessoa', lang: 'pt-PT', source, about: [FREE, 'It first came out in May 1922, in the magazine Contemporânea. The words were typed by the volunteers of Wikisource. For this copy they were compared with the first printing: typing mistakes were corrected, and what had been left out was put back.', BOUND] }];
  },
};

/** What is written in capitals is easier to read without them. */
const SMALL = new Set(['of', 'the', 'and', 'or', 'on', 'in', 'for', 'a', 'to', 'during']);
function called(title: string): string {
  if (/^Footnotes/.test(title)) return 'Notes';
  const bare = title.replace(/\.$/, '').replace(/\.—/g, ': ');
  if (bare !== bare.toUpperCase()) return bare;
  return bare.toLowerCase().replace(/[\p{L}’]+/gu, (word, at: number) => (at && SMALL.has(word) && !/[:—.]\s*$/.test(bare.slice(0, at)) ? word : word[0]!.toUpperCase() + word.slice(1)));
}

/** What was not quite right in Pessoa's story once it had been typed, next to how it was printed in 1922. */
function tidyPessoa(text: string): string {
  const all = JSON.parse(readFileSync(new URL('./pessoa.json', import.meta.url), 'utf8')) as [wrong: string, right: string, all?: 'all'][];
  return all.reduce((t, [wrong, right, everywhere]) => {
    // Somebody has corrected it over there as well, perhaps. Then this list needs a look.
    if (!t.includes(wrong)) throw new Error(`“${wrong}” is not in the story any more`);
    return everywhere ? t.replaceAll(wrong, right) : t.replace(wrong, () => right);
  }, text);
}
